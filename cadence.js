// Navigation settings are local to this browser. They never enter scene
// snapshots, final passes, exports, or Windows device selection.
function cadenceSettings(){
  const ids=['targetFPS','navigationMode','reproject','temporal','reuseGeometry','predict','upscale','profile']
  const controls=ids.map(id=>$('#'+id))
  const read=el=>el.type==='checkbox'?el.checked:el.value
  let revision=0
  try{
    const saved=JSON.parse(localStorage.getItem('forma.cadence')||'{}')
    for(const el of controls){
      if(el.type==='checkbox'&&typeof saved[el.id]==='boolean')el.checked=saved[el.id]
      else if(el.options&&[...el.options].some(o=>o.value===saved[el.id]))el.value=saved[el.id]
    }
  }catch{}
  function settings(){
    const native=$('#navigationMode').value==='Native'
    const reproject=!native&&$('#reproject').checked
    const profile=$('#profile').value
    return {revision,native,reproject,profile,fps:native?Infinity:+$('#targetFPS').value,
      temporal:reproject&&$('#temporal').checked,cache:reproject&&$('#reuseGeometry').checked,
      predict:reproject&&$('#predict').checked,
      upscale:reproject&&$('#temporal').checked&&$('#upscale').checked&&profile!=='Battery saver'}
  }
  function show(){
    const options=settings()
    $('#cadence').hidden=!policy.windows||policy.resolve($('#device').value)!=='WebGL 2'
    $('#targetFPS').disabled=options.native
    $('#reproject').disabled=options.native
    for(const el of controls.slice(3,7))el.disabled=!options.reproject
    $('#upscale').disabled=!options.temporal||options.profile==='Battery saver'
    $('#cadenceNote').textContent=options.native?
      'Each frame uses the full viewport and selected samples. High quality can slow movement.':
      'The target applies to displayed frames. New samples refine motion and the settled image renders at full quality.'
  }
  for(const el of controls)el.onchange=()=>{
    const profile=$('#profile')
    if(el===profile&&profile.value!=='Custom'){
      const mode=profile.value
      $('#navigationMode').value=mode==='Native'?'Native':'Adaptive'
      $('#targetFPS').value=mode==='Battery saver'?30:mode==='Performance'?90:60
      for(const el of controls.slice(2,7))el.checked=true
    }else if(el!==profile)profile.value='Custom'
    revision++
    try{localStorage.setItem('forma.cadence',JSON.stringify(Object.fromEntries(controls.map(c=>[c.id,read(c)]))))}catch{}
    show();request()
  }
  return {settings,show}
}

// Pace actual submissions against the animation clock. Keep fractional
// deadlines on high-refresh displays and never queue a burst after a stall.
function frameClock(){
  let deadline=0
  return (now,fps)=>{
    if(!Number.isFinite(fps))return true
    const period=1000/fps
    if(now+.6<deadline)return false
    deadline=now-deadline>=period?now+period:deadline+period
    return true
  }
}

function cameraForecast(a,b,dt,lead){
  if(!a||a.key!==b.key||b.ortho||dt<4||dt>90||!lead)return b
  const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
  const delta=b.eye.map((x,i)=>x-a.eye[i])
  if(dot(delta,delta)>.0025*b.distance*b.distance||dot(a.forward,b.forward)<.999)return b
  const amount=Math.min(.9,lead/dt)
  const estimate=(x,y)=>x.map((v,i)=>v+(v-y[i])*amount)
  const unit=v=>{const length=Math.hypot(...v);return v.map(x=>x/length)}
  const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const forward=unit(estimate(b.forward,a.forward)),right=unit(cross(forward,b.up))
  return {...b,eye:estimate(b.eye,a.eye),forward,right,up:cross(right,forward),
    lift:b.lift+(b.lift-a.lift)*amount}
}

function cadenceMeter(native=false){
  const shown=[],traced=[]
  function add(list,now){
    if(!native&&now-list.at(-1)>600)list.length=0
    list.push(now)
    while(list.length>2&&list[0]<now-1000)list.shift()
  }
  function rate(list,now){
    if(list.length<2||now-list.at(-1)>1500)return 0
    return (list.length-1)*1000/Math.max(1,now-list[0])
  }
  return {show:t=>add(shown,t),trace:t=>add(traced,t),rates:t=>[rate(shown,t),rate(traced,t)]}
}

