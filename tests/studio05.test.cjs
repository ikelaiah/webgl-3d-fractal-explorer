const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const render=require('../render.js')
const source=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')
const {gasketSpheres,shutterTime,previewTransform,profileSummary,emitterCard}=vm.runInNewContext(
  ['render','camera','presentation','benchmark','photography'].map(source).join('\n')+
  '\n;({gasketSpheres,shutterTime,previewTransform,profileSummary,emitterCard})')
const scene={studio:true,kind:1,variant:0,iterations:14,twist:0,w:36,h:32,refH:32,
  distance:3.85,scale:1.12,eye:[0,0,3.85],forward:[0,0,-1],up:[0,1,0],right:[1,0,0],
  material:'porcelain',palette:Array(3).fill([255,255,255]),samples:16,bounces:2,pass:5}
const frame=s=>render({...scene,...s}).linearTile(0,scene.h)
test('Profiler reports median and tail latency only for observed timings',()=>{
  const t=profileSummary({trace:[9,7,4,NaN,1,2],gpu:[null,undefined],present:[0]})
  assert.equal(t,'trace  4.0 / 9.0 ms  (5)\npresent  0.0 / 0.0 ms  (1)')
})
test('Gasket hierarchy conservatively encloses all 45 detail and variant combinations',()=>{
  for(let v=0;v<3;v++)for(let level=2;level<=30;level+=2){
    const plain=gasketSpheres(level,v)
    const {balls,bounds}=gasketSpheres(level,v,true)
    assert.equal(balls.length,plain.length)
    assert.ok(bounds.length<=64)
    const key=(a,i)=>a.subarray(i,i+4).join(',')
    const source=new Set()
    for(let i=0;i<plain.length;i+=4)source.add(key(plain,i))
    for(let i=0;i<balls.length;i+=4){
      assert.ok(source.delete(key(balls,i)))
      const j=4*Math.floor(i/32)
      const d=Math.hypot(...[0,1,2].map(k=>balls[i+k]-bounds[j+k]))
      assert.ok(d+balls[i+3]<=bounds[j+3])
    }
    assert.equal(source.size,0)
  }
})
test('Menger root and tunnel rejection preserves grazing and near-surface hits',()=>{
  const plain=vm.runInNewContext(source('render').replace('const sponge=studio','const sponge=false')+
    '\nrenderer',{studioRenderer:render.studioRenderer})
  for(const refH of [24,512,2160]){
    const s={...scene,refH},fast=render(s),reference=plain(s)
    for(const x of [-.751,-.25,-.249,0,.249,.25,.251,.5,.749,.751]){
      for(const y of [0,.249,.251,.52,.751])for(const z of [.63,1,3.85]){
        const o=[x,y,z],d=[0,0,-1]
        assert.deepEqual(Array.from(fast.trace(d,false,o)||[]),Array.from(reference.trace(d,false,o)||[]))
      }
    }
  }
})
test('Global illumination carries surface color to diffuse receivers and is deterministic in bands',()=>{
  const s={...scene,transport:'Global illumination'}
  const a=frame({...s,transport:'Physical'}),b=frame(s),guide=new Float32Array(b.length)
  render(s).linearTile(0,s.h,null,guide)
  assert.ok(b.every(Number.isFinite))
  assert.ok(b.some((v,i)=>v>a[i]&&guide[i-i%4+3]<0))
  assert.deepEqual(b.subarray(7*s.w*4,16*s.w*4),render(s).linearTile(7,16))
  assert.deepEqual(frame({...s,preview:true}),frame({preview:true}))
})
test('Sampled area light, lens distortion and anamorphic aperture affect independent parts of the image',()=>{
  const cards=[[-2,3,2],[3,3,0],[0,3,-3]].map(p=>emitterCard(1,p,2,1,0,50,2))
  const a=frame({cards}),b=frame({cards,areaShadows:true})
  assert.ok(b.every(Number.isFinite));assert.notDeepEqual(a,b)
  assert.notDeepEqual(frame({distortion:.3}),frame({}))
  const lens={dof:true,focal:80,aperture:1.4,focus:.5}
  assert.notDeepEqual(frame(lens),frame({...lens,squeeze:2}))
  assert.deepEqual(frame({squeeze:2}),frame({}))
  const s={...scene,distortion:.2}
  assert.equal(previewTransform(s,{...s,eye:[.01,0,3.85]})[18],0)
})
test('Spectral dispersion splits glass paths and deposits a high resolution photon map',()=>{
  const s={...scene,kind:6,material:'crystal',dispersion:.95,absorption:1,spectral:true}
  const glass=frame(s)
  assert.ok(glass.every(Number.isFinite));assert.notDeepEqual(glass,frame({...s,spectral:false}))
  const r=render(s),map=r.photons(0,256)
  assert.equal(map.length,256*256*3)
  assert.ok(map.some(x=>x>0)&&map.every(Number.isFinite))
  assert.notDeepEqual(frame({...s,caustics:2,photons:map}),glass)
})
test('Exposure samples cover each shutter stratum once and stay inside the camera path',()=>{
  for(const n of [2,3,8,17])for(const i of [0,5,11]){
    const times=Array.from({length:n},(_,pass)=>shutterTime(i,12,pass,n,180))
    assert.equal(new Set(times).size,n)
    assert.ok(times.every(t=>t>=0&&t<=1&&Math.abs(t-i/11)<.25/12))
    assert.equal(shutterTime(i,12,0,n,0),i/11)
    assert.equal(shutterTime(i,12,0,1,180),i/11)
  }
})
