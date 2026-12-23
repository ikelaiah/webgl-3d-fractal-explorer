const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const renderer=require('../render.js')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const {cameraPose,cameraFrame,validateCameraPath,calibratedPixels,webmMux,studioProgram,shapeShader}=
  vm.runInNewContext(['camera','cadence','video','photography','gpu'].map(source).join('\n')+
    '\n;({cameraPose,cameraFrame,validateCameraPath,calibratedPixels,webmMux,studioProgram,shapeShader})',
    {Blob,materials:renderer.materials})
const a={center:[0,0,0],distance:4,zoom:1,pitch:.3,yaw:3.1,focus:.8,focal:32,aperture:2.8}
const b={center:[.3,.1,.2],distance:1,zoom:4,pitch:.5,yaw:-3.1,focus:1,focal:64,aperture:5.6}
test('Camera path takes the short arc and preserves endpoints, radius and bounds',()=>{
  const keys=[a,b]
  validateCameraPath(keys)
  for(const mode of ['Smooth','Linear']){
    assert.equal(cameraPose(keys,0,mode),a)
    assert.equal(cameraPose(keys,1,mode),b)
    const mid=cameraPose(keys,.5,mode)
    assert.ok(Math.abs(mid.yaw-Math.PI)<1e-6)
    assert.equal(mid.distance,2)
    for(let i=0;i<100;i++){
      const p=cameraPose([a,b,a],i/100,mode)
      assert.ok(p.zoom>=1&&p.zoom<=4)
      assert.ok(p.pitch>=.3&&p.pitch<=.5)
    }
  }
  for(const bad of [{zoom:0},{distance:Infinity},{center:[0,0,NaN]},{aperture:-1},{focal:201}])
    assert.throws(()=>validateCameraPath([a,{...b,...bad}]),/Invalid camera/)
  assert.throws(()=>validateCameraPath(Array(65).fill(a)))
})
test('Export rebuilds an orthonormal camera and retains the selected sample budget',()=>{
  const s={kind:0,scale:1.12,focal:32,lift:.078,height:1.5,aperture:2.8,metered:true,
    exposure:0,magnification:1,iterations:14,samples:64}
  const p=cameraFrame(s,b)
  const dot=(x,y)=>x.reduce((v,t,i)=>v+t*y[i],0)
  assert.ok(Math.abs(dot(p.forward,p.up))<1e-12)
  assert.ok(Math.abs(dot(p.forward,p.right))<1e-12)
  assert.equal(p.scale,.56)
  assert.equal(p.iterations,18)
  assert.equal(p.exposure,-2)
  assert.equal(p.samples,64)
  p.eye.forEach((x,i)=>assert.ok(Math.abs(x+p.distance*p.forward[i]-b.center[i])<1e-9))
})
test('GPU preview control has a dead band and bounded growth and contraction',()=>{
  assert.equal(calibratedPixels(100000,27,'Balanced',60),100000)
  assert.equal(calibratedPixels(100000,100,'Balanced',60),65000)
  assert.equal(calibratedPixels(100000,1,'Performance',90),148000)
  assert.equal(calibratedPixels(350000,2,'Battery saver',30),160000)
  assert.equal(calibratedPixels(4096,500,'Quality',60),4096)
})
test('GPU budgets are learned per program, reject a timing outlier and survive a new session',()=>{
  let saved
  const fields={calibrate:{checked:true},calibrationInfo:{},resetCalibration:{}}
  const context={document:{hidden:false},$:id=>fields[id.slice(1)],request(){},setTimeout:fn=>fn(),clearTimeout(){},
    localStorage:{getItem:()=>saved,setItem:(k,data)=>saved=data}}
  const create=vm.runInNewContext(source('cadence')+'\nnavigationTuner',context)
  const t=create(),s={kind:1,variant:1,photoGL:'glass'}
  t.seed(s,'Balanced',10000)
  let count=10000
  for(const ms of [15,16,14,150,14])count=t.measure(s,'Balanced',count,10000,ms,ms,60)
  assert.ok(count>10000)
  const next=create()
  assert.equal(next.seed(s,'Balanced',10000),count)
  assert.equal(next.seed({...s,photoGL:true},'Balanced',10000),10000)
  fields.calibrate.checked=false
  assert.equal(next.measure(s,'Balanced',count,10000,30,30),null)
})
test('Only optical programs compile the glass interface and ordinary scenes keep the lean shader',()=>{
  const s={floorMaterial:'Seamless',pedestal:'None',aoRadius:1,reflectPower:1}
  assert.equal(studioProgram(s,'classic',renderer.surfaceDefaults.classic),false)
  assert.equal(studioProgram({...s,pedestal:'Brass'},'classic',renderer.surfaceDefaults.classic),true)
  assert.equal(studioProgram(s,'crystal',renderer.surfaceDefaults.crystal),'glass')
  const lean=shapeShader(0,true)
  assert.ok(!lean.includes('receiverColor')&&!lean.includes('glassLight'))
  const photo=shapeShader(0,true,0,true,true)
  assert.ok(photo.includes('receiverColor')&&!photo.includes('glassLight'))
  assert.ok(shapeShader(0,true,0,true,'glass').includes('glassLight'))
})
test('Diffusion and rough reflection respond to controls without changing primary coverage',()=>{
  const s={kind:0,studio:true,w:40,h:40,refH:40,scale:1.12,power:8,iterations:14,twist:0,variant:0,
    material:'bone',distance:3.85,eye:[0,0,3.85],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],
    palette:Array(3).fill([255,255,255]),samples:16,bounces:2,pass:5}
  const depth=new Float32Array(1600),base=renderer(s).linearTile(0,s.h,depth)
  for(const settings of [{diffusion:.22},{traced:true}]){
    const guide=new Float32Array(1600)
    const next=renderer({...s,...settings}).linearTile(0,s.h,guide)
    assert.ok(next.every(Number.isFinite))
    assert.deepEqual(guide,depth)
    assert.notDeepEqual(next,base)
  }
})
test('WebM writes an EBML header, track, keyframe clusters and seek cues',async()=>{
  const mux=webmMux(1280,720,24,'V_VP9')
  assert.throws(()=>mux.add(0,false,new Uint8Array(2)))
  for(let i=0;i<60;i++)mux.add(i*1e6/24,i%48===0,new Uint8Array(200))
  assert.equal(mux.count,60)
  const blob=mux.blob(),bytes=Buffer.from(await blob.arrayBuffer())
  assert.equal(blob.type,'video/webm')
  assert.equal(bytes.readUInt32BE(),0x1a45dfa3)
  assert.ok(bytes[4]&128)
  assert.equal(bytes.readUInt32BE(5+(bytes[4]&127)),0x18538067)
  assert.ok(bytes.includes('V_VP9')&&bytes.includes(Buffer.from('1c53bb6b','hex')))
})
