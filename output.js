// In-view refinement and offline PNG rendering share the same worker scheduler.
// An export holds a snapshot of the camera and renders only a band at a time.
function createOutput(){
  const status=$('#renderStatus'),panel=$('#exportPanel'),resolution=$('#resolution')
  const orientation=$('#orientation')
  const transparent=$('#transparent'),button=$('#exportStart'),details=$('#exportStatus')
  const count=slider('Samples per pixel',1,128,1,'',$('#exportRanges'))
  count.oninput=()=>{count.sync();describe()}
  let active=null,latest=null
  const filename=()=>(studio?'Forma-Studio-':'Forma-')+shapes[kind].name+'-'+shapes[kind].variants[variant]+'-'+themes[theme][0]+'-'+materials[material].name+'.png'
  function progress(state,amount,force=false){
    const now=performance.now()
    if(!force&&now-state.updated<150)return
    state.updated=now
    const elapsed=(now-state.start)/1000
    const left=elapsed*(1-amount)/amount
    const eta=amount>0&&elapsed>.8?' · '+(left>=60?Math.ceil(left/60)+' min':Math.ceil(left)+' s')+' left':''
    const percent=Math.floor(100*amount)+'%'
    if(state.exporting){
      $('#exportProgress').value=amount
      $('#exportText').textContent='Rendering '+percent+eta
    }else{
      if(elapsed>1)status.hidden=false
      $('#renderProgress').value=amount
      $('#progressText').textContent='Pass '+(state.pass+1)+' / '+state.s.samples+' · '+percent+eta
    }
  }
  function lock(value){
    for(const input of [count,resolution,orientation,transparent])input.disabled=value
    details.hidden=!value
    button.hidden=value
  }
  function cancel(){
    if(!active)return
    if(active.exporting&&active.canvas)active.canvas.width=1
    job=null;active=null
    status.hidden=true
    lock(false)
    engine.classList.remove('busy')
  }
  $('#stopRender').onclick=cancel
  $('#exportCancel').onclick=()=>{cancel();describe()}
  function encode(canvas,state){
    $('#exportText').textContent='Encoding PNG…'
    $('#exportProgress').value=1
    try{
      canvas.toBlob(blob=>{
        if(state!==active)return
        if(!blob){failed();return}
        const a=document.createElement('a')
        a.download=state.name;a.href=URL.createObjectURL(blob)
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),60000)
        cancel();panel.close()
      },'image/png')
    }catch{failed()}
  }
  function failed(){
    cancel()
    $('#exportInfo').textContent='This browser could not allocate the PNG. Try a smaller resolution.'
  }
  function startBand(state){
    const {s}=state
    // Keep the overlap from the last band. The two bloom kernels need
    // neighbouring rows but no camera ray should have to be retraced.
    const r=s.bloom?Math.max(2,Math.round(s.h*.013)):0
    const pad=r+Math.ceil(r/2)
    state.bottom=state.exporting?Math.min(state.top+Math.max(256,2*pad),s.h):s.h
    const prevFrom=state.from
    state.from=Math.max(0,state.top-pad)
    state.first=state.to||0
    state.to=Math.min(s.h,state.bottom+pad)
    state.pass=0
    const length=(state.to-state.from)*s.w*4
    if(state.sum){
      const offset=(state.from-prevFrom)*s.w*4
      state.sum.copyWithin(0,offset)
      state.sum.fill(0,(state.first-state.from)*s.w*4)
    }else state.sum=new Float32Array(Math.min(s.h,state.bottom+2*pad)*s.w*4)
    state.band=state.sum.subarray(0,length)
    if(state.first===state.to)paintBand(state)
    else sample(state)
  }
  function paintBand(state){
    const {s,band:sum,from}=state
    let rgba
    if(s.studio)rgba=develop({...s,bandStart:from},sum,s.samples)
    else{
      rgba=new Uint8ClampedArray(sum.length)
      for(let i=0;i<sum.length;i+=4){
        if(sum[i+3])for(let c=0;c<3;c++)rgba[i+c]=sum[i+c]/sum[i+3]
        rgba[i+3]=255*sum[i+3]/s.samples
      }
    }
    const image=new ImageData(rgba,s.w)
    state.ctx.putImageData(image,0,from,0,state.top-from,s.w,state.bottom-state.top)
    state.top=state.bottom
    if(state.top<s.h)startBand(state)
    else encode(state.canvas,state)
  }
  function sample(state){
    const {s,pass,from,to,exporting}=state
    const offsetX=!s.studio&&s.samples>1?(pass+1)*.754877666%1-.5:0
    const offsetY=!s.studio&&s.samples>1?(pass+1)*.569840291%1-.5:0
    const sum=state.band,first=state.first
    cpu({...s,pass,offsetX,offsetY,linear:s.studio},{from:first,to,exporting,
      update:f=>progress(state,(first+(to-first)*(pass+f)/s.samples)/s.h),
      tile:(pixels,pos)=>{
        const base=pos+(first-from)*s.w*4
        if(s.studio){
          for(let i=0;i<pixels.length;i++)sum[base+i]+=pixels[i]
        }else{
          for(let i=0;i<pixels.length;i+=4){
            const a=pixels[i+3]/255
            for(let c=0;c<3;c++)sum[base+i+c]+=pixels[i+c]*a
            sum[base+i+3]+=a
          }
        }
      },
      finish:frame=>{
        if(state!==active)return
        state.pass++
        if(!exporting){
          frame.pixels=develop(s,sum,state.pass)
          publish(frame)
        }
        if(state.pass<s.samples){sample(state);return}
        if(!exporting){
          active=null;status.hidden=true
          engine.classList.remove('busy')
          latest=s
          return
        }
        try{paintBand(state)}catch{failed()}
      }})
  }
  function begin(s,exporting=false){
    const state=active={s,exporting,top:0,pass:0,start:performance.now(),updated:0,name:filename()}
    if(exporting){
      lock(true)
      if(!+resolution.value&&!s.transparent&&current&&!current.preview&&!current.intermediate){
        const ready=studio?latest===current&&latest.samples===s.samples:
          s.samples===1&&!engine.classList.contains('busy')
        if(ready){
          encode(surface.hidden?view:surface,state)
          return
        }
      }
      try{
        const canvas=state.canvas=makeCanvas()
        canvas.width=s.w;canvas.height=s.h
        state.ctx=canvas.getContext('2d')
        if(!state.ctx)throw Error('Canvas allocation failed')
      }catch{failed();return}
    }else status.hidden=s.samples===1
    progress(state,0,true)
    try{startBand(state)}catch(error){
      if(exporting)failed()
      else{cancel();throw error}
    }
  }
  function exportScene(){
    const s=scene(),long=+resolution.value
    const ratio=view.clientWidth/view.clientHeight
    let w=current?.refW||view.width,h=current?.refH||view.height
    if(long){
      const short=long*9/16
      ;[w,h]=orientation.selectedIndex===0?[long,short]:[short,long]
      // Keep the complete viewport in a changed aspect ratio.
      s.scale*=Math.max(1,ratio*h/w)
    }
    return {...s,w,h,refW:w,refH:h,transparent:transparent.checked,samples:+count.value}
  }
  function describe(){
    orientation.parentElement.hidden=!+resolution.value
    const s=exportScene()
    $('#exportInfo').textContent=s.w+' × '+s.h+' pixels · '+(s.w*s.h*s.samples/1e6).toFixed(1)+' million camera rays. '+
      (s.transparent?'Only the sculpture is exported. ':'')+
      (s.samples===1&&s.dof?'Select at least two samples for lens blur.':+resolution.value?'Large exports can take several minutes.':'')
  }
  orientation.onchange=resolution.onchange=transparent.onchange=describe
  button.onclick=()=>{
    clearTimeout(timer);cancelAnimationFrame(frame);frame=0;job=null
    cancel()
    begin(exportScene(),true)
  }
  panel.onclose=()=>{
    if(active?.exporting)cancel()
    if(!job&&!active&&latest!==current)request()
  }
  function open(){
    editor.arm(false)
    if(autoZoom)setAuto(false)
    if(spin.checked){spin.checked=false;request()}
    count.value=studio?scene().samples:1
    count.sync();describe();panel.showModal()
  }
  return {open,begin,cancel,get exporting(){return !!active?.exporting}}
}
