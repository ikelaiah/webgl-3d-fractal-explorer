// Shared by the worker renderer, the material swatches and WebGL. Tints are
// reflectances in linear RGB. Lobe width and strength control the highlights.
const materials={
  classic:   {name:'Classic',           tint:[1,1,1],       diffuse:1,   gloss:42,  shine:.36, mirror:0,   edge:.14},
  porcelain: {name:'White porcelain',   tint:[1,.986,.96],  diffuse:1.38,gloss:120, shine:1.65,mirror:.035,edge:.14},
  chrome:    {name:'Polished chrome',   tint:[.9,.94,1],    diffuse:.035,gloss:260, shine:3.4, mirror:1,   edge:.08,metal:true},
  gold:      {name:'Brushed gold',      tint:[1,.55,.12],   diffuse:.35, gloss:85,  shine:2.2, mirror:.7,  edge:.12,metal:true},
  obsidian:  {name:'Obsidian',          tint:[.026,.019,.05],diffuse:.65,gloss:195, shine:1.8, mirror:.065,edge:.68},
  glass:     {name:'Frosted glass',     tint:[.75,.92,1],   diffuse:.16, gloss:20,  shine:.38, mirror:.12, edge:.75},
  jade:      {name:'Jade',              tint:[.12,.76,.41], diffuse:.72, gloss:65,  shine:.52, mirror:.045,edge:.19},
  pearl:     {name:'Iridescent pearl',  tint:[1,.96,.98],   diffuse:1.06,gloss:108, shine:1.25,mirror:.15, edge:.32},
  black:     {name:'Black porcelain',   tint:[.013,.017,.021],diffuse:.8,gloss:115, shine:1.95,mirror:.026,edge:.3},
  satin:     {name:'Satin ceramic',     tint:[.98,.96,.92], diffuse:1.1, gloss:11,  shine:.18, mirror:0,   edge:.07},
  neon:      {name:'Neon emissive',     tint:[1,1,1],       diffuse:.1,  gloss:60,  shine:.12, mirror:0,   edge:0},
  copper:    {name:'Copper',            tint:[1,.32,.15],   diffuse:.31, gloss:128, shine:2.6, mirror:.78, edge:.09,metal:true},
  marble:    {name:'Carrara marble',    tint:[.94,.935,.91],diffuse:1.1,gloss:80, shine:.6, mirror:.04,edge:.12},
  stone:     {name:'Travertine',        tint:[.78,.57,.36],diffuse:1.1,gloss:12,shine:.12,mirror:0,edge:.06},
  aluminium: {name:'Brushed aluminium', tint:[.8,.85,.9],diffuse:.32,gloss:75,shine:1.7,mirror:.66,edge:.1,metal:true},
  titanium:  {name:'Titanium',          tint:[.36,.42,.51],diffuse:.38,gloss:56,shine:1.4,mirror:.55,edge:.11,metal:true},
  rose:      {name:'Rose gold',         tint:[1,.49,.39],diffuse:.25,gloss:155,shine:2.5,mirror:.84,edge:.09,metal:true},
  platinum:  {name:'Platinum',          tint:[.88,.84,.77],diffuse:.16,gloss:170,shine:2.8,mirror:.92,edge:.1,metal:true},
  crystal:   {name:'Clear crystal',     tint:[.91,.98,1],diffuse:.13,gloss:240,shine:2.8,mirror:.35,edge:.8},
  smoke:     {name:'Smoked glass',      tint:[.2,.24,.31],diffuse:.19,gloss:180,shine:2.1,mirror:.19,edge:.52},
  amber:     {name:'Amber',             tint:[1,.33,.035],diffuse:.8,gloss:120,shine:1.55,mirror:.12,edge:.36},
  wax:       {name:'Translucent wax',   tint:[1,.74,.47],diffuse:1.2,gloss:22,shine:.28,mirror:.02,edge:.16},
  clay:      {name:'Terracotta',        tint:[.68,.18,.075],diffuse:1.1,gloss:9,shine:.1,mirror:0,edge:.05},
  velvet:    {name:'Velvet',            tint:[.26,.012,.039],diffuse:.86,gloss:9,shine:.15,mirror:0,edge:.66},
  carbon:    {name:'Carbon fibre',      tint:[.047,.058,.077],diffuse:.6,gloss:78,shine:.82,mirror:.2,edge:.24},
  holo:      {name:'Holographic metal', tint:[.89,.94,1],diffuse:.23,gloss:130,shine:2.3,mirror:.82,edge:.14,metal:true},
  concrete:  {name:'Matte concrete',    tint:[.46,.445,.43],diffuse:1,gloss:7,shine:.09,mirror:0,edge:.05},
  bone:      {name:'Bone china',tint:[1,.94,.81],diffuse:1.26,gloss:146,shine:1.7,mirror:.06,edge:.18},
  quartz:    {name:'Rose quartz',tint:[1,.47,.55],diffuse:.87,gloss:102,shine:1.31,mirror:.09,edge:.44},
  nero:      {name:'Black marble',tint:[.033,.034,.042],diffuse:1,gloss:140,shine:1.8,mirror:.13,edge:.21},
  silver:    {name:'Polished silver',tint:[.98,.97,.94],diffuse:.06,gloss:240,shine:3,mirror:.96,edge:.08,metal:true},
  brass:     {name:'Tarnished brass',tint:[.61,.39,.11],diffuse:.48,gloss:60,shine:1.37,mirror:.42,edge:.13,metal:true},
  anodised:  {name:'Anodised aluminium',tint:[.16,.41,.66],diffuse:.4,gloss:72,shine:1.56,mirror:.48,edge:.14,metal:true},
  opal:      {name:'Opal',tint:[.68,.92,.89],diffuse:1.08,gloss:105,shine:1.15,mirror:.14,edge:.37},
  acrylic:   {name:'Smoked acrylic',tint:[.19,.16,.15],diffuse:.26,gloss:144,shine:1.54,mirror:.16,edge:.44},
  sandstone: {name:'Sandstone',tint:[.88,.49,.23],diffuse:1.04,gloss:10,shine:.1,mirror:0,edge:.045},
  glaze:     {name:'Glazed terracotta',tint:[.66,.14,.046],diffuse:1,gloss:158,shine:1.66,mirror:.085,edge:.17},
  oxide:     {name:'Iridescent titanium',tint:[.82,.71,.94],diffuse:.24,gloss:114,shine:2.22,mirror:.76,edge:.21,metal:true},
  mercury:   {name:'Liquid mercury',tint:[.65,.69,.75],diffuse:.024,gloss:330,shine:3.52,mirror:1,edge:.12,metal:true}
}

