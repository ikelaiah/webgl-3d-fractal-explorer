const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {shapes,julias}=require('../catalog.js')
const renderer=require('../render.js')
const {accumulation}=require('../sampling.js')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const {planFlight,landmarks,cameraFrame,cameraPose,validateCameraPath,gpuPrecisionSafe,compareRun}=
  vm.runInNewContext(['camera','explore','accelerate','benchmark'].map(source).join('\n')+
    '\n;({planFlight,landmarks,cameraFrame,cameraPose,validateCameraPath,gpuPrecisionSafe,compareRun})',{renderer})

const home=kind=>({yaw:shapes[kind].yaw,pitch:shapes[kind].pitch,distance:3.85,zoom:1,
  center:[0,0,0],focal:32,aperture:8,focus:1})
const scene=(kind,variant)=>({kind,variant,form:0,placement:'Wall mounted',magnification:1,
  iterations:14,twist:0,power:8,light:1,material:'classic',julia:julias[variant],
  scale:Math.max(.87,shapes[kind].width),w:15,h:15,refH:720,exposure:0,focal:32,aperture:8,lift:0,
  palette:[[17,96,114],[100,223,204],[255,181,121]]})

// Sample the actual interpolated flight at each decade. Count surface
// relief and silhouettes in a 15 x 15 depth map. A blank image, a smooth
// plane or a single isolated hit cannot satisfy the regression threshold.
function audit(s,path,z){
  let lo=0,hi=1
  for(let i=0;i<42;i++){
    const t=(lo+hi)/2
    if(cameraPose(path,t,'Smooth').zoom<z)lo=t
    else hi=t
  }
  const pose=cameraPose(path,hi,'Smooth')
  assert.ok(Math.abs(pose.zoom-z)<1e-6,'route ended at '+pose.zoom)
  const frame=cameraFrame(s,pose),d=new Float32Array(s.w*s.h)
  renderer(frame).tile(0,s.h,d)
  assert.ok(d.every(Number.isFinite))
  let hits=0,edges=0
  for(let i=0;i<d.length;i++){
    if(d[i]<=0||d[i]>frame.distance*3)continue
    hits++
    if(i%s.w&&i%s.w<s.w-1&&Math.abs(d[i-1]+d[i+1]-2*d[i])>frame.distance*.006)edges++
  }
  assert.ok(hits>=8&&edges>=4,z+'× has '+hits+' hits and '+edges+' relief samples')
}
for(const [kind,shape] of shapes.entries()){
  const start=home(kind),targets=landmarks[shape.id]
  test(shape.name+' tour visits both landmarks and returns home',()=>{
    assert.equal(targets.length,2)
    const path=planFlight({scene:scene(kind,0),start,home:start,mode:'tour',targets})
    validateCameraPath(path)
    assert.equal(path.at(-1),start)
    assert.equal(path.filter(p=>p.zoom===8).length,2)
    assert.notDeepEqual(path[1].center,path[path.indexOf(start,1)+1].center)
  })
  for(const [variant,name] of shape.variants.entries()){
    for(const studio of [false,true])test(shape.name+' · '+name+' guided zoom to 10,000× in '+(studio?'Studio':'Normal'),()=>{
      const s=scene(kind,variant)
      if(studio)Object.assign(s,{studio,height:1.55,placement:'Floating',scale:1.12,lift:.078})
      const path=planFlight({scene:s,start,home:start,mode:'guide',targets})
      validateCameraPath(path)
      for(const z of [10,100,1000,10000])audit(s,path,z)
      if(kind===6)for(let i=1;i<8*(path.length-1);i++){
        const pose=cameraPose(path,i/(8*(path.length-1)),'Smooth')
        const frame=cameraFrame(s,pose)
        const point=renderer(frame).pick(0,0,false)
        if(point)assert.notDeepEqual(point,frame.eye,'camera inside a sphere at '+pose.zoom)
      }
    })
  }
}

test('GPU extension needs a stable field and a resolvable pixel footprint',()=>{
  const s={...scene(17,0),studio:true,magnification:1200,eye:[1,1,1],distance:.003}
  assert.equal(gpuPrecisionSafe(s),true)
  for(const edit of [{form:.01},{variant:1},{twist:.3},{kind:0},{eye:null},{refH:4096},
    {magnification:5000},{refH:0},{distance:1e-8}]){
    assert.equal(gpuPrecisionSafe({...s,...edit}),false)
  }
})
test('Recursive detail blends into the next scale and ignores preview height',()=>{
  for(const [kind,k] of [[11,3.12],[15,2.63],[17,2.72]]){
    const depth=(z,extra)=>renderer.foldDepth({...scene(kind,0),iterations:14+Math.floor(Math.log2(z)),magnification:z,...extra})
    const z=Math.sqrt(k)
    assert.ok(depth(z*.9)>3&&depth(z*.9)<4)
    assert.ok(Math.abs(depth(z-1e-6)-depth(z+1e-6))<1e-7)
    assert.equal(depth(z,{h:200}),depth(z,{h:800}))
    assert.ok(depth(10,{refH:4320})>depth(10))
  }
})
test('Cantor slab rejection matches unrestricted tracing in gaps and at grazing angles',()=>{
  const reference=vm.runInNewContext(source('render').replace('const dust=studio','const dust=false')+
    '\nrenderer',{studioRenderer:renderer.studioRenderer})
  for(const refH of [32,720,2048]){
    const s={...cameraFrame(scene(17,0),home(17)),studio:true,refH}
    const fast=renderer(s),plain=reference(s)
    const gap=(1-2/2.72)/1.17
    for(const x of [0,gap-.001,gap,gap+.001,.46,.8547,.86]){
      for(const y of [0,gap,.75,.86])for(const a of [0,.03,-.12]){
        const o=[x,y,2],v=[Math.sin(a),0,-Math.cos(a)]
        assert.deepEqual(Array.from(fast.trace(v,false,o)||[]),Array.from(plain.trace(v,false,o)||[]))
      }
    }
  }
})
test('Adaptive sampling holds noisy boundaries, reflections and shadows longer',()=>{
  const check=(depths,mean,extra)=>{
    const a=accumulation({studio:true,w:2,samples:32,adaptive:true,properties:[0,0,0,0],threshold:.02,...extra},2)
    const guide=Float32Array.of(0,1,0,depths[0],0,1,0,depths[1])
    for(let i=0;i<8;i++){
      const value=mean+(i%2?1:-1)*.02*(.12+mean)*2.3
      a.add(Float32Array.of(value,mean,mean,1,value,mean,mean,1),0,i,guide)
      a.check(i+1)
    }
    return a.remaining
  }
  assert.equal(check([1,1],.8,{}),0)
  assert.equal(check([1,2],.8,{}),2)
  assert.equal(check([1,1],.8,{reflection:1}),2)
  assert.equal(check([-1,-1],.2,{areaShadows:true}),2)
})
test('Dashboard compares matching devices and flags slower or changed renders',()=>{
  const base={protocol:1,label:'CPU · 4 workers',fresh:100,first:100,heap:100,still:100,rgb:[30,60,90]}
  const run={...base,fresh:94,first:105,heap:106,still:80,rgb:[32,61,92]}
  assert.equal(compareRun(base,{...run,label:'WebGPU'}).length,0)
  assert.equal(compareRun(base,{...run,protocol:2}).length,0)
  assert.deepEqual(Array.from(compareRun(base,run).filter(r=>r.alert),r=>r.name),
    ['Fresh FPS','JS heap','Mean RGB change'])
})
