const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const render=require('../render.js')
const {shapes}=require('../catalog.js')
const code=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')

test('Windows WebGL isolates every formula and variation from unused shader branches',()=>{
  const {shapeShader,studioShader}=vm.runInNewContext(code('gpu')+'\n;({shapeShader,studioShader})',{materials:render.materials})
  shapes.forEach(({variants},kind)=>variants.forEach((_,variant)=>{
    for(const studio of [false,true]){
      const source=shapeShader(kind,studio,variant)
      assert.ok(source.includes('const int kind='+kind+',studio='+(+studio)+',variant='+variant+';'))
      assert.equal(source.includes('float invariantRadius='),kind===8)
      assert.equal(source.includes('float nearest='),kind===6)
      assert.equal(source.includes('vec4 seed=vec4('),kind===12)
      assert.equal(source.includes('vec3 pbr('),studio)
      assert.equal(source.includes('bounce<14'),studio)
      assert.equal(source.match(/void main\(/g).length,1)
      assert.ok(source.length<studioShader.length)
    }
  }))
})

function harness(){
  const state={}
  class Worker{
    constructor(){state.worker=this}
    postMessage(task){state.task=task}
    terminate(){state.terminated=true}
  }
  const create=vm.runInNewContext(code('graphics')+'\ngraphicsSource=()=>({});graphicsDevice',{
    Worker,URL:{createObjectURL:()=>'test',revokeObjectURL:()=>{}},
    setTimeout(fn,delay){state.timer=fn;state.delay=delay},
    clearTimeout(){state.timer=null}
  })
  state.device=create('Normal',0,0)
  return state
}
test('A silent graphics driver cannot leave the first draw pending',async()=>{
  const h=harness()
  const probe=h.device.strip({},0,24)
  assert.equal(h.delay,7000)
  h.timer()
  await assert.rejects(probe,/timed out/)
  assert.ok(h.terminated&&h.device.closed)
})
test('Cancel rejects an in-flight draw and ignores late replies',async()=>{
  const h=harness()
  const probe=h.device.strip({},0,24)
  h.device.close()
  h.worker.onmessage({data:{pixels:[1]}})
  await assert.rejects(probe,/stopped/)
  assert.equal(h.timer,null)
  assert.ok(!h.device.ready)
})
test('A completed probe clears its timer and subsequent strips have shorter deadlines',async()=>{
  const h=harness()
  const probe=h.device.strip({},0,24)
  h.worker.onmessage({data:{pixels:[1]}})
  await probe
  assert.ok(h.device.ready)
  assert.equal(h.timer,null)
  const frame=h.device.strip({},14,4)
  assert.equal(h.delay,3500)
  assert.equal(h.task.from,14)
  h.worker.onmessage({data:{error:'Context lost'}})
  await assert.rejects(frame,/Context lost/)
  assert.ok(h.terminated)
})
test('CPU refinement averages two subpixel samples but leaves the depth buffer usable',()=>{
  const app=code('app')
  const offsets=[]
  const tile=vm.runInNewContext(app.slice(app.indexOf('function renderTile('),app.indexOf('function workerSource('))+'\nrenderTile',{
    renderer(s){offsets.push([s.offsetX,s.offsetY]);return {tile(start,end,depth){
      if(depth)depth[0]=3
      return Uint8ClampedArray.of(s.offsetX<0?50:90,123,255,255)
    }}}
  })
  const result=tile({s:{w:1,antialias:true},start:0,end:1})
  assert.deepEqual(offsets,[[-.25,.25],[.25,-.25]])
  assert.deepEqual([...result.pixels],[70,123,255,255])
  assert.equal(result.depth[0],3)
})

test('Studio uses static light components and keeps Normal lighting out of both GPU shaders',()=>{
  const shapeShader=vm.runInNewContext(code('gpu')+'\nshapeShader',{materials:render.materials})
  const kernelSource=vm.runInNewContext(code('kernel')+'\nkernelSource')
  for(const kind of shapes.keys()){
    const glsl=shapeShader(kind,true)
    assert.doesNotMatch(glsl,/lightSize\s*\[|float environment\(/)
    for(const component of ['x','y','z'])assert.ok(glsl.includes('lightSize.'+component))
    assert.equal(glsl.includes('balls[128]'),kind===6)
    const wgsl=kernelSource(kind)
    assert.equal(wgsl.match(/fn raw\(/g).length,1)
    assert.equal(wgsl.includes('var nearest:'),kind===6)
    assert.equal(wgsl.includes('var invariantRadius:'),kind===8)
    assert.doesNotMatch(wgsl,/lightSize\s*\[|fn environment\(|\bballs\[|\bformula[A-Z]\(/)
    assert.match(wgsl,/fn pbr\(/)
  }
  assert.throws(()=>kernelSource(shapes.length),/Unknown WebGPU shape/)
})

test('A progress message identifies a stalled GPU stage without extending the timeout',async()=>{
  const h=harness()
  const probe=h.device.strip({},0,24)
  const deadline=h.timer
  h.worker.onmessage({data:{stage:'shader compilation'}})
  assert.equal(h.device.ready,false)
  assert.equal(h.timer,deadline)
  deadline()
  await assert.rejects(probe,/timed out during shader compilation/)
  assert.ok(h.terminated)
})

test('Studio worker validates a tiny sample before submitting a real strip',async()=>{
  for(const valid of [false,true]){
    const sizes=[],messages=[]
    const worker=vm.createContext({
      mode:'WebGPU',source:'selected formula',navigator:{gpu:{requestAdapter:async()=>({})}},
      postMessage:data=>messages.push(data),
      createCompute:async(adapter,source)=>{
        assert.equal(source,'selected formula')
        return {sample:async(s,from,rows)=>{
          sizes.push([s.w,from,rows,s.bounces,s.transparent])
          return [Float32Array.of(1,1,1,1),Float32Array.of(valid?1:NaN)]
        }}
      }
    })
    vm.runInContext(code('graphics')+'\ngraphicsThread()',worker)
    const request={data:{s:{w:1500,h:800,bounces:2,transparent:true},from:10,rows:2}}
    await worker.onmessage(request)
    assert.deepEqual(sizes[0],[8,0,8,0,false])
    if(valid){
      await worker.onmessage(request)
      assert.deepEqual(sizes.slice(1),[[1500,10,2,2,true],[1500,10,2,2,true]])
      assert.ok(messages.at(-1).pixels)
    }else{
      assert.equal(sizes.length,1)
      assert.match(messages.at(-1).error,/test render failed/)
    }
  }
})

test('Late WebGPU compilation cannot replace the active shape',async()=>{
  const pending=[],destroyed=[]
  const build=(adapter,kind)=>new Promise(resolve=>{
    pending[kind]=()=>resolve({sample:()=>kind,destroy:()=>destroyed.push(kind)})
  })
  // Inject delayed compilation into the scheduler's global scope.
  const context=vm.createContext({policy:{allows:()=>true},driverBlocked:false,gpu:null,
    navigator:{gpu:{requestAdapter:async()=>({})}},kernelSource:kind=>kind,build})
  const hardware=vm.runInContext(code('accelerate')+'\ncreateCompute=build;hardwareScheduler()',context)
  const choose=kind=>hardware.choose({kind,engineMode:'WebGPU',studio:true,distance:1,
    pedestal:'None',floorMaterial:'Seamless',reflectPower:1,properties:[0,0,0,0]})
  const first=choose(0)
  await new Promise(setImmediate)
  const second=choose(7)
  await new Promise(setImmediate)
  pending[7]()
  assert.equal((await second).sample(),7)
  pending[0]()
  assert.equal(await first,null)
  assert.deepEqual(destroyed,[0])
  assert.equal((await choose(7)).sample(),7)
})

test('Windows workers reject software or missing WebGL before shader compilation',async()=>{
  for(const mode of ['Normal','WebGL 2']){
    for(const renderer of [null,'ANGLE (Microsoft, Microsoft Basic Render Driver, Direct3D11)',
        'ANGLE_D3D11_WARP','SwiftShader Device (Subzero)','llvmpipe','softpipe']){
      const messages=[],requests=[]
      class OffscreenCanvas{
        getContext(type,options){
          requests.push([type,options.failIfMajorPerformanceCaveat])
          return renderer&&{getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=>renderer}
        }
      }
      const worker=vm.createContext({mode,OffscreenCanvas,materials:render.materials,postMessage:data=>messages.push(data)})
      vm.runInContext(code('gpu')+'\n'+code('graphics')+'\ngraphicsThread()',worker)
      await worker.onmessage({data:{s:{},from:0,rows:1}})
      assert.deepEqual(requests,[['webgl2',true]])
      assert.deepEqual(messages.map(m=>m.stage||m.error),['device setup','Hardware WebGL 2 unavailable'])
    }
  }
})

test('Hardware WebGL accepts both laptop GPUs and can use the masked renderer',()=>{
  const context=vm.runInNewContext(code('gpu')+'\nwebGLContext',{materials:render.materials})
  for(const device of ['ANGLE (Intel, Intel(R) UHD Graphics, Direct3D11)','ANGLE (NVIDIA, GeForce RTX 3050, Direct3D11)']){
    const gl={getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=>device}
    assert.equal(context({getContext:()=>gl},true).device,device)
  }
  const masked={getExtension:()=>null,getParameter:()=>'Microsoft Basic Render Driver'}
  assert.equal(context({getContext:()=>masked},true),undefined)
})