// Roughness, metalness, specular level, transmission, IOR, texture, coat, emission, scattering.
const surfaceDefaults={
  classic:[.48,0,.38,0,1.5,0,0,0,0], porcelain:[.23,0,.52,0,1.53,.04,.56,0,.08],
  chrome:[.075,1,1,0,1.5,.015,.1,0,0], gold:[.29,.96,.94,0,1.5,.72,.08,0,0],
  obsidian:[.14,.12,.56,0,1.55,.12,.48,0,0], glass:[.48,0,.6,.81,1.46,.32,.04,0,.11],
  jade:[.32,0,.44,.09,1.61,.49,.24,0,.7], pearl:[.25,.22,.62,0,1.54,.06,.64,0,.15],
  black:[.22,0,.53,0,1.53,.03,.54,0,0], satin:[.58,0,.35,0,1.5,.1,.08,0,0],
  neon:[.31,0,.22,0,1.45,0,.06,2.4,0], copper:[.25,1,.95,0,1.5,.19,.22,0,0],
  marble:[.31,0,.48,0,1.52,.84,.27,0,.2], stone:[.76,0,.32,0,1.5,.88,.02,0,.035],
  aluminium:[.33,.96,.89,0,1.5,.91,.03,0,0], titanium:[.39,.95,.86,0,1.5,.36,.08,0,0],
  rose:[.18,.98,.99,0,1.5,.075,.19,0,0], platinum:[.145,1,.92,0,1.5,.07,.04,0,0],
  crystal:[.045,0,.63,.97,1.62,.005,.1,0,0], smoke:[.13,0,.63,.86,1.54,.025,.08,0,0],
  amber:[.19,0,.52,.62,1.56,.36,.22,0,.24], wax:[.53,0,.33,.12,1.43,.16,.03,0,.94],
  clay:[.83,0,.28,0,1.5,.52,0,0,.05], velvet:[.92,0,.18,0,1.4,.54,0,0,.1],
  carbon:[.29,.38,.45,0,1.5,.91,.6,0,0], holo:[.19,.97,.95,0,1.5,.3,.23,0,0],
  concrete:[.88,0,.25,0,1.5,.79,0,0,0],
  bone:[.16,0,.55,0,1.54,.08,.72,0,.29], quartz:[.28,0,.52,.35,1.55,.47,.18,0,.62],
  nero:[.16,0,.49,0,1.53,.93,.46,0,.02], silver:[.09,1,.98,0,1.5,.06,.05,0,0],
  brass:[.46,.83,.83,0,1.5,.9,0,0,0], anodised:[.36,.78,.85,0,1.5,.68,.21,0,0],
  opal:[.21,.09,.56,.12,1.45,.49,.44,0,.56], acrylic:[.19,0,.5,.72,1.49,.04,.07,0,0],
  sandstone:[.84,0,.27,0,1.54,.93,0,0,.07], glaze:[.19,0,.52,0,1.55,.39,.82,0,.06],
  oxide:[.24,.94,.94,0,1.5,.24,.26,0,0], mercury:[.038,1,.99,0,1.5,0,0,0,0]
}

function appearance(s){
  const id=s.material??(s.porcelain?'porcelain':'classic')
  const finish=materials[id]
  const softness=s.studio?(s.softness??.4):.4
  const white=[1,1,1]
  const sources=[
    [...(s.keyPosition??[-2.3,3.6,2.85]),s.keyLight??35],
    [...(s.fillPosition??[3.65,3.5,-.35]),s.fillLight??20],
    [...(s.rimPosition??[.4,2.6,-3.5]),s.rimLight??14]
  ]
  return {finish,id,sources,colors:[s.keyColor??white,s.fillColor??white,s.rimColor??white],
    top:s.backgroundTop??[.34,.38,.45],bottom:s.backgroundBottom??[.72,.75,.8],
    // Taller plinths lower the floor once the top reaches the sculpture.
    floor:s.contactY??-Math.max(s.height??1.55,s.pedestal&&s.pedestal!=='None'?1.35+(s.pedestalHeight??.22):0),reflection:s.reflection??0,occlusion:s.studio?(s.occlusion??1):1,
    exposure:2**(s.exposure??0),contrast:s.contrast??1,
    sharpness:1/(.012+.22*softness)}
}

// A unit enclosing sphere and four equal tangent spheres form a 3D Descartes
// configuration. Store each as (signed curvature, curvature * center).
function gasketSpheres(iterations,variant,clustered=false){
  // Curvature 42 gives 124 distinct representatives, within the 128 WebGL slots.
  const maxBend=42
  if(!gasketSpheres.all){
    const b=1+Math.sqrt(1.5),k=Math.SQRT1_2
    const seeds=[[-1,0,0,0],[b,k,k,k],[b,k,-k,-k],[b,-k,k,-k],[b,-k,-k,k]]
    const unique=new Map()
    function record([bend,x,y,z]){
      // The tetrahedral symmetries permute axes and flip pairs of signs.
      // Store only the chamber x >= y >= |z| and fold queries into it.
      const [a,b,c]=[Math.abs(x),Math.abs(y),Math.abs(z)].sort((u,v)=>v-u)
      const ball=[a/bend,b/bend,(x*y*z<0?-c:c)/bend,1/bend]
      unique.set(ball.map(v=>Math.round(v*1e8)).join(),ball)
    }
    function fill(previous){
      for(let i=0;i<5;i++){
        if(i===previous)continue
        // Reflect one sphere through the other four to fill the next gap.
        const old=seeds[i]
        const next=old.map((v,j)=>seeds.reduce((sum,s)=>sum+s[j],-2*v))
        if(next[0]<=old[0]+1e-8||next[0]>maxBend)continue
        record(next)
        seeds[i]=next
        fill(i)
        seeds[i]=old
      }
    }
    record(seeds[1])
    fill(-1)
    gasketSpheres.all=[...unique.values()].sort((a,b)=>b[3]-a[3])
  }
  const limit=Math.min(maxBend,1.4*iterations)
  if(gasketSpheres.limit!==limit||gasketSpheres.variant!==variant){
    const balls=gasketSpheres.all.filter(([x,y,z,r])=>{
      if(r<1/limit)return false
      if(variant===1||variant===4)return r<.4
      if(variant===2)return r>.4||Math.hypot(x,y,z)+r<1-1e-7
      return true
    })
    gasketSpheres.data=new Float32Array(balls.flat())
    gasketSpheres.cells=[]
    gasketSpheres.tree=null
    gasketSpheres.limit=limit
    gasketSpheres.variant=variant
  }
  if(clustered&&!gasketSpheres.tree){
    // Group the folded chamber into leaves of eight on the longest
    // spatial axis. Keep the largest spheres first to tighten the search.
    const data=gasketSpheres.data,ordered=[],bounds=[]
    const ids=Array.from({length:data.length/4},(_,i)=>4*i)
    function split(list){
      const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
      for(const i of list)for(let j=0;j<3;j++){
        lo[j]=Math.min(lo[j],data[i+j]);hi[j]=Math.max(hi[j],data[i+j])
      }
      if(list.length>8){
        const span=hi.map((x,j)=>x-lo[j]),axis=span.indexOf(Math.max(...span))
        list.sort((i,j)=>data[i+axis]-data[j+axis])
        const half=8*Math.ceil(list.length/16)
        split(list.slice(0,half));split(list.slice(half))
        return
      }
      const [x,y,z]=hi.map((v,j)=>(v+lo[j])*.5)
      let radius=0
      for(const i of list){
        radius=Math.max(radius,Math.hypot(x-data[i],y-data[i+1],z-data[i+2])+data[i+3])
        ordered.push(...data.subarray(i,i+4))
      }
      bounds.push(x,y,z,radius+.000002)
    }
    if(ids.length)split(ids.splice(0,8))
    if(ids.length)split(ids)
    gasketSpheres.tree={balls:new Float32Array(ordered),bounds:new Float32Array(bounds)}
  }
  return clustered?gasketSpheres.tree:gasketSpheres.data
}

