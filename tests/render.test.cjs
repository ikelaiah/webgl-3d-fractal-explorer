const test = require('node:test')
const assert = require('node:assert/strict')
const renderer = require('../render.js')

const additions=[
  ['Kleinian groups',.43,.36],
  ['Jerusalem cube',.48,.42],
  ['Menger snowflake',.36,.28],
  ['Dodecahedral fractal',.28,.34],
  ['Quaternion Mandelbrot',.48,.29],
  ['3D Koch snowflake',.43,.36],
  ['Amazing Surf',.43,.36]
]

function camera(kind, studio) {
  const [,yaw,pitch]=additions[kind-8]??(kind===7?['Mandelbox',.53,.52]:['',.386,.23])
  const {sin, cos} = Math
  const forward = [-sin(yaw)*cos(pitch), -sin(pitch), -cos(yaw)*cos(pitch)]
  return {
    kind, studio, variant: 0, power: 8, iterations: 14, twist: 0, light: 1,
    julia: [-.2, .7, 0, 0], palette: [[17,96,114], [100,223,204], [255,181,121]],
    w: 81, h: 81, refH: 81, distance: 3.85, scale: studio ? 1.12 : .87,
    lift: studio ? .078 : 0, forward, eye: forward.map(v => -3.85*v),
    right: [cos(yaw),0,-sin(yaw)],
    up: [-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)]
  }
}

for (const studio of [false,true]) {
  const mode = studio ? 'Studio' : 'Normal'
  test(mode + ' uses identical shading on matched moving and stationary rays', () => {
    for (let kind=0; kind<8+additions.length; kind++) {
      const s = camera(kind, studio)
      const full = renderer(s).tile(0,81)
      const preview = renderer({...s,w:27,h:27,preview:true}).tile(0,27)
      let largestError=0
      for (let y=0; y<27; y++) for (let x=0; x<27; x++) {
        const i=4*((3*y+1)*81+3*x+1)
        for (let c=0; c<3; c++) {
          largestError=Math.max(largestError, Math.abs(full[i+c]-preview[4*(y*27+x)+c]))
        }
      }
      assert.ok(largestError<=1, 'shape '+kind+' changed by '+largestError+' levels')
    }
  })
}

test('Studio stores separate depths for the floating object and the shaded floor', () => {
  const s=camera(0,true)
  const depth=new Float32Array(81*81)
  const pixels=renderer(s).tile(0,81,depth)
  assert.ok(depth[40*81+40]>0)
  const shade=67*81+40
  const lit=67*81+12
  assert.ok(depth[shade]<0 && depth[lit]<0)
  assert.ok(pixels[4*shade]+15<pixels[4*lit])
})

const zoomCases=[[0,0],[7,0],[7,1],[7,2],...additions.map((_,i)=>[8+i,0])]
for(const [kind,variant] of zoomCases){
  const shape=kind===0?'Mandelbulb':kind===7?'Mandelbox variation '+variant:additions[kind-8][0]
  test(shape+' surface picking through 32,768×', () => {
    const s={...camera(kind,false),variant}
    for(let i=0;i<=15;i++){
      s.iterations=14+(kind===0?2:1)*i
      const point=renderer(s).pick(0,0)
      assert.ok(point?.every(Number.isFinite))
      s.distance=Math.hypot(...point.map((x,j)=>x-s.eye[j]))/2
      assert.ok(s.distance>0)
      s.eye=point.map((x,j)=>x-s.forward[j]*s.distance)
    }
    assert.ok(s.distance<.0001)
  })
}

test('Gasket picks the tangent tips of the seed spheres and their descendants', () => {
  const s=camera(6,true)
  function hitRadius(direction,iterations){
    s.forward=direction.map(v=>-v/Math.hypot(...direction))
    s.eye=s.forward.map(v=>-s.distance*v)
    const hit=renderer({...s,iterations}).pick(0,0)
    return hit ? Math.hypot(...hit) : 0
  }
  for(const dir of [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1],[-1,-1,-1],[5,1,-1]]){
    assert.ok(Math.abs(hitRadius(dir,14)-1.35)<1e-6)
  }
  assert.ok(hitRadius([5,1,-1],3)<1.3)
})

