const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const {frameClock,cadenceMeter,cameraForecast}=vm.runInNewContext(source('cadence')+
  '\n;({frameClock,cadenceMeter,cameraForecast})')

test('Presentation deadlines keep fractional refresh ratios without bursts or catch-up',()=>{
  const native=frameClock()
  assert.ok(native(0,Infinity)&&native(1,Infinity)&&native(2,Infinity))
  for(const refresh of [60,90,120,144])for(const target of [30,45,60,90,120]){
    const due=frameClock()
    let count=0
    for(let i=0;i<refresh*3;i++)if(due(1000+i*1000/refresh,target))count++
    assert.ok(Math.abs(count-3*Math.min(refresh,target))<=1,[refresh,target,count].join('/'))
    assert.ok(due(10000,target))
    assert.equal(due(10001,target),false)
  }
})

test('Displayed and freshly rendered rates use separate completed work samples',()=>{
  const meter=cadenceMeter()
  for(let i=0;i<=60;i++){
    meter.show(i*1000/60)
    if(i%3===0)meter.trace(i*1000/60)
  }
  assert.deepEqual([...meter.rates(1000)],[60,20])
  assert.deepEqual([...meter.rates(3000)],[0,0])
  meter.show(3100)
  assert.deepEqual([...meter.rates(3100)],[0,0])
  const native=cadenceMeter(true)
  for(const t of [1000,5000]){native.show(t);native.trace(t)}
  assert.deepEqual([...native.rates(5000)],[.25,.25])
})

test('Prediction is bounded, orthonormal and disabled on cuts, old poses and scene changes',()=>{
  const a={eye:[0,0,3],forward:[0,0,-1],up:[0,1,0],distance:3,lift:.08,key:'a'}
  const b={...a,eye:[.02,0,2.97],forward:[-.01,0,-.99995]}
  const c=cameraForecast(a,b,16,100)
  assert.ok(c.eye[0]>b.eye[0]&&c.eye[0]<.04)
  assert.ok(c.eye[2]<b.eye[2])
  const dot=(x,y)=>x.reduce((v,t,i)=>v+t*y[i],0)
  for(const x of [c.up,c.right,c.forward])assert.ok(Math.abs(dot(x,x)-1)<1e-10)
  assert.ok(Math.abs(dot(c.forward,c.right))<1e-10)
  assert.equal(cameraForecast(a,b,300,20),b)
  for(const cut of [{key:'b'},{ortho:true},{eye:[1,1,2]},{forward:[1,0,0]}]){
    const next={...b,...cut}
    assert.equal(cameraForecast(a,next,16,12),next)
  }
})

test('Worker bitmap messages cannot release the trace or extend its watchdog',async()=>{
  const timers=new Map()
  let worker
  class Worker {
    constructor(){worker=this}
    postMessage(){}
    terminate(){}
  }
  const create=vm.runInNewContext(source('graphics')+'\ngraphicsSource=()=>({});graphicsDevice',{
    Worker,URL:{createObjectURL:()=>'url',revokeObjectURL(){}},
    setTimeout(f,ms){timers.set(f,ms);return f},clearTimeout(f){timers.delete(f)}
  })
  const device=create('WebGL 2',0)
  const first=device.strip({},0,8)
  worker.onmessage({data:{stored:true}})
  await first
  const trace=device.strip({},8,8)
  const deadline=timers.keys().next().value
  const present=device.reframe({},1,true)
  assert.equal(timers.size,2)
  worker.onmessage({data:{view:true,serial:4}})
  assert.equal((await present).serial,4)
  assert.ok(device.pending)
  assert.equal(timers.size,1)
  assert.ok(timers.has(deadline))
  deadline()
  await assert.rejects(trace,/timed out/)
  assert.ok(device.closed)
})

test('Unsupported streaming retries the ordinary resident path only once',async()=>{
  const scheduler=vm.runInNewContext(source('accelerate')+'\nhardwareScheduler()',{
    policy:{windows:true},performance:{now:()=>0}
  })
  let streams=0,stored=0
  const backend={pace:{},strip:async s=>{
    if(s.stream){streams++;return {unsupported:true}}
    if(s.presentPose)return {bitmap:true}
    stored++;return {stored:true}
  }}
  const state={backend,camera:()=>({}),stream:{fps:60}}
  for(let i=0;i<2;i++){
    const result=await scheduler.submit(state,{w:40,load:1,preview:true},0,24,null,()=>true,()=>{})
    assert.ok(result.bitmap)
  }
  assert.equal(streams,1)
  assert.equal(stored,2)
})

test('Native mode traces the selected size and samples with no motion history',async()=>{
  const scenes=[]
  const native=vm.runInNewContext(source('cadence')+'\nnativeMotion',{
    lab:{hardware:{submit:async(_,s,from,to,mask,live,update,tile)=>{
      scenes.push(s)
      tile(Float32Array.of(1,2,3,1),0,Float32Array.of(0,1,0,2))
      return {}
    }}},accumulation:require('../sampling.js').accumulation
  })
  const processor={run:async(s,sum,guide,count)=>({pixels:[...sum.slice(0,4),guide[3],count]})}
  const result=await native({studio:true,preview:true,w:10,h:8,refW:96,refH:64,samples:4,bounces:2},{},()=>true,processor)
  assert.equal(scenes.length,4)
  assert.ok(scenes.every(s=>!s.preview&&s.w===96&&s.h===64&&s.bounces===2&&!s.stream))
  assert.deepEqual(result,[4,8,12,4,2,4])
})