// Pose delivery is independent of tracing. There is at most one bitmap
// request pending, even if a frame takes many animation ticks to trace.
function createCadence(){
  let session,sequence=0
  function reset(){session?.processor?.dispose();session=null}
  function live(state){
    return state===session&&current?.preview&&!current.cpu&&current.key===state.key&&
      !output.exporting&&!document.hidden
  }
  function update(s,options,now){
    if(!session||session.key!==s.key||options.revision!==session.options.revision||
       s.refW!==session.w||s.refH!==session.h||now-session.time>500){
      reset()
      session={id:++sequence,w:s.refW,h:s.refH,key:s.key,options,due:frameClock(),submit:frameClock(),
        meter:cadenceMeter(options.native),time:now,lastPaint:0,duration:0}
    }
    const c=session
    c.forecast=options.predict?cameraForecast(c.pose,s,now-c.time,Math.min(22,c.duration*.5)):s
    c.pose=s;c.time=now
    if(c.device&&!c.device.noStream&&!c.busy&&c.due(now,options.fps)&&
        (options.reproject||c.shownId!==c.frameId)){
      c.busy=true
      const promise=c.device.reframe(s,c.id,options.reproject)
      promise.then(result=>{
        if(!result.bitmap)return
        if(!live(c)){result.bitmap.close();return}
        if(result.serial===c.shownId&&!result.warped){result.bitmap.close();return}
        showStudioBitmap(result.bitmap)
        c.shownId=result.serial
        shown(c,result.size)
      }).catch(()=>{
        c.device.noStream=true
        resetIf(c)
      }).finally(()=>{c.busy=false})
    }
    return c
  }
  function resetIf(c){if(session===c)reset()}
  function shown(c,size){
    const now=performance.now()
    c.meter.show(now)
    if(now-c.lastPaint<180)return
    c.lastPaint=now
    const [display,fresh]=c.meter.rates(now)
    const fmt=n=>n?n.toFixed(1)+' fps':'—'
    const gpu=c.stats?.gpuMs
    const reuse=c.stats?.reuse
    $('#readout').textContent='WebGL 2 · '+size.join(' × ')+
      '\nDisplayed '+fmt(display)+(c.options.native?' · Native':' · Target '+c.options.fps)+
      '\nFresh renders '+fmt(fresh)+
      (gpu!=null?'\nGPU trace '+gpu.toFixed(1)+' ms':'\nTrace '+Math.round(c.duration)+' ms')+
      (reuse!=null?'\nReused samples ≈ '+Math.round(reuse*100)+'%':'')
  }
  function traced(c,backend,stats,elapsed){
    if(!live(c))return
    c.meter.trace(performance.now())
    c.stats=stats
    c.duration=elapsed
    if(stats){
      c.device=backend.pace;c.frameId=stats.serial
      const measured=tuning.measure(c.pose,c.options.profile,studioPixels,stats.width*stats.height/(c.pose.load||1),
        elapsed,stats.gpuMs,c.options.fps)
      if(measured!==null){studioPixels=measured;return}
      // Measure whole traces including scheduling. Hold a grid for
      // several frames to keep the history valid during calibration.
      if(!c.cost){c.cost=0;c.count=0}
      const cost=Math.min(200,Math.max(elapsed,stats.gpuMs||0))
      c.cost=c.cost ? .8*c.cost+.2*cost : cost
      if(++c.count>=8){
        const target=c.options.profile==='Quality'?50:c.options.profile==='Battery saver'?23:
          c.options.profile==='Performance'?17:c.options.profile==='Balanced'?42:Math.min(42,2000/c.options.fps)
        const budgetMs=Math.max(12,target*(c.stats.reuse>.25?.86:1))
        const pixels=stats.width*stats.height/(c.pose.load||1)
        if(c.cost<budgetMs*.76||c.cost>budgetMs*1.35)
          studioPixels=previewBudget(studioPixels,pixels,c.cost*42/budgetMs,c.options.profile==='Quality'?650000:c.options.profile==='Battery saver'?160000:350000)
        c.count=0
      }
    }else shown(c,[c.w,c.h])
  }
  return {update,live,traced,reset}
}