test('Gasket shading respects the packing symmetry when X and Z are exchanged', () => {
  const s=camera(6,false)
  s.palette=Array(3).fill([175,175,175])
  const original=renderer(s).tile(0,s.h)
  for(const key of ['eye','forward','up','right'])s[key].reverse()
  const mirrored=renderer(s).tile(0,s.h)
  assert.ok(original.every((v,i)=>Math.abs(v-mirrored[i])<=1))
})

test('Porcelain gasket variations produce distinct Studio images and cast shadows', () => {
  const s={...camera(6,true),porcelain:true,palette:[[238,242,247],[255,253,250],[255,253,249]]}
  const images=[0,1,2].map(variant=>renderer({...s,variant}).tile(0,s.h))
  for(let i=0;i<3;i++){
    const other=images[(i+1)%3]
    assert.ok(images[i].some((v,j)=>Math.abs(v-other[j])>50))
  }
  const pixels=images[0]
  assert.ok(pixels[4*(67*81+40)]+15<pixels[4*(67*81+12)])
  assert.ok(pixels.some((v,i)=>i%4===0 && v>230 && Math.abs(v-pixels[i+2])<6))
})

test('Mandelbox variations have distinct surfaces and take the porcelain preset', () => {
  const s=camera(7,true)
  const depths=[0,1,2].map(variant=>{
    const depth=new Float32Array(s.w*s.h)
    renderer({...s,variant}).tile(0,s.h,depth)
    return depth
  })
  for(let i=0;i<3;i++){
    assert.ok(depths[i][40*81+40]>0)
    assert.ok(depths[i].some((v,j)=>v>0 && Math.abs(v-depths[(i+1)%3][j])>.1))
  }
  const pixels=renderer({...s,porcelain:true,palette:[[238,242,247],[255,253,250],[255,253,249]]}).tile(0,s.h)
  const lit=67*81+12,shade=67*81+40
  assert.ok(depths[0][shade]<0 && depths[0][lit]<0)
  assert.ok(pixels[4*shade]+15<pixels[4*lit])
  assert.ok(depths[0].some((v,j)=>v>0 && pixels[4*j]>215 && Math.abs(pixels[4*j]-pixels[4*j+2])<6))
})

test('Studio key and fill independently illuminate the object and floor', () => {
  const s=camera(6,true)
  const depth=new Float32Array(s.w*s.h)
  const defaults=renderer(s).tile(0,s.h,depth)
  const draw=(keyLight,fillLight)=>renderer({...s,keyLight,fillLight,light:.1}).tile(0,s.h)
  assert.deepEqual(draw(35,20),defaults)
  const off=draw(0,0),key=draw(35,0),fill=draw(0,20)
  for(const side of [1,-1]){
    for(const [one,other] of [[key,fill],[fill,key]]){
      assert.ok(depth.some((d,i)=>d*side>0 && one[4*i]>off[4*i]+10 && defaults[4*i]>other[4*i]+5))
    }
  }
  assert.notDeepEqual(draw(35,0),draw(0,35))
})

test('Normal lighting is independent of Studio settings', () => {
  const s=camera(6,false)
  const original=renderer(s).tile(0,s.h)
  assert.deepEqual(renderer({...s,keyLight:0,fillLight:70,rimLight:0,softness:1,occlusion:0,reflection:1,exposure:1,contrast:.5}).tile(0,s.h),original)
  assert.notDeepEqual(renderer({...s,light:.1}).tile(0,s.h),original)
})