// Fold scale, world-to-fractal scale and minimum squared inversion radius.
function mandelboxSettings(variant){
  return [[2,6.1,.25],[2.8,4.9,.25],[-2.2,2.24,.4],[2.36,5.12,.48],[-1.81,2.95,.2]][variant]
}

// Conservative radial limits. Rotating a sample about Y preserves its radius.
// Keep unbounded folds and precision picking on the original march.
function marchRadius(s){
  if(!s.studio||s.sample)return 0
  if(s.kind>=15)return s.kind===16?2.32:2.04
  if(s.form||s.variant>=3)return 2.55
  if(s.kind===0)return s.power>=5?1.43:2.12
  if(s.kind===7)return s.variant===2?2.05:2.42
  return [0,1.45,1.6,1.54,1.9,1.26,1.39,0,1.8,1.55,0,1.55,2.5,1.54,0][s.kind]||0
}

// A k-fold construction needs one extra level for each k-fold zoom.
// The scene already counts one extra iteration per doubling. Separate it
// from the user's base setting before converting to fractal scale.
function foldDepth(s){
  const {kind,iterations,variant,form=0}=s
  if(kind!==11&&kind!==15&&kind!==17)return iterations
  const z=Math.max(1,s.magnification||1)
  const base=Math.max(1,iterations-Math.floor(Math.log2(z)))
  const k=kind===11?(variant===1?3.618033989:variant===3?2.72:3.12)+.2*form:
    kind===15?[2.63,2.98,2.38,2.62,2.63][variant]+.18*form:
    (variant===3?2.35:2.72)+.3*form
  const coarse=(kind===11&&variant===2)||(kind===15&&variant===3)
  // Use the final image footprint, never the fluctuating motion resolution.
  // Preserve the original minimum detail and ease in extra detail on zoom.
  const density=Math.max(1,(s.refH||0)/(1080*(s.scale||1)))
  const level=base/4+Math.log(z*Math.min(z,density))/Math.log(k)-(coarse?1:0)
  const whole=Math.floor(level),t=Math.max(0,(level-whole-.75)*4)
  return Math.max(1,whole+t*t*(3-2*t))
}

// Change the gasket only on the same octave boundaries as the scene's
// iteration budget, so cached preview geometry is valid within an octave.
function gasketLimit(s){
  const octave=Math.floor(Math.log2(s.magnification||1))
  return octave>0?1.4*s.iterations*2**octave:0
}

