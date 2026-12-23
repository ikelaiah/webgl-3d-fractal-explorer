// Recipes change the set and optics, leaving the selected fractal, render
// budget, navigation preferences and device policy alone.
const photographs={
  'Porcelain Gallery':['porcelain','Softbox','Art gallery','Grounded',34,5200,'Rectangle',.12],
  'Luxury Jewellery':['gold','Dramatic','Jewellery studio','Pedestal',36,4000,'Strip',.29],
  'Architectural Model':['bone','Product photography','Overcast daylight','Grounded',32,6200,'Directional',.04],
  'Museum Exhibition':['brass','Museum','Art gallery','Pedestal',35,3200,'Spot',.08],
  'Crystal Showcase':['crystal','Dark studio','Jewellery studio','Grounded',34,6800,'Strip',.38],
  'Product Photography':['silver','Softbox','Infinity studio','Floating',32,5600,'Rectangle',.14],
  'Industrial Design':['anodised','Dramatic','Industrial loft','Grounded',36,6000,'Strip',.2],
  'Nordic Minimalism':['satin','Softbox','Overcast daylight','Suspended',33,5700,'Disc',.07],
  'Midnight Chrome':['chrome','Dark studio','Black void','Floating',35,8000,'Strip',.45],
  'Fine Art Sculpture':['nero','Museum','Golden hour','Pedestal',34,3800,'Disc',.16]
}

// Generic optical presets work on all engines. These finishes also
// use the procedural grain or interference in the extended shader.
function extendedFinish(id){
  return ['nero','quartz','opal','brass','sandstone','anodised','oxide','glaze'].includes(id)
}

function studioProgram(s,id,props){
  if(props[3]>.01)return 'glass'
  return !!(s.agx||s.cards||s.contactY!=null||s.aoRadius!==1||s.floorRough||s.hdrId||s.reflectPower!==1||
    s.transport==='Physical'||s.transport==='Global illumination'||s.areaShadows||s.distortion||s.squeeze!==undefined&&s.squeeze!==1||extendedFinish(id)||s.diffusion||s.traced||
    s.pedestal!=='None'||s.floorMaterial!=='Seamless')
}

function emitterCard(type,src,width,height,angle,cone,falloff){
  const norm=v=>v.map(x=>x/(Math.hypot(...v)||1))
  const axis=Math.hypot(...src)?norm(src):[0,1,0]
  const [x,y,z]=axis,t=norm(Math.abs(y)<.95?[z,0,-x]:[0,z,-y])
  const b=[y*t[2]-z*t[1],z*t[0]-x*t[2],x*t[1]-y*t[0]]
  const a=angle*Math.PI/180
  const vector=(size,r)=>t.map((v,i)=>size*(v*Math.cos(r)+b[i]*Math.sin(r)))
  return {type,axis,u:vector(width,a),v:vector(type===1?width:type===2?height*.15:height,a+Math.PI/2),
    cone:Math.cos(cone*Math.PI/360),falloff}
}
function kelvin(k){
  const t=k/100,clamp=x=>Math.min(255,Math.max(0,x))/255
  return [t<=66?1:clamp(329.699*(t-60)**(-.1332)),
    clamp(t<=66?99.47*Math.log(t)-161.12:288.12*(t-60)**(-.07551)),
    t>=66?1:t<=19?0:clamp(138.52*Math.log(t-10)-305.04)].map(v=>v**2.2)
}

// Approach the support plane from below and refine the lowest hit.
function supportHeight(s,wall){
  const {trace}=renderer({...s,w:512,h:512,refH:512,scale:.62,distance:3.85})
  const ray=wall?[0,0,1]:[0,1,0]
  let a=0,b=0,best=3
  for(let pass=0;pass<4;pass++){
    const step=.21/4**pass,n=pass?3:6,x=a,z=b
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
      const u=x+i*step,v=z+j*step
      const hit=trace(ray,false,wall?[u,v,-3]:[u,-3,v],best)
      if(hit&&hit[6]<best){best=hit[6];a=u;b=v}
    }
  }
  return best===3?-1.35:best-3
}

