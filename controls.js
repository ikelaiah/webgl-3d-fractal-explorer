// The editor owns per-material changes. Each render receives a fresh, serializable snapshot.
function createStudioControls(){
  const edits=new Map(),properties=[]
  const quality=$('#quality'),env=$('#environment'),pedestal=$('#pedestal'),floor=$('#floorMaterial')
  const projection=$('#projection'),dof=$('#dof'),film=$('#filmic')
  const level=()=>quality.selectedIndex
  const range=(parent,name,min,max,value,unit='%',step=1)=>{
    const el=slider(name,min,max,value,unit,typeof parent==='string'?$(parent):parent,step)
    el.ondblclick=()=>{el.value=value;el.oninput()}
    return el
  }
  const read=(el,value)=>{el.value=value;el.sync()}
  const attr=['Roughness','Metalness','Reflectivity','Transparency','Refraction index','Texture strength','Clear coat','Emission','Subsurface scattering']
  for(const [i,name] of attr.entries()){
    const index=i===4
    const el=range('#propertyRanges',name,index?1:0,index?2.5:i===7?500:100,index?1.5:0,index?'':'%',index?.01:.1)
    el.oninput=()=>{
      const changes=edits.get(material)||surfaceDefaults[material].slice()
      changes[i]=+el.value/(index?1:100)
      edits.set(material,changes)
      el.sync();request()
    }
    el.ondblclick=()=>{el.value=surfaceDefaults[material][i]*(index?1:100);el.oninput()}
    properties.push(el)
  }
  $('#glassOptics').onchange=request
  const scatterRadius=range('#diffuseRanges','Scatter radius',.01,.6,.14,'',.01)
  function syncOptics(){
    $('#diffuseRanges').hidden=!$('#diffusion').selectedIndex
  }
  $('#diffusion').onchange=()=>{syncOptics();request()}
  $('#reflectionMode').onchange=()=>{editLighting()}
  function finish(id){
    const props=edits.get(id)||surfaceDefaults[id]
    properties.forEach((el,i)=>read(el,props[i]*(i===4?1:100)))
  }
  $('#resetFinish').onclick=()=>{edits.delete(material);finish(material);$('#diffusion').selectedIndex=0;$('#glassOptics').selectedIndex=0;read(scatterRadius,.14);syncOptics();request()}
  for(const name of Object.keys(studios))env.add(new Option(name,name))
  const rotation=range('#setRanges','Environment rotation',-180,180,0,'°')
  const power=range('#setRanges','Environment intensity',0,250,100)
  const radius=range('#plinthRanges','Pedestal radius',.5,2.6,1.46,'',.01)
  const height=range('#plinthRanges','Pedestal height',.05,1.2,.22,'',.01)
  const sizes=lights.map(({key,panel},i)=>{
    const el=range(panel,key[0].toUpperCase()+key.slice(1)+' softbox width',0,4,[1.3,1.7,.85][i],'',.05)
    return el
  })
  for(const el of [rotation,power,height,radius,...sizes])el.oninput=()=>{el.sync();editLighting()}
  function updateSet(){
    $('#plinthRanges').hidden=pedestal.value==='None'
  }
  env.onchange=()=>{
    const map=studios[env.value]
    background.value='Gradient'
    sky.forEach((el,i)=>el.value=map.sky[i])
    showBackground()
    editLighting()
  }
  floor.onchange=editLighting
  pedestal.onchange=()=>{updateSet();editLighting()}
  function resetSet(){
    $('#reflectionMode').selectedIndex=0
    env.selectedIndex=pedestal.selectedIndex=floor.selectedIndex=0
    read(rotation,0);read(power,100);read(radius,1.46);read(height,.22)
    sizes.forEach((el,i)=>read(el,[1.3,1.7,.85][i]))
    updateSet()
  }
  const samples=range('#sampling','Samples',1,1024,64,'')
  const bounces=range('#sampling','Light bounces',0,12,4,'')
  const tiers=[[1,0],[4,1],[16,2],[64,4],[256,8],[1024,12]]
  const focal=range('#lens','Focal length',24,200,32,' mm')
  const aperture=range('#focusRanges','Aperture',1.4,22,2.8,'',.1)
  const focus=range('#focusRanges','Focus distance',1,300,83,'',.1)
  const temperature=range('#effects','White balance',2500,10500,6500,' K',50)
  const bloom=range('#effects','Bloom',0,100,8)
  const vignette=range('#effects','Vignette',0,100,0)
  function lensLabels(){
    aperture.previousElementSibling.value='ƒ/'+aperture.value
    focus.previousElementSibling.value=focus.value+'%'
  }
  for(const el of [aperture,focus])el.oninput=()=>{el.sync();lensLabels();request()}
  let focusing=false,restore=false
  function arm(value){
    focusing=value
    $('#pickFocus').setAttribute('aria-pressed',value)
    $('#focusNotice').hidden=!value
    document.body.classList.toggle('focusing',value)
    if(value&&innerWidth<=760&&!$('aside').hidden){restore=true;toggle(true)}
    else if(!value&&restore){restore=false;toggle(false)}
  }
  function focusAt(e){
    if(!focusing)return false
    const s=scene()
    const u=(e.offsetX-view.clientWidth/2)*s.scale/view.clientHeight
    const v=(.5-e.offsetY/view.clientHeight-s.lift)*s.scale
    const p=renderer(s).pick(u,v)
    if(!p){$('#focusPrompt').textContent='Try a point on the sculpture.';return true}
    const depth=p.reduce((sum,x,i)=>sum+(x-s.eye[i])*s.forward[i],0)
    read(focus,100*depth/s.distance);lensLabels()
    arm(false);request()
    return true
  }
  function showSettings(){
    $('#depthControls').hidden=!dof.checked
    $('#sampling').hidden=level()===0
    $('#qualityHelp').textContent=level()===0?'Single pass for fast adjustments.':samples.value+' samples per pixel · '+bounces.value+' maximum light bounces. Edits select Custom.'
    lensLabels()
  }
  quality.onchange=()=>{
    if(tiers[level()]){
      const [n,b]=tiers[level()]
      read(samples,n);read(bounces,b)
      lab.setTier(level())
    }
    if(level()===0)dof.checked=false
    showSettings();request()
  }
  for(const el of [samples,bounces])el.oninput=()=>{el.sync();quality.selectedIndex=6;showSettings();request()}
  read(samples,1);read(bounces,0)
  dof.onchange=()=>{
    if(dof.checked&&level()===0){quality.selectedIndex=3;quality.onchange()}
    if(!dof.checked)arm(false)
    showSettings();request()
  }
  projection.onchange=film.onchange=request
  $('#cancelFocus').onclick=()=>arm(false)
  $('#pickFocus').onclick=()=>{
    $('#focusPrompt').textContent='Tap a surface to focus'
    arm(!focusing)
  }
  $('#resetCamera').onclick=()=>{
    photo.resetCamera()
    for(const [el,v] of [[focal,32],[aperture,2.8],[focus,83],[temperature,6500],[bloom,8],[vignette,0]])read(el,v)
    projection.selectedIndex=0;dof.checked=false;film.checked=true
    arm(false);showSettings();request()
  }
  $('#cameraStudio').onclick=()=>setStudio(true)
  showSettings()
  function mode(enabled){
    $('#qualityRow').hidden=$('#properties').hidden=$('#cameraControls').hidden=!enabled
    $('#cameraStudio').hidden=enabled
    $('#microPanel').hidden=$('#glassPanel').hidden=!enabled
    if(!enabled)arm(false)
  }
  function snapshot(){
    return {spectral:!!$('#glassOptics').selectedIndex,diffusion:$('#diffusion').selectedIndex?+scatterRadius.value:0,traced:!!$('#reflectionMode').selectedIndex,
      properties:edits.get(material)||surfaceDefaults[material],environment:env.value,
      rotation:+rotation.value,envPower:power.value/100,sizes:sizes.map(el=>+el.value),
      floorMaterial:floor.value,pedestal:pedestal.value,pedestalRadius:+radius.value,pedestalHeight:+height.value,
      focal:+focal.value,ortho:!!projection.selectedIndex,aperture:+aperture.value,focus:focus.value/100,
      dof:dof.checked,temperature:+temperature.value,bloom:bloom.value/100,vignette:vignette.value/100,
      filmic:film.checked,level:level(),samples:level()?+samples.value:1,bounces:level()?+bounces.value:0}
  }
  function restoreFinish(id,values){
    if(!Array.isArray(values)||values.length!==properties.length||!values.every(Number.isFinite))throw Error('Invalid finish')
    const safe=properties.map((el,i)=>{
      const mult=i===4?1:100
      read(el,values[i]*mult)
      return Math.max(el.min/mult,Math.min(el.max/mult,values[i]))
    })
    edits.set(id,safe)
  }
  function setLens(p){
    read(focal,p.focal);read(aperture,p.aperture);read(focus,p.focus*100);lensLabels()
  }
  return {syncOptics,setLens,finish,mode,resetSet,snapshot,focusAt,arm,restoreFinish,showSettings,updateSet}
}
