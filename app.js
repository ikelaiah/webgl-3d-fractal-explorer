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
 ['White porcelain','#eef2f7','#fffdfa','#fffdf9']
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
const porcelain=themes.findIndex(([name])=>name==='White porcelain')
const julias=[[-.2,.7,0,0],[-.65,.32,.28,.12],[-.54,-.48,.21,.23]]
let variant=0,targetYaw,targetPitch,targetZoom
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
function slider(name,min,max,value,unit=''){
  const label=document.createElement('label')
  label.innerHTML=name+'<output></output><input type="range" min="'+min+'" max="'+max+'" value="'+value+'">'
  $('#ranges').append(label)
  const input=label.lastChild
  function sync(){
    label.firstElementChild.value=input.value+unit
    input.style.setProperty('--v',100*(input.value-min)/(max-min)+'%')
  }
  sync()
  input.setAttribute('aria-label',name)
  input.oninput=()=>{sync();request()}
  return input
}
const power=slider('Power',2,16,8),twist=slider('Twist',-120,120,0,'°'),detail=slider('Base iterations',3,30,14),light=slider('Light intensity',10,180,100,'%')
const keyLight=slider('Key light',0,70,35),fillLight=slider('Fill light',0,70,20)
for(const input of [keyLight,fillLight]){
  input.parentElement.hidden=true
  input.ondblclick=()=>{input.value=input.defaultValue;input.oninput()}
}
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
  // Keep the studio camera above its floor without limiting close orbits.
  if(studio){
    const limit=Math.asin(Math.max(-1,Math.min(1,(-1.45-center[1])/distance)))
    pitch=Math.max(pitch,limit)
    targetPitch=Math.max(targetPitch,limit)
  }
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[-sy*cp,-sp,-cy*cp],right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp]
  const aspect=Math.max(1,view.clientWidth)/Math.max(1,view.clientHeight)
  const compact=view.clientHeight<560
  const width=shapes[kind].width
  const shift=(studio ? .078 : 0)+(compact ? .045 : 0)
  return {studio,porcelain:theme===porcelain,lift:shift/zoom,key:[studio,kind,variant,twist.value,power.value,detail.value,light.value,keyLight.value,fillLight.value,theme].join('/'),variant,julia:julias[variant],twist:+twist.value*Math.PI/180,forward,right,up,distance,eye:add(center,forward,-distance),kind,power:+power.value,iterations:+detail.value+Math.floor(Math.log2(zoom)*(kind===0?2:1)),
    scale:Math.max(studio?1.12:.87,Math.min(1.36,(studio?570:480)/view.clientHeight),width,width/aspect),light:light.value/100,
    keyLight:+keyLight.value,fillLight:+fillLight.value,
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
let previousLook
function choose(i){
  if(shapes[i].studio){
    previousLook??={theme,studio}
    setTheme(shapes[i].porcelain?porcelain:previousLook.theme)
    setStudio(true)
  }else if(previousLook){
    setTheme(previousLook.theme)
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
shapes.forEach(({name,width},i)=>{
  const b=document.createElement('button'),c=makeCanvas()
  b.title=name
  b.setAttribute('aria-label',name)
  const caption=document.createElement('span')
  caption.textContent=name==='Dodecahedral fractal'?'Dodecahedral':name
  b.append(c,caption);$('#shapes').append(b)
  kind=i;home()
  c.width=104;c.height=78
  let pixels=renderer({...scene(),w:104,h:78,scale:Math.max(.79,width-.04),lift:0,thumb:true,iterations:9,palette:[[69,91,105],[174,193,203],[234,242,242]]}).tile(0,78)
  c.getContext('2d').putImageData(new ImageData(pixels,104),0,0)
  b.onclick=()=>{
    choose(i);request()
  }
})
choose(0)
themes.forEach(([name,...colors],i)=>{
  const b=document.createElement('button')
  b.title=name;b.style.background='linear-gradient(115deg,'+colors.join(',')+')'
  if(i===porcelain){b.className='porcelain';b.textContent=name}
  b.setAttribute('aria-label',name)
  b.onclick=()=>{
    if(previousLook)previousLook.theme=i
    setTheme(i)
    request()
  }
  $('#colors').append(b)
})
setTheme(0)

// Keep WebGL separate from the display canvas so a context loss can switch to 2D immediately.
const surface=makeCanvas()
surface.id='webgl'
surface.hidden=true
view.after(surface)
let gpu,manual=false
function init(){
  try{gpu=createGPU(surface)}catch(e){console.warn(e.message)}
}
function updateEngine(){
  engine.disabled=!gpu
  engine.title=!gpu?'WebGL 2 unavailable':manual?'Use WebGL 2':'Use CPU rendering'
  engine.setAttribute('aria-pressed',manual)
}
// A failing graphics driver can lose the context repeatedly. Let the user opt back in.
surface.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  gpu=null
  manual=true
  surface.hidden=true
  updateEngine()
  request()
})
surface.addEventListener('webglcontextrestored',()=>{
  init()
  updateEngine()
})
if(new URLSearchParams(location.search).get('renderer')!=='cpu')init()
manual=!gpu||gpu.software
updateEngine()
const workerURL=URL.createObjectURL(new Blob([mandelboxSettings.toString(),'\n',gasketSpheres.toString(),'\n',renderer.toString(),`
onmessage=({data:{id,s,start,end}})=>{
 const depth=new Float32Array(s.w*(end-start))
 const pixels=renderer(s).tile(start,end,depth)
 postMessage({id,start,pixels,depth},[pixels.buffer,depth.buffer])
}`],{type:'text/javascript'}))
const pool=[]
const threads=Math.min(12,Math.max(2,(navigator.hardwareConcurrency||4)-1))
const motion=createMotionBuffer(view,ctx)
let job,serial=0,frame,timer,lastTick=0,current
let cpuPixels=16000,gpuPixels=650000,phase=0
function dispatch(worker){
  if(worker.busy||!job||job.next>=job.s.h)return
  const {id,s,next:start}=job
  const rows=s.preview?Math.ceil(s.h/(2*threads)):Math.max(1,Math.floor(1800/s.w))
  const end=job.next=Math.min(start+rows,s.h)
  worker.busy=true
  worker.postMessage({id,s,start,end})
}
function receive({data:{id,start,pixels,depth}}){
  this.busy=false
  if(job?.id===id){
    const pos=start*job.s.w
    job.pixels.set(pixels,pos*4)
    job.depths.set(depth,pos)
    job.done+=depth.length
    if(job.done===job.depths.length){
      const ready=job
      job=null
      finish(ready)
    }
  }
  dispatch(this)
}
function cpu(s){
  while(pool.length<threads){
    const worker=new Worker(workerURL)
    pool.push(worker)
    worker.onmessage=receive
  }
  const n=s.w*s.h
  job={s,id:++serial,started:performance.now(),next:0,done:0,
    pixels:new Uint8ClampedArray(n*4),depths:new Float32Array(n)}
  pool.forEach(dispatch)
}
function finish(ready){
  const {s,pixels}=ready
  motion.remember(ready)
  if(s.preview){
    const elapsed=performance.now()-ready.started
    if(elapsed>55||elapsed<30)cpuPixels=Math.max(6000,Math.min(90000,cpuPixels*(elapsed>55?.8:1.14)))
    // The animation loop will project these samples at the latest pose.
    if(frame)return
    if(motion.present(current))surface.hidden=true
    rest()
  }else{
    // Publish complete images. A partially refined band across the image is distracting.
    if(view.width!==s.w)view.width=s.w
    if(view.height!==s.h)view.height=s.h
    ctx.putImageData(new ImageData(pixels,s.w),0,0)
    surface.hidden=true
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
  const useGPU=gpu&&!manual&&zoom<800
  const s=scene(),w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight)
  const full=Math.min(devicePixelRatio,Math.sqrt((useGPU?3500000:1600000)/(w*h)))
  const budget=preview?(useGPU?gpuPixels:cpuPixels):intermediate?150000:Infinity
  const pixels=preview?2**(Math.round(Math.log2(budget)*2)/2):budget
  const ratio=Math.min(full,Math.sqrt(pixels/(w*h)))
  // The geometry threshold and all lighting distances depend on final resolution only.
  Object.assign(s,{w:Math.max(1,Math.round(w*ratio)),h:Math.max(1,Math.round(h*ratio)),
    refW:Math.max(1,Math.round(w*full)),refH:Math.max(1,Math.round(h*full)),
    preview,intermediate,cpu:!useGPU,offsetX:0,offsetY:0})
  current=s
  const value=(zoom<100?zoom.toFixed(2):Math.round(zoom).toLocaleString('en-US'))+'×'
  if($('#factor').value!==value)$('#factor').value=value
  const label=useGPU?(gpu.software?'WebGL 2 · Software':'WebGL 2 · GPU'):'CPU · '+threads+' workers'
  if(engine.textContent!==label)engine.textContent=label
  engine.classList.add('busy')
  if(useGPU){
    job=null
    gpu(s);surface.hidden=false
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
      cpu(s)
    }
    if(preview&&motion.present(s))surface.hidden=true
  }
}
function request(){
  clearTimeout(timer)
  if(job&&!job.s.preview)job=null
  schedule()
}
document.addEventListener('visibilitychange',()=>{lastTick=0})
function setStudio(enabled){
  studio=enabled
  light.parentElement.hidden=studio
  keyLight.parentElement.hidden=fillLight.parentElement.hidden=!studio
  document.body.classList.toggle('studio',studio)
  select('#modes',Number(studio))
  request()
}
on('normal',()=>setStudio(false))
on('studio',()=>setStudio(true))
engine.onclick=()=>{
  manual=!manual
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
on('camera',()=>{
  const a=document.createElement('a')
  a.download=(studio?'Forma-Studio-':'Forma-')+shapes[kind].name+'-'+shapes[kind].variants[variant]+'-'+themes[theme][0]+'.png'
  a.href=(surface.hidden?view:surface).toDataURL();a.click()
})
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
    const pivot=Math.max(distance*.25,Math.min(distance*2,depth))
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
  if(e.target.matches('select')||e.target.matches('input')&&e.key.startsWith('Arrow')||$('dialog').open||e.ctrlKey||e.metaKey)return
  if(e.repeat&&['s','z','h'].includes(e.key.toLowerCase()))return
  const action={s:()=>setStudio(!studio),z:auto.onclick,r:reset,h:()=>toggle(),'+':()=>magnify(2),'=':()=>magnify(2),'-':()=>magnify(.5),
    arrowleft:()=>orbit(-.1,0),arrowright:()=>orbit(.1,0),arrowup:()=>orbit(0,-.1),arrowdown:()=>orbit(0,.1)}[e.key.toLowerCase()]
  if(action){e.preventDefault();action()}
}
window.onresize=request
