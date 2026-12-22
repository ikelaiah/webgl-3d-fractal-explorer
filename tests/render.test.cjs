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

const finishes=Object.keys(renderer.materials)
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

function studioSample(extra={}){
  return {...camera(6,true),w:35,h:31,refH:31,material:'marble',palette:neutral,...extra}
}

test('All 39 finishes have editable optical properties and finite HDR output',()=>{
  assert.equal(finishes.length,39)
  for(const material of finishes){
    const props=renderer.surfaceDefaults[material]
    assert.equal(props.length,9)
    assert.ok(props.every(Number.isFinite))
    const s=studioSample({material,samples:4,pass:2,level:2})
    const hdr=renderer(s).linearTile(0,s.h)
    assert.ok(hdr.every(v=>Number.isFinite(v)&&v>=0),material)
  }
})

test('Each surface slider affects the image without moving the surface',()=>{
  const properties=[.38,.3,.5,.21,1.5,.4,.2,.1,.24]
  const s=studioSample({properties})
  const base=renderSample(s)
  for(const [i,value] of [.84,.99,.01,.92,2.5,1,1,2,.93].entries()){
    const changed=properties.slice()
    changed[i]=value
    const other=renderSample({...s,properties:changed})
    assert.deepEqual(base.depth,other.depth)
    assert.ok(base.pixels.some((v,j)=>Math.abs(v-other.pixels[j])>=2),'property '+i)
  }
})

test('Nine environment maps, rotation, softbox width, floor finish and pedestal affect Studio',()=>{
  const s=studioSample({material:'platinum'})
  const base=renderSample(s)
  const images=Object.keys(renderer.studios).map(environment=>renderSample({...s,environment}).pixels)
  assert.equal(images.length,9)
  assert.equal(new Set(images.map(p=>Buffer.from(p).toString('base64'))).size,9)
  for(const setting of [{rotation:62},{envPower:0},{sizes:[0,0,0]},{floorMaterial:'Concrete'},{pedestal:'Brass',pedestalHeight:.6}]){
    const other=renderSample({...s,...setting})
    assert.ok(base.pixels.some((v,i)=>Math.abs(other.pixels[i]-v)>3))
    if(setting.pedestal)assert.ok(base.depth.some((d,i)=>d<0&&other.depth[i]!==d))
  }
})

test('Progressive samples are deterministic across tiles and differ between passes and bounce limits',()=>{
  const s=studioSample({material:'jade',level:2,pass:1,samples:8})
  const raw=renderer(s).linearTile(0,s.h)
  const combined=new Float32Array(raw.length)
  for(const [from,to] of [[17,s.h],[0,17]])combined.set(renderer(s).linearTile(from,to),from*s.w*4)
  assert.deepEqual(combined,raw)
  for(const changes of [{pass:2},{level:1},{level:3},{dof:true,aperture:1.4,focus:.5,focal:72}]){
    const other=renderer({...s,...changes}).linearTile(0,s.h)
    assert.ok(raw.some((v,i)=>Math.abs(v-other[i])>.01))
  }
})

test('Transparent multi-sample output retains coverage and excludes the pedestal and floor',()=>{
  const s=studioSample({transparent:true,pedestal:'Concrete',reflection:1,samples:4})
  const sum=new Float32Array(4*s.w*s.h)
  for(let pass=0;pass<s.samples;pass++){
    const tile=renderer({...s,pass}).linearTile(0,s.h)
    for(let i=0;i<sum.length;i++)sum[i]+=tile[i]
  }
  const rgba=renderer.develop(s,sum,s.samples)
  const alpha=rgba.filter((_,i)=>i%4===3)
  assert.equal(alpha[0],0)
  assert.ok(alpha.includes(255))
  assert.ok(alpha.some(a=>a>0&&a<255))
  assert.equal(alpha.at(-1),0)
  assert.equal(renderer({...s,studio:false}).tile(0,s.h)[3],0)
})

test('Orthographic rays stay parallel and surface picking matches the camera',()=>{
  const s=studioSample({sample:true,ortho:true})
  const p=renderer(s).pick(.17,0)
  assert.ok(p)
  const displacement=p.reduce((sum,v,i)=>sum+v*s.right[i],0)
  assert.ok(Math.abs(displacement-.17*s.distance)<1e-6)
  assert.equal(renderer(s).pick(.28,0),undefined)
  assert.ok(renderer({...s,ortho:false}).pick(.25,0))
  assert.notDeepEqual(renderSample(s).depth,renderSample({...s,ortho:false}).depth)
})