// Native motion uses the same sample sequence, adaptive convergence,
// denoiser and display transform as the selected stationary viewport.
async function nativeMotion(s,backend,live,processor){
  const scene={...s,preview:false,w:s.refW,h:s.refH,linear:true}
  const acc=accumulation(scene,scene.w*scene.h)
  for(let pass=0;pass<scene.samples;pass++){
    const result=await lab.hardware.submit({backend},{...scene,pass},0,scene.h,acc.active,live,()=>{},
      (pixels,offset,guide)=>acc.add(pixels,offset,pass,guide))
    if(!result||!live())return
    const count=pass+1
    acc.check(count)
    if(!acc.remaining||count===scene.samples){
      const sum=acc.resolve(count)
      const result=await processor.run(scene,sum,acc.guide,count,false)
      if(!live())return
      return result?.pixels||developViewport(scene,denoise(scene,sum,acc.guide,count),count,live)
    }
  }
}

// Learn during ordinary camera motion. No extra test renders, device probes
// or synchronous timer reads. Timings and budgets stay local to this browser.
function navigationTuner(){
  const toggle=$('#calibrate'),note=$('#calibrationInfo'),storage='forma.gpu.v1'
  const records=new Map()
  let active='',samples=[],persist
  try{
    const saved=JSON.parse(localStorage.getItem(storage)||'{}')
    toggle.checked=saved.enabled!==false
    for(const [key,record] of saved.entries||[]){
      if(Number.isFinite(record?.pixels)&&record.pixels>=4096&&record.pixels<=1650000&&
        Date.now()-record.time<7*86400000)records.set(key,record)
    }
  }catch{}
  function save(){
    clearTimeout(persist)
    try{localStorage.setItem(storage,JSON.stringify({enabled:toggle.checked,entries:[...records].slice(-48)}))}catch{}
  }
  function describe(){
    const record=records.get(active)
    note.textContent=!toggle.checked?'Using standard preview sizing.':record?
      Math.round(record.pixels/1000)+'k preview pixels · '+Math.round(record.ms)+' ms · '+record.timer:
      'Move the camera in WebGL 2 to learn a preview budget.'
  }
  function reset(){
    active='';samples=[];records.clear()
    studioPixels=12000;gpuPixels=650000
    save();describe();request()
  }
  $('#resetCalibration').onclick=reset
  toggle.onchange=()=>{active='';samples=[];save();describe();request()}
  describe()
  function key(s,profile){
    return [s.kind,s.variant,s.photoGL||'base',!!s.hdrId,s.pedestal!=='None',s.traced,
      Math.floor(Math.log2(Math.max(1,s.magnification||1))/3),profile].join('/')
  }
  function seed(s,profile,initial){
    if(!toggle.checked)return initial
    const id=key(s,profile)
    if(active===id)return initial
    active=id;samples=[];describe()
    const learned=records.get(id)
    if(!learned)return initial
    return Math.min(profile==='Direct'?1650000:200000,learned.pixels)
  }
  function measure(s,profile,previous,pixels,elapsed,gpuMs,fps=60){
    if(!toggle.checked||key(s,profile)!==active)return null
    if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>500||document.hidden)return previous
    const timed=Number.isFinite(gpuMs)&&gpuMs>.05&&gpuMs<500
    // Wall time includes strip fences and bitmap delivery. Preserve part
    // of this overhead even on drivers with reliable timer queries.
    const cost=timed?Math.max(gpuMs,.7*elapsed+.3*gpuMs):elapsed
    samples.push(cost*previous/Math.max(1,pixels))
    if(samples.length<5)return previous
    const median=samples.sort((a,b)=>a-b)[2]
    samples=[]
    const next=calibratedPixels(previous,median,profile,fps)
    records.delete(active)
    records.set(active,{time:Date.now(),pixels:next,ms:median,timer:timed?'GPU timing':'Frame timing'})
    if(records.size>48)records.delete(records.keys().next().value)
    clearTimeout(persist);persist=setTimeout(save,750)
    describe()
    return next
  }
  return {seed,measure,get enabled(){return toggle.checked}}
}

function calibratedPixels(previous,cost,profile,fps){
  const limit=profile==='Quality'?650000:profile==='Battery saver'?160000:profile==='Direct'?1650000:350000
  const period=1000/fps
  const target=profile==='Quality'?Math.max(42,period*2):profile==='Battery saver'?24:
    profile==='Performance'?Math.max(12,period*1.25):profile==='Direct'?22:Math.min(42,period*1.65)
  // Avoid oscillation between adjacent half-octave grids.
  const ratio=target/Math.max(1,cost)
  if(ratio>.78&&ratio<1.34)return Math.min(limit,previous)
  return Math.round(Math.min(limit,Math.max(4096,previous*Math.max(.65,Math.min(1.48,ratio)))))
}
