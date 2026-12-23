// Interpolate the orbit pivot independently of the camera radius. Monotone
// cubic tangents keep a push-in from overshooting a close focal point.
function cameraPose(keys,t,easing){
  const end=keys.length-1
  if(t<=0||end===0)return keys[0]
  if(t>=1)return keys[end]
  const i=Math.floor(t*end),u=t*end-i
  function interpolate(get,angle=false){
    const v=get(keys[i])
    const delta=(x,y)=>angle?Math.atan2(Math.sin(y-x),Math.cos(y-x)):y-x
    const d=delta(v,get(keys[i+1]))
    if(easing==='Linear')return v+d*u
    const slope=(a,b)=>a*b>0?2*a*b/(a+b):0
    const m=i?slope(delta(get(keys[i-1]),v),d):0
    const n=i+1<end?slope(d,delta(get(keys[i+1]),get(keys[i+2]))):0
    return v+u*(m+u*(3*d-2*m-n+u*(m+n-2*d)))
  }
  return {center:[0,1,2].map(k=>interpolate(p=>p.center[k])),yaw:interpolate(p=>p.yaw,true),
    pitch:interpolate(p=>p.pitch),distance:Math.exp(interpolate(p=>Math.log(p.distance))),
    zoom:Math.exp(interpolate(p=>Math.log(p.zoom))),focal:interpolate(p=>p.focal),
    aperture:interpolate(p=>p.aperture),focus:interpolate(p=>p.focus)}
}
function validateCameraPath(keys){
  const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b
  if(!Array.isArray(keys)||keys.length>64||!keys.every(p=>p&&
    Array.isArray(p.center)&&p.center.length===3&&p.center.every(Number.isFinite)&&
    Number.isFinite(p.yaw)&&between(p.pitch,-Math.PI/2,Math.PI/2)&&
    p.distance>0&&between(p.distance,0,20)&&between(p.zoom,1,1e8)&&
    between(p.focal,24,200)&&between(p.aperture,1.4,22)&&between(p.focus,.01,3)))
    throw Error('Invalid camera path')
}
// Rebuild rays for the output aspect ratio, preserving the same camera
// trajectory across preview, lossless animation and offline video.
function cameraFrame(s,p){
  const cy=Math.cos(p.yaw),sy=Math.sin(p.yaw)
  const floor=s.placement==='Wall mounted'?-Infinity:s.contactY??-s.height
  const pitch=Math.max(p.pitch,Math.asin(Math.min(1,Math.max(-1,(floor+.1-p.center[1])/p.distance))))
  const cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[-sy*cp,-sp,-cy*cp]
  const detail=z=>Math.floor(Math.log2(z)*(s.kind===0?2:1))
  return {...s,distance:p.distance,magnification:p.zoom,forward,
    right:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],eye:forward.map((x,i)=>p.center[i]-x*p.distance),
    iterations:s.iterations-detail(s.magnification)+detail(p.zoom),
    lift:s.lift*s.magnification/p.zoom,scale:s.scale*s.focal/p.focal,
    exposure:s.exposure+(s.metered?2*Math.log2(s.aperture/p.aperture):0),
    focal:p.focal,aperture:p.aperture,focus:p.focus}
}

// Sample the shutter in a deterministic, interleaved order. Every band
// of a given pass uses the same pose, even across pause and resume.
function shutterTime(index,frames,pass,samples,angle){
  const center=index/(frames-1)
  if(!angle||samples<2)return center
  const slot=(pass%2===0?pass/2:samples-1-(pass-1)/2)
  const half=angle/(720*frames)
  const a=Math.max(0,center-half),b=Math.min(1,center+half)
  return a+(b-a)*(slot+.5)/samples
}

function createCameraPath(){
  const list=$('#cameraKeys'),slider=$('#scrub'),play=$('#playPath'),duration=$('#pathSeconds')
  let keys=[],start=null,run=0
  const pose=t=>cameraPose(keys,t,$('#pathEase').value)
  const capture=()=>{const {focal,focus,aperture}=editor.snapshot()
    return {center:center.slice(),yaw,pitch,distance,zoom,focal,focus,aperture}}
  function stop(){
    start=null
    play.textContent='Play'
  }
  function applyPose(p,lens=true){
    if(!p)return
    spin.checked=false
    if(autoZoom)setAuto(false)
    center=p.center.slice();historyStack=[];focusPoint=null
    targetYaw=yaw=p.yaw;targetPitch=pitch=p.pitch
    targetZoom=zoom=p.zoom;distance=p.distance
    if(lens)editor.setLens(p)
  }
  function set(t){
    applyPose(pose(t))
    slider.value=Math.round(t*1000)
    $('#playhead').value=(t*duration.value).toFixed(2)+' s'
  }
  function seek(t){stop();set(t);request()}
  function refresh(){
    stop()
    list.replaceChildren()
    $('#saveFlight').textContent=keys.length?'Replace Studio camera path':'Use as Studio camera path'
    const ready=keys.length>=2
    slider.disabled=play.disabled=$('#exportPath').disabled=!ready
    $('#addKey').disabled=keys.length>=64
    $('#lengthLabel').value=duration.value+' s'
    $('#playhead').value=(slider.value/1000*duration.value).toFixed(2)+' s'
    keys.forEach((p,i)=>{
      const row=line(list)
      const button=(text,label,click)=>{
        const el=document.createElement('button')
        el.textContent=text;el.title=label;el.setAttribute('aria-label',label)
        el.onclick=click;row.append(el)
      }
      const time=ready?i/(keys.length-1):0
      button((i+1)+' · '+(time*duration.value).toFixed(1)+'s · '+Math.round(p.focal)+' mm','Go to keyframe '+(i+1),()=>seek(time))
      button('Update','Replace keyframe '+(i+1),()=>{keys[i]=capture();refresh()})
      button('×','Remove keyframe '+(i+1),()=>{keys.splice(i,1);refresh()})
    })
  }
  $('#addKey').onclick=()=>{
    if(keys.length>=64)return
    keys.push(capture());slider.value=keys.length>1?1000:0;refresh()
  }
  duration.oninput=refresh
  slider.oninput=()=>seek(slider.value/1000)
  play.onclick=()=>{
    if(start!==null){stop();request();return}
    request()
    const t=slider.value>=1000?0:slider.value/1000
    run++;set(t);start=performance.now()-t*1000*duration.value;play.textContent='Pause'
  }
  $('#exportPath').onclick=()=>{
    stop();output.open()
    $('#format').value='Camera WebM';$('#format').onchange()
  }
  function advance(now){
    if(start===null)return
    const t=Math.min(1,Math.max(0,(now-start)/(1000*duration.value)))
    set(t)
    if(t===1)stop()
  }
  refresh()
  return {advance,stop,pose,capture,applyPose,get run(){return run},get playing(){return start!==null},get length(){return keys.length},
    get seconds(){return +duration.value},snapshot:()=>keys.slice(),
    restore(arr){validateCameraPath(arr);keys=arr.slice();slider.value=0;refresh()}}
}