additions.forEach(([name],i)=>{
  test(name+' silhouettes and porcelain shading in Studio',()=>{
    const s={...camera(i+8,true),w:55,h:55,refH:55}
    const depths=[]
    for(let variant=0;variant<3;variant++){
      const depth=new Float32Array(s.w*s.h)
      const scene={...s,variant}
      const colored=renderer(scene).tile(0,s.h,depth)
      const porcelain=renderer({...scene,porcelain:true,palette:[[238,242,247],[255,253,250],[255,253,249]]}).tile(0,s.h)
      assert.ok(depth.every(Number.isFinite))
      assert.ok(depth.filter(d=>d>0).length>50,'missing surface for variation '+variant)
      assert.ok(depth.filter(d=>d<0).length>100,'missing backdrop for variation '+variant)
      assert.ok(depth.some((d,j)=>d>0 && Math.abs(colored[4*j]-porcelain[4*j])>20))
      for(const other of depths){
        assert.ok(depth.some((d,j)=>d>0 && Math.abs(d-other[j])>.05),'duplicate geometry')
      }
      depths.push(depth)
    }
  })
})

const finishes=['classic','porcelain','chrome','gold','obsidian','glass','jade','pearl','black','satin','neon','copper']
const neutral=Array(3).fill([255,255,255])
function renderSample(scene){
  const s={...scene,w:43,h:43,refH:43}
  const depth=new Float32Array(s.w*s.h)
  const pixels=renderer(s).tile(0,s.h,depth)
  return {pixels,depth}
}
for(const studio of [false,true]){
  test((studio?'Studio':'Normal')+' accepts independent palette tints on every finish',()=>{
    const s=camera(6,studio)
    const images=[]
    const {depth}=renderSample(s)
    for(const material of finishes){
      const tinted=renderSample({...s,material})
      const plain=renderSample({...s,material,palette:neutral})
      assert.deepEqual(tinted.depth,depth)
      assert.deepEqual(plain.depth,depth)
      const differs=other=>depth.some((d,i)=>d>0 && Math.abs(plain.pixels[4*i]-other[4*i])>3)
      assert.ok(differs(tinted.pixels),material+' did not respond to the palette')
      assert.ok(images.every(differs),material+' duplicates another finish')
      images.push(plain.pixels)
    }
  })
}

test('Each Studio light responds independently to its color and position',()=>{
  const s={...camera(6,true),keyLight:0,fillLight:0,rimLight:0}
  const off=renderSample(s)
  for(const source of ['key','fill','rim']){
    const red={...s,[source+'Light']:70,[source+'Color']:[1,0,0]}
    const {pixels,depth}=renderSample(red)
    const moved=renderSample({...red,[source+'Position']:[-3,1,2]})
    assert.ok(pixels.every((v,i)=>i%4===0 || v===off.pixels[i]),source+' changed another channel')
    for(const side of [1,-1]){
      assert.ok(depth.some((d,i)=>d*side>0 && pixels[4*i]>off.pixels[4*i]+5))
      assert.ok(depth.some((d,i)=>d*side>0 && Math.abs(pixels[4*i]-moved.pixels[4*i])>5))
    }
  }
})

test('Floating height moves the floor, and reflection changes only its shading',()=>{
  const s={...camera(7,true),height:1.5,reflection:0}
  const {pixels,depth}=renderSample(s)
  const higher=renderSample({...s,height:2.8})
  const mirror=renderSample({...s,reflection:1})
  assert.deepEqual(mirror.depth,depth)
  assert.ok(depth.some((d,i)=>d<0 && higher.depth[i]<d-.1))
  assert.ok(depth.every((d,i)=>d<0 || higher.depth[i]===d))
  assert.ok(pixels.every((v,i)=>depth[i>>2]<0 || v===mirror.pixels[i]))
  assert.ok(pixels.some((v,i)=>Math.abs(v-mirror.pixels[i])>10))
})

test('Studio backdrop, shadow and tone controls adjust shading without changing geometry',()=>{
  const s={...camera(0,true),material:'satin'}
  const {pixels,depth}=renderSample(s)
  for(const [key,value] of Object.entries({
    backgroundTop:[1,0,0],backgroundBottom:[0,1,0],softness:1,occlusion:0,exposure:-1,contrast:1.5
  })){
    const changed=renderSample({...s,[key]:value})
    assert.deepEqual(changed.depth,depth)
    assert.ok(pixels.some((v,i)=>Math.abs(v-changed.pixels[i])>5),key)
  }
})
