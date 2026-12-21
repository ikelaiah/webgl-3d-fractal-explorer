const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const render=require('../render.js')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const {navigationTiles,navigationCalibration,previewTransform}=vm.runInNewContext(
  source('navigation')+'\n'+source('presentation')+'\n;({navigationTiles,navigationCalibration,previewTransform})')

test('Navigation concurrency follows sustained pressure and respects even a one-worker cap',()=>{
  const adaptive=navigationCalibration()
  const initial=adaptive.limit(8)
  adaptive.sample(100)
  assert.equal(adaptive.limit(8),initial)
  for(let i=0;i<40;i++)adaptive.sample(80)
  assert.equal(adaptive.limit(8),2)
  for(let i=0;i<150;i++)adaptive.sample(16)
  assert.equal(adaptive.limit(8),8)
  assert.equal(adaptive.limit(1),1)
  for(let i=0;i<20;i++)adaptive.sample(80)
  assert.equal(adaptive.limit(1),1)
})

test('Cursor and disocclusion priority change order without losing or overlapping tiles',()=>{
  for(const [w,h] of [[1,1],[4,17],[137,91],[217,151],[321,1]]){
    const coverage=new Uint8Array(w*h)
    for(const t of navigationTiles(w,h,6,2048,[.8,.1])){
      for(let j=t.start;j<t.end;j++)for(let i=t.left;i<t.left+t.width;i++)coverage[j*w+i]++
    }
    assert.ok(coverage.every(n=>n===1))
  }
  const first=map=>navigationTiles(320,180,4,512,[.85,.25],map).pop()
  const target=first()
  assert.ok(target.left>160&&target.start<90)
  const map=new Uint8Array(192)
  map.fill(255,5*16,6*16)
  assert.ok(first(map).priority>target.priority)
})

test('Split perspective previews match whole-image colours and depths for odd edge tiles',()=>{
  const s={studio:true,preview:true,w:91,h:63,refH:704,offsetX:.23,offsetY:-.07,scale:1.12,
    vignette:.6,lift:.078,distance:3.85,eye:[0,0,3.85],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],
    palette:Array(3).fill([255,255,255]),material:'porcelain',kind:0,iterations:14,power:8,variant:0}
  const depths=new Float32Array(s.w*s.h)
  const pixels=render(s).tile(0,s.h,depths)
  for(const {start,end,left,width} of navigationTiles(s.w,s.h,4,500,[.3,.75])){
    const depth=new Float32Array((end-start)*width)
    const part=render({...s,w:width,left,frameWidth:s.w,frameHeight:s.h}).tile(start,end,depth)
    for(let y=start;y<end;y++){
      const i=(y-start)*width,j=y*s.w+left
      assert.deepEqual(depth.subarray(i,i+width),depths.subarray(j,j+width))
      assert.deepEqual(part.subarray(4*i,4*(i+width)),pixels.subarray(4*j,4*(j+width)))
    }
  }
})

test('GPU camera correction rejects a different scene, large jumps and orthographic projections',()=>{
  const s={key:'a',eye:[0,0,3],distance:3,w:200,h:150,scale:1.12,lift:0,
    right:[1,0,0],up:[0,1,0],forward:[0,0,-1]}
  const next={...s,eye:[.12,0,3]}
  assert.equal(previewTransform(s,next)[18],1)
  assert.ok(Math.abs(previewTransform(s,next)[3]-.12)<1e-6)
  for(const to of [s,{...next,key:'b'},{...next,eye:[0,0,1]}])assert.equal(previewTransform(s,to)[18],0)
  assert.equal(previewTransform({...s,ortho:true},next)[18],0)
})

function hardware(){
  return vm.runInNewContext(source('accelerate')+'\nhardwareScheduler()',{
    policy:{windows:true},performance:{now:()=>0}
  })
}
test('Resident previews present once with the latest camera and close stale bitmaps',async()=>{
  const scheduler=hardware(),s={w:800,h:100,load:1,preview:true}
  let row=0,closed=0,alive=true
  const backend={pace:{},strip:async(frame,y,rows)=>{
    assert.ok(frame.resident)
    if(!rows){
      assert.equal(frame.presentPose,row)
      alive=false
      return {bitmap:{close(){closed++}}}
    }
    assert.equal(y,row)
    row+=rows
    return {stored:true}
  }}
  const result=await scheduler.submit({backend,camera:()=>row},s,0,s.h,null,()=>alive,()=>{})
  assert.equal(result,undefined)
  assert.equal(row,s.h)
  assert.equal(closed,1)
})
test('An unsupported bitmap path retries float strips and keeps final geometry intact',async()=>{
  const scheduler=hardware()
  let attempts=0
  const backend={pace:{},strip:async()=>{attempts++;return {unsupported:true}},
    sample:async(s,y,rows)=>{
      assert.ok(!s.resident)
      const rgb=new Float32Array(s.w*rows*4).fill(2)
      return [rgb,s.skipGuide?null:rgb]
    }}
  for(const preview of [true,true,false]){
    const result=await scheduler.submit({backend,camera:()=>({})},{preview,w:80,load:1},0,40,null,()=>true,()=>{})
    assert.ok(result.pixels.every(v=>v===2))
    assert.equal(!!result.guides,!preview)
  }
  assert.equal(attempts,1)
})

test('Motion worker coalesces poses and cannot repaint an obsolete scene',()=>{
  let worker
  class Worker {
    constructor(){worker=this}
    postMessage(data){this.task=data}
    terminate(){this.closed=true}
  }
  const create=vm.runInNewContext(source('navigation')+'\nstudioMotion',{
    Worker,Blob,URL,createMotionBuffer(){},setTimeout,clearTimeout
  })
  const poses=[]
  const m=create({},pose=>poses.push(pose.id))
  const a={key:'a',preview:true},b={key:'b',preview:true}
  m.remember({s:a})
  for(let id=0;id<5;id++)m.present({...a,id})
  assert.equal(worker.task.pose.id,0)
  worker.onmessage({data:{pixels:true}})
  assert.equal(worker.task.pose.id,4)
  m.remember({s:b})
  worker.onmessage({data:{pixels:true}})
  m.stop()
  assert.deepEqual(poses,[0])
  assert.ok(worker.closed)
})

test('Cancelled display processing ignores late worker replies and blocked workers fall back',async()=>{
  let worker,blocked=false
  class Worker {
    constructor(){
      if(blocked)throw Error('Blocked by browser')
      worker=this
    }
    postMessage(){}
    terminate(){this.closed=true}
  }
  const processor=vm.runInNewContext(source('navigation')+'\ndisplayProcessor()',{
    Worker,Blob,URL,denoise(){},developSteps(){},develop(){},setTimeout,clearTimeout
  })
  const scene={w:512,h:512}
  const old=processor.run(scene,[],null,1,true)
  const previous=worker
  processor.cancel()
  assert.ok(previous.closed)
  assert.equal(await old,null)
  const next=processor.run(scene,[],null,1,true)
  previous.onmessage({data:'stale'})
  worker.onmessage({data:'fresh'})
  assert.equal(await next,'fresh')
  blocked=true
  worker.onerror({preventDefault(){}})
  assert.equal(await processor.run(scene,[],null,1,true),null)
})