// Workers and main-thread picking share the same distance field.
function renderer(s) {
  const {studio,lift=0,variant,twist,julia,kind,power,eye,forward,right,up,scale,palette,light,w,h,refH=h,offsetX=0,offsetY=0,thumb}=s
  const {abs,min,max,sqrt,sin,cos,acos,atan2,pow,log,exp}=Math
  const depth=foldDepth(s),iterations=Math.ceil(depth),fade=iterations-depth
  const look=appearance(s)
  const {finish,id,sharpness}=look
  const balls=kind===6?gasketSpheres(iterations,variant):null
  const form=s.form||0
  const packing=(variant===3?.72:variant===4?.87:1)+form*.09
  const bendLimit=kind===6?gasketLimit(s):0
  const cells=balls?.length>=64&&packing===1?gasketSpheres.cells:null
  const box=kind===7?mandelboxSettings(variant):null
  let trap
  // Rotate the sample around Y and compensate for stretching in the distance bound.
  function field(x,y,z,picking=false) {
    if(!twist)return raw(x,y,z,picking)
    const angle=twist*y,co=cos(angle),si=sin(angle)
    return raw(co*x-si*z,y,si*x+co*z,picking)/(1+abs(twist)*min(1.5,sqrt(x*x+z*z)))
  }
  function raw(x,y,z,picking) {
    let a=x,b=y,c=z,r=0,d=1,t
    trap=2
    if(s.sample)return sqrt(x*x+y*y+z*z)-1
    if(kind===15){
      const phi=1.618033989,k=[2.63,2.98,2.38,2.62,2.63][variant]+.18*form
      let parent,prior
      a*=1.57;b*=1.57;c*=1.57;d=1.57
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>15)break
        a=abs(a);b=abs(b);c=abs(c)
        if(fade&&i===iterations-1){
          parent=variant===2?(sqrt(a*a+b*b+c*c)-1.55)/d:(max(a+b+c,phi*a+b/phi,phi*b+c/phi,phi*c+a/phi)-phi-1)*.577350269/d
          prior=trap
        }
        const ab=a+phi*b,bc=b+phi*c,ca=c+phi*a
        trap=min(trap,.6*abs(a-b)+.4*c)
        const step=k-1
        a*=k;b*=k;c*=k
        if(ab>=bc&&ab>=ca){a-=step;b-=step*phi}
        else if(bc>=ca){b-=step;c-=step*phi}
        else{c-=step;a-=step*phi}
        if(variant===4){t=a;a=.8*a-.6*b;b=.6*t+.8*b}
        d*=k
      }
      a=abs(a);b=abs(b);c=abs(c)
      const child=variant===2?(sqrt(a*a+b*b+c*c)-1.55)/d:(max(a+b+c,phi*a+b/phi,phi*b+c/phi,phi*c+a/phi)-phi-1)*.577350269/d
      if(parent===undefined)return child
      trap+=fade*(prior-trap)
      return child+fade*(parent-child)
    }
    if(kind===16){
      // Alternate a box fold and sphere inversion with a spherical power.
      const fold=[.86,.59,.74,.92,.68][variant]+.12*form
      const degree=variant===1?3:variant===3?5:4
      for(let i=0;i<iterations;i++){
        r=sqrt(a*a+b*b+c*c)
        if(r>4)break
        trap=min(trap,.27*r+abs(b))
        if(i%2===0){
          const k=degree*atan2(b,a),theta=degree*acos(max(-1,min(1,c/max(1e-12,r))))
          const m=pow(r,degree-1)
          d=degree*m*d+1
          a=m*r*sin(theta)*cos(k)+x;b=m*r*sin(theta)*sin(k)+y;c=m*r*cos(theta)+z
        }else{
          a=2*max(-fold,min(fold,a))-a
          b=2*max(-fold,min(fold,b))-b
          if(variant!==4)c=2*max(-fold,min(fold,c))-c
          t=(variant===2?-1.68:1.75)/max(.4,min(1,a*a+b*b+c*c))
          a=a*t+x;b=b*t+y;c=c*t+z;d=abs(t)*d+1
        }
      }
      return r>1?.5*log(r)*r/d:0
    }
    if(kind===17){
      const k=(variant===3?2.35:2.72)+.3*form
      let parent,prior
      a*=1.17;b*=1.17;c*=1.17;d=1.17
      for(let i=0;i<iterations;i++){
        a=abs(a);b=abs(b);c=abs(c)
        if(fade&&i===iterations-1){
          parent=variant===1?(sqrt(a*a+b*b+c*c)-1)/d:variant===2?(a+b+c-1.2)*.577350269/d:(max(a,b,c)-1)/d
          prior=trap
        }
        a=k*a-(k-1);b=k*b-(k-1);c=k*c-(k-1)
        if(variant===4){t=a;a=.96*a-.28*b;b=.28*t+.96*b}
        d*=k
        trap=min(trap,.7*abs(a)+.3*abs(c))
      }
      a=abs(a);b=abs(b);c=abs(c)
      const child=variant===1?(sqrt(a*a+b*b+c*c)-1)/d:variant===2?(a+b+c-1.2)*.577350269/d:(max(a,b,c)-1)/d
      if(parent===undefined)return child
      trap+=fade*(prior-trap)
      return child+fade*(parent-child)
    }
    if(kind===18){
      // Reflect into a dihedral wedge and fold about a tilted mirror.
      const angle=Math.PI/[5,3,6,4,8][variant],u=sin(angle),v=cos(angle)
      const k=2.61+.29*form
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>12)break
        a=abs(a);b=abs(b);c=abs(c)
        for(let j=0;j<4;j++){
          t=max(0,c*v-a*u)
          a+=2*t*u;c=abs(c-2*t*v)
        }
        if(b>a){t=b;b=a;a=t}
        trap=min(trap,abs(b-c)+.33*abs(a))
        a=k*a-(k-1)*1.13;b=k*b-(k-1)*(variant===1?.76:.56);c*=k
        if(variant===3){t=b;b=.8*b-.6*c;c=.6*t+.8*c}
        d*=k
      }
      return (sqrt(a*a+b*b+c*c)-1.32)/d
    }
    if(kind===8){
      // Invert in the nearest of eight mirror spheres at the corners of a cube.
      const radius2=variant===1?1:variant===3?1.58:4/3
      const unit=variant===1?1.38:1.12,band=.18+.085*form
      // All mirrors meet this sphere orthogonally. Its shell bounds the
      // repeated motif and prevents false hits near the inversion poles.
      const invariant=sqrt(3-radius2)
      let bound=(abs(sqrt(x*x+y*y+z*z)*unit-invariant)-band)/unit
      if(bound>.32)return bound
      a*=unit;b*=unit;c*=unit;d=unit
      for(let i=0;i<iterations;i++){
        a=abs(a)-1;b=abs(b)-1;c=abs(c)-1
        r=a*a+b*b+c*c
        if(i<6)trap=min(trap,.2*r+.4*abs(a))
        t=max(1,radius2/max(r,1e-12))
        a=a*t+1;b=b*t+1;c=c*t+1
        if(t===1)break
        d*=t
        bound=max(bound,(abs(sqrt(a*a+b*b+c*c)-invariant)-band)/d)
      }
      r=a*a+b*b+c*c
      const axis=max(abs(a),abs(b),abs(c))
      const tube=sqrt(max(0,r-axis*axis))
      const shell=sqrt(r)-invariant
      const dist=variant===2?sqrt(shell*shell+(tube-.31)**2)-.12:max(abs(shell)-band,(variant===4?.54:.27)-tube)
      return max(bound,dist/d)
    }
    if(kind===10&&variant!==2){
      // Fold a hexagonal prism into a 30-degree sector. As in the Menger
      // sponge, remove the central cell and subdivide by three.
      a=x/1.26;b=y/1.26;c=z/1.26;d=1/1.26
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>6)break
        a=abs(a);b=abs(b);c=abs(c)
        t=max(0,.866025404*b-.5*a)
        a+=t;b-=1.732050808*t
        if(i<5)trap=min(trap,abs(b)+.65*a+.45*c)
        a*=3;b*=3;c*=3;d*=3
        if(a>1){
          a-=2+.16*form
          if(c>1&&(variant===0||variant===4))c-=1.2
        }else c-=variant===0?1.2:variant===3?.55:1.1
        if(variant===1){t=b;b=c;c=t}
        if(variant===4){t=a;a=.8*a-.6*c;c=.6*t+.8*c}
      }
      return (sqrt(a*a+b*b+c*c)-1)/d
    }
    if(kind===9||kind===10||kind===13){
      // Jerusalem cube, Menger snowflake and Koch surface share an ordered octant.
      const large=(variant===1?.38:variant===2?.439:variant===3?.34:variant===4?.46:Math.SQRT2-1)+.018*form
      const gap=1-2*large
      const size=kind===13?1.36:kind===10 ? .76 : .81
      a=abs(x)/size;b=abs(y)/size;c=abs(z)/size;d=1/size
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>12)break
        if(a<b){t=a;a=b;b=t}
        if(a<c){t=a;a=c;c=t}
        if(b<c){t=b;b=c;c=t}
        if(i<5)trap=min(trap,abs(b)+.32*abs(c))
        if(kind===9){
          // Eight corner cubes and twelve smaller edge cubes.
          if(c>gap||b<1-2*gap){
            a=(a-1+large)/large;b=(b-1+large)/large;c=(c-1+large)/large;d/=large
          }else{
            a=(a-1+gap)/gap;b=(b-1+gap)/gap;c/=gap;d/=gap
          }
        }else if(kind===10){
          a=3*a-2-.16*form;b=3*b;c=3*c;d*=3
          if(b>1){b-=2;if(c>1)c-=2}
          t=a;a=.5*t+.8660254*b;b=.5*b-.8660254*t
        }else{
          // Unfold a tetrahedral bump onto the parent octahedron face
          // across its angle bisector, then zoom into the nearest corner.
          const fold=max(0,-.459700843*(a-.5)+.62796303*(b+c-(variant===3?.64:variant===4?.36:.5)-.08*form))
          a=2*(a+.919401686*fold)-1
          b=2*(b-1.25592606*fold);c=2*(c-1.25592606*fold)
          d*=2
          if(variant===1&&i>=2+Math.floor(iterations/16))break
          if(variant===2){t=a;a=.8660254*a-.5*b;b=.5*t+.8660254*b}
          continue
        }
        a=abs(a);b=abs(b);c=abs(c)
      }
      if(kind===13)return (a+b+c-1)*.577350269/d
      return (max(a,b,c)-1)/d
    }
    if(kind===11){
      // Choose the nearest of the twenty vertices by projection. Finish
      // with the twelve face planes so the last generation stays faceted.
      const phi=1.618033989,k=(variant===1?3.618033989:variant===3?2.72:3.12)+.2*form
      let parent,prior
      a*=1.29;b*=1.29;c*=1.29;d=1.29
      for(let i=0;i<iterations;i++){
        if(a*a+b*b+c*c>14)break
        a=abs(a);b=abs(b);c=abs(c)
        if(fade&&i===iterations-1){
          parent=(max(phi*a+b,phi*b+c,phi*c+a)-phi-1)*.525731112/d
          prior=trap
        }
        const ab=a/phi+b*phi,bc=b/phi+c*phi,ca=c/phi+a*phi
        const best=max(ab,bc,ca)
        if(i<4)trap=min(trap,abs(best-a-b-c)+.5*c)
        const shift=k-1
        if(best<a+b+c){a=k*a-shift;b=k*b-shift;c=k*c-shift}
        else if(best===ab){a=k*a-shift/phi;b=k*b-shift*phi;c*=k}
        else if(best===bc){a*=k;b=k*b-shift/phi;c=k*c-shift*phi}
        else{a=k*a-shift*phi;b*=k;c=k*c-shift/phi}
        if(variant===2){t=a;a=.8*a-.6*b;b=.6*t+.8*b}
        if(variant===4){t=b;b=.6*b-.8*c;c=.8*t+.6*c}
        d*=k
      }
      a=abs(a);b=abs(b);c=abs(c)
      const child=(max(phi*a+b,phi*b+c,phi*c+a)-phi-1)*.525731112/d
      if(parent===undefined)return child
      trap+=fade*(prior-trap)
      return child+fade*(parent-child)
    }
    if(kind===12){
      const unit=variant===1?1.1:variant===2?1.25:1.08
      // The sample supplies the constant quaternion, unlike the Julia slice.
      const real=x*unit-(variant===0||variant===3||variant===4?.55:0),j=y*unit,k=z*unit
      let u=0
      a=real;b=j;c=k
      const slice=(variant===3?.31:variant===4?.19:0)+.14*form
      const limit=picking?iterations+18:iterations
      for(let i=0;i<limit;i++){
        const v=b*b+c*c+u*u
        r=sqrt(a*a+v)
        if(r>6)break
        trap=min(trap,.38*r+abs(u)+.35*abs(b))
        if(variant===1){
          t=3*a*a-v
          a=a*(a*a-3*v)
          d=3*r*r*d+1
        }else{
          t=2*a;a=a*a-v
          d=2*r*d+1
        }
        b*=t;c*=t;u*=t
        if(variant===2){
          // Right multiplication by the quaternion unit i.
          t=a;a=-b;b=t;t=c;c=u;u=-t
        }
        a+=real;b+=j;c+=k;u+=slice
        if(variant===4){t=b;b=-u;u=t}
      }
      return r>1 ? .5*r*log(r)/(d*unit) : 0
    }
    if(kind===14){
      // Amazing Surf folds only the XY plane before sphere inversion and rotation.
      const factor=(variant===1?-1.68:variant===2?-1.65:variant===3?-1.89:variant===4?-1.26:-1.5)+.12*form
      const unit=variant===1?2.06:2.17
      x*=unit;y*=unit;z*=unit
      a=x;b=y;c=z
      const limit=picking?max(34,iterations+20):iterations
      for(let i=0;i<limit;i++){
        a=2*max(-1,min(1,a))-a
        b=2*max(-1,min(1,b))-b
        r=a*a+b*b+c*c
        if(i<6)trap=min(trap,.55*abs(b)+.2*r)
        t=factor/max(.25,min(1,r))
        a=a*t+x;b=b*t+y;c=c*t+z
        d=abs(t)*d+1
        if(variant===2){t=a;a=.8*a-.6*b;b=.6*t+.8*b}
        if(variant===1){t=b;b=.6*b-.8*c;c=.8*t+.6*c}
        else{t=b;b=.8*b-.6*c;c=.6*t+.8*c}
        if(a*a+b*b+c*c>400)break
      }
      return sqrt(a*a+b*b+c*c)/(d*unit)
    }
    if(kind===7){
      // Picking uses a much smaller hit tolerance than pixel sampling.
      // Extra folds let the distance converge before the ray crosses a face.
      const limit=picking?max(30,iterations+16):iterations
      const unit=box[1]
      x*=unit;y*=unit;z*=unit
      a=x;b=y;c=z
      for(let i=0;i<limit;i++){
        // Reflect through the cube faces, then invert inside the unit sphere.
        a=2*max(-1,min(1,a))-a
        b=2*max(-1,min(1,b))-b
        c=2*max(-1,min(1,c))-c
        r=a*a+b*b+c*c
        if(i<5)trap=min(trap,.65*abs(c)+.22*r)
        t=box[0]/max(box[2]+.095*form,min(1,r))
        a=a*t+x;b=b*t+y;c=c*t+z
        d=abs(t)*d+1
        if(a*a+b*b+c*c>400)break
      }
      return sqrt(a*a+b*b+c*c)/(d*unit)
    }
    if(kind===6){
      const bound=sqrt(x*x+y*y+z*z)-1.35
      if(bound>.25)return bound
      a=abs(x)/1.35;b=abs(y)/1.35;c=abs(z)/1.35
      if(a<b){t=a;a=b;b=t}
      if(a<c){t=a;a=c;c=t}
      if(b<c){t=b;b=c;c=t}
      if(x*y*z<0)c=-c
      // Cache a conservative nearest-sphere list in each folded grid cell.
      // Distances are 1-Lipschitz, so any competitor more than a full
      // diagonal behind the center winner cannot be nearer in this cell.
      let candidates=balls
      if(cells){
        const u=Math.floor(a*16),v=Math.floor(b*16),w=Math.floor(c*16)
        const key=u*1024+v*32+w+16
        if(!cells[key]){
          const distances=[],list=[]
          let best=Infinity
          for(let i=0;i<balls.length;i+=4){
            const dx=(u+.5)/16-balls[i],dy=(v+.5)/16-balls[i+1],dz=(w+.5)/16-balls[i+2]
            const value=sqrt(dx*dx+dy*dy+dz*dz)-balls[i+3]
            best=min(best,value);distances.push(value)
          }
          for(let i=0;i<balls.length;i+=4)if(distances[i/4]<=best+.108254)
            list.push(balls[i],balls[i+1],balls[i+2],balls[i+3])
          cells[key]=new Float32Array(list)
        }
        candidates=cells[key]
      }
      let nearest=Infinity
      for(let i=0;i<candidates.length;i+=4){
        const dx=a-candidates[i],dy=b-candidates[i+1],dz=c-candidates[i+2]
        const radius=candidates[i+3]*packing,squared=dx*dx+dy*dy+dz*dz
        if(squared<(nearest+radius)**2){
          nearest=sqrt(squared)-radius
          trap=radius*1.8
          if(nearest<=0)break
        }
      }
      // The small table covers the opening view exactly. At higher
      // magnifications descend just the gap containing this query. For
      // each seed sphere use H=(|p-centre|²-r²)/(2r), with signed r.
      // Descartes reflection replaces H and curvature by sum-2*old.
      // Invert the query into the seed frame after each reflection to
      // avoid cancellation from repeated subtraction at high curvature.
      if(bendLimit&&nearest>0){
        const seed=2.224744871391589,core=.10102051443364381
        let outer=-1,b0=seed,b1=seed,b2=seed,b3=seed
        let scale=1
        for(let i=0;i<iterations*2;i++){
          const norm=a*a+b*b+c*c
          const h=.5*(norm+core)*seed,shell=.5*(1-norm)
          const u=a+b+c,v=a-b-c,w=b-a-c,l=c-a-b
          const low=min(u,v,w,l)
          const highest=max(shell,h-Math.SQRT1_2*low),sum=shell+4*h
          if(3*highest<=sum)break
          const total=outer+b0+b1+b2+b3
          let bend,mx=0,my=0,mz=0
          if(highest===shell){
            bend=outer=total-2*outer
          }else{
            const q=Math.sqrt(3)
            if(low===u){bend=b0=total-2*b0;mx=-q;my=-q;mz=-q}
            else if(low===v){bend=b1=total-2*b1;mx=-q;my=q;mz=q}
            else if(low===w){bend=b2=total-2*b2;mx=q;my=-q;mz=q}
            else{bend=b3=total-2*b3;mx=q;my=q;mz=-q}
          }
          if(bend>bendLimit||bend<=0)break
          if(variant!==2||outer>0){
            const dist=(sqrt(max(0,1+2*bend*(sum-2*highest)/scale))-packing)/bend
            if(dist<nearest){
              nearest=dist;trap=1.8*packing/bend
              if(dist<=0)break
            }
          }
          a-=mx;b-=my;c-=mz
          const k=(mx===0?core:8)/max(1e-18,a*a+b*b+c*c)
          a=a*k+mx;b=b*k+my;c=c*k+mz;scale*=k
        }
      }
      return nearest*1.35
    }
    if(kind===4){
      // Quaternion Julia, sampled on a three-dimensional slice.
      let u=0
      for(let i=0;i<iterations;i++){
        r=sqrt(a*a+b*b+c*c+u*u)
        if(r>4)break
        trap=min(trap,abs(b)+abs(u)+.22*r)
        d*=2*r
        t=a*a-b*b-c*c-u*u+julia[0]+.12*form
        b=2*a*b+julia[1];c=2*a*c+julia[2];u=2*a*u+julia[3];a=t
      }
      return r<=1?0:.5*log(r)*r/max(d,1e-15)
    }
    if(kind===5){
      const bound=sqrt(x*x+y*y+z*z)-1.22
      if(bound>.02)return bound
      const factor=(variant===1?1.55:variant===2?2.42:variant===3?1.21:variant===4?2.87:2)+.16*form
      a*=1.55;b*=1.55;c*=1.55;d=1.55
      for(let i=0;i<iterations;i++){
        a-=2*Math.floor(.5*a+.5);b-=2*Math.floor(.5*b+.5);c-=2*Math.floor(.5*c+.5)
        r=a*a+b*b+c*c
        if(i<4)trap=min(trap,abs(c)+.28*r)
        t=factor/max(1e-16,r)
        a*=t;b*=t;c*=t;d*=t
      }
      return max(bound,.25*abs(c)/d)
    }
    if(kind===0){
      for(let i=0;i<iterations;i++){
        r=sqrt(a*a+b*b+c*c)
        if(r>2)break
        trap=min(trap,abs(c)+.25*r)
        if(r<1e-15)return 0
        if(variant===3)c=abs(c)
        if(variant===4){a=abs(a);b=abs(b)}
        // Three angle doublings compute the eighth power without inverse trig.
        if(power===8){
          const xy=sqrt(a*a+b*b)
          let ct=c/r,st=xy/r,cp=xy?a/xy:1,sp=xy?b/xy:0
          for(let j=0;j<3;j++){
            t=ct*ct-st*st;st=2*ct*st;ct=t
            t=cp*cp-sp*sp;sp=2*cp*sp;cp=t
          }
          if(variant===1){t=ct;ct=-st;st=t}
          if(variant===2)sp=-sp
          const r2=r*r,r4=r2*r2,r8=r4*r4
          d=8*r4*r2*r*d+1
          a=r8*st*cp+x;b=r8*st*sp+y;c=r8*ct+z+.13*form
          continue
        }
        let theta=acos(max(-1,min(1,c/r)))*power,phi=atan2(b,a)*power
        if(variant===1)theta+=.5*Math.PI
        if(variant===2)phi=-phi
        let m=pow(r,power-1)
        d=power*m*d+1
        m*=r
        a=m*sin(theta)*cos(phi)+x
        b=m*sin(theta)*sin(phi)+y
        c=m*cos(theta)+z+.13*form
      }
      return max(0,.5*log(r)*r/d)
    }
    for(let i=0;i<iterations;i++){
      if(a*a+b*b+c*c>16)break
      if(variant){
        t=a
        if(variant===1){a=.8*a-.6*b;b=.6*t+.8*b}
        else if(variant===2){a=.96*a+.28*c;c=.96*c-.28*t}
        else if(variant===3){a=.6*a-.8*c;c=.8*t+.6*c}
        else{t=b;b=.8*b-.6*c;c=.6*t+.8*c}
      }
      if(kind===2){
        if(a+b<0){t=a;a=-b;b=-t}
        if(a+c<0){t=a;a=-c;c=-t}
        if(b+c<0){t=b;b=-c;c=-t}
        a=2*a-.79;b=2*b-.79-.17*form;c=2*c-.79;d*=2
      }else{
        a=abs(a);b=abs(b);c=abs(c)
        if(a<b){t=a;a=b;b=t}
        if(a<c){t=a;a=c;c=t}
        if(b<c){t=b;b=c;c=t}
        if(kind===1){
          a=3*a-1.5;b=3*b-1.5;c=3*c
          if(c>.75)c-=1.5+.28*form
          d*=3
        }else{
          a=2*a-1.28;b=2*b-.21*form;c*=2;d*=2
        }
      }
      trap=min(trap,abs(b)+.35*abs(c))
    }
    return (kind===1?max(abs(a),abs(b),abs(c))-.75:sqrt(a*a+b*b+c*c)-1.37)/d
  }
  function ray(u,v){
    let x=forward[0]+u*right[0]+v*up[0],y=forward[1]+u*right[1]+v*up[1],z=forward[2]+u*right[2]+v*up[2]
    let n=sqrt(x*x+y*y+z*z)
    return [x/n,y/n,z/n]
  }
  const radiusLimit=marchRadius(s)
  // The classic Menger fold maps an exterior distance to exactly three
  // times that distance. Reject only segments entirely outside the root
  // cube or inside one of its three first-level tunnels. Keep the original
  // stepping sequence for every potential hit, including subpixel hits.
  const sponge=studio&&!form&&kind===1&&!variant&&!twist&&!s.sample
  // Cantor dust removes a slab on EACH axis. Every descendant of a
  // first-level cube lies inside it, including during a terminal blend.
  const dust=studio&&!form&&kind===17&&!variant&&!twist&&!s.sample
  function emptySponge(o,dir,start,end){
    const pad=.000002+(end+.015*s.distance)*.46*scale/refH
    const radius=(dust?1/1.17:.75)+pad,gap=(dust?(1-2/2.72)/1.17:.25)-pad
    for(let k=0;k<3;k++){
      const v=dir[k]
      if(abs(v)<1e-10){if(abs(o[k])>radius+1e-8)return true;continue}
      const a=(-radius-o[k])/v,b=(radius-o[k])/v
      start=max(start,min(a,b));end=min(end,max(a,b))
      if(start>end)return true
    }
    let inside=0
    for(let k=0;k<3;k++)if(max(abs(o[k]+start*dir[k]),abs(o[k]+end*dir[k]))<gap)inside++
    return inside>=(dust?1:2)
  }
  let clearance
  function trace(dir,picking=false,origin=eye,end=8){
    clearance=1
    let t=0
    if(!picking&&radiusLimit){
      const projection=origin[0]*dir[0]+origin[1]*dir[1]+origin[2]*dir[2]
      const disc=projection*projection+radiusLimit*radiusLimit-origin[0]**2-origin[1]**2-origin[2]**2
      if(disc<0)return
      const half=sqrt(disc)
      t=max(0,-projection-half)
      end=min(end,half-projection)
      if(t>end||(sponge||dust)&&emptySponge(origin,dir,t,end))return
    }
    for(let i=0;i<(picking?450:180);i++){
      let x=origin[0]+t*dir[0],y=origin[1]+t*dir[1],z=origin[2]+t*dir[2]
      let e=max(2e-14,(t+.015*s.distance)*(picking?1e-8:.46*scale/refH))
      // The quaternion and Surf derivative bounds can converge very slowly.
      // Accept a subpixel hit on a difficult ray before abandoning the pick.
      if(picking&&i>=350&&(kind===12||kind===14))e=max(e,1e-5*s.distance)
      let dist=field(x,y,z,picking)
      if(dist<e)return [x,y,z,e,trap,i,t]
      if(id==='neon')clearance=min(clearance,dist)
      t+=dist*(!picking&&kind===6&&!twist?.99:.85)
      if(t>end)break
    }
  }
  // Lower bounds for shadow rays, independent of the number of folds.
  // Menger triples the radius then subtracts at most 1.5*sqrt(3);
  // the final max-component norm is at least length/sqrt(3). Both
  // twofold gaskets subtract at most 1.37 per iteration. The other
  // bounds apply only outside the analytic shells in raw().
  const shell=kind===8?(sqrt(variant===1?2:5/3)+.18)/(variant===1?1.38:1.12):0
  const bounded=studio&&!form&&variant<3&&!s.sample&&(kind<=3||kind===5||kind===6||kind===8)
  const stretch=1+1.5*abs(twist||0)
  function clearSegment(x,y,z,lx,ly,lz,b,start,end,sharp){
    // Closest point on the finite segment, including rays leaving it.
    const u=max(start,min(end,-b/(lx*lx+ly*ly+lz*lz)))
    const r=sqrt((x+u*lx)**2+(y+u*ly)**2+(z+u*lz)**2)-1e-8
    const required=end*stretch/sharp
    if(kind===0)return r>2&&.346*r>required
    if(kind===1)return r*.57735-.75>required
    if(kind<=3)return r-1.37>required
    if(kind===5)return r-1.22>max(.02,required)
    if(kind===6)return r-1.35>max(.25,required)
    return r-shell>max(.32,required)
  }
  // March from the actual shading point toward each light. The smallest
  // angular clearance along this segment estimates the shadow penumbra.
  const area=studio&&s.areaShadows&&!s.preview&&s.samples>1
  const shadowRadius2=area||kind>=7||sharpness<10?9:2.56
  function visibility(x,y,z,lx,ly,lz,range,e,hard=false){
    const b=x*lx+y*ly+z*lz
    // Allow room for a broad penumbra beyond the object silhouette.
    const disc=b*b+shadowRadius2-x*x-y*y-z*z
    if(disc<=0)return 1
    const edge=sqrt(disc),end=min(range,edge-b)
    let t=max(e*3,-b-edge),vis=1
    // Even the widest penumbra is clear when sharp*d/t >= 1 for
    // every point in the segment. Otherwise keep every original step.
    if(t>=end)return 1
    if(bounded&&clearSegment(x,y,z,lx,ly,lz,b,t,end,area?2*end/e:hard?300:sharpness))return 1
    if(area){
      for(let i=0;i<48&&t<end;i++){
        const d=field(x+t*lx,y+t*ly,z+t*lz)
        if(d<e*.5)return 0
        t+=.85*d
      }
      return 1
    }
    for(let i=0;i<48&&t<end;i++){
      const d=field(x+t*lx,y+t*ly,z+t*lz)
      vis=min(vis,(hard?300:sharpness)*d/t)
      if(vis<.015)return 0
      t+=max(d,e*.5)
    }
    return vis*vis*(3-2*vis)
  }
  if(studio){
    const make=typeof module==="undefined"?studioRenderer:module.exports.studioRenderer
    return make({...s,properties:s.properties??surfaceDefaults[id]},look,{field,trace,visibility,ray})
  }
  const diffuse=[0,0,0],glossy=[0,0,0]
  // Analytic studio cards give a stable reflected horizon and strip highlights
  // during camera motion without tracing recursive rays through the fractal.
  function environment(x,y,z){
    const horizon=.04+.65*max(0,y)+.3*max(0,-y)
    const strip=max(0,1-abs(x+.68)*5)*max(0,1-abs(y-.18))*max(0,z)
    const panel=max(0,1-abs(z-.35)*6)*max(0,1-abs(y-.36))*max(0,x)
    return horizon+3.1*strip+2.8*panel+1.9*max(0,1-abs(y-.66)*4)+.48*max(0,1-abs(y+.38)*4)
  }
  function shade(hit,dir,pixels,k,mix){
    let [x,y,z,e,q,steps]=hit
    e*=1.6
    let a=field(x+e,y,z)-field(x-e,y,z),b=field(x,y+e,z)-field(x,y-e,z),c=field(x,y,z+e)-field(x,y,z-e)
    const len=sqrt(a*a+b*b+c*c)||1
    a/=len;b/=len;c/=len
    let ao=0
    for(let m=1;m<=5;m++){
      const r=e*pow(2.8,m)
      ao+=max(0,1-field(x+a*r,y+b*r,z+c*r)/r)
    }
    const facing=min(1,max(0,-a*dir[0]-b*dir[1]-c*dir[2]))
    const ambient=max(.12,1-ao*.17)
    const f=min(2,max(0,q*2.45+.24*sin(8*y+5*x+3*z)+.15)),idx=min(1,f|0)
    {
      const lx=-.55*right[0]-.44*dir[0],ly=.72-.44*dir[1],lz=-.55*right[2]-.44*dir[2]
      const n=sqrt(lx*lx+ly*ly+lz*lz),diff=max(0,lx*a+ly*b+lz*c)
      const sun=diff>0?visibility(x+2*e*a,y+2*e*b,z+2*e*c,lx/n,ly/n,lz/n,4,e):0
      if(id==='classic'){
        const shade=(.34+light*diff*(.58+.42*sun)+.23*(1-facing))*max(.15,1-ao*.17)*max(.52,1-steps*.004)
        const spec=light*pow(min(1,diff),14)*sun*25
        for(let l=0;l<3;l++)pixels[k+l]=shade*(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))+spec+4
        pixels[k+3]=255
        return
      }
      const hx=lx/n-dir[0],hy=ly/n-dir[1],hz=lz/n-dir[2]
      const half=max(0,(a*hx+b*hy+c*hz)/sqrt(hx*hx+hy*hy+hz*hz))
      diffuse.fill(light*diff*(.48+.72*sun))
      glossy.fill(light*finish.shine*pow(half,finish.gloss)*sun)
    }
    const rx=dir[0]+2*facing*a,ry=dir[1]+2*facing*b,rz=dir[2]+2*facing*c
    const env=finish.mirror?environment(rx,ry,rz):0
    const grain=id==='gold'?1+(.11*sin(950*y+12*sin(17*x))+.05*sin(737*y+11*z))/(1+150*e):1
    const edge=pow(1-facing,4)
    const thin=id==='jade'?min(1,max(0,field(x-.12*a,y-.12*b,z-.12*c)/.12)):0
    const frost=min(1,max(0,.38-1.45*(dir[1]-.32*b)))
    for(let l=0;l<3;l++){
      const base=(palette[idx][l]*(1-f+idx)+palette[idx+1][l]*(f-idx))/255
      let pigment=finish.tint[l]*base*base
      if(id==='pearl'||id==='holo')pigment*=.77+.32*cos(10*facing+2.094395*l+1.7*ry)
      const irradiance=(.24+.12*b)*ambient+diffuse[l]*(.45+.55*ambient)
      let shine=glossy[l]+finish.mirror*env+finish.edge*edge
      if(finish.metal)shine*=finish.tint[l]*(.16+.84*base)*grain
      if(id==='holo')shine*=.55+.45*cos(21*facing+2.094395*l+4*ry)
      if(id==='obsidian'||id==='black')shine*=.55+.45*base
      let linear=pigment*finish.diffuse*irradiance+shine*ambient
      if(id==='jade')linear+=pigment*(.3+.55*thin+.25*(1-facing))*(.35+.65*ambient)
      if(id==='glass'){
        const through=.2+.14*frost
        linear+=(.15+through*through)*(.2+.8*pigment)*(.5+.5*ambient)*(1-edge)
      }
      if(id==='neon')linear+=pigment*(1.35+3.8*(1-facing))*(.65+.35*ambient)
      const tone=sqrt(linear/(1+(id==='porcelain' ? .92 : .66)*linear))
      pixels[k+l]=pixels[k+l]*(1-mix)+255*tone*mix
    }
    pixels[k+3]=255
  }
  function tile(start,end,depth){
    const pixels=new Uint8ClampedArray(w*(end-start)*4)
    for(let j=start;j<end;j++)for(let i=0;i<w;i++){
      const k=((j-start)*w+i)*4
      const u=(i+.5+offsetX-w/2)*scale/h,v=(.5-(j+.5+offsetY)/h-lift)*scale,dir=ray(u,v)
      const hit=trace(dir)
      if(depth)depth[k>>2]=hit?hit[6]/sqrt(1+u*u+v*v):0
      if(hit){
        shade(hit,dir,pixels,k,1)
        continue
      }
      if(s.sample||thumb||s.transparent)continue
      const glow=id==='neon' ? .55*exp(-clearance*16):0
      {
        const g=1/(1+9*(u*u+v*v)/(scale*scale))
        pixels[k]=4+9*g;pixels[k+1]=7+17*g;pixels[k+2]=12+21*g;pixels[k+3]=255
      }
      if(glow)for(let l=0;l<3;l++)pixels[k+l]+=palette[1][l]*glow
    }
    return pixels
  }
  return {tile,pick:(u,v,precise=true)=>trace(ray(u,v),precise)?.slice(0,3)}
}

if(typeof module!=="undefined"){
  const studio=require('./studio.js')
  module.exports=Object.assign(renderer,{foldDepth,gasketLimit,materials,surfaceDefaults,...studio})
}
