// Keep all scene inputs in the cache key except display-only controls and
// scheduler metadata. Filmic also changes the backdrop, so it stays in.
function studioFrameKey(s){
  const {exposure,temperature,contrast,vignette,bloom,denoise,preserve,
    key,photonKey,w,h,refW,refH,preview,intermediate,fullDetail,reduced,cpu,offsetX,offsetY,...inputs}=s
  return JSON.stringify(inputs)
}

// One pass scheduler handles the live viewport, stills, passes, batches and
// turntables. A new camera request invalidates all pending work by identity.
function createOutput(){
  const status=$('#renderStatus'),panel=$('#exportPanel'),resolution=$('#resolution')
  const orientation=$('#orientation'),format=$('#format'),batch=$('#batchList')
  const movie=()=>format.value.startsWith('Camera ')
  const rate=()=>+$('#movieFPS').value
  const offline=$('#offline')
  const still=()=>studio&&['PNG','PNG 16-bit','Radiance HDR'].includes(format.value)
  const transparent=$('#transparent'),button=$('#exportStart'),details=$('#exportStatus')
  const count=slider('Samples per pixel',1,1024,1,'',$('#exportRanges'))
  const checks=Object.entries(materials).map(([id,m])=>{
    const label=document.createElement('label'),box=document.createElement('input')
    box.type='checkbox';box.value=id;label.append(box,m.name);batch.append(label)
    box.onchange=describe
    return box
  })
  const processor=displayProcessor()
  let active=null,latest=null,cache,frameCache
  const filename=()=>(studio?'Forma-Studio-':'Forma-')+shapes[kind].name+'-'+shapes[kind].variants[variant]+'-'+themes[theme][0]+'-'+materials[material].name
  const seconds=state=>((state.paused||performance.now())-state.start)/1000
  const live=state=>active===state
  function progress(state,f,force=false){
    const now=performance.now()
    if(!live(state)||(!force&&now-state.updated<160))return
    state.updated=now
    const {s,index,list,from,to,pass,acc}=state
    const band=state.top+(state.bottom-state.top)*Math.min(1,(pass+f)/s.samples)
    const amount=(index+band/s.h)/list.length
    const elapsed=seconds(state),left=elapsed*(1-amount)/amount
    const eta=amount>0&&elapsed>.8&&left>=1?' · '+(left>=60?Math.ceil(left/60)+' min':Math.ceil(left)+' s')+' left':''
    const percent=Math.floor(100*amount)+'%'
    const backend=state.backend?state.backend.name:cpuLabel(s.load)
    if(state.exporting){
      $('#exportProgress').value=amount
      $('#exportText').textContent=(list.length>1?(index+1)+' of '+list.length+' · ':'')+backend+' · '+percent+eta
    }else{
      if(elapsed>1)status.hidden=false
      $('#renderProgress').value=amount
      $('#progressText').textContent='Pass '+Math.min(pass+1,s.samples)+' / '+s.samples+' · '+percent+eta
      lab.report(s,backend,Math.min(pass+1,s.samples),1-acc.remaining/(s.w*(to-from)),elapsed,state.backend?.device)
    }
  }
  function lock(value){
    for(const el of panel.querySelectorAll('select,input'))el.disabled=value
    details.hidden=!value;button.hidden=value
  }
  // Pause time is excluded from the viewport budget. Outstanding workers
  // finish their strip, but stale replies never replace the displayed frame.
  function setDeadline(state){
    clearTimeout(state.deadline)
    if(state.paused||state.exporting||!state.s?.timeLimit)return
    state.deadline=setTimeout(()=>{
      if(!live(state))return
      cancel()
      engine.textContent='Time limit reached'
    },Math.max(0,(state.s.timeLimit-seconds(state))*1000))
  }
  function pause(){
    if(!active)return
    const state=active
    if(state.paused){
      state.start+=performance.now()-state.paused;state.paused=0
      if(job){job.paused=false;pool.forEach(dispatch)}
      else if(state.resume){const fn=state.resume;state.resume=null;fn()}
    }else{
      state.paused=performance.now()
      if(job)job.paused=true
    }
    setDeadline(state)
    $('#pauseRender').textContent=$('#exportPause').textContent=state.paused?'Resume':'Pause'
  }
  function cancel(){
    if(!active)return
    active.encoder?.close?.()
    active.stopPhotons?.()
    processor.cancel()
    clearTimeout(active.deadline)
    if(!active.exporting&&active.s?.fullDetail){
      current.reduced=true
      refine.hidden=false
    }
    job=null;active=null
    status.hidden=true
    lock(false)
    engine.classList.remove('busy')
  }
  $('#pauseRender').onclick=$('#exportPause').onclick=pause
  $('#stopRender').onclick=()=>{lab.hardware.release();cancel()}
  $('#exportCancel').onclick=()=>{cancel();describe()}
  function fail(state,error){
    if(!live(state))return
    cancel()
    console.warn(error)
    const message='Render stopped. '+(error.message||'Try a smaller resolution.')
    if(state.exporting)$('#exportInfo').textContent=message
    else{engine.textContent='Render stopped';engine.title=message}
  }
  async function write(state){
    const {s,acc,pass,from,to,mode}=state
    const raw=acc.resolve(pass)
    let rgba
    const start=(state.top-from)*s.w*4,end=(state.bottom-from)*s.w*4
    const hdr=mode==='Radiance HDR'
    if(s.studio){
      const filtered=denoise(s,raw,acc.guide,pass)
      if(hdr){
        const rows=filtered.slice(start,end)
        for(let i=0;i<rows.length;i++)rows[i]/=pass
        state.chunks.push(formats.hdrRows(rows,s.w))
      }else if(s.layer){
        rgba=new Uint8ClampedArray(raw.length)
        for(let i=0;i<raw.length;i++)rgba[i]=255*raw[i]/pass
      }else rgba=develop({...s,bandStart:from},filtered,pass,mode==='PNG 16-bit'?16:8)
    }else{
      rgba=new Uint8ClampedArray(raw.length)
      for(let i=0;i<raw.length;i+=4){
        if(raw[i+3])for(let c=0;c<3;c++)rgba[i+c]=raw[i+c]/raw[i+3]
        rgba[i+3]=255*raw[i+3]/pass
      }
    }
    if(!hdr)await state.encoder.rows(rgba.subarray(start,end))
    if(!live(state))return
    state.acc=null
    if(state.bottom<s.h){
      state.top=state.bottom
      startBand(state)
      return
    }
    if(!hdr)await state.encoder.frame()
    if(!live(state))return
    if(state.mode==='Material batch'||state.mode==='Render passes'){
      state.files.push({name:state.list[state.index].label+'.png',blob:state.encoder.blob()})
      state.encoder=null
    }
    if(++state.index<state.list.length){startItem(state);return}
    $('#exportText').textContent='Finishing file…'
    $('#exportProgress').value=1
    const bundle=state.files.length>0
    const blob=bundle?await formats.zip(state.files):hdr?new Blob(state.chunks,{type:'image/vnd.radiance'}):await state.encoder.blob()
    const ext=mode==='Camera WebM'?'.webm':mode==='Camera APNG'?'-camera.png':bundle?'.zip':hdr?'.hdr':state.mode==='Turntable APNG'?'-turntable.png':'.png'
    if(live(state)){download(blob,state.name+ext);cancel();panel.close()}
  }
  function finished(state){
    finishPass(state).catch(error=>fail(state,error))
  }
  // Retain one completed, uncropped viewport. Re-develop from linear
  // samples so repeated edits never compound tone mapping or denoising.
  function reuse(s,w,h){
    if(!frameCache)return false
    const {key,sum,guide,pass,depths}=frameCache
    const ratio=Math.min(devicePixelRatio,Math.sqrt(1600000/(w*h)))
    if(!s.studio||moving()||lab.region||latest.w!==Math.max(1,Math.round(w*ratio))||
        latest.h!==Math.max(1,Math.round(h*ratio))||key!==studioFrameKey(s)){
      frameCache=null
      return false
    }
    if(!['exposure','temperature','contrast','vignette','bloom','denoise','preserve'].some(k=>s[k]!==latest[k]))return false
    current={...latest,...s,fullDetail:false}
    const state=active={s:current,pass}
    engine.classList.add('busy')
    display(state,sum,guide,true,depths).then(()=>{
      if(live(state))complete(state,false)
    }).catch(error=>fail(state,error))
    return true
  }
  async function display(state,sum,guide,done,depths){
    const {s,pass}=state
    const result=policy.windows&&!localOnly?await processor.run(s,sum,guide,pass,done,state.prepared):null
    if(!live(state))return
    let pixels=result?.pixels,raw=result?.raw
    if(!result){
      const filtered=state.prepared||denoise(s,sum,guide,pass)
      pixels=await developViewport(s,filtered,pass,()=>live(state))
      if(!live(state))return
      raw=done&&filtered!==sum?await developViewport(s,sum,pass,()=>live(state)):null
      if(!live(state))return
    }
    if(!depths){
      depths=new Float32Array(s.w*s.h)
      for(let i=0;i<depths.length;i++)depths[i]=guide[i*4+3]
    }
    publish({pixels,s,depths})
    state.displayed=performance.now()
    if(done)library.remember(s,s.region?$('#regionView'):view,raw)
    return depths
  }
  function complete(state,timed){
    clearTimeout(state.deadline)
    active=null;status.hidden=true;engine.classList.remove('busy')
    offerRefinement(state.s)
    latest=timed?null:state.s
  }
  async function finishPass(state){
    if(!live(state))return
    const {s,acc}=state
    state.pass++
    acc.check(state.pass)
    const timed=!state.exporting&&s.timeLimit>0&&seconds(state)>=s.timeLimit
    const done=timed||!acc.remaining||state.pass>=s.samples
    if(!state.exporting&&(done||state.pass===1||performance.now()-state.displayed>240)){
      const sum=acc.resolve(state.pass)
      const depths=await display(state,sum,acc.guide,done)
      if(!live(state))return
      if(done){
        state.pass--;progress(state,1,true);state.pass++
        if(!timed&&!s.reduced&&!s.region){
          // Single-sample images never use the denoiser. Keep just depth
          // for camera motion and release the full normal buffer.
          // Release the optional third readback plane after display.
          frameCache={key:studioFrameKey(s),sum:state.prepared?sum.slice():sum,depths,
            guide:state.prepared?acc.guide.slice():state.pass>1?acc.guide:null,pass:state.pass}
        }
        complete(state,timed)
        return
      }
    }
    if(done){write(state).catch(e=>fail(state,e));return}
    sample(state)
  }
  function sample(state){
    if(!live(state))return
    if(state.paused){state.resume=()=>sample(state);return}
    const {s,pass,from,to,exporting,acc}=state
    const offsetX=!s.studio&&s.samples>1?(pass+1)*.754877666%1-.5:0
    const offsetY=!s.studio&&s.samples>1?(pass+1)*.569840291%1-.5:0
    const pose=state.blur?cameraFrame(state.base,cameraPath.pose(
      shutterTime(state.index,state.list.length,pass,s.samples,s.shutterAngle))):s
    const frame={...pose,pass,offsetX,offsetY,linear:s.studio}
    if(state.blur&&s.photonKey)frame.photonKey=s.photonKey
    if(state.batchGL){
      frame.batchGL=true
      frame.showPass=!pass||performance.now()-state.displayed>220
    }
    const update=f=>progress(state,f)
    const tile=(pixels,pos,guides)=>acc.add(pixels,pos,pass,guides)
    if(state.backend){
      lab.hardware.submit(state,frame,from,to,acc.active,()=>live(state),update,tile).then(result=>{
        if(!live(state)||!result)return
        if(state.batchGL){
          if(result.unsupported){
            state.backend.batch=null
            startBand(state)
            return
          }
          acc.remaining=result.remaining
          if(result.data){
            const split=s.w*s.h*4
            acc.guide=result.data.subarray(split,2*split)
            if(result.filtered)state.prepared=result.data.subarray(2*split)
            acc.resolve=()=>result.data.subarray(0,split)
          }else{
            state.pass++
            if(result.preview){
              if(view.width!==s.w)view.width=s.w
              if(view.height!==s.h)view.height=s.h
              ctx.putImageData(new ImageData(result.preview,s.w),0,0)
              surface.hidden=true
              state.displayed=performance.now()
            }
            sample(state)
            return
          }
        }
        finished(state)
      }).catch(error=>{
        if(!live(state))return
        console.warn('GPU fallback',error.message)
        if(policy.windows){
          $('#device').value='CPU'
          lab.cadence.show()
          gpuNotice(error.message+' · Using CPU')
        }
        lab.hardware.disable(state.backend.name);state.backend=null
        startBand(state)
      })
    }else{
      cpu(frame,{from,to,exporting,update,mask:acc.active,guide:!pass&&s.studio,photons:state.photons,
        tile,finish:()=>finished(state)})
    }
  }
  function startBand(state){
    const {s,top,exporting}=state
    // Halo width includes both bright-pass kernels and the denoiser.
    const r=s.bloom&&!s.layer?Math.max(2,Math.round(s.h*.013)):0
    const pad=r+Math.ceil(r/2)+(s.denoise?1:0)+(s.fringe?2:0)+(s.adaptive?1:0)
    state.bottom=exporting?Math.min(top+Math.max(256,2*pad),s.h):s.h
    state.from=Math.max(0,top-pad);state.to=Math.min(s.h,state.bottom+pad)
    state.pass=0
    // Limit VRAM usage on small adapters. Banded exports, crops and
    // deadline-bound renders retain the interruptible strip accumulator.
    const limit=navigator.deviceMemory<=4?640000:1600000
    state.batchGL=!!(state.backend?.batch&&$('#gpuAccumulation').checked&&!exporting&&!s.region&&!s.timeLimit&&s.samples>=8&&s.w*s.h>=65536&&
      !s.agx&&!s.grain&&!s.fringe&&s.w*s.h<=limit)
    state.acc=state.batchGL?{remaining:s.w*s.h,check(){}}:accumulation(s,(state.to-state.from)*s.w)
    progress(state,0,true)
    sample(state)
  }
  async function lightMap(state,s){
    const frame={...s,refH:[11,15,17].includes(s.kind)?s.refH:640}
    if(!localOnly){
      const url=URL.createObjectURL(workerSource())
      let worker
      try{
        worker=new Worker(url,{name:'Forma caustics'})
        return await new Promise((resolve,reject)=>{
          state.stopPhotons=()=>{worker.terminate();resolve(null)}
          worker.onmessage=e=>resolve(e.data)
          worker.onerror=worker.onmessageerror=reject
          worker.postMessage({s:frame,photonPass:true})
        })
      }catch{
        // Browser policies may prohibit blob workers. Yield between batches.
      }finally{
        URL.revokeObjectURL(url);worker?.terminate();state.stopPhotons=null
      }
    }
    const tracer=renderer(frame),count=s.spectral?8192:2048
    let map
    for(let i=0;i<count&&live(state);i+=64){
      map=tracer.photons(i,i+64,map)
      await new Promise(resolve=>setTimeout(resolve,0))
    }
    return map
  }
  async function runItem(state){
    const s=state.s=state.list[state.index]
    state.top=0
    setDeadline(state)
    if(state.exporting){
      if(state.mode==='Radiance HDR')state.chunks=[formats.hdrHeader(s.w,s.h)]
      else if(!state.encoder&&state.mode==='Camera WebM'){
        state.encoder=movieEncoder(s.w,s.h,rate(),!!$('#movieQuality').selectedIndex)
        await state.encoder.ready
        if(!live(state))return
      }else if(!state.encoder&&state.mode==='Camera APNG')state.encoder=formats.png(s.w,s.h,8,state.list.length,rate())
      else if(!state.encoder)state.encoder=formats.png(s.w,s.h,state.mode==='PNG 16-bit'?16:8,state.mode==='Turntable APNG'?state.list.length:1,+$('#fps').value)
    }
    // A long exposure spanning the GPU precision boundary must use
    // double precision for the whole frame, including every export band.
    state.backend=state.blur&&state.deep?null:await lab.hardware.choose(s)
    if(!live(state))return
    if(s.studio&&s.properties[3]>.1&&s.caustics&&!s.transparent){
      const key=JSON.stringify([s.key,s.kind,s.variant,foldDepth(s),s.kind===6?gasketLimit(s):0,s.material,s.properties,s.power,s.twist])
      if(cache?.key!==key){
        const map=await lightMap(state,s)
        if(!live(state))return
        cache={key,map}
      }
      s.photonKey=key;state.photons=cache.map
    }
    startBand(state)
  }
  function startItem(state){runItem(state).catch(e=>fail(state,e))}
  function sequence(scene,mode){
    const option=(label,changes)=>({...scene,label,...changes})
    if(mode==='Material batch')return checks.filter(c=>c.checked).map(c=>{
      const properties=c.value===scene.material?scene.properties:surfaceDefaults[c.value]
      return option(c.value,{material:c.value,properties,photoGL:studioProgram(scene,c.value,properties)})
    })
    if(mode==='Render passes')return ['Beauty','Depth','Normal','Shadow','Reflection'].map(name=>option(name,{layer:name==='Beauty'?'':name}))
    if(mode.startsWith('Camera ')){
      if(cameraPath.length<2)return []
      const n=cameraPath.seconds*rate()
      return Array.from({length:n},(_,i)=>cameraFrame(scene,cameraPath.pose(i/(n-1))))
    }
    if(mode!=='Turntable APNG')return [scene]
    const n=+$('#frames').value
    return Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n,co=Math.cos(a),si=Math.sin(a)
      const rotate=([x,y,z])=>[x*co+z*si,y,z*co-x*si]
      const forward=rotate(scene.forward)
      return option(i,{forward,right:rotate(scene.right),up:rotate(scene.up),eye:add(center,forward,-scene.distance)})
    })
  }
  function begin(s,exporting=false){
    frameCache=null
    const mode=exporting?format.value:'View'
    const blur=exporting&&movie()&&s.shutterAngle>0&&s.samples>1
    if(blur)s.adaptive=false
    const deep=blur&&cameraPath.snapshot().some(p=>p.zoom>=800||p.distance<.005)
    const list=sequence(s,mode)
    if(!list.length){$('#exportInfo').textContent='Select at least one material.';return}
    const state=active={list,mode,base:s,blur,deep,index:0,exporting,files:[],start:performance.now(),updated:0,paused:0,displayed:0,name:filename()}
    $('#pauseRender').textContent=$('#exportPause').textContent='Pause'
    if(exporting){
      lock(true)
      $('#exportText').textContent='Preparing render…'
      if(mode==='PNG'&&!s.offline&&!+resolution.value&&!s.transparent&&current&&!current.cached&&!current.reduced&&!current.preview&&!current.intermediate&&!current.region&&
          (studio?latest===current&&latest.samples===s.samples:s.samples===1&&!engine.classList.contains('busy'))){
        ;(surface.hidden?view:surface).toBlob(blob=>{
          if(!live(state))return
          if(!blob){fail(state,Error('Could not encode PNG'));return}
          download(blob,state.name+'.png');cancel();panel.close()
        })
        return
      }
    }else{
      status.hidden=s.samples===1&&!s.fullDetail
      $('#progressText').textContent='Preparing render…'
      $('#renderProgress').value=0
    }
    startItem(state)
  }
  function exportScene(){
    const s=scene(),long=+resolution.value
    const ratio=view.clientWidth/view.clientHeight
    let w=current?.refW||view.width,h=current?.refH||view.height
    if(long){
      const short=long*9/16
      ;[w,h]=orientation.selectedIndex===0?[long,short]:[short,long]
      s.scale*=Math.max(1,ratio*h/w)
    }
    if(format.value==='Camera WebM'){
      w+=w%2;h+=h%2
    }
    const transparentPNG=transparent.checked&&format.value!=='Radiance HDR'&&format.value!=='Camera WebM'
    const ultra=still()&&offline.selectedIndex
    if(ultra){
      // Fixed sampling for offline stills. Preserve the chosen lighting,
      // material and lens. Never reuse a converged or timed viewport.
      Object.assign(s,{offline:true,adaptive:false,bounces:Math.max(s.bounces,ultra===1?8:12)})
    }
    return {...s,w,h,refW:w,refH:h,transparent:transparentPNG,samples:ultra?2048*ultra:+count.value}
  }
  function describe(){
    offline.parentElement.hidden=!still()
    count.parentElement.hidden=!!(still()&&offline.selectedIndex)
    orientation.parentElement.hidden=!+resolution.value
    const anim=format.value==='Turntable APNG'
    $('#turntable').hidden=!anim
    $('#movieOptions').hidden=!movie()
    $('#movieQuality').parentElement.hidden=format.value!=='Camera WebM'
    batch.hidden=format.value!=='Material batch'
    transparent.parentElement.hidden=format.value==='Radiance HDR'||format.value==='Camera WebM'
    const s=exportScene(),n=movie()?(cameraPath.length>=2?cameraPath.seconds*rate():0):sequence(s,format.value).length
    const large=(anim||format.value==='Camera APNG'||!batch.hidden)&&n*s.w*s.h>85000000
    button.disabled=!n
    $('#exportInfo').textContent=s.w+' × '+s.h+' · '+n+' image'+(n===1?'':'s')+' · '+(n*s.w*s.h*s.samples/1e6).toFixed(1)+'M camera rays maximum. '+
      (movie()?(!n?'Add two views under Camera → Camera path. ':cameraPath.seconds+' s at '+rate()+' fps. '):'')+
      (s.offline?'Fixed sampling · '+s.bounces+' bounces. Long render. ':movie()&&s.shutterAngle?
        (s.samples>1?s.shutterAngle+'° shutter. ':'Use two or more samples for motion blur. '):'')+
      (large?'Large in-memory export. Fewer frames or smaller dimensions reduce memory use.':!n?(movie()?'':'Select finishes below.'):s.transparent?'Sculpture only.':anim?'One full orbit, looping PNG.':s.samples===1&&s.dof?'Select two or more samples for lens blur.':'')
    button.textContent='Save '+format.value
  }
  count.oninput=()=>{count.sync();describe()}
  for(const el of [offline,orientation,resolution,transparent,$('#frames'),$('#movieFPS')])el.onchange=describe
  format.onchange=()=>{
    if(movie()&&!+resolution.value)resolution.value='1280'
    if(format.value==='Turntable APNG'){resolution.value='640';count.value=1;count.sync()}
    describe()
  }
  button.onclick=()=>{
    clearTimeout(timer);cancelAnimationFrame(frame);frame=0;job=null
    cancel();begin(exportScene(),true)
  }
  panel.onclose=()=>{
    if(active?.exporting)cancel()
    if(!job&&!active&&latest!==current&&!current?.cached)request()
  }
  function open(){
    explorer.cancel()
    clearTimeout(refineTimer)
    cameraPath.stop()
    offline.selectedIndex=0
    editor.arm(false)
    if(autoZoom)setAuto(false)
    if(spin.checked){spin.checked=false;request()}
    for(const option of format.options)option.disabled=!studio&&['PNG 16-bit','Radiance HDR','Render passes','Camera APNG','Camera WebM'].includes(option.value)
    if(format.selectedOptions[0].disabled)format.selectedIndex=0
    count.value=studio&&format.value!=='Turntable APNG'?scene().samples:1
    if(!checks.some(c=>c.checked))checks.find(c=>c.value===material).checked=true
    count.sync();describe();panel.showModal()
  }
  return {open,begin,cancel,reuse,get exporting(){return !!active?.exporting},get active(){return !!active}}
}
