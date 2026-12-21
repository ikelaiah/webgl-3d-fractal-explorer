const $=q=>document.querySelector(q)
const icons={
 normal:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 studio:'M12 7a5 5 0 1 1 0 10 5 5 0 1 1 0-10M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 play:'M5 3L20 12L5 21Z',pause:'M5 4H9V20H5Z M15 4H19V20H15Z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.01',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 camera:'M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 tune:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10 M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 right:'M9 5l7 7-7 7',minus:'M5 12h14',plus:'M5 12h14M12 5v14',reset:'M3 5v6h6 M3 11a9 9 0 1 1 2 7',
 rotate:'M18 8c6 2 5 8-6 8S-1 10 6 8 M15 13l-3 3 3 3 M12 4v7M12 19v2',close:'M5 5l14 14M19 5L5 19'
}
for(let i=0;i<9;i++)$('#mark').innerHTML+='<ellipse rx="9" ry="20" transform="rotate('+20*i+')"/>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[el.dataset.icon]+'"/></svg>'))
const on=(key,fn)=>$('[data-icon='+key+']').onclick=fn
const themes=[
 ['Verdigris','#116072','#64dfcc','#ffb579'],
 ['Solar flare','#732443','#ff7046','#ffdf86'],
 ['Glacier','#203775','#539dfa','#d8ffff'],
 ['Amethyst','#5032a1','#c16dff','#ffafc8'],
 ['Aurora','#3b1778','#12c2ae','#d6ff80'],
 ['Rose quartz','#712153','#ff83a1','#ffedcf'],
 ['Ember','#32181b','#d73b14','#ffdc55'],
 ['Lagoon','#08307c','#05cdda','#f6fda4'],
 ['Orchid','#32184f','#db45ed','#ffce65'],
 ['Silver','#424951','#a0a9b2','#ffffff'],
 ['Neutral','#ffffff','#ffffff','#ffffff']
]
// The array index is the shape ID used by both distance fields.
const shapes=[
  {name:'Mandelbulb',variants:['Classic','Equatorial bloom','Mirror bulb'],yaw:0.386,pitch:0.23,width:0.78},
  {name:'Menger sponge',variants:['Classic','Woven lattice','Tilted vaults'],yaw:0.58,pitch:0.38,width:0.78},
  {name:'Sierpinski',variants:['Tetrahedron','Pinwheel','Spiral reef'],yaw:0.26,pitch:0.16,width:0.78},
  {name:'Octahedron',variants:['Classic','Star cluster','Crystal fern'],yaw:0.4,pitch:0.24,width:0.78},
  {name:'Julia',variants:['Coral','Twin lobes','Dragon'],yaw:0.48,pitch:0.25,width:0.78},
  {name:'Apollonian',variants:['Pearls','Honeycomb','Sea foam'],yaw:0.34,pitch:0.29,width:0.78},
  {name:'Apollonian gasket',variants:['Tetrahedral','Open lattice','Inner core'],yaw:0.23,pitch:0.34,width:0.86,studio:true,porcelain:true},
  {name:'Mandelbox',variants:['Classic','Citadel','Inverted'],yaw:0.53,pitch:0.52,width:1,studio:true},
  {name:'Kleinian groups',variants:['Chambers','Tangent mirrors','Interlocking rings'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
  {name:'Jerusalem cube',variants:['Classic','Open frame','Narrow gates'],yaw:0.48,pitch:0.42,width:0.96,studio:true},
  {name:'Menger snowflake',variants:['Crystal','Branching cross','Hexagonal weave'],yaw:0.36,pitch:0.28,width:0.96,studio:true},
  {name:'Dodecahedral fractal',variants:['Golden cluster','Open lattice','Facets'],yaw:0.28,pitch:0.34,width:0.96,studio:true},
  {name:'Quaternion Mandelbrot',variants:['Quadratic','Cubic','Quaternion twist'],yaw:0.48,pitch:0.29,width:0.96,studio:true},
  {name:'3D Koch snowflake',variants:['Octahedral','Pyramid peaks','Rotated folds'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
  {name:'Amazing Surf',variants:['Breaking wave','Terraces','Whirlpool'],yaw:0.43,pitch:0.36,width:0.96,studio:true},
]
const neutral=themes.findIndex(([name])=>name==='Neutral')
let material='classic'
const julias=[[-.2,.7,0,0],[-.65,.32,.28,.12],[-.54,-.48,.21,.23]]
let variant=0,targetYaw,targetPitch,targetZoom
const policy=rendererPolicy(navigator,location.search)
const view=$('#view'),ctx=view.getContext('2d'),spin=$('#spin'),engine=$('#engine')
const auto=$('#auto'),speed=$('#speed')
let autoZoom=false,studio=false
const maxZoom=1e8
const makeCanvas=()=>document.createElement('canvas')
let kind=0,theme=0,yaw,pitch,center,distance,zoom,historyStack
function home(){
  if(autoZoom)setAuto(false)
  targetYaw=yaw=shapes[kind].yaw
  targetPitch=pitch=shapes[kind].pitch
  targetZoom=1
  center=[0,0,0];distance=3.85;zoom=1;historyStack=[]
}
home()
function slider(name,min,max,value,unit='',parent=$('#ranges'),step=1){
  const label=document.createElement('label')
  label.innerHTML=name+'<output></output><input type="range" min="'+min+'" max="'+max+'" value="'+value+'">'
  label.className='range'
  parent.append(label)
  const input=label.lastChild
  input.step=step
  input.sync=sync
  input.value=value
  function sync(){
    label.firstElementChild.value=input.value+unit
    input.style.setProperty('--v',100*(input.value-min)/(max-min)+'%')
  }
  sync()
  input.setAttribute('aria-label',name)
  input.oninput=()=>{sync();request()}
  return input
}
const power=slider('Power',2,16,8),twist=slider('Twist',-120,120,0,'°'),detail=slider('Base iterations',3,30,14)
const light=slider('Light intensity',10,180,100,'%', $('#normalLight'))
light.ondblclick=()=>{light.value=100;light.oninput()}
const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
const presets={
  'Product photography':{
    key:[35,'#ffffff',-2.3,3.6,2.85],fill:[20,'#ffffff',3.65,3.5,-.35],rim:[14,'#e1f2ff',.4,2.6,-3.5],
    softness:40,occlusion:100,reflection:0,height:1.55,top:'#59616f',bottom:'#bac2ce',exposure:0,contrast:100
  },
  'Dramatic':{
    key:[51,'#ffd6ab',-3.8,2.4,1.8],fill:[5,'#a7bfff',3,1,2],rim:[46,'#86c5ff',2.8,2,-2.6],
    softness:16,occlusion:135,reflection:24,height:1.78,top:'#060816',bottom:'#414964',exposure:-.3,contrast:115
  },
  'Museum':{
    key:[44,'#ffe3be',-1.5,4.5,1.4],fill:[12,'#fff4e5',3.8,2.5,1],rim:[18,'#ffc990',-.7,3,-3],
    softness:55,occlusion:120,reflection:6,height:1.5,top:'#292017',bottom:'#ac947d',exposure:.1,contrast:105
  },
  'Softbox':{
    key:[30,'#fffafa',-3,3,3],fill:[24,'#e5efff',3,3,2],rim:[20,'#ffffff',0,3,-3],
    softness:95,occlusion:64,reflection:14,height:1.68,top:'#bac8d4',bottom:'#f4f5fa',exposure:.25,contrast:90
  },
  'Dark studio':{
    key:[27,'#e3eeff',-2.6,2.8,3.2],fill:[7,'#b4cfff',3,1.8,.4],rim:[48,'#d5fff8',1,1.7,-3.5],
    softness:48,occlusion:120,reflection:47,height:1.6,top:'#03050a',bottom:'#26313d',exposure:-.25,contrast:108
  }
}
const preset=$('#preset'),background=$('#background'),bindings=[]
for(const name of [...Object.keys(presets),'Custom'])preset.add(new Option(name,name))
preset.lastChild.disabled=true
const defaults=Object.values(presets)[0]
function editLighting(){
  preset.value='Custom'
  request()
}
function bind(input,get){
  bindings.push({input,get})
  input.oninput=()=>{input.sync?.();editLighting()}
  input.ondblclick=()=>{input.value=get(defaults);input.oninput()}
  return input
}
function colorInput(name,get){
  const input=document.createElement('input')
  input.type='color';input.title=name
  input.setAttribute('aria-label',name)
  return bind(input,get)
}
function group(parent){
  const el=document.createElement('div')
  parent.append(el)
  return el
}
function line(parent){
  const el=group(parent)
  el.className='line'
  return el
}
const lights=['Key','Fill','Rim'].map((name,index)=>{
  const key=name.toLowerCase(),row=line($('#lights'))
  const strength=bind(slider(name+' light',0,70,defaults[key][0],'',row),p=>p[key][0])
  const color=colorInput(name+' color',p=>p[key][1])
  row.append(color)
  const button=document.createElement('button'),panel=group($('#positions'))
  panel.hidden=index!==0
  button.textContent=name
  button.setAttribute('aria-pressed',!index)
  button.onclick=()=>{
    select('#sourceSelect',index)
    for(const item of $('#positions').children)item.hidden=item!==panel
  }
  $('#sourceSelect').append(button)
  const position=['X','Y','Z'].map((axis,i)=>
    bind(slider(name+' '+axis,i===1?0:-6,6,defaults[key][2+i],'',panel,.05),p=>p[key][2+i]))
  return {key,strength,color,position,panel}
})
function control(name,key,min,max,unit='%',parent='#ground',step=1){
  return bind(slider(name,min,max,defaults[key],unit,$(parent),step),p=>p[key])
}
const softness=control('Shadow softness','softness',0,100)
const occlusion=control('Ambient occlusion','occlusion',0,200)
const reflection=control('Floor reflection','reflection',0,100)
const height=control('Floating height','height',1.5,3,'', '#ground',.05)
const exposure=control('Exposure','exposure',-2,2,' EV','#tone',.05)
const contrast=control('Contrast','contrast',50,160,'%','#tone')
const sky=['Top','Bottom'].map(name=>{
  const label=document.createElement('label'),el=colorInput(name+' color',p=>p[name.toLowerCase()])
  label.className='line'
  label.append(name,el)
  $('#skyColors').append(label)
  return el
})
function showBackground(){
  sky[1].parentElement.hidden=background.value==='Solid'
  sky[0].parentElement.firstChild.textContent=background.value==='Solid'?'Color':'Top'
}
background.onchange=()=>{showBackground();editLighting()}
let editor,lab
function applyPreset(name){
  editor?.resetSet();lab?.resetLights()
  preset.value=name
  for(const {input,get} of bindings){
    input.value=get(presets[name])
    input.sync?.()
  }
  background.value='Gradient'
  showBackground()
}
applyPreset('Product photography')
editor=createStudioControls()
lab=createLab()
editor.mode(false)
preset.onchange=()=>{applyPreset(preset.value);request()}
$('#resetLights').onclick=()=>{applyPreset('Product photography');request()}
$('#openStudio').onclick=()=>setStudio(true)
function studioSettings(){
  const values={softness:softness.value/100,occlusion:occlusion.value/100,
    reflection:reflection.value/100,height:+height.value,exposure:+exposure.value,
    contrast:contrast.value/100,backgroundTop:rgb(sky[0].value),
    backgroundBottom:rgb(sky[background.value==='Solid'?0:1].value)}
  for(const {key,strength,color,position} of lights){
    values[key+'Light']=+strength.value
    values[key+'Color']=rgb(color.value)
    values[key+'Position']=position.map(axis=>+axis.value)
  }
  return values
}
const panels=Array.from($('#panels').children)
panels.forEach((button,i)=>{
  button.onclick=()=>{
    select('#panels',i)
    for(const item of panels)document.getElementById(item.getAttribute('aria-controls')).hidden=item!==button
    $('aside').scrollTop=0
  }
})
// Keep the orbit pivot on the same material point when the twist changes.
let previousTwist=0
const syncTwist=twist.oninput
twist.oninput=()=>{
  const delta=(+twist.value-previousTwist)*Math.PI/180
  const turn=([x,y,z])=>{
    const co=Math.cos(delta*y),si=Math.sin(delta*y)
    return [co*x+si*z,y,co*z-si*x]
  }
  center=turn(center)
  for(const entry of historyStack)entry.center=turn(entry.center)
  if(focusPoint)focusPoint=turn(focusPoint)
  targetYaw+=delta*center[1]
  yaw+=delta*center[1]
  previousTwist=+twist.value
  syncTwist()
}
twist.ondblclick=()=>{twist.value=0;twist.oninput()}
const add=(a,b,t)=>a.map((x,i)=>x+b[i]*t)
function scene(){
  const lighting=studio?{...studioSettings(),...editor.snapshot(),...lab.snapshot()}:{}
  // Keep the studio camera above its floor without limiting close orbits.
  if(studio){
    const limit=Math.asin(Math.max(-1,Math.min(1,(.1-lighting.height-center[1])/distance)))
    pitch=Math.max(pitch,limit)
    targetPitch=Math.max(targetPitch,limit)
  }
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[-sy*cp,-sp,-cy*cp],right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp]
  const aspect=Math.max(1,view.clientWidth)/Math.max(1,view.clientHeight)
  const compact=view.clientHeight<560
  const width=shapes[kind].width
  const shift=(studio ? .078 : 0)+(compact ? .045 : 0)
  return {studio,material,...lighting,magnification:zoom,lift:shift/zoom,key:[studio,kind,variant,twist.value,power.value,detail.value,light.value,material,theme,JSON.stringify(lighting)].join('/'),variant,julia:julias[variant],twist:+twist.value*Math.PI/180,forward,right,up,distance,eye:add(center,forward,-distance),kind,power:+power.value,iterations:+detail.value+Math.floor(Math.log2(zoom)*(kind===0?2:1)),
    scale:Math.max(studio?1.12:.87,Math.min(1.36,(studio?570:480)/view.clientHeight),width,width/aspect)*(studio?32/lighting.focal:1),light:light.value/100,
    palette:themes[theme].slice(1).map(c=>c.slice(1).match(/../g).map(v=>parseInt(v,16)))}
}
function select(container,index){
  Array.from($(container).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
}
function setTheme(i){
  theme=i
  $('#theme').value=themes[i][0]
  select('#colors',i)
}
function setMaterial(id){
  material=id
  editor.finish(id)
  $('#finishName').value=materials[id].name
  select('#materials',Object.keys(materials).indexOf(id))
}
let previousLook
function choose(i){
  if(shapes[i].studio){
    previousLook??={theme,material,studio}
    setTheme(shapes[i].porcelain?neutral:previousLook.theme)
    setMaterial(shapes[i].porcelain?'porcelain':previousLook.material)
    setStudio(true)
  }else if(previousLook){
    setTheme(previousLook.theme)
    setMaterial(previousLook.material)
    setStudio(previousLook.studio)
    previousLook=null
  }
  kind=i;variant=0;home()
  select('#shapes',i)
  $('#shapeName').textContent=shapes[i].name
  power.parentElement.hidden=i!==0
  $('#variant').replaceChildren(...shapes[i].variants.map((v,j)=>new Option(v,j)))
}
$('#variant').onchange=e=>{variant=+e.target.value;home();e.target.blur();request()}
// Build the controls immediately. Yield between thumbnail strips so that
// the first viewport render and input can proceed while the gallery fills.
const thumbnails=[]
function fillGallery(){
  const item=thumbnails[0]
  if(!item)return
  const {canvas,s}=item
  item.render??=renderer(s)
  const end=Math.min(s.h,item.row+8)
  const pixels=item.render.tile(item.row,end)
  canvas.getContext('2d').putImageData(new ImageData(pixels,s.w),0,item.row)
  item.row=end
  if(end===s.h)thumbnails.shift()
  if(thumbnails.length)setTimeout(fillGallery,0)
}
shapes.forEach(({name,width},i)=>{
  const b=document.createElement('button'),c=makeCanvas()
  b.title=name
  b.setAttribute('aria-label',name)
  const caption=document.createElement('span')
  caption.textContent=name==='Dodecahedral fractal'?'Dodecahedral':name
  b.append(c,caption);$('#shapes').append(b)
  kind=i;home()
  c.width=104;c.height=78
  thumbnails.push({canvas:c,row:0,s:{...scene(),w:104,h:78,scale:Math.max(.79,width-.04),lift:0,thumb:true,iterations:9,palette:[[69,91,105],[174,193,203],[234,242,242]]}})
  b.onclick=()=>{
    choose(i);request()
  }
})
choose(0)
themes.forEach(([name,...colors],i)=>{
  const b=document.createElement('button')
  b.title=name;b.style.background='linear-gradient(115deg,'+colors.join(',')+')'
  if(i===neutral){b.className='neutral';b.textContent=name}
  b.setAttribute('aria-label',name)
  b.onclick=()=>{
    if(previousLook)previousLook.theme=i
    setTheme(i)
    request()
  }
  $('#colors').append(b)
})
setTheme(0)
for(const [id,finish] of Object.entries(materials)){
  const b=document.createElement('button'),c=makeCanvas()
  b.title=finish.name;b.setAttribute('aria-label',finish.name)
  c.width=c.height=72
  const color=id==='neon'?[46,233,203]:[255,255,255]
  const sample={...scene(),material:id,properties:surfaceDefaults[id],sample:true,studio:true,eye:[0,0,3.85],forward:[0,0,-1],
    right:[1,0,0],up:[0,1,0],w:72,h:72,scale:.62,lift:0,palette:[color,color,color]}
  thumbnails.push({canvas:c,row:0,s:sample})
  b.append(c,finish.name)
  b.onclick=()=>{
    if(previousLook)previousLook.material=id
    setMaterial(id)
    request()
  }
  $('#materials').append(b)
}
setMaterial('classic')

// Keep WebGL separate from the display canvas so a context loss can switch to 2D immediately.
const surface=makeCanvas()
surface.id='webgl'
surface.hidden=true
view.after(surface)
let gpu,manual=true,driverBlocked=false
function init(){
  if(policy.forcedCPU||gpu)return
  try{gpu=createGPU(surface)}catch(e){console.warn('WebGL unavailable',e.message)}
}
function updateEngine(){
  engine.disabled=policy.forcedCPU&&!studio
  engine.title=studio?'Render settings':policy.forcedCPU?'CPU forced by URL':manual?'Enable WebGL 2':'Use CPU rendering'
  engine.setAttribute('aria-pressed',manual)
}
function blockDriver(){
  gpu=null
  driverBlocked=true
  manual=true
  surface.hidden=true
  updateEngine()
  request()
}
// Never recompile a failed shader automatically when the context comes back.
surface.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  blockDriver()
})
if(policy.allows('Auto')){
  init()
  manual=!gpu||gpu.software
}
updateEngine()
function renderTile({id,s,start,end,mask,guide}){
  const depth=new Float32Array(s.w*(end-start))
  const render=renderer(s)
  const guides=guide?new Float32Array(depth.length*4):null
  const pixels=s.linear?render.linearTile(start,end,depth,guides,mask):render.tile(start,end,depth)
  return {id,start,pixels,depth,guides}
}
function workerSource(){
  const constants='const materials='+JSON.stringify(materials)+',surfaceDefaults='+JSON.stringify(surfaceDefaults)+',studios='+JSON.stringify(studios)
  const functions=[marchRadius,develop,studioRenderer,appearance,mandelboxSettings,gasketSpheres,renderer,renderTile]
  return new Blob([constants,'\n',functions.join('\n'),`
let map,lightMap
onmessage=({data})=>{
 const {s,updateHDR,updatePhotons}=data
 if(updateHDR)map=updateHDR
 if(updatePhotons)lightMap=updatePhotons
 if(s.hdrId)s.hdr=map
 if(s.photonKey)s.photons=lightMap
 const result=renderTile(data)
 const {pixels,depth,guides}=result
 postMessage(result,[pixels.buffer,depth.buffer,...(guides?[guides.buffer]:[])])
}`],{type:'text/javascript'})
}
const pool=[]
const threads=Math.min(12,Math.max(2,(navigator.hardwareConcurrency||4)-1))
const motion=createMotionBuffer(view,ctx)
let job,serial=0,frame,timer,lastTick=0,current
const library=createLibrary()
const output=createOutput()
let cpuPixels=16000,gpuPixels=650000,phase=0
let localOnly=false
function cpuLabel(load=1){
  return localOnly?'CPU · single thread':'CPU · '+Math.max(1,Math.round(threads*load))+' workers'
}
// A host policy may refuse blob workers synchronously or report an error
// after tiles have been assigned. Keep completed samples and requeue only
// the unfinished tiles from the current job.
function useLocalCPU(error){
  if(localOnly)return
  localOnly=true
  console.warn('Workers unavailable, using the main thread',error.message||error.type)
  for(const worker of pool.splice(0)){
    worker.onmessage=worker.onerror=worker.onmessageerror=null
    worker.terminate()
    if(job&&worker.pending?.id===job.id)job.tiles.push(worker.pending.start)
  }
  const local={index:0,postMessage(task){
    const {s}=task
    task.s={...s,hdr:panoramas.get(s.hdrId),photons:job.photons}
    setTimeout(()=>{
      if(job?.id===task.id)receive.call(local,{data:renderTile(task)})
      else{local.pending=null;dispatch(local)}
    },0)
  }}
  pool.push(local)
  if(job){
    engine.textContent=cpuLabel()
    dispatch(local)
  }
}
function startWorkers(){
  let url
  try{
    url=URL.createObjectURL(workerSource())
    while(pool.length<threads){
      const worker=new Worker(url)
      worker.index=pool.length
      pool.push(worker)
      worker.onmessage=receive
      worker.onerror=worker.onmessageerror=e=>{e.preventDefault();useLocalCPU(e)}
    }
  }catch(error){useLocalCPU(error)}
  finally{if(url)URL.revokeObjectURL(url)}
}
function dispatch(worker){
  if(worker.pending||!job||job.paused||worker.index>=job.limit||!job.tiles.length)return
  const {id,s}=job
  const start=job.tiles.pop(),end=Math.min(start+job.rows,job.to)
  const mask=job.mask?.slice((start-job.from)*s.w,(end-job.from)*s.w)
  const updateHDR=s.hdrId&&worker.hdrId!==s.hdrId?panoramas.get(s.hdrId):null
  const updatePhotons=s.photonKey&&worker.photonKey!==s.photonKey?job.photons:null
  if(updateHDR)worker.hdrId=s.hdrId
  if(updatePhotons)worker.photonKey=s.photonKey
  worker.pending={id,start}
  try{worker.postMessage({id,s,start,end,mask,guide:job.guide,updateHDR,updatePhotons})}
  catch(error){useLocalCPU(error)}
}
function receive({data:{id,start,pixels,depth,guides}}){
  this.pending=null
  if(job?.id===id){
    const pos=(start-job.from)*job.s.w
    if(job.tile)job.tile(pixels,pos*4,guides)
    else job.pixels.set(pixels,pos*4)
    job.depths?.set(depth,pos)
    job.done+=depth.length
    job.update?.(job.done/job.total)
    if(job.done===job.total){
      const ready=job
      job=null
      ready.finish(ready)
    }
  }
  dispatch(this)
}
function cpu(s,{from=0,to=s.h,update,tile,mask,guide,photons,exporting=false,finish:complete=finish}={}){
  if(!pool.length)startWorkers()
  const n=s.w*(to-from)
  const limit=Math.max(1,Math.round(threads*(s.load||1)))
  const rows=localOnly?Math.max(1,Math.floor(1536/s.w)):s.preview?Math.ceil(s.h/(2*limit)):Math.max(1,Math.floor(4096/s.w))
  const tiles=[]
  let total=0
  for(let start=from;start<to;start+=rows){
    const end=Math.min(start+rows,to)
    if(mask&&!mask.subarray((start-from)*s.w,(end-from)*s.w).includes(1))continue
    tiles.push(start);total+=(end-start)*s.w
  }
  const center=(from+to)/2
  tiles.sort((a,b)=>Math.abs(b-center)-Math.abs(a-center))
  job={s,id:++serial,started:performance.now(),tiles,rows,from,to,done:0,update,tile,total,finish:complete,mask,guide,photons,limit,
    pixels:tile?null:new Uint8ClampedArray(n*4),depths:exporting?null:new Float32Array(n)}
  if(!total){
    const empty=job;job=null;complete(empty)
  }else pool.forEach(dispatch)
}
function publish(ready){
  const {s,pixels}=ready
  if(s.region){lab.publishRegion(s,pixels);return}
  if(!s.ortho)motion.remember({s,pixels,depths:ready.depths})
  if(view.width!==s.w)view.width=s.w
  if(view.height!==s.h)view.height=s.h
  ctx.putImageData(new ImageData(pixels,s.w),0,0)
  surface.hidden=true
}
function finish(ready){
  const {s}=ready
  if(s.preview){
    if(s.ortho)publish(ready)
    else motion.remember(ready)
    const elapsed=performance.now()-ready.started
    if(elapsed>55||elapsed<30)cpuPixels=Math.max(6000,Math.min(90000,cpuPixels*(elapsed>55?.8:1.14)))
    // The animation loop will project these samples at the latest pose.
    if(frame)return
    if(!s.ortho&&motion.present(current))surface.hidden=true
    rest()
  }else{
    publish(ready)
    if(s.intermediate)draw(false)
    else engine.classList.remove('busy')
  }
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(tick)
}
function moving(){
  return autoZoom||spin.checked||targetYaw!==yaw||targetPitch!==pitch||targetZoom!==zoom
}
function rest(){
  clearTimeout(timer)
  lastTick=0
  timer=setTimeout(()=>draw(false,current.cpu&&current.refW*current.refH>260000),125)
}
function tick(now){
  frame=0
  const elapsed=lastTick?now-lastTick:16
  const dt=Math.max(1,Math.min(100,elapsed))
  if(lastTick)lab.timing(elapsed)
  if(lastTick&&gpu&&!manual&&zoom<800){
    if(elapsed>27)gpuPixels=Math.max(gpu.software?24000:220000,gpuPixels*.82)
    else if(elapsed<19)gpuPixels=Math.min(1650000,gpuPixels*1.05)
  }
  lastTick=now
  const blend=1-Math.exp(-dt/85)
  const ease=(a,b)=>Math.abs(b-a)<.0001?b:a+(b-a)*blend
  if(spin.checked)targetYaw+=dt*.00024
  yaw=ease(yaw,targetYaw);pitch=ease(pitch,targetPitch)
  if(autoZoom){
    targetZoom=Math.min(maxZoom,zoom*2**(Math.max(1,Math.min(elapsed,500))/(1000*Number(speed.value))))
    advanceZoom(targetZoom)
    if(zoom>=maxZoom)setAuto(false)
  }else if(zoom!==targetZoom){
    const delta=Math.log(targetZoom/zoom)
    const next=Math.abs(delta)<.0005?targetZoom:zoom*Math.exp(Math.sign(delta)*Math.min(Math.abs(delta)*blend,dt*.005))
    advanceZoom(next)
  }
  draw(true)
  if(moving())schedule()
  else if(!job)rest()
}
function draw(preview,intermediate=false){
  const s=scene(),w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight)
  const previewGL=s.engineMode==='WebGL 2'||(!manual&&policy.allows(s.engineMode)&&!policy.windows)
  const useGPU=gpu&&!driverBlocked&&zoom<800&&(!studio?!manual:(preview&&previewGL&&!s.hdrId&&!s.imperfection&&!s.anisotropy&&!s.film&&s.reflectPower===1&&!s.fog&&s.pedestal==='None'&&s.floorMaterial==='Seamless'))
  const full=Math.min(devicePixelRatio,Math.sqrt((useGPU?3500000:1600000)/(w*h)))
  const budget=preview?(useGPU?gpuPixels:cpuPixels)*(s.load||1):intermediate?150000:Infinity
  const pixels=preview?2**(Math.round(Math.log2(budget)*2)/2):budget
  const ratio=Math.min(full,Math.sqrt(pixels/(w*h)))
  // The geometry threshold and all lighting distances depend on final resolution only.
  Object.assign(s,{w:Math.max(1,Math.round(w*ratio)),h:Math.max(1,Math.round(h*ratio)),
    refW:Math.max(1,Math.round(w*full)),refH:Math.max(1,Math.round(h*full)),
    preview,intermediate,cpu:!useGPU,offsetX:0,offsetY:0})
  if(studio&&(preview||intermediate)){
    s.level=0;s.bounces=0;s.samples=1;s.bloom=0
  }
  lab.crop(s)
  current=s
  const value=(zoom<100?zoom.toFixed(2):Math.round(zoom).toLocaleString('en-US'))+'×'
  if($('#factor').value!==value)$('#factor').value=value
  const label=useGPU?(gpu.software?'WebGL 2 · Software':'WebGL 2 · GPU'):cpuLabel(s.load)
  if(engine.textContent!==label)engine.textContent=label
  engine.classList.add('busy')
  if(useGPU){
    job=null
    try{gpu(s)}catch(e){
      console.warn('WebGL draw failed',e.message)
      blockDriver()
      return
    }
    surface.hidden=false
    if(!preview)engine.classList.remove('busy')
  }else{
    if(job&&job.s.key!==s.key)job=null
    if(!job){
      if(preview){
        // Offset each grid so successive frames contribute different surface samples.
        phase++
        s.offsetX=phase*.754877666%1-.5
        s.offsetY=phase*.569840291%1-.5
      }
      if(studio&&!preview&&!intermediate)output.begin(s)
      else cpu(s)
    }
    if(preview&&!s.ortho&&motion.present(s))surface.hidden=true
  }
}
function request(){
  if(output.exporting)return
  output.cancel()
  clearTimeout(timer)
  if(job&&!job.s.preview)job=null
  schedule()
}
document.addEventListener('visibilitychange',()=>{lastTick=0})
function setStudio(enabled){
  studio=enabled
  updateEngine()
  editor.mode(studio)
  lab.show()
  $('#normalLight').hidden=studio
  $('#studioLights').hidden=!studio
  document.body.classList.toggle('studio',studio)
  select('#modes',Number(studio))
  request()
}
on('normal',()=>setStudio(false))
on('studio',()=>setStudio(true))
engine.onclick=()=>{
  if(studio){$('#renderButton').click();return}
  if(manual){
    driverBlocked=false
    init()
    manual=!gpu
  }else manual=true
  updateEngine()
  request()
}
function toggle(hide=$('aside').hidden===false){
  $('aside').hidden=hide;$('[title="Show controls"]').hidden=!hide
  document.documentElement.style.setProperty('--side',hide?'0px':'')
  request()
}
toggle(innerWidth<=760)
on('right',()=>toggle())
$('[title="Show controls"]').onclick=()=>toggle()
on('help',()=>$('dialog').showModal())
on('full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
on('camera',output.open)
spin.onchange=request
function reset(){spin.checked=false;home();request()}
on('reset',reset)
let anchorX=0,anchorY=0,focusPoint=null
function setAuto(enabled){
  autoZoom=enabled&&zoom<maxZoom
  targetZoom=zoom
  anchorX=anchorY=0
  focusPoint=null
  auto.setAttribute('aria-pressed',autoZoom)
  auto.title=autoZoom?'Pause auto-zoom (Z)':'Start auto-zoom (Z)'
  auto.querySelector('path').setAttribute('d',autoZoom?icons.pause:icons.play)
}
auto.onclick=()=>{setAuto(!autoZoom);request()}
speed.onchange=()=>speed.blur()
function magnify(amount,x=view.clientWidth/2,y=view.clientHeight/2,focus=false){
  if(autoZoom)setAuto(false)
  targetZoom=Math.max(1,Math.min(maxZoom,targetZoom*amount))
  anchorX=x/view.clientWidth-.5
  anchorY=.5-y/view.clientHeight
  focusPoint=null
  if(focus){
    const s=scene()
    focusPoint=renderer(s).pick(anchorX*s.scale*view.clientWidth/view.clientHeight,(anchorY-s.lift)*s.scale)
  }
  request()
}
function advanceZoom(next){
  if(next<zoom){
    // Imported camera poses have no cursor path to retrace.
    if(!historyStack.length){
      const radius=Math.min(3.85,distance*zoom/next)
      if(next===1)center=[0,0,0]
      distance=radius
    }
    // Retrace the cursor-anchored path continuously, including partial steps.
    while(historyStack.length&&historyStack.at(-1).zoom>=next){
      const last=historyStack.pop()
      ;({center,distance,zoom}=last)
    }
    if(next<zoom&&historyStack.length){
      const last=historyStack.at(-1)
      const t=Math.log(next/zoom)/Math.log(last.zoom/zoom)
      center=center.map((v,i)=>v+(last.center[i]-v)*t)
      distance+=(last.distance-distance)*t
    }
  }else{
    const s=scene(),u=anchorX*s.scale*view.clientWidth/view.clientHeight,v=(anchorY-(autoZoom?0:s.lift))*s.scale
    const {pick}=renderer(s)
    let point=focusPoint||pick(u,v)
    // The central ray can pass through a hole in the lattice. Steer toward
    // the nearest sampled surface instead of flying through the empty center.
    let steering=false
    if(autoZoom&&!point){
      for(let i=1;!point&&i<=64;i++){
        const r=.007*i*s.scale,angle=i*2.399963
        point=pick(r*Math.cos(angle),r*Math.sin(angle))
      }
      if(!point){setAuto(false);return}
      steering=true
    }
    historyStack.push({center,distance,zoom})
    const depth=point?point.reduce((sum,p,i)=>sum+(p-s.eye[i])*s.forward[i],0):distance
    const step=1-zoom/next
    // Change the pivot without jumping the eye when the ray hits a new surface.
    const pivot=s.ortho?distance:Math.max(distance*.25,Math.min(distance*2,depth))
    distance=Math.max(1e-12,pivot*(1-step))
    center=add(s.eye,s.forward,pivot)
    if(steering){
      const lateral=add(point,s.forward,pivot-depth)
      center=center.map((x,i)=>x+(lateral[i]-x)*Math.min(1,step*3))
    }else if(focusPoint){
      const t=Math.log(next/zoom)/Math.log(targetZoom/zoom)
      center=center.map((v,i)=>v+(focusPoint[i]-v)*t)
    }else center=add(add(center,s.right,u*pivot*step),s.up,v*pivot*step)
  }
  zoom=next
}
on('plus',()=>magnify(2));on('minus',()=>magnify(.5))
view.onwheel=e=>{e.preventDefault();const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1)
  magnify(Math.exp(Math.max(-.55,Math.min(.55,-pixels*(e.ctrlKey?.009:.0028)))),e.offsetX,e.offsetY)}
view.ondblclick=e=>magnify(2,e.offsetX,e.offsetY,true)
const pointers=new Map()
let pinch
view.oncontextmenu=e=>e.preventDefault()
view.onpointerdown=e=>{
  if(editor.focusAt(e)){e.preventDefault();return}
  view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
}
view.onlostpointercapture=e=>{pointers.delete(e.pointerId);pinch=null}
function orbit(x,y){
  targetYaw-=x;targetPitch=Math.max(-1.56,Math.min(1.56,targetPitch+y));request()
}
view.onpointermove=e=>{
  const prev=pointers.get(e.pointerId)
  if(!prev)return
  pointers.set(e.pointerId,e)
  if(pointers.size===2){
    const [a,b]=pointers.values(),d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
    if(!pinch)pinch=d
    if(d>0&&pinch>0&&d!==pinch){
      magnify(d/pinch,(a.offsetX+b.offsetX)/2,(a.offsetY+b.offsetY)/2);pinch=d
    }
    return
  }
  const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY
  if(e.shiftKey||e.buttons===2){
    const s=scene(),k=distance*s.scale/view.clientHeight
    center=add(add(center,s.right,-dx*k),s.up,dy*k);request()
  }else orbit(dx*.006,dy*.006)
}
window.onkeydown=e=>{
  if(e.key==='Escape')editor.arm(false)
  if(e.target.matches('select')||e.target.matches('input')&&e.key.startsWith('Arrow')||$('dialog[open]')||e.ctrlKey||e.metaKey)return
  if(e.repeat&&['s','z','h'].includes(e.key.toLowerCase()))return
  const action={s:()=>setStudio(!studio),z:auto.onclick,r:reset,h:()=>toggle(),'+':()=>magnify(2),'=':()=>magnify(2),'-':()=>magnify(.5),
    arrowleft:()=>orbit(-.1,0),arrowright:()=>orbit(.1,0),arrowup:()=>orbit(0,-.1),arrowdown:()=>orbit(0,.1)}[e.key.toLowerCase()]
  if(action){e.preventDefault();action()}
}
window.onresize=request
setTimeout(fillGallery,0)
