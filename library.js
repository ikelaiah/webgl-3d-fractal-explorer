function download(blob,name){
  const link=document.createElement('a')
  link.download=name;link.href=URL.createObjectURL(blob);link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function compare(before,after,title){
  $('#comparison').classList.toggle('actualSize',!after)
  $('#before').src=before;$('#after').src=after||before
  $('#compareTitle').textContent=title
  $('#divider').hidden=$('#split i').hidden=!after
  $('#divider').oninput=()=>$('#split').style.setProperty('--split',$('#divider').value+'%')
  $('#divider').value=50;$('#divider').oninput()
  $('#comparison').showModal()
}
function createLibrary(){
  const dialog=$('#library'),collection=$('#collection'),note=$('#libraryMessage')
  const storeKey='forma.studio.library.v1',history=[]
  let records=[],first=null,lastPair=null
  try{records=JSON.parse(localStorage.getItem(storeKey)||'[]');if(!Array.isArray(records))records=[]}catch{}
  const roots={Scenes:'#cameraPanel,#renderPanel,aside',Materials:'#surfacePanel',Lighting:'#lighting'}
  function inputs(type){
    const controls=new Map()
    for(const root of document.querySelectorAll(roots[type])){
      for(const el of root.querySelectorAll('input,select')){
        const key=el.id||el.getAttribute('aria-label')
        if(key&&key!=='category'&&key!=='shapeSeed'&&key!=='workers'&&key!=='calibrate'&&el.type!=='file'&&key!=='spin'&&key!=='variant')controls.set(key,el)
      }
    }
    return controls
  }
  function capture(type='Scenes'){
    const values={}
    for(const [key,el] of inputs(type))values[key]=el.type==='checkbox'?el.checked:el.value
    const record={version:1,type,values}
    if(type!=='Lighting')Object.assign(record,{theme,material,properties:editor.snapshot().properties.slice()})
    if(type==='Scenes')Object.assign(record,{kind:shapes[kind].id,variant,studio,yaw,pitch,distance,zoom,center:center.slice(),region:lab.region,cameraKeys:cameraPath.snapshot()})
    return record
  }
  async function restore(rec){
    if(!rec||rec.version!==1||!Object.hasOwn(roots,rec.type)||!rec.values)throw Error('Invalid Forma preset')
    const {type,values}=rec
    const full=type==='Scenes'
    const index=full?shapes.findIndex(shape=>shape.id===rec.kind):-1
    if(full&&index<0&&Number.isInteger(rec.kind)&&rec.kind>=0&&rec.kind<25)
      throw Error('This shape was retired in Forma v0.7.0. Open this scene in v0.6.0.')
    if(full&&(index<0||!Number.isInteger(rec.variant)||!shapes[index].variants[rec.variant]||
      !Array.isArray(rec.center)||rec.center.length!==3||![...rec.center,rec.yaw,rec.pitch,rec.distance,rec.zoom].every(Number.isFinite)||
      rec.distance<=0||rec.distance>20||rec.zoom<1||rec.zoom>maxZoom||Math.abs(rec.pitch)>Math.PI/2||typeof rec.studio!=='boolean'))throw Error('Invalid camera or shape')
    if(full)validateCameraPath(rec.cameraKeys??[])
    if(full&&rec.region&&(!Array.isArray(rec.region)||rec.region.length!==4||rec.region.some(x=>!Number.isFinite(x)||x<0||x>1)||
      rec.region[0]+rec.region[2]>1.000001||rec.region[1]+rec.region[3]>1.000001))throw Error('Invalid region')
    if(type!=='Lighting'&&(!Object.hasOwn(materials,rec.material)||!Number.isInteger(rec.theme)||!themes[rec.theme]||
        !Array.isArray(rec.properties)||rec.properties.length!==9||!rec.properties.every(Number.isFinite)))throw Error('Invalid material')
    if(type!=='Materials'&&values.map)await lab.load(values.map)
    const fields=inputs(type)
    for(const [key,el] of fields){
      if(!Object.hasOwn(values,key))continue
      const value=values[key]
      if(el.type==='checkbox'?typeof value!=='boolean':el.type==='select-one'?![...el.options].some(o=>o.value===value):
        el.type==='color'?!/^#[a-f0-9]{6}$/i.test(value):!Number.isFinite(+value))throw Error('Invalid '+key)
    }
    // Older snapshots predate photographic controls. Restore their
    // original defaults instead of leaking settings from the current set.
    if(type!=='Materials'&&!Object.hasOwn(values,'placement'))photo.resetLights()
    if(type!=='Lighting'&&!Object.hasOwn(values,'diffusion'))$('#diffusion').selectedIndex=0
    if(type!=='Materials'&&!Object.hasOwn(values,'reflectionMode'))$('#reflectionMode').selectedIndex=0
    if(type!=='Lighting'&&!Object.hasOwn(values,'glassOptics'))$('#glassOptics').selectedIndex=0
    if(type!=='Materials'&&!Object.hasOwn(values,'shadowModel'))$('#shadowModel').selectedIndex=0
    if(full)for(const name of ['Lens distortion','Bokeh aspect','Motion blur angle']){
      const el=fields.get(name)
      if(el&&!Object.hasOwn(values,name)){el.value=el.defaultValue;el.sync()}
    }
    if(full&&!Object.hasOwn(values,'blades')){
      photo.resetCamera()
      $('#transport').selectedIndex=0
    }
    if(full){
      spin.checked=false;setAuto(false);lab.clear()
      previousLook=null;choose(index,rec.variant)
      yaw=targetYaw=rec.yaw;pitch=targetPitch=rec.pitch;distance=rec.distance;zoom=targetZoom=rec.zoom
      center=rec.center.slice();historyStack=[]
      setStudio(rec.studio)
      if(rec.region)lab.restoreRegion(rec.region)
    }
    for(const [key,el] of fields){
      if(!Object.hasOwn(values,key))continue
      // Imported scenes cannot opt a Windows machine into a GPU driver.
      if(key==='device'&&(policy.windows||policy.forcedCPU))continue
      if(el.type==='checkbox')el.checked=values[key]
      else el.value=values[key]
      el.sync?.()
    }
    if(type!=='Lighting'){
      editor.restoreFinish(rec.material,rec.properties)
      setMaterial(rec.material);setTheme(rec.theme)
      if(previousLook)Object.assign(previousLook,{material,theme})
    }
    if(full)cameraPath.restore(rec.cameraKeys??[])
    previousTwist=+twist.value
    showBackground();editor.updateSet();editor.showSettings();lab.show()
    editor.syncOptics();photo.sync()
    $('#mapMessage').textContent=$('#map').value?'HDR lighting active':''
    if(type==='Lighting')setStudio(true)
    dialog.close();request()
  }
  function button(parent,title,action){
    const b=document.createElement('button')
    b.textContent=title
    b.onclick=async()=>{try{await action()}catch(e){note.textContent=e.message}}
    parent.append(b)
  }
  function save(){
    try{localStorage.setItem(storeKey,JSON.stringify(records))}
    catch{note.textContent='Storage unavailable. Use Save JSON to keep this preset.'}
  }
  function list(){
    const type=collection.value,isHistory=type==='History'
    const entries=$('#entries')
    entries.replaceChildren()
    $('#newEntry').hidden=$('#transfer').hidden=isHistory
    note.textContent=isHistory?'Choose two renders to compare. History lasts for this session.':'Presets are saved in this browser. Imported HDR files must be reopened after reload.'
    for(const r of isHistory?history:records.filter(x=>x.type===type)){
      const row=line(entries),name=document.createElement('span')
      name.textContent=r.name;row.append(name)
      if(isHistory){
        const img=new Image();img.src=r.src;img.alt=r.name;row.prepend(img)
        button(row,first===r?'A':'Compare',()=>{
          if(!first){first=r;list();return}
          if(first!==r)compare(first.src,r.src,first.name+' / '+r.name)
          first=null;list()
        })
      }
      button(row,'Open',()=>restore(r))
      if(!isHistory)button(row,'Delete',()=>{records=records.filter(item=>item!==r);list();save()})
    }
  }
  $('#storeEntry').onclick=()=>{
    records.unshift({...capture(collection.value),name:$('#entryName').value.trim()||shapes[kind].name+' · '+materials[material].name})
    $('#entryName').value='';list();save()
  }
  $('#downloadScene').onclick=()=>download(new Blob([JSON.stringify(capture(collection.value),null,2)],{type:'application/json'}),'Forma-'+collection.value+'.json')
  $('#uploadScene').onchange=async e=>{
    try{
      const file=e.target.files[0]
      if(!file||file.size>200000)throw Error('Select a Forma scene JSON file under 200 KB')
      await restore(JSON.parse(await file.text()))
    }catch(err){note.textContent=err.message}
    e.target.value=''
  }
  collection.onchange=()=>{first=null;list()}
  $('#libraryButton').onclick=()=>{first=null;list();dialog.showModal()}
  $('#beforeAfter').onclick=()=>{
    if(lastPair)compare(lastPair[0].toDataURL(),lastPair[1].toDataURL(),'Raw / denoised')
    else $('#deviceNote').textContent='Finish a multi-sample render with denoising enabled first.'
  }
  function remember(s,canvas,raw){
    const c=makeCanvas(),ratio=Math.min(1,900/Math.max(s.w,s.h))
    c.width=Math.max(1,Math.round(s.w*ratio));c.height=Math.max(1,Math.round(s.h*ratio))
    c.getContext('2d').drawImage(canvas,0,0,c.width,c.height)
    const src=c.toDataURL('image/webp',.91)
    history.unshift({...capture(),src,name:shapes[kind].name+' · '+materials[material].name})
    history.length=Math.min(history.length,10)
    if(raw){
      const rawCanvas=makeCanvas()
      rawCanvas.width=s.w;rawCanvas.height=s.h
      rawCanvas.getContext('2d').putImageData(new ImageData(raw,s.w),0,0)
      const result=makeCanvas();result.width=s.w;result.height=s.h
      result.getContext('2d').drawImage(canvas,0,0)
      lastPair=[rawCanvas,result]
    }
  }
  return {remember,capture,restore}
}