function createPhotography(){
  const camera=$('#cameraControls'),ground=$('#ground'),panel=$('#studioLights')
  const controls=[],optics=[]
  function selectField(parent,id,label,choices){
    const row=document.createElement('label'),el=document.createElement('select')
    row.className='line variation';row.append(label,el);parent.append(row)
    el.id=id
    for(const name of choices)el.add(new Option(name))
    el.onchange=()=>request()
    return el
  }
  function details(parent,name){
    const el=document.createElement('details')
    el.className='adjust'
    const summary=document.createElement('summary')
    summary.textContent=name;el.append(summary);parent.append(el)
    return el
  }
  function check(parent,id,title){
    const row=document.createElement('label'),el=document.createElement('input')
    el.type='checkbox';el.id=id;el.onchange=()=>request()
    row.className='line';row.append(title,el);parent.append(row)
    return el
  }
  function range(parent,name,min,max,v,unit='',step=1){
    const el=slider(name,min,max,v,unit,parent,step)
    el.ondblclick=()=>{el.value=v;el.oninput()}
    return el
  }
  const write=(el,v)=>{el.value=v;el.sync?.()}
  const recipe=selectField(panel,'photograph','Scene',['Choose a scene…',...Object.keys(photographs)])
  panel.prepend(recipe.parentElement)
  const placement=selectField(ground,'placement','Placement',['Floating','Grounded','Pedestal','Suspended','Wall mounted'])
  ground.prepend(placement.parentElement)
  const gap=range(ground,'Suspension gap',0,2,.45,'',.01)
  const ao=range(ground,'Occlusion radius',10,300,100,'%')
  const rough=range(ground,'Floor roughness',0,100,0,'%')
  const transport=selectField($('#sampling'),'transport','Light transport',['Classic','Physical','Global illumination'])
  const shadows=selectField(ground,'shadowModel','Shadow model',['Classic','Sampled area'])
  const hint=document.createElement('p')
  hint.className='note';hint.textContent='Sampled area uses the light dimensions for soft shadows. Choose a progressive quality to see the effect.'
  ground.append(hint)
  shadows.onchange=editLighting
  const emitters=lights.map(({key,panel,position})=>{
    const name=key[0].toUpperCase()+key.slice(1)
    const shape=selectField(panel,key+'Shape','Source',['Classic','Rectangle','Disc','Strip','Spot','Point','Directional'])
    panel.prepend(shape.parentElement)
    const pad=document.createElement('div')
    pad.className='lightPad';pad.title='Drag to position '+key+' light in X and Y'
    shape.parentElement.after(pad)
    function update(){
      pad.style.setProperty('--x',100*(+position[0].value+6)/12+'%')
      pad.style.setProperty('--y',100*(1-position[1].value/6)+'%')
    }
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)}
    pad.onpointermove=e=>{
      if(!pad.hasPointerCapture(e.pointerId))return
      const r=pad.getBoundingClientRect()
      write(position[0],12*(e.clientX-r.left)/r.width-6)
      write(position[1],6*(1-(e.clientY-r.top)/r.height))
      update();editLighting()
    }
    position.forEach(el=>el.addEventListener('input',update))
    const temp=range(panel,name+' temperature',0,12000,0,' K',100)
    const temperatureLabel=temp.sync
    temp.sync=()=>{
      temperatureLabel()
      if(+temp.value<1000)temp.previousElementSibling.value=+temp.value?'1000 K':'Off'
    }
    temp.sync()
    const h=range(panel,name+' softbox height',.05,5,1,'',.05)
    const angle=range(panel,name+' rotation',-180,180,0,'°')
    const cone=range(panel,name+' beam angle',5,150,50,'°')
    const falloff=range(panel,name+' falloff exponent',0,2,2,'',.1)
    for(const el of [h,angle,cone,falloff,temp])el.oninput=()=>{el.sync();editLighting()}
    shape.onchange=()=>{sync();editLighting()}
    return {key,shape,temp,h,angle,cone,falloff,update}
  })
  const lens=details(camera,'Photographic effects')
  const blades=selectField(lens,'blades','Aperture',['Round','5','6','7','8','9','11'])
  const distortion=range(lens,'Lens distortion',-30,30,0,'%')
  const squeeze=range(lens,'Bokeh aspect',.5,2,1,'×',.05)
  const shutterAngle=range(lens,'Motion blur angle',0,360,0,'°',5)
  const physical=check(lens,'meter','Physical exposure')
  const aperture=$('input[aria-label="Aperture"]').parentElement
  const iso=range(lens,'ISO',50,3200,100,'',50)
  const shutter=range(lens,'Shutter denominator',1,2000,125)
  const note=document.createElement('p')
  note.className='note';note.textContent='Bokeh aspect needs depth of field. Motion blur applies to camera exports with multiple samples. Exposure uses ISO 100 at ƒ/2.8 and 1/125 s as its reference.'
  lens.append(note)
  const agx=check(lens,'agx','AgX tone mapping')
  const grain=range(lens,'Film grain',0,100,0,'%')
  const fringe=range(lens,'Chromatic aberration',0,100,0,'%')
  const assist=details(camera,'Viewfinder')
  const grid=check(assist,'thirds','Rule of thirds')
  const peaking=check(assist,'peaking','Focus peaking')
  const clipping=check(assist,'clipping','Clipped highlights')
  const histogram=check(assist,'histogram','Luminance histogram')
  $('#resetCamera').before(lens,assist)
  controls.push(recipe,placement,gap,ao,rough,shadows)
  for(const {shape,temp,h,angle,cone,falloff} of emitters)controls.push(shape,temp,h,angle,cone,falloff)
  optics.push(...lens.querySelectorAll('input,select'),...assist.querySelectorAll('input'))
  const defaults=new Map([...controls,...optics].map(el=>[el,el.value]))
  function resetLights(){
    for(const el of controls)write(el,defaults.get(el))
    sync()
  }
  function resetCamera(){
    for(const el of optics)if(el.type==='checkbox')el.checked=false
    else write(el,defaults.get(el))
    sync()
  }
  const overlay=document.createElement('canvas')
  overlay.id='viewfinder';overlay.hidden=true;view.after(overlay)
  function sync(){
    for(const {shape,h,angle,cone,falloff,update} of emitters){
      update()
      h.parentElement.hidden=![1,3].includes(shape.selectedIndex)
      angle.parentElement.hidden=h.parentElement.hidden
      cone.parentElement.hidden=shape.selectedIndex!==4
      falloff.parentElement.hidden=[0,6].includes(shape.selectedIndex)
    }
    gap.parentElement.hidden=placement.value!=='Suspended'
    height.parentElement.hidden=placement.value!=='Floating'
    if(physical.checked)physical.parentElement.after(aperture)
    else $('#focusRanges').prepend(aperture)
    $('#filmic').disabled=agx.checked
    overlay.hidden=true
    overlay.classList.toggle('thirds',studio&&grid.checked)
    overlay.width=1;overlay.height=1
    overlay.hidden=!studio||!grid.checked
  }
  placement.onchange=()=>{
    if(placement.value==='Pedestal'&&!$('#pedestal').selectedIndex)$('#pedestal').selectedIndex=1
    else if(placement.value!=='Pedestal')$('#pedestal').selectedIndex=0
    editor.updateSet();sync();editLighting()
  }
  $('#pedestal').onchange=()=>{
    placement.selectedIndex=$('#pedestal').selectedIndex?2:0
    editor.updateSet();sync();editLighting()
  }
  for(const el of [grid,peaking,clipping,histogram,agx,physical])el.onchange=()=>{sync();request()}
  recipe.onchange=()=>{
    const name=recipe.value
    if(!photographs[name])return
    const [id,rig,room,pose,mm,k,source,ref]=photographs[name]
    applyPreset(rig);$('#resetCamera').click()
    for(const key of ['Strength','Anisotropy','Thin film'])write($('input[aria-label="'+key+'"]'),0)
    setTheme(neutral);setMaterial(id);editor.restoreFinish(id,surfaceDefaults[id])
    $('#diffusion').selectedIndex=0;editor.syncOptics()
    previousLook=null
    $('#environment').value=room
    write($('input[aria-label="Focal length"]'),mm)
    write(reflection,ref*100);write(rough,18)
    if(name==='Porcelain Gallery'){
      sky[0].value='#566576';sky[1].value='#98a6b7'
      write(exposure,-.35);write(contrast,106)
      write(lights[1].strength,12)
    }
    placement.value=pose;placement.onchange()
    emitters.forEach(({shape,temp},i)=>{
      shape.value=i===0?source:i===1?'Rectangle':'Strip'
      write(temp,i?6000:k)
    })
    if(name==='Architectural Model')$('#projection').selectedIndex=1
    recipe.value=name;sync();reset()
  }
  let cached,bottom
  function prepare(s){
    const wall=placement.value==='Wall mounted'
    s.placement=placement.value
    if(placement.selectedIndex){
      const key=[kind,variant,s.form,power.value,twist.value,detail.value,wall].join('/')
      if(key!==cached){
        bottom=supportHeight({...s,studio:true,kind,variant,julia:julias[variant],material,
          power:+power.value,twist:+twist.value*Math.PI/180,iterations:+detail.value},wall)
        cached=key
      }
      s.contactY=bottom-(placement.selectedIndex===2?s.pedestalHeight:placement.selectedIndex===3?+gap.value:0)
    }
    if(shadows.selectedIndex||emitters.some(e=>e.shape.selectedIndex)){
      s.cards=emitters.map(({key,shape,h,angle,cone,falloff},i)=>
        emitterCard(Math.max(0,shape.selectedIndex-1),s[key+'Position'],s.sizes[i],
          shape.selectedIndex?+h.value:s.sizes[i]*.72,+angle.value,+cone.value,+falloff.value))
    }
    for(const {key,temp} of emitters)if(+temp.value){
      const balance=kelvin(Math.max(1000,+temp.value))
      s[key+'Color']=s[key+'Color'].map((v,c)=>v*balance[c])
    }
    Object.assign(s,{transport:transport.value,areaShadows:!!shadows.selectedIndex,
      distortion:distortion.value/100,squeeze:+squeeze.value,shutterAngle:+shutterAngle.value,aoRadius:ao.value/100,floorRough:rough.value/100,
      blades:+blades.value||0,agx:agx.checked,grain:grain.value/100,fringe:fringe.value/100})
    s.metered=physical.checked
    if(s.metered)s.exposure+=Math.log2(iso.value/100*125/shutter.value*(2.8/s.aperture)**2)
    s.photoGL=studioProgram(s,material,s.properties)
  }
  function clearOverlay(){
    if(overlay.width>1){
      overlay.width=1;overlay.height=1
      overlay.hidden=!grid.checked||!studio
    }
  }
  function paint({s,pixels,depths}){
    if(!s.studio||s.preview||!studio||!(peaking.checked||clipping.checked||histogram.checked))return
    const {w,h}=s
    overlay.width=w;overlay.height=h;overlay.hidden=false
    const c=overlay.getContext('2d'),image=c.createImageData(w,h),bins=new Uint32Array(64)
    for(let i=0;i<w*h;i++){
      const j=i*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2]
      bins[(r*3+g*6+b)/40|0]++
      if(clipping.checked&&Math.max(r,g,b)===255)image.data.set([255,52,28,160],j)
      else if(peaking.checked&&depths?.[i]>0&&Math.abs(depths[i]/s.distance-s.focus)<.018&&
        Math.abs(g-pixels[j+5])>12)image.data.set([30,255,170,240],j)
    }
    c.putImageData(image,0,0)
    if(histogram.checked){
      const k=Math.min(w/200,Math.max(1,w/1100)),peak=Math.max(...bins)
      c.scale(k,k);c.fillStyle='#06090ed9';c.fillRect(16,16,148,74);c.fillStyle='#80f1d3'
      bins.forEach((v,i)=>c.fillRect(26+i*2,80,1.6,-54*Math.sqrt(v/peak)))
    }
  }
  sync()
  return {prepare,sync,paint,resetLights,resetCamera,clearOverlay}
}
