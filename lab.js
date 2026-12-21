const panoramas=new Map()
function registerLight(name,value){
  const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0))
  panoramas.set(name,formats.prepareHDR(formats.decodeHDR(bytes)))
}
function createLab(){
  const panel=$('#renderPanel'),map=$('#map'),note=$('#mapMessage'),device=$('#device')
  if(policy.forcedCPU){
    device.value='CPU'
    device.disabled=true
  }
  const cadence=cadenceSettings()
  const check=id=>$('#'+id).checked
  const fields={}
  function knob(group,key,title,min,max,initial,unit='%',step=1,mult=100){
    const el=slider(title,min,max,initial,unit,$('#'+group),step)
    el.ondblclick=()=>{el.value=initial;el.oninput()}
    fields[key]={el,mult}
    return el
  }
  knob('limits','load','Workload',25,100,100)
  knob('limits','timeLimit','Time limit',0,600,0,' s',5,1)
  knob('noise','threshold','Noise threshold',.1,12,2,'%',.1)
  knob('filter','denoise','Denoising strength',0,100,0)
  knob('filter','preserve','Detail preservation',0,100,75)
  knob('micro','imperfection','Strength',0,100,0)
  knob('micro','microScale','Pattern scale',.1,5,1,'×',.1,1)
  knob('micro','seed','Seed',1,999,1,'',1,1)
  knob('micro','anisotropy','Anisotropy',0,100,0)
  knob('micro','film','Thin film',0,100,0)
  knob('glassRanges','dispersion','Dispersion',0,100,12)
  knob('glassRanges','absorption','Absorption',0,400,55)
  knob('glassRanges','caustics','Floor caustics',0,200,0)
  knob('mapRanges','elevation','Elevation',-90,90,0,'°',1,1)
  knob('mapRanges','hdrBlur','Panorama blur',0,100,0)
  knob('mapRanges','reflectPower','Reflection intensity',0,300,100)
  knob('mapRanges','fog','Atmospheric haze',0,100,0)
  const lights={
    studio_small_03:'Photo studio',lebombo:'Modern apartment',empty_warehouse_01:'Warehouse',
    st_fagans_interior:'Historic interior',forest_slope:'Forest slope',venice_sunset:'Venice sunset',
    adams_place_bridge:'City bridge',potsdamer_platz:'City plaza',immenstadter_horn:'Mountain ridge'
  }
  for(const [file,label] of Object.entries(lights))map.add(new Option(label,file+'.hdr'))

  async function load(name){
    if(!name||panoramas.has(name))return
    if(!Object.hasOwn(lights,name.replace(/\.hdr$/,''))||!name.endsWith('.hdr'))throw Error('Import this HDR file again before opening the scene.')
    const embedded=document.getElementById('light-'+name)
    if(embedded)return registerLight(name,embedded.textContent)
    await new Promise((resolve,reject)=>{
      const tag=document.createElement('script')
      tag.src='environments/'+name+'.js'
      tag.onload=()=>panoramas.has(name)?resolve():reject(Error('HDR lighting could not be decoded.'))
      tag.onerror=()=>reject(Error('Panorama unavailable. Check the environments folder.'))
      document.head.append(tag)
    })
  }
  map.onchange=async()=>{
    const id=map.value
    note.textContent='Loading…'
    try{
      await load(id)
      if(map.value!==id)return
      note.textContent=id?'HDR lighting active · CPU rendering':''
      editLighting()
    }catch(e){note.textContent=e.message;map.value='';request()}
  }
  $('#mapFile').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    try{
      if(file.size>120*1024*1024)throw Error('Maximum file size is 120 MB.')
      const data=formats.decodeHDR(new Uint8Array(await file.arrayBuffer()))
      const id='local:'+file.name+':'+file.size+':'+file.lastModified
      if(!panoramas.has(id))map.add(new Option(file.name,id))
      panoramas.set(id,formats.prepareHDR(data))
      map.value=id;map.onchange()
    }catch(err){note.textContent=err.message}
    e.target.value=''
  }
  function setTier(i){
    const el=fields.denoise.el
    el.value=[0,30,45,55,45,25][i];el.sync()
  }
  const hardware=hardwareScheduler()
  let region=null,drag=null,selecting=false
  const battery=()=>check('battery')
  const loadLimit=()=>Math.min(battery()?.45:1,+fields.load.el.value/100)
  function snapshot(){
    const extra={hdrId:map.value,showHDR:check('showHDR'),flaw:$('#flaw').value,engineMode:device.value,
      adaptive:check('adaptive'),battery:battery()}
    for(const [key,{el,mult}] of Object.entries(fields))extra[key]=el.value/mult
    extra.load=loadLimit()
    return extra
  }
  // Worker preferences belong to the machine, independent of saved scenes.
  const workers=$('#workers'),cores=Math.max(1,navigator.hardwareConcurrency||4)
  const workerLimit=(load=1)=>workerCount(cores,workers.value,load)
  workers.add(new Option('Auto · '+workerCount(cores,'auto'),'auto'))
  for(let i=1;i<=cores;i++)workers.add(new Option(String(i),String(i)))
  try{
    const saved=localStorage.getItem('forma.workers')
    if([...workers.options].some(o=>o.value===saved))workers.value=saved
  }catch{}
  function workerInfo(){
    $('#workerInfo').textContent=localOnly?'Background workers unavailable. Using the main thread.':
      cores+' logical processor'+(cores===1?'':'s')+' available. Auto uses up to '+workerCount(cores,'auto')+
      (cores>2?' and leaves two free.':'.')+(studio&&policy.windows?' Auto adjusts the worker count during motion.':'')+(studio?' Workload and battery saver can lower usage.':'')
  }
  workers.onchange=()=>{
    try{localStorage.setItem('forma.workers',workers.value)}catch{}
    workerInfo()
    resizeWorkers()
  }
  let previous=0,interval=0,backendName='',lastPaint=0
  function record(s,backend,ms,device='',extra=''){
    const now=performance.now()
    if(backendName!==backend){previous=interval=0;backendName=backend}
    if(s.preview){
      const gap=now-previous
      interval=previous&&gap>0&&gap<1500?(interval ? .8*interval+.2*gap : gap):0
      previous=now
      if(now-lastPaint<160)return
    }else previous=0
    lastPaint=now
    const stage=s.preview?'Preview':s.intermediate||s.reduced?'Refining':'Render'
    const time=ms<1000?Math.round(ms)+' ms':(ms/1000).toFixed(2)+' s'
    const name=/swiftshader/i.test(device)?'SwiftShader (software)':
      device&&device!=='GPU'?device.replace(/^ANGLE \([^,]+, /,'').split(/ Direct3D|, OpenGL/)[0]:''
    const rate=interval?(1000/interval).toFixed(1)+' fps':'—'
    $('#readout').textContent=backend+' · '+s.w+' × '+s.h+'\n'+stage+' '+time+
      '\nNavigation '+rate+(extra?'\n'+extra:'')+(name?'\n'+name:'')
  }
  function report(s,backend,pass=0,convergence=0,elapsed=0,device=''){
    const samples='Samples '+pass+' / '+s.samples+' · '+s.bounces+(s.bounces===1?' bounce':' bounces')
    const progress=s.adaptive&&s.samples>1?'\n'+Math.round(100*convergence)+'% converged':''
    record(s,backend,elapsed*1000,device,samples+progress)
    $('#deviceNote').textContent='Last render · '+backend
    engine.textContent=backend.split(' · ')[0]+' · '+s.w+' × '+s.h
  }
  function show(){
    cadence.show()
    $('#readout').hidden=!check('statistics')
    if(!$('#readout').textContent)$('#readout').textContent='Ready · Move the camera for stats'
    $('#studioOptions').hidden=!studio
    $('#normalPolicy').hidden=studio
    if(policy.forcedCPU)$('#normalPolicy').textContent='CPU rendering is locked by ?renderer=cpu.'
    $('#renderTitle').textContent=studio?'Render settings':'Performance settings'
    workerInfo()
    $('#devicePolicy').textContent=policy.forcedCPU?'CPU locked by ?renderer=cpu. Remove it from the address and reload to enable other engines.':
      policy.windows?'Auto uses CPU on Windows for compatibility. Choose a GPU engine to try hardware acceleration.':''
    if(!policy.windows&&!policy.forcedCPU&&!$('#deviceNote').textContent)$('#deviceNote').textContent='Auto tries WebGPU, WebGL 2, then CPU. Software drivers use CPU workers.'
  }
  for(const id of ['adaptive','battery','flaw','showHDR'])$('#'+id).onchange=request
  device.onchange=()=>{
    cadence.show()
    hardware.retry()
    gpuNotice('')
    if(policy.allows(device.value)){
      driverBlocked=false
      if(device.value==='WebGL 2'||device.value==='Auto')init()
    }
    request()
  }
  $('#statistics').onchange=show
  $('#performanceButton').onclick=$('#renderButton').onclick=()=>{show();panel.showModal()}
  function place(el,box){
    const [x,y,w,h]=box
    Object.assign(el.style,{left:x*view.clientWidth+'px',top:y*view.clientHeight+'px',width:w*view.clientWidth+'px',height:h*view.clientHeight+'px'})
    el.hidden=false
  }
  function selectRegion(enabled){
    selecting=enabled
    document.body.classList.toggle('selecting',enabled)
    $('#focusNotice').hidden=!enabled
    if(enabled)$('#focusPrompt').textContent='Drag a rectangle on the sculpture'
    else {drag=null;$('#regionBox').hidden=true}
  }
  $('#drawRegion').onclick=()=>{
    panel.close();editor.arm(false);spin.checked=false;setAuto(false)
    if(innerWidth<=760)toggle(true)
    selectRegion(true)
  }
  function clear(){
    region=null;selectRegion(false)
    $('#regionView').hidden=$('#clearRegion').hidden=$('#zoomRegion').hidden=true
  }
  $('#clearRegion').onclick=()=>{clear();panel.close();request()}
  $('#zoomRegion').onclick=()=>{if(!$('#regionView').hidden)compare($('#regionView').toDataURL(),null,'Region · full resolution')}
  const point=e=>[Math.min(1,Math.max(0,e.offsetX/view.clientWidth)),Math.min(1,Math.max(0,e.offsetY/view.clientHeight))]
  const rect=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])]
  view.addEventListener('pointerdown',e=>{
    if(selecting){e.stopImmediatePropagation();drag=point(e);view.setPointerCapture(e.pointerId)}
  },true)
  view.addEventListener('pointermove',e=>{if(drag)place($('#regionBox'),rect(drag,point(e)))})
  view.addEventListener('pointerup',e=>{
    if(!drag)return
    const box=rect(drag,point(e))
    selectRegion(false)
    if(box[2]*view.clientWidth<8||box[3]*view.clientHeight<8)return
    region=box
    $('#clearRegion').hidden=$('#zoomRegion').hidden=false
    request()
  })
  view.addEventListener('pointercancel',()=>{if(selecting)selectRegion(false)})
  $('#cancelFocus').addEventListener('click',()=>selectRegion(false))
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selecting)selectRegion(false)})
  function crop(s){
    $('#regionView').hidden=true
    if(!region||!s.studio||s.preview||s.intermediate)return
    const [x,y,w,h]=region
    Object.assign(s,{frameWidth:s.w,frameHeight:s.h,left:Math.floor(x*s.w),top:Math.floor(y*s.h),
      w:Math.max(1,Math.floor(w*s.w)),h:Math.max(1,Math.floor(h*s.h)),region})
  }
  function publishRegion(s,pixels){
    const c=$('#regionView')
    c.width=s.w;c.height=s.h;c.getContext('2d').putImageData(new ImageData(pixels,s.w),0,0)
    place(c,s.region)
  }
  return {snapshot,cadence,hardware,loadLimit,battery,load,setTier,report,record,workerLimit,show,crop,clear,publishRegion,
    get region(){return region?.slice()||null},
    restoreRegion(box){region=box.slice();$('#clearRegion').hidden=$('#zoomRegion').hidden=false},
    resetLights(){map.value='';note.textContent='';$('#showHDR').checked=false
      for(const key of ['elevation','hdrBlur','reflectPower','fog']){
        const {el}=fields[key];el.value=el.defaultValue;el.sync()
      }
    }}
}
