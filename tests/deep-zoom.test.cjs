const {test}=require('node:test')
const assert=require('node:assert/strict')
const render=require('../render.js')
const {shapes}=require('../catalog.js')

const zooms=[10,100,1000,10000]
const detail=z=>({magnification:z,iterations:14+Math.floor(Math.log2(z))})
const defaults={variant:0,form:0,power:8,twist:0,material:'classic',light:1,
  palette:Array(3).fill([255,255,255]),scale:1,w:41,h:41,refH:41}

function corner(kind,anchor,z){
  const forward=anchor.map(v=>-v/Math.hypot(...anchor))
  const [x,y,t]=forward,n=Math.hypot(x,t)
  const right=[-t/n,0,x/n],up=[-x*y/n,n,-t*y/n]
  const distance=2/z,eye=anchor.map((v,i)=>v-distance*forward[i])
  return {...defaults,...detail(z),kind,forward,right,up,distance,eye}
}

function depths(s){
  const data=new Float32Array(s.w*s.h)
  render(s).tile(0,s.h,data)
  assert.ok(data.every(Number.isFinite))
  return data
}

// Each corner is a fixed point of the family's first similarity transform.
// Taking one more step toward it should reproduce the same relief, scaled
// by k. Comparing to a coarser field at the SAME pose also rules out a
// smooth plane, which would otherwise pass the self-similarity check.
for(const [kind,k,vertex,unit] of [
  [11,3.12,[1,1,1],1.29],
  [15,2.63,[1,(1+Math.sqrt(5))/2,0],1.57],
  [17,2.72,[1,1,1],1.17]
]){
  const anchor=vertex.map(v=>v/unit)
  for(const z of zooms)test(shapes[kind].name+' repeats relief and adds detail at '+z+'×',()=>{
    const scene=corner(kind,anchor,z),fine=depths(scene)
    const coarse=depths({...scene,...detail(z/10)})
    const next=depths(corner(kind,anchor,z*k))
    let changed=0,hits=0,repeated=0
    for(let i=0;i<fine.length;i++){
      const d=fine[i]/scene.distance
      if(d<=0||d>=3)continue
      if(Math.abs(d-coarse[i]/scene.distance)>.01)changed++
      if(d>=1.3)continue
      hits++
      if(Math.abs(d-k*next[i]/scene.distance)<.002)repeated++
    }
    assert.ok(changed>100,'no new surface detail at this zoom')
    assert.ok(hits>100&&repeated>.95*hits,'missing self-similar corner')
  })
}

// Independent reference using Descartes reflections on curvature and
// curvature-weighted centres. Cycling the four inner spheres keeps each
// descendant tangent to the unit enclosing sphere at a known location.
function tangentSphere(step){
  const q=Math.SQRT1_2,b=1+Math.sqrt(1.5)
  const spheres=[[-1,0,0,0],[b,q,q,q],[b,q,-q,-q],[b,-q,q,-q],[b,-q,-q,q]]
  for(let i=0;i<=step;i++){
    const j=1+i%4
    spheres[j]=spheres[j].map((v,k)=>spheres.reduce((sum,s)=>sum+s[k],-2*v))
  }
  const [bend,...p]=spheres[1+step%4]
  return {radius:1.35/bend,axis:p.map(v=>v/Math.hypot(...p))}
}

for(const [i,z] of zooms.entries())test('Gasket exposes new tangent spheres at '+z+'×',()=>{
  const {axis,radius}=tangentSphere(7+i*4)
  const distance=radius*.5,eye=axis.map(v=>v*(1.35+distance)),forward=axis.map(v=>-v)
  const scene={...defaults,...detail(z),kind:6,eye,forward,distance,up:[0,1,0],right:[1,0,0]}
  const depth=s=>{
    const p=render(s).pick(0,0)
    return p?1.35-Math.hypot(...p):Infinity
  }
  assert.ok(Math.abs(depth(scene))<radius*1e-5,'missing tangent tip')
  assert.ok(depth({...scene,...detail(z/10)})>radius*.1,'previous level already fills this gap')
  // Loose packing shrinks each sphere around its own centre by 28%.
  // A solid outer shell or a spurious ray hit cannot pass this test.
  assert.ok(Math.abs(depth({...scene,variant:3})/radius-.28)<1e-5)
})
