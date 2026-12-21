const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const acceleration=source('accelerate')
const {workerCount,stripRows,stripBudget,previewBudget,refinementBudget,shaderCache}=
  vm.runInNewContext(acceleration+'\n;({workerCount,stripRows,stripBudget,previewBudget,refinementBudget,shaderCache})')

test('Auto leaves two logical processors free when possible and manual settings respect load',()=>{
  for(const cores of [1,2,3,4,8,12,32]){
    assert.equal(workerCount(cores,'auto'),Math.max(1,cores-2))
    assert.equal(workerCount(cores,'1'),1)
    assert.equal(workerCount(cores,String(cores)),cores)
    assert.equal(workerCount(cores,'128'),cores)
    assert.equal(workerCount(cores,'auto',0),1)
  }
  assert.equal(workerCount(8,'auto',.5),3)
  assert.equal(workerCount(8,'8',.25),2)
})

test('Preview load follows measured speed and idle refinement is bounded',()=>{
  assert.ok(previewBudget(16000,16000,10)>16000)
  assert.ok(previewBudget(16000,16000,90)<16000)
  assert.equal(previewBudget(16000,16000,42),16000)
  assert.equal(previewBudget(4096,4096,400),4096)
  assert.equal(previewBudget(350000,350000,1),350000)
  assert.ok(refinementBudget(16000)>16000)
  assert.equal(refinementBudget(350000),320000)
})

test('Readback batches recover from slow strips and cover each row exactly once',()=>{
  assert.ok(stripBudget(4096,4096,60,32768)<4096)
  assert.equal(stripBudget(4096,4096,1,32768),6144)
  assert.equal(stripBudget(32000,32000,2,32768),32768)
  assert.equal(stripRows(71,512,58),58)
  assert.equal(stripRows(716,512,580),8)
  assert.equal(stripRows(716,512,3),3)
  assert.equal(stripRows(716,512,580,.5),4)
  for(const width of [71,716,1920,7680]){
    let remaining=999
    while(remaining){
      const rows=stripRows(width,512,remaining,.25)
      assert.ok(rows>=1&&rows<=remaining)
      remaining-=rows
    }
  }
})

test('Cache evicts the least recently used program and never disposes an active one',()=>{
  const disposed=[]
  const cache=shaderCache(2,item=>disposed.push(item))
  cache.park('a',1);cache.park('b',2)
  const active=cache.take('a')
  cache.park('a',active);cache.park('c',3)
  assert.deepEqual(disposed,[2])
  assert.equal(cache.take('a'),1)
  cache.clear()
  assert.deepEqual(disposed,[2,3])
})

test('Windows reuses idle GPU workers, separates modes and drops pending or failed workers',()=>{
  let created=0
  const context={make:(mode,kind,variant)=>({id:++created,mode,kind,variant,ready:true,close(){this.closed=true}})}
  const {takeGraphics,parkGraphics,clearGraphics}=vm.runInNewContext(acceleration+'\n'+source('graphics')+
    '\ngraphicsDevice=make;({takeGraphics,parkGraphics,clearGraphics})',context)
  const normal=takeGraphics('Normal',0,0)
  parkGraphics(normal)
  const studio=takeGraphics('WebGL 2',0,0)
  assert.notEqual(studio,normal)
  parkGraphics(studio)
  assert.equal(takeGraphics('Normal',0,0),normal)
  assert.notEqual(takeGraphics('WebGL 2',0,1),studio)
  const compute=takeGraphics('WebGPU',0,0)
  parkGraphics(compute)
  assert.equal(takeGraphics('WebGPU',0,2),compute)
  normal.pending=true
  parkGraphics(normal)
  assert.ok(normal.closed)
  assert.notEqual(takeGraphics('Normal',0,0),normal)
  compute.ready=false
  parkGraphics(compute)
  assert.ok(compute.closed)
  clearGraphics()
  assert.ok(studio.closed)
})

test('Studio strips retain measured capacity between passes and cancel stale submissions',async()=>{
  let clock=0,live=true
  const hardware=vm.runInNewContext(acceleration+'\nhardwareScheduler()',{
    policy:{windows:true},performance:{now:()=>clock}
  })
  const starts=[]
  const backend={name:'WebGL 2',pace:{},sample:async(s,y,rows)=>{
    clock+=3
    if(!y)starts.push(rows)
    const data=new Float32Array(4*rows*s.w).fill(1)
    return [data,data]
  }}
  const run=()=>hardware.submit({backend},{w:800,load:1},0,150,null,()=>live,()=>{})
  const first=await run()
  assert.ok(first.pixels.every(v=>v===1))
  await run()
  assert.ok(starts[1]>starts[0])
  live=false
  assert.equal(await run(),undefined)
  assert.equal(starts.length,2)
})

test('WebGPU retains completed shape pipelines and evicts older GPU devices',async()=>{
  const built=[],destroyed=[]
  const context={navigator:{gpu:{requestAdapter:async()=>({})}},driverBlocked:false,
    policy:{allows:()=>true},kernelSource:kind=>kind,
    build:async(_,kind)=>{
      built.push(kind)
      return {sample:()=>kind,destroy:()=>destroyed.push(kind)}
    }}
  const hardware=vm.runInNewContext(acceleration+'\ncreateCompute=build;hardwareScheduler()',context)
  for(const kind of [0,1,0,2,3]){
    const backend=await hardware.choose({kind,engineMode:'WebGPU',studio:true,distance:1,
      pedestal:'None',floorMaterial:'Seamless',reflectPower:1,properties:[0,0,0,0]})
    assert.equal(backend.sample(),kind)
  }
  assert.deepEqual(built,[0,1,2,3])
  assert.deepEqual(destroyed,[1])
})