test('Bloom, filmic tone, white balance and vignette act after linear accumulation',()=>{
  const s=studioSample({material:'neon',palette:camera(6,true).palette})
  const raw=renderer(s).linearTile(0,s.h)
  const base=renderer.develop(s,raw)
  const doubled=raw.map(v=>2*v)
  assert.deepEqual(renderer.develop(s,doubled,2),base)
  for(const change of [{bloom:.6},{filmic:false},{temperature:2900},{vignette:.8}]){
    const other=renderer.develop({...s,...change},raw)
    assert.ok(base.some((v,i)=>Math.abs(other[i]-v)>4))
  }
})

test('A padded bloom band produces the same pixels as a full render',()=>{
  const s=studioSample({w:42,h:90,refH:90,bloom:.5,vignette:.4})
  const full=renderer(s).linearTile(0,s.h)
  const expected=renderer.develop(s,full)
  const offset=4*s.w
  const actual=renderer.develop({...s,bandStart:28},full.slice(28*offset,68*offset))
  assert.deepEqual(actual.slice(4*offset,36*offset),expected.slice(32*offset,64*offset))
})

const photoTools=require('node:vm').runInNewContext(
  require('node:fs').readFileSync(require.resolve('../photography.js'),'utf8')+
  '\n;({photographs,emitterCard,kelvin,supportHeight})',{renderer})

test('Ten photographic recipes use real finishes, rooms and camera settings',()=>{
  const recipes=Object.values(photoTools.photographs)
  assert.equal(recipes.length,10)
  for(const [id,,env,,mm] of recipes){
    assert.ok(renderer.materials[id]&&renderer.studios[env])
    assert.ok(mm>=24&&mm<=200)
  }
  const warm=photoTools.kelvin(3000),cold=photoTools.kelvin(9000)
  assert.ok(warm[0]>warm[2]&&cold[0]<cold[2])
})

test('Shaped emitters retain orientation and change the sampled illumination',()=>{
  const scene={...camera(0,true),w:28,h:28,refH:28,samples:16,pass:2}
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
  const renders=[]
  for(let type=0;type<6;type++){
    const cards=[[-2.3,3.6,2.85],[3.65,3.5,-.35],[.4,2.6,-3.5]].map(src=>
      photoTools.emitterCard(type,src,1.4,2,53,18,2))
    const {axis,u,v}=cards[0]
    assert.ok(Math.abs(dot(axis,u))+Math.abs(dot(axis,v))+Math.abs(dot(u,v))<1e-9)
    const img=renderer({...scene,cards}).linearTile(0,28)
    assert.ok(img.every(Number.isFinite))
    for(const previous of renders)assert.notDeepEqual(img,previous)
    renders.push(img)
  }
})

test('Support probes find the bottom and rear of the shape and physical transport is tile-stable',()=>{
  const s={...camera(0,true),w:32,h:32,refH:32,samples:16,pass:5,bounces:4,
    transport:'Physical',floorRough:.4,reflection:.25,material:'gold',dof:true,blades:7}
  for(const wall of [true,false]){
    s.placement=wall?'Wall mounted':'Grounded'
    s.contactY=photoTools.supportHeight(s,wall)
    assert.ok(s.contactY<-.8&&s.contactY>-1.5)
    const r=renderer(s),frame=r.linearTile(0,32)
    assert.ok(frame.every(Number.isFinite))
    assert.deepEqual(frame,Float32Array.from([...r.linearTile(0,13),...r.linearTile(13,32)]))
    assert.notDeepEqual(frame,renderer({...s,transport:'Classic'}).linearTile(0,32))
  }
})

test('AgX, sensor grain and lateral color are deterministic across overlapping export bands',()=>{
  const s={...camera(1,true),agx:true,grain:.4,fringe:1}
  const input=renderer(s).linearTile(0,s.h),develop=renderer.develop
  const full=develop(s,input,1,16),stride=s.w*4
  const band=develop({...s,bandStart:12},input.slice(12*stride,44*stride),1,16)
  assert.deepEqual(full.slice(14*stride,42*stride),band.slice(2*stride,30*stride))
  for(const key of ['agx','grain','fringe'])assert.notDeepEqual(full,develop({...s,[key]:0},input,1,16))
})
