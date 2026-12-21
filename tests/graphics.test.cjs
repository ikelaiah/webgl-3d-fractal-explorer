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
