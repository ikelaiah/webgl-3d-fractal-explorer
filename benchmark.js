// Quantiles are per completed operation. GPU queries may arrive late or
// be unavailable, so never interpret missing timings as zero-cost work.
function profileSummary(stages){
  return Object.entries(stages).flatMap(([label,values])=>{
    const valid=values.filter(x=>Number.isFinite(x)&&x>=0).sort((a,b)=>a-b)
    if(!valid.length)return []
    const at=q=>valid[Math.ceil(valid.length*q)-1].toFixed(1)
    return [label+'  '+at(.5)+' / '+at(.95)+' ms  ('+valid.length+')']
  }).join('\n')
}

// Isolated benchmark. Never switch the user's device or replace a scene.
// Keep the same camera path, lights and pixel count for each measured run.
function createBenchmark(){
  const dashboard=createDashboard()
  const button=$('#runTest'),canvas=$('#testView'),status=$('#testStatus'),scores=new Map()
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  let running
  const now=()=>performance.now()
  const pose=t=>{
    const angle=.36+.65*t,cp=Math.cos(.24),sp=Math.sin(.24)
    const x=Math.sin(angle),z=Math.cos(angle),forward=[-x*cp,-sp,-z*cp]
    const distance=3.85-.82*Math.sin(t*Math.PI/2)**2
    return {w,h,refH:h,kind:0,variant:0,iterations:14,twist:0,power:8,studio:true,
      key:'benchmark',material:'classic',properties:surfaceDefaults.classic,
      palette:[[17,96,114],[100,223,204],[255,181,121]],julia:julias[0],
      forward,right:[z,0,-x],up:[-x*sp,cp,-z*sp],eye:forward.map(v=>-distance*v),
      distance,scale:1.12,lift:.078,light:1,preview:true,samples:1,bounces:0,
      sizes:[1.3,1.7,.85],linear:true,filmic:true,exposure:0,contrast:1,temperature:6500,
      pass:0,load:1,bloom:0,reflection:0,softness:.4}
  }
  function stop(){
    const task=running
    if(!task)return
    running=null
    task.device?.close()
    for(const worker of task.workers){
      worker.terminate()
      worker.onerror?.()
    }
    button.textContent='Test selected engine'
    status.textContent=''
  }
  $('#renderPanel').addEventListener('close',stop)
  $('#device').addEventListener('change',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  function cpu(task){
    const url=URL.createObjectURL(workerSource())
    try{
      for(let i=0;i<Math.min(h,lab.workerLimit(lab.loadLimit()));i++)task.workers.push(new Worker(url))
    }finally{URL.revokeObjectURL(url)}
    return async s=>{
      const pixels=new Float32Array(w*h*4)
      await Promise.all(task.workers.map((worker,i,list)=>new Promise((resolve,reject)=>{
        const start=Math.floor(i*h/list.length),end=Math.floor((i+1)*h/list.length)
        worker.onmessage=({data})=>{pixels.set(data.pixels,4*start*w);resolve()}
        worker.onerror=()=>reject(Error('CPU worker unavailable'))
        worker.postMessage({start,end,s})
      })))
      return pixels
    }
  }
  function paint(s,data){ctx.putImageData(new ImageData(develop(s,data,s.samples),w),0,0)}
  async function measure(task,mode){
    const gl=mode==='WebGL 2',device=mode==='CPU'?null:graphicsDevice(mode,0,0)
    task.device=device
    const sample=device?async s=>(await device.sample(s,0,h))[0]:cpu(task)
    let first=0,fresh=0,shown=0,pending=false,presenting=false,error,lastSerial
    const timings=[],trace=[],present=[],intervals=[],reuse=[],passes=[]
    let lastPaint
    function painted(){
      const t=now()
      if(lastPaint!=null)intervals.push(t-lastPaint)
      lastPaint=t;shown++
    }
    const start=now()
    status.textContent='Testing '+mode+'…'
    const initial=pose(0)
    paint(initial,await sample(initial))
    if(task!==running)return
    first=now()-start
    const begin=now()
    const stream={id:1,temporal:true,cache:true,fps:60}
    // Count only completed traces and actually painted bitmaps. Warm-up
    // and shader compilation belong to first-preview latency.
    for(;;){
      await new Promise(requestAnimationFrame)
      if(task!==running)return
      if(error)throw error
      const t=(now()-begin)/3200
      if(t>=1&&!pending&&!presenting)break
      if(t>=1)continue
      const s=pose(t)
      if(!pending){
        pending=true
        const sent=now()
        const draw=gl?device.strip({...s,resident:true,stream},0,h):sample(s)
        draw.then(data=>{
          if(task!==running)return
          trace.push(now()-sent)
          if(gl){
            if(data.stats?.reuse!=null)reuse.push(data.stats.reuse)
            if(!data.stats)throw Error('Motion timing unavailable')
            if(data.stats.gpuMs!=null)timings.push(data.stats.gpuMs)
          }else{paint(s,data);painted()}
          fresh++
        }).catch(e=>error=e).finally(()=>pending=false)
      }
      if(gl&&fresh&&!presenting){
        presenting=true
        const sent=now()
        device.reframe(s,1,true).then(({bitmap,serial,warped})=>{
          if(!bitmap)return
          if(task===running&&(serial!==lastSerial||warped)){
            ctx.drawImage(bitmap,0,0);present.push(now()-sent);painted();lastSerial=serial
          }
          bitmap.close()
        }).catch(e=>error=e).finally(()=>presenting=false)
      }
    }
    const end=now(),seconds=(end-begin)/1000
    status.textContent='Rendering four samples…'
    const still={...pose(1),preview:false,samples:4,bounces:1}
    const sum=new Float32Array(w*h*4)
    for(let pass=0;pass<4;pass++){
      const sent=now(),data=await sample({...still,pass})
      passes.push(now()-sent)
      if(task!==running)return
      for(let i=0;i<sum.length;i++)sum[i]+=data[i]
    }
    paint(still,sum)
    const elapsed=now()-end
    const label=mode+(device?' · '+device.device:' · '+task.workers.length+' workers')
    const timing=profileSummary({'Trace round trip':trace,'GPU trace':timings,'Presentation':present,
      'Frame interval':intervals,'Still pass':passes})
    const reuseLabel=reuse.length?'\nGeometry reused '+Math.round(100*reuse.reduce((a,b)=>a+b)/reuse.length)+'%':''
    scores.set(mode,label+'\n'+(shown/seconds).toFixed(1)+' displayed FPS · '+(fresh/seconds).toFixed(1)+
      ' fresh FPS\nFirst preview '+Math.round(first)+' ms · still '+Math.round(elapsed)+' ms'+reuseLabel+
      '\nMedian / p95 (observations)\n'+timing+(gl&&!timings.length?'\nGPU timer unavailable':''))
    dashboard(canvas,{label,fresh:fresh/seconds,display:shown/seconds,first,still:elapsed})
    $('#scores').textContent=[...scores.values()].join('\n\n')
  }
  button.onclick=async()=>{
    if(running){stop();return}
    const task=running={workers:[]}
    canvas.hidden=false;button.textContent='Cancel benchmark'
    const engine=policy.resolve($('#device').value)
    const modes=engine==='Auto'?['WebGPU','WebGL 2','CPU']:engine==='WebGL 2'&&$('#device').value==='Auto'?[engine,'CPU']:[engine]
    const notes=[]
    for(const mode of modes){
      try{await measure(task,mode);break}
      catch(e){
        if(task!==running)return
        task.device?.close()
        notes.push(mode+' · '+e.message)
      }
    }
    if(task===running){
      stop()
      status.textContent=notes.join('\n')
    }
  }
}

// Compare only like-for-like runs. Persist the reference on explicit
// request, without sending adapter names or image data off the device.
function compareRun(base,run){
  if(!base||base.label!==run.label||base.protocol!==run.protocol)return []
  const rows=[]
  for(const [key,name,direction] of [
    ['fresh','Fresh FPS',-1],['display','Displayed FPS',-1],['first','First preview',1],
    ['still','Still time',1],['heap','JS heap',1]]){
    if(!(base[key]>0&&run[key]>0))continue
    const change=100*(run[key]/base[key]-1)
    rows.push({name,value:(change>0?'+':'')+change.toFixed(1)+'%',alert:change*direction>5.00001})
  }
  if(run.rgb.length&&base.rgb?.length===run.rgb.length){
    const error=run.rgb.reduce((sum,x,i)=>sum+Math.abs(x-base.rgb[i]),0)/run.rgb.length
    rows.push({name:'Mean RGB change',value:error.toFixed(2)+' / 255',alert:error>1})
  }
  return rows
}

function createDashboard(){
  const key='forma.benchmark.reference',panel=$('#runComparison'),pin=$('#pinRun'),clear=$('#clearRun')
  let base,run
  try{base=JSON.parse(localStorage.getItem(key))}catch{}
  function show(){
    pin.disabled=!run
    clear.disabled=!base
    pin.textContent=base?'Replace baseline':'Save baseline'
    panel.replaceChildren()
    const line=(text,warn=false)=>{
      const el=document.createElement('div')
      if(warn)el.className='warning'
      el.textContent=text
      panel.append(el)
    }
    if(run)line('v'+run.version+' · '+(run.heap?'JS heap '+(run.heap/1048576).toFixed(1)+' MiB':'JS heap unavailable'))
    if(!base){line('Save a run on this device to compare future versions.');return}
    line('Baseline v'+base.version+' · '+base.label)
    if(!run)return
    const rows=compareRun(base,run)
    if(!rows.length){line('Use the same engine and adapter or worker count to compare.');return}
    for(const row of rows)line(row.name+'  '+row.value+(row.alert?' · Review':''),row.alert)
  }
  pin.onclick=()=>{
    try{localStorage.setItem(key,JSON.stringify(run));base=run;show()}
    catch{panel.textContent='Browser storage unavailable. Could not save baseline.'}
  }
  clear.onclick=()=>{
    try{localStorage.removeItem(key);base=null;show()}
    catch{panel.textContent='Could not clear browser storage.'}
  }
  show()
  return (canvas,metrics)=>{
    const thumb=document.createElement('canvas')
    thumb.width=32;thumb.height=18
    const ctx=thumb.getContext('2d')
    ctx.drawImage(canvas,0,0,32,18)
    const rgb=Array.from(ctx.getImageData(0,0,32,18).data).filter((_,i)=>i%4!==3)
    run={protocol:1,version:'0.8.0',...metrics,rgb,heap:performance.memory?.usedJSHeapSize}
    show()
  }
}
