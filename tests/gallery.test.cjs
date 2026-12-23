const {test}=require('node:test')
const assert=require('node:assert/strict')
const {shapes,julias}=require('../catalog.js')
const {generatedShape}=require('../gallery.js')
const renderer=require('../render.js')

function pose(kind,variant,form){
  const {yaw:y,pitch:p,width}=shapes[kind],{sin,cos}=Math
  const forward=[-sin(y)*cos(p),-sin(p),-cos(y)*cos(p)]
  return {kind,variant,form,studio:false,iterations:14,twist:0,power:8,light:1,
    material:'classic',palette:[[17,96,114],[100,223,204],[255,181,121]],julia:julias[variant],
    forward,eye:forward.map(v=>-3.85*v),right:[cos(y),0,-sin(y)],
    up:[-sin(y)*sin(p),cos(p),-cos(y)*sin(p)],distance:3.85,scale:Math.max(.87,width),w:40,h:32}
}

function depth(scene){
  const data=new Float32Array(scene.w*scene.h)
  renderer(scene).tile(0,scene.h,data)
  assert.ok(data.every(Number.isFinite))
  assert.ok(data.filter(x=>x>0).length>12,'empty surface '+scene.variant)
  assert.ok(data.some(x=>x===0))
  return data
}

for(const [i,shape] of shapes.entries()){
  test(shape.name+' has five distinct variations and an adjustable field',()=>{
    assert.equal(new Set(shape.variants).size,5)
    const maps=[]
    for(const j of shape.variants.keys()){
      const map=depth(pose(i,j,0))
      for(const previous of maps)assert.ok(map.some((x,n)=>Math.abs(x-previous[n])>.001),'duplicate variation '+j)
      maps.push(map)
    }
    const changed=depth(pose(i,0,.67))
    assert.ok(changed.some((x,n)=>Math.abs(x-maps[0][n])>.001))
  })
}

test('Seeds repeat geometry within the UI ranges',()=>{
  assert.equal(shapes.length,19)
  const kinds=new Set()
  for(let i=0;i<1000;i++){
    const seed=Math.imul(0x9e3779b1,i)>>>0
    const s=generatedShape(seed,shapes)
    kinds.add(s.kind)
    assert.deepEqual(s,generatedShape(seed,shapes))
    assert.ok(shapes[s.kind].variants[s.variant])
    assert.ok(Math.abs(s.form)<=100&&Math.abs(s.twist)<=120)
    assert.ok(s.iterations>=3&&s.iterations<=30&&s.power>=2&&s.power<=16)
  }
  assert.equal(kinds.size,shapes.length)
})

test('Scene IDs and seed draws survive gallery retirement without aliasing',()=>{
  assert.deepEqual(shapes.map(shape=>shape.id),[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,16,20,21,23])
  for(let seed=0;seed<500;seed++){
    const first=(Math.imul(1664525,Math.imul(seed,0x9e3779b1))+1013904223)>>>0
    const id=Math.floor(first*25/4294967296)
    const actual=generatedShape(seed,shapes)
    if(shapes.some(s=>s.id===id))assert.equal(shapes[actual.kind].id,id)
  }
})
