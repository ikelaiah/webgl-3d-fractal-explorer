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
const neutral=themes.findIndex(([name])=>name==='Neutral')
let material='classic'
let variant=0,targetYaw,targetPitch,targetZoom
const policy=rendererPolicy(navigator,location.search)
const view=$('#view'),ctx=view.getContext('2d',{willReadFrequently:policy.windows}),spin=$('#spin'),engine=$('#engine')
const auto=$('#auto'),speed=$('#speed')
let autoZoom=false,studio=false,explorer
const maxZoom=1e8
const makeCanvas=()=>document.createElement('canvas')
let kind=0,theme=0,yaw,pitch,center,distance,zoom,historyStack
function home(){
  explorer?.refresh()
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
const shapeForm=slider('Shape adjustment',-100,100,0,'%')
shapeForm.id='form'
shapeForm.ondblclick=()=>{shapeForm.value=0;shapeForm.oninput()}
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
let editor,lab,photo
function applyPreset(name){
  editor?.resetSet();lab?.resetLights()
  preset.value=name
  for(const {input,get} of bindings){
    input.value=get(presets[name])
    input.sync?.()
  }
  background.value='Gradient'
  photo?.resetLights()
  showBackground()
}
applyPreset('Product photography')
editor=createStudioControls()
lab=createLab()
photo=createPhotography()
const cameraPath=createCameraPath()
createBenchmark()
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
    $('#panelBody').scrollTop=0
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
  lighting.form=+shapeForm.value/100
  // Keep the studio camera above its floor without limiting close orbits.
  if(studio){
    photo.prepare(lighting)
    const floor=lighting.placement==='Wall mounted'?-Infinity:lighting.contactY??-lighting.height
    const limit=Math.asin(Math.max(-1,Math.min(1,(.1+floor-center[1])/distance)))
    pitch=Math.max(pitch,limit)
    targetPitch=Math.max(targetPitch,limit)
  }
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[-sy*cp,-sp,-cy*cp],right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp]
  const aspect=Math.max(1,view.clientWidth)/Math.max(1,view.clientHeight)
  const compact=view.clientHeight<560
  const width=shapes[kind].width
  const shift=(studio ? .078 : 0)+(compact ? .045 : 0)
  const pixels=policy.windows?1600000:3500000
  const refH=Math.max(1,Math.round(Math.min(view.clientHeight*devicePixelRatio,Math.sqrt(pixels/aspect))))
  return {studio,material,...lighting,refH,magnification:zoom,lift:shift/zoom,key:[studio,kind,variant,twist.value,power.value,detail.value,light.value,material,theme,JSON.stringify(lighting)].join('/'),variant,julia:julias[variant],twist:+twist.value*Math.PI/180,forward,right,up,distance,eye:add(center,forward,-distance),kind,power:+power.value,iterations:+detail.value+Math.floor(Math.log2(zoom)*(kind===0?2:1)),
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
function choose(i,variation=0){
  if(shapes[i].porcelain){
    previousLook??={theme,material}
    setTheme(neutral)
    setMaterial('porcelain')
  }else if(previousLook){
    setTheme(previousLook.theme)
    setMaterial(previousLook.material)
    previousLook=null
  }
  kind=i;variant=variation;home()
  shapeForm.value=0;shapeForm.sync()
  shapeForm.parentElement.firstChild.nodeValue=shapes[i].parameter
  shapeForm.setAttribute('aria-label',shapes[i].parameter)
  select('#shapes',i)
  $('#shapeName').textContent=shapes[i].name
  power.parentElement.hidden=i!==0
  $('#variant').replaceChildren(...shapes[i].variants.map((v,j)=>new Option(v,j)))
  galleryUI.refresh()
}
$('#variant').onchange=e=>{variant=+e.target.value;galleryUI.refresh();home();e.target.blur();request()}
// Decode two sprite sheets instead of tracing gallery
// scenes on the UI thread each time the page opens.
function swatch(index,columns,count){
  const el=document.createElement('i')
  const rows=Math.ceil(count/columns)
  el.className='swatch'
  el.style.backgroundSize=columns*100+'% '+rows*100+'%'
  el.style.backgroundPosition=(index%columns)*100/(columns-1)+'% '+Math.floor(index/columns)*100/(rows-1)+'%'
  return el
}
const galleryUI=createGallery()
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
  const b=document.createElement('button')
  b.title=finish.name;b.setAttribute('aria-label',finish.name)
  b.append(swatch($('#materials').childElementCount,9,Object.keys(materials).length),finish.name)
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
let normalDevice,noticeTimer
function gpuNotice(message){
  const el=$('#gpuNotice')
  clearTimeout(noticeTimer)
  el.hidden=!message
  el.textContent=message
  if(message)noticeTimer=setTimeout(()=>{el.hidden=true},7000)
}
function closeNormalGPU(reuse=false){
  if(normalDevice){
    if(reuse)parkGraphics(normalDevice)
    else normalDevice.close()
  }
  normalDevice=null
}
function failNormalGPU(error){
  closeNormalGPU()
  clearGraphics()
  manual=true
  updateEngine()
  gpuNotice(error.message+' · Using CPU')
  request(!!opening)
}
// The old canvas stays visible during compilation. Keep one outstanding
// strip and only the latest camera request, even during continuous motion.
function drawWindowsGPU(s){
  if(normalDevice?.kind!==s.kind||normalDevice.variant!==s.variant){
    closeNormalGPU(true)
    try{normalDevice=takeGraphics('Normal',s.kind,s.variant)}
    catch(e){failNormalGPU(e);return}
    normalDevice.budget??=2048
  }
  const d=normalDevice
  d.next=s
  if(!d.ready)engine.textContent='Testing GPU · Cancel'
  if(d.busy)return
  d.busy=true
  paintGPU(d).catch(e=>{
    if(normalDevice===d)failNormalGPU(e)
  }).finally(()=>{d.busy=false})
}
async function paintGPU(d){
  if(!d.ready){
    const probe={...d.next,w:32,h:24,refH:24}
    const check=await d.strip(probe,0,24)
    if(!check.pixels[3])throw Error('WebGL test failed')
  }
  while(d===normalDevice&&d.next){
    const s=d.next
    d.next=null
    // Keep the opening image until the first interaction. If input arrived
    // during the probe, d.next already contained the new camera instead.
    if(s.cached){
      engine.textContent='WebGL 2 · Ready'
      return
    }
    const pixels=new Uint8ClampedArray(s.w*s.h*4)
    const started=performance.now()
    let y=0
    while(y<s.h){
      const rows=stripRows(s.w,d.budget,s.h-y)
      const start=performance.now()
      const result=await d.strip(s,y,rows)
      if(d!==normalDevice||current.cpu||output.exporting)return
      if(current!==s&&(!s.preview||!current.preview||current.key!==s.key))break
      if(performance.now()-started>8000)throw Error('WebGL frame too slow')
      pixels.set(result.pixels,4*s.w*y)
      y+=rows
      const ms=Math.max(1,performance.now()-start)
      if(y<s.h||rows*s.w>=d.budget*.75)d.budget=stripBudget(d.budget,rows*s.w,ms,65536)
      if(!s.preview)engine.textContent='WebGL 2 · '+Math.floor(100*y/s.h)+'%'
    }
    if(y!==s.h)continue
    if(view.width!==s.w)view.width=s.w
    if(view.height!==s.h)view.height=s.h
    ctx.putImageData(new ImageData(pixels,s.w),0,0)
    engine.textContent='WebGL 2 · GPU'
    completeGPU(s,started,'WebGL 2',d.device)
  }
}
// GPU navigation uses completed frame times. A large gap after switching
// shapes may include compilation, so growth and reduction are both bounded.
let normalPixels=16000,studioPixels=12000
function completeGPU(s,started,backend,device){
  const elapsed=performance.now()-started
  if(s.preview){
    const pixels=s.w*s.h/(s.load||1)
    if(s.studio)studioPixels=previewBudget(studioPixels,pixels,elapsed)
    else normalPixels=previewBudget(normalPixels,pixels,elapsed)
  }
  lab.record(s,backend,elapsed,device)
  if(current!==s||frame||output.exporting)return
  if(s.intermediate)draw(false)
  else if(!s.preview)engine.classList.remove('busy')
}

// Keep the most recent camera pose while a Studio strip is in flight.
// Previews and final passes share the scheduler so they never race a readback.
const cadence=createCadence()
const tuning=navigationTuner()
let studioQueued,studioDrawing=false,bitmapContext
function showStudioBitmap(bitmap){
  if(surface.width!==bitmap.width)surface.width=bitmap.width
  if(surface.height!==bitmap.height)surface.height=bitmap.height
  bitmapContext.transferFromImageBitmap(bitmap)
  surface.hidden=false
}
async function drawStudioGPU(next,session){
  studioQueued={next,session}
  if(studioDrawing)return
  studioDrawing=true
  try{
    while(studioQueued){
      const {next,session:flight}=studioQueued
      const s=flight?.forecast||next
      studioQueued=null
      const live=()=>flight?cadence.live(flight):!output.exporting&&(current===s||
        (s.preview&&current.preview&&current.key===s.key))
      if(!live())continue
      try{
        const backend=await lab.hardware.choose(s)
        if(!backend)throw Error('GPU unavailable')
        const start=performance.now()
        if(bitmapContext===undefined){
          try{bitmapContext=surface.getContext('bitmaprenderer')}
          catch{bitmapContext=null}
        }
        if(flight?.options.native){
          flight.processor??=displayProcessor()
          const pixels=await nativeMotion(s,backend,live,flight.processor)
          if(!pixels||!live())continue
          if(view.width!==s.refW)view.width=s.refW
          if(view.height!==s.refH)view.height=s.refH
          ctx.putImageData(new ImageData(pixels,s.refW),0,0)
          surface.hidden=true
          cadence.traced(flight,backend,null,performance.now()-start)
          continue
        }
        const camera=bitmapContext?()=>current:null
        const stream=flight&&camera?{...flight.options,id:flight.id,
          upscale:flight.options.upscale&&(!flight.duration||flight.duration<Math.max(55,3000/flight.options.fps)),
          cursor:zoom!==targetZoom?[.5+anchorX,.5-anchorY]:[-1,-1]}:null
        const result=await lab.hardware.submit({backend,camera,stream},s,0,s.h,null,live,()=>{})
        if(!result||!live()){result?.bitmap?.close();continue}
        if(result.stats){
          cadence.traced(flight,backend,result.stats,performance.now()-start)
          continue
        }
        if(result.bitmap)showStudioBitmap(result.bitmap)
        else{
          const pixels=await developViewport(s,result.pixels,1,live)
          if(!live())continue
          if(view.width!==s.w)view.width=s.w
          if(view.height!==s.h)view.height=s.h
          ctx.putImageData(new ImageData(pixels,s.w),0,0)
          surface.hidden=true
        }
        completeGPU(s,start,backend.name,backend.device)
      }catch(error){
        if(!studio||output.exporting||$('#device').value!==s.engineMode||current.kind!==s.kind)continue
        studioQueued=null
        lab.hardware.disable(s.engineMode)
        $('#device').value='CPU'
        lab.cadence.show()
        gpuNotice(error.message+' · Using CPU')
        request()
      }
    }
  }finally{studioDrawing=false}
}
function init(){
  if(policy.forcedCPU||policy.windows||gpu)return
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
if(policy.windows)manual=policy.forcedCPU
else if(policy.allows('Auto')){
  init()
  manual=!gpu||gpu.software
}
updateEngine()
function renderTile({id,s,start,end,mask,guide}){
  // Linear Studio tiles carry depth in the first pass geometry buffer.
  const n=s.w*(end-start)
  const depth=s.linear?null:new Float32Array(n)
  if(s.antialias){
    // A rotated two-point grid softens narrow highlights and stair-stepped
    // edges. Keep the first sample's depth for subsequent camera motion.
    const pixels=renderer({...s,offsetX:-.25,offsetY:.25}).tile(start,end,depth)
    const other=renderer({...s,offsetX:.25,offsetY:-.25}).tile(start,end)
    for(let i=0;i<pixels.length;i++)pixels[i]=(pixels[i]+other[i]+1)>>1
    return {id,start,pixels,depth}
  }
  const render=renderer(s)
  const guides=guide?new Float32Array(n*4):null
  const pixels=s.linear?render.linearTile(start,end,depth,guides,mask):render.tile(start,end,depth)
  return {id,start,pixels,depth,guides}
}
function workerSource(){
  const constants='const materials='+JSON.stringify(materials)+',surfaceDefaults='+JSON.stringify(surfaceDefaults)+',studios='+JSON.stringify(studios)
  const functions=[gasketLimit,foldDepth,marchRadius,develop,developSteps,studioRenderer,appearance,mandelboxSettings,gasketSpheres,renderer,renderTile]
  return new Blob([constants,'\n',functions.join('\n'),`
let map,lightMap
onmessage=({data})=>{
 const {s,updateHDR,updatePhotons}=data
 if(data.photonPass){
   const photons=renderer(s).photons()
   postMessage(photons,[photons.buffer]);return
 }
 if(updateHDR)map=updateHDR
 if(updatePhotons)lightMap=updatePhotons
 if(s.hdrId)s.hdr=map
 if(s.photonKey)s.photons=lightMap
 const result=renderTile(data)
 const {pixels,depth,guides}=result
 postMessage(result,[pixels.buffer,...(depth?[depth.buffer]:[]),...(guides?[guides.buffer]:[])])
}`],{type:'text/javascript'})
}
const pool=[]
const motion=createMotionBuffer(view,ctx,policy.windows?110000:315000)
let job,serial=0,frame,timer,lastTick=0,current
const navigation=navigationCalibration()
const projection=studioMotion(motion,(pose,data)=>{
  if(!current?.preview||!current.cpu||current.key!==pose.key||output.exporting||!moving())return false
  if(view.width!==data.width)view.width=data.width
  const h=data.pixels.length/(4*data.width)
  if(view.height!==h)view.height=h
  ctx.putImageData(new ImageData(data.pixels,data.width),0,0)
  surface.hidden=true
  return true
})
function motionFor(s){
  return policy.windows&&s.studio&&!localOnly?projection:motion
}
const library=createLibrary()
const output=createOutput()
explorer=createExplorer()
let cpuPixels=policy.windows?8192:16000,gpuPixels=650000,phase=0
let localOnly=false,previewRate=100
const refine=$('#refine')
let refineTimer
function offerRefinement(s){
  clearTimeout(refineTimer)
  refine.hidden=!s.reduced
  refine.textContent='Full detail'
  if(!s.reduced||localOnly||s.battery)return
  // A brief idle period avoids tracing a full frame between slider edits.
  refineTimer=setTimeout(()=>{
    if(current===s&&!frame&&!job&&!output.active&&!moving()&&!document.hidden&&!$('dialog[open]'))refine.click()
  },s.studio?120:750)
}
refine.onclick=()=>{
  clearTimeout(refineTimer)
  if(job?.s.fullDetail){
    job=null
    current.reduced=true
    engine.classList.remove('busy')
    engine.textContent=cpuLabel()
    refine.textContent='Full detail'
    return
  }
  opening=null
  refine.hidden=true
  draw(false,false,true)
}
function cpuLabel(load=1,count=lab.workerLimit(load)){
  return localOnly?'CPU · single thread':'CPU · '+count+(count===1?' worker':' workers')
}
// A host policy may refuse blob workers synchronously or report an error
// after tiles have been assigned. Keep completed samples and requeue only
// the unfinished tiles from the current job.
function useLocalCPU(error){
  if(localOnly)return
  localOnly=true
  projection.stop()
  console.warn('Workers unavailable, using the main thread',error.message||error.type)
  for(const worker of pool.splice(0)){
    worker.onmessage=worker.onerror=worker.onmessageerror=null
    clearTimeout(worker.timeout)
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
function resizeWorkers(){
  if(localOnly||output.exporting)return
  const limit=lab.workerLimit()
  if(job){job=null;output.cancel()}
  for(const worker of pool.splice(limit)){
    worker.onmessage=worker.onerror=worker.onmessageerror=null
    clearTimeout(worker.timeout)
    worker.terminate()
  }
  if(current?.cpu&&!current.cached)request()
}
function startWorkers(limit){
  let url
  try{
    url=URL.createObjectURL(workerSource())
    while(pool.length<limit){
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
  const task=job.tiles.pop()
  const start=job.grid?task.start:task,end=job.grid?task.end:Math.min(start+job.rows,job.to)
  const scene=job.grid?{...s,w:task.width,left:task.left,frameWidth:s.w,frameHeight:s.h}:s
  const mask=job.mask?.slice((start-job.from)*s.w,(end-job.from)*s.w)
  const updateHDR=s.hdrId&&worker.hdrId!==s.hdrId?panoramas.get(s.hdrId):null
  const updatePhotons=s.photonKey&&worker.photonKey!==s.photonKey?job.photons:null
  if(updateHDR)worker.hdrId=s.hdrId
  if(updatePhotons)worker.photonKey=s.photonKey
  worker.pending={id,start:task}
  // Some blocked workers never raise an error. Watch the small interactive
  // tiles. Deliberately expensive path tracing and exports can take longer.
  if(policy.windows&&!localOnly&&!job.exporting&&(s.preview||!s.level)){
    worker.timeout=setTimeout(()=>useLocalCPU(Error('Worker stopped responding')),5000)
  }
  try{worker.postMessage({id,s:scene,start,end,mask,guide:job.guide,updateHDR,updatePhotons})}
  catch(error){useLocalCPU(error)}
}
function receive({data:{id,start,pixels,depth,guides}}){
  clearTimeout(this.timeout)
  const task=this.pending?.start
  this.pending=null
  if(job?.id===id){
    const pos=(start-job.from)*job.s.w
    if(job.grid){
      for(let y=start;y<task.end;y++){
        const i=(y-start)*task.width,dst=y*job.s.w+task.left
        job.pixels.set(pixels.subarray(4*i,4*(i+task.width)),4*dst)
        job.depths.set(depth.subarray(i,i+task.width),dst)
      }
    }else{
      if(job.tile)job.tile(pixels,pos*4,guides)
      else job.pixels.set(pixels,pos*4)
      job.depths?.set(depth,pos)
    }
    job.done+=pixels.length/4
    // Give new edges and the zoom target to the next projection early.
    // Zero depths mark all pixels still waiting for a worker.
    if(job.grid&&!job.sent&&job.done>=job.total/3&&job.done<job.total&&moving()&&!localOnly){
      job.sent=true
      projection.remember({s:job.s,pixels:job.pixels,depths:job.depths,partial:true})
    }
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
  const n=s.w*(to-from)
  const grid=policy.windows&&s.studio&&s.preview&&!s.ortho&&!s.distortion&&!localOnly
  const cap=localOnly?1:lab.workerLimit(s.load)
  const limit=grid&&moving()&&$('#workers').value==='auto'?navigation.limit(cap):cap
  const tilePixels=localOnly?(policy.windows?768:1536):policy.windows&&!exporting?2048:4096
  let rows=Math.max(1,Math.floor(tilePixels/s.w))
  if(s.preview&&!localOnly){
    const split=Math.ceil(s.h/(2*limit))
    rows=policy.windows?Math.min(rows,split):split
  }
  const focus=zoom!==targetZoom?[.5+anchorX,.5-anchorY]:[.5,.5-s.lift]
  const tiles=grid?navigationTiles(s.w,s.h,limit,tilePixels,focus,projection.priority(s)):[]
  let total=grid?n:0
  if(!grid)for(let start=from;start<to;start+=rows){
    const end=Math.min(start+rows,to)
    if(mask&&!mask.subarray((start-from)*s.w,(end-from)*s.w).includes(1))continue
    tiles.push(start);total+=(end-start)*s.w
  }
  const needed=Math.min(limit,tiles.length)
  if(!localOnly&&pool.length<needed)startWorkers(needed)
  const center=(from+to)/2
  if(!grid)tiles.sort((a,b)=>Math.abs(b-center)-Math.abs(a-center))
  job={s,grid,exporting,id:++serial,started:performance.now(),tiles,rows,from,to,done:0,update,tile,total,finish:complete,mask,guide,photons,limit,
    pixels:tile?null:new Uint8ClampedArray(n*4),depths:exporting||tile?null:new Float32Array(n)}
  if(grid)engine.textContent=cpuLabel(s.load,limit)
  if(!total){
    const empty=job;job=null;complete(empty)
  }else pool.forEach(dispatch)
}
function publish(ready){
  const {s,pixels}=ready
  if(s.region){lab.publishRegion(s,pixels);return}
  photo.paint(ready)
  if(!s.ortho&&!s.distortion)motionFor(s).remember({s,pixels,depths:ready.depths})
  if(view.width!==s.w)view.width=s.w
  if(view.height!==s.h)view.height=s.h
  ctx.putImageData(new ImageData(pixels,s.w),0,0)
  surface.hidden=true
}
function finish(ready){
  const {s}=ready
  lab.record(s,cpuLabel(s.load,ready.limit),performance.now()-ready.started)
  if(s.preview){
    const stationary=policy.windows&&!frame&&s===current
    if(s.ortho||s.distortion||stationary)publish(ready)
    else motionFor(s).remember({s,pixels:ready.pixels,depths:ready.depths})
    const elapsed=Math.max(1,performance.now()-ready.started)
    if(policy.windows){
      previewRate=ready.total/elapsed
      cpuPixels=Math.max(2048,Math.min(48000,previewRate*55))
    }else if(elapsed>55||elapsed<30)cpuPixels=Math.max(6000,Math.min(90000,cpuPixels*(elapsed>55?.8:1.14)))
    // The animation loop will project these samples at the latest pose.
    if(frame)return
    if(!s.ortho&&!s.distortion&&!stationary&&motionFor(current).present(current))surface.hidden=true
    rest()
  }else{
    publish(ready)
    if(s.intermediate)draw(false)
    else{
      engine.classList.remove('busy')
      engine.textContent=cpuLabel(s.load)
      offerRefinement(s)
    }
  }
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(tick)
}
function moving(){
  return explorer.flying||cameraPath.playing||autoZoom||spin.checked||targetYaw!==yaw||targetPitch!==pitch||targetZoom!==zoom
}
function adaptiveStudio(s){
  return s.studio&&!$('#quality').selectedIndex&&!lab.region&&
    (s.engineMode==='CPU'||s.engineMode==='Auto'&&!lab.hardware.supports(s))
}
function rest(){
  clearTimeout(timer)
  lastTick=0
  timer=setTimeout(()=>{
    const target=current.refW*current.refH
    const previewPixels=policy.windows?(studio?studioPixels:normalPixels):gpuPixels
    // A reduced Studio frame already fills the gap before full detail.
    // Do not insert a second intermediate render on that path.
    const reduced=policy.windows&&adaptiveStudio(current)&&!current.battery&&!localOnly
    const intermediate=current.cpu?target>260000&&!reduced&&(!policy.windows||interactiveBudget(previewRate,studio)>260000):
      target>1.5*refinementBudget(previewPixels)&&previewPixels<260000
    draw(false,intermediate)
  },125)
}
// Only the untouched starting pose is cached. Display the same projection as
// scene(), so picking works before any worker has started. A late image must
// never overwrite a camera change, even when the first request failed.
let opening=policy.windows?new Image():null
if(opening){
  opening.onload=()=>{if(opening)request(true)}
  opening.onerror=()=>{if(opening)request()}
  opening.src='previews/mandelbulb.webp'
  setTimeout(()=>{if(opening&&!opening.naturalWidth)request()},3000)
}
function paintOpening(){
  if(!opening.naturalWidth)return
  const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight)
  const ratio=Math.min(devicePixelRatio,Math.sqrt(1600000/(w*h)))
  const s=scene()
  view.width=Math.max(1,Math.round(w*ratio))
  view.height=Math.max(1,Math.round(h*ratio))
  current={...s,w:view.width,h:view.height,refW:view.width,refH:view.height,cpu:true,cached:true}
  const x=view.width/2,y=view.height*(.5-s.lift),size=.87*view.height/s.scale
  const sky=ctx.createRadialGradient(x,y,0,x,y,2*view.height)
  for(let i=0;i<=32;i++){
    const g=1/(1+9*(i/16)**2)
    sky.addColorStop(i/32,'rgb('+(4+9*g)+','+(7+17*g)+','+(12+21*g)+')')
  }
  ctx.fillStyle=sky
  ctx.fillRect(0,0,view.width,view.height)
  ctx.drawImage(opening,x-size/2,y-size/2,size,size)
  refine.hidden=false
  if(manual)engine.textContent='CPU · Ready'
  else drawWindowsGPU(current)
  engine.classList.remove('busy')
  $('#factor').value='1.00×'
}
function tick(now){
  frame=0
  if(opening){paintOpening();return}
  const elapsed=lastTick?now-lastTick:16
  if(lastTick&&policy.windows&&current?.studio&&current.cpu&&current.preview&&$('#workers').value==='auto'){
    navigation.sample(elapsed)
  }
  const dt=Math.max(1,Math.min(100,elapsed))
  if(lastTick&&gpu&&current?.preview&&!current.cpu){
    // Direct WebGL presentation is asynchronous. Use the actual animation
    // interval instead of timing the non-blocking drawArrays call.
    const pixels=current.w*current.h/(current.load||1)
    const learned=current.studio&&!gpu.software&&moving()?
      tuning.measure(current,'Direct',gpuPixels,pixels,elapsed,gpu.gpuMs):null
    gpuPixels=learned??previewBudget(gpuPixels,pixels,elapsed,gpu.software?160000:1650000)
  }
  lastTick=now
  const blend=1-Math.exp(-dt/85)
  const ease=(a,b)=>Math.abs(b-a)<.0001?b:a+(b-a)*blend
  explorer.advance(now)
  if(cameraPath.playing)cameraPath.advance(now)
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
  if(draw(true,false,false,now))return
  if(moving())schedule()
  else if(!job)rest()
}
function draw(preview,intermediate=false,fullDetail=false,now=performance.now()){
  const s=scene(),w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight)
  // Lens and aperture animate with the camera. Keep completed previews
  // presentable while a slower device is tracing the next pose.
  if(preview&&cameraPath.playing)s.key='path/'+cameraPath.run
  if(preview&&output.reuse(s,w,h))return true
  if(preview)photo.clearOverlay()
  const previewGL=!policy.windows&&(s.engineMode==='WebGL 2'||(!manual&&policy.allows(s.engineMode)))
  const precise=gpuPrecisionSafe(s)
  const windowsGPU=policy.windows&&!policy.forcedCPU&&!studio&&!manual&&precise
  const studioGPU=policy.windows&&studio&&(preview||intermediate)&&lab.hardware.supports(s)
  const useGPU=windowsGPU||studioGPU||gpu&&!driverBlocked&&precise&&(!studio?!manual:((preview||intermediate)&&previewGL&&s.placement!=='Wall mounted'&&!s.imperfection&&!s.anisotropy&&!s.film&&!s.fog&&!(s.properties[3]>.01&&s.caustics)))
  const full=Math.min(devicePixelRatio,Math.sqrt((useGPU&&!policy.windows?3500000:1600000)/(w*h)))
  const adaptive=policy.windows&&!useGPU&&!fullDetail&&(!studio||adaptiveStudio(s))
  let settled=adaptive?interactiveBudget(previewRate,studio):Infinity
  if(adaptive&&studio&&!s.battery&&!localOnly){
    // Spend roughly a quarter second on the stationary preview. Small
    // viewports can go straight to full detail.
    settled=Math.max(24000,Math.min(150000,Math.round(previewRate*250)))
    if(w*h*full*full<=settled*1.5)settled=Infinity
  }
  if(preview&&studio&&moving()){
    if(studioGPU&&policy.resolve(s.engineMode)==='WebGL 2'){
      const options=lab.cadence.settings()
      if(!options.native)studioPixels=tuning.seed(s,options.profile,studioPixels)
    }else if(useGPU&&!policy.windows&&!gpu.software)gpuPixels=tuning.seed(s,'Direct',gpuPixels)
  }
  const previewPixels=windowsGPU?normalPixels:studioGPU?studioPixels:useGPU?gpuPixels:cpuPixels
  const budget=preview?previewPixels*(s.load||1):intermediate?(useGPU?refinementBudget(previewPixels):150000):settled
  const pixels=preview?2**(Math.round(Math.log2(budget)*2)/2):budget
  const ratio=Math.min(full,Math.sqrt(pixels/(w*h)))
  // The geometry threshold and all lighting distances depend on final resolution only.
  Object.assign(s,{w:Math.max(1,Math.round(w*ratio)),h:Math.max(1,Math.round(h*ratio)),
    refW:Math.max(1,Math.round(w*full)),refH:Math.max(1,Math.round(h*full)),
    preview,intermediate,fullDetail,reduced:!preview&&!intermediate&&ratio<full,cpu:!useGPU,offsetX:0,offsetY:0})
  if(policy.windows&&!studio&&!useGPU&&!preview&&!intermediate&&!s.reduced&&!localOnly){
    s.antialias=true
  }
  const studioEngine=studioGPU&&policy.resolve(s.engineMode)
  const options=studioEngine==='WebGL 2'&&preview&&moving()?lab.cadence.settings():null
  if(!options)cadence.reset()
  else if(options.native){s.w=s.refW;s.h=s.refH}
  else if(s.ortho||s.distortion)options.reproject=options.temporal=options.cache=options.predict=false
  if(studio&&(preview||intermediate)&&!options?.native){
    s.level=0;s.bounces=0;s.samples=1;s.bloom=0
  }
  lab.crop(s)
  current=s
  const value=(zoom<100?zoom.toFixed(2):Math.round(zoom).toLocaleString('en-US'))+'×'
  if($('#factor').value!==value)$('#factor').value=value
  const label=studioGPU?studioEngine+' · GPU':useGPU?(gpu?.software?'WebGL 2 · Software':'WebGL 2 · GPU'):cpuLabel(s.load)
  if(!(preview&&job?.grid&&!useGPU)&&engine.textContent!==label)engine.textContent=label
  engine.classList.add('busy')
  if(useGPU){
    job=null
    if(windowsGPU){drawWindowsGPU(s);return}
    if(studioGPU){
      const flight=options?cadence.update(s,options,now):null
      if(!flight||flight.submit(now,options.fps))drawStudioGPU(s,flight)
      return
    }
    const started=performance.now()
    try{gpu(s)}catch(e){
      console.warn('WebGL draw failed',e.message)
      blockDriver()
      return
    }
    surface.hidden=false
    const device=gpu.device
    requestAnimationFrame(()=>{
      if(!current.cpu&&current.key===s.key)lab.record(s,'WebGL 2',performance.now()-started,device)
    })
    if(intermediate)requestAnimationFrame(()=>{if(current===s&&!frame&&!output.exporting)draw(false)})
    else if(!preview)engine.classList.remove('busy')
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
      else if(policy.windows&&!preview&&!intermediate){
        if(fullDetail){refine.hidden=false;refine.textContent='Stop'}
        let last=-1
        cpu(s,{update:f=>{
          const percent=Math.floor(100*f)
          if(percent===last)return
          last=percent
          engine.textContent=cpuLabel(s.load)+' · '+percent+'%'
        }})
      }else cpu(s)
    }
    if(preview&&!s.ortho&&!s.distortion&&(!policy.windows||moving())&&motionFor(s).present(s))surface.hidden=true
  }
}
function request(keepOpening=false){
  explorer?.cancel()
  if(cameraPath.playing)cameraPath.stop()
  if(output.exporting)return
  clearTimeout(refineTimer)
  if(keepOpening!==true)opening=null
  output.cancel()
  refine.hidden=true
  refine.textContent='Full detail'
  clearTimeout(timer)
  if(job&&!job.s.preview)job=null
  schedule()
}
document.addEventListener('visibilitychange',()=>{lastTick=0})
function setStudio(enabled){
  if(enabled)closeNormalGPU(true)
  else{projection.stop();lab.hardware.release(true);surface.hidden=true}
  studio=enabled
  photo.sync()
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
  if(policy.windows){
    if(policy.forcedCPU)return
    manual=!manual
    closeNormalGPU()
    if(manual)clearGraphics()
    gpuNotice('')
    updateEngine()
    request()
    return
  }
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
  request(true)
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
  explorer.cancel()
  if(editor.focusAt(e)){e.preventDefault();return}
  view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
}
function endGesture(e){
  pointers.delete(e.pointerId)
  pinch=null
  if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId)
}
view.onpointerup=view.onpointercancel=view.onlostpointercapture=endGesture
window.addEventListener('blur',()=>{
  for(const pointer of pointers.values())endGesture(pointer)
})
function orbit(x,y){
  if(explorer.steer(x,y))return
  targetYaw-=x;targetPitch=Math.max(-1.56,Math.min(1.56,targetPitch+y));request()
}
view.onpointermove=e=>{
  const prev=pointers.get(e.pointerId)
  if(!prev)return
  if(!e.buttons&&e.pointerType==='mouse'){endGesture(e);return}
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
  if(e.target.matches('select,#shapeSeed')||e.target.matches('input')&&e.key.startsWith('Arrow')||$('dialog[open]')||e.ctrlKey||e.metaKey)return
  if(e.repeat&&['s','z','h'].includes(e.key.toLowerCase()))return
  const action={s:()=>setStudio(!studio),z:auto.onclick,r:reset,h:()=>toggle(),'+':()=>magnify(2),'=':()=>magnify(2),'-':()=>magnify(.5),
    arrowleft:()=>orbit(-.1,0),arrowright:()=>orbit(.1,0),arrowup:()=>orbit(0,-.1),arrowdown:()=>orbit(0,.1)}[e.key.toLowerCase()]
  if(action){e.preventDefault();action()}
}
window.onresize=()=>request(true)
