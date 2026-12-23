// Landmark rays in each family's home camera, in projection coordinates.
// Use persistent catalogue IDs so pruning or reordering the gallery is safe.
const landmarks={
  0:[['West bloom',-.2,.08],['East ridge',.2,.08]],
  1:[['Inner tunnel',-.08,-.04],['Outer lattice',.16,0]],
  2:[['Lower reef',-.12,-.04],['East fork',.16,0]],
  3:[['Upper crystal',-.12,.16],['Lower star',.12,-.12]],
  4:[['Coral crest',-.08,.16],['Eastern lobe',.2,-.08]],
  5:[['Foam crown',-.12,.24],['Pearl bed',.12,-.08]],
  6:[['Western arc',-.32,.08],['High pearls',.24,.2]],
  7:[['West rampart',-.28,.08],['Lower vault',.24,-.12]],
  8:[['High chamber',-.12,.12],['East ring',.2,.04]],
  9:[['Corner gate',-.24,-.16],['Inner arch',.16,-.08]],
  10:[['Lower arm',-.16,-.08],['Upper branch',.16,.08]],
  11:[['Outer facets',-.24,-.04],['Golden cleft',.08,-.08]],
  12:[['Western fold',-.08,.04],['Lower lobe',.2,-.12]],
  13:[['Lower peaks',-.16,-.2],['High needles',.2,.12]],
  14:[['Wave crest',-.12,.08],['Lower shelf',.12,-.16]],
  16:[['Star cradle',-.12,-.04],['Eastern tips',.24,0]],
  20:[['Lower hollow',-.2,-.24],['High fold',.12,.08]],
  21:[['Near blocks',-.2,-.08],['Low clusters',.2,-.16]],
  23:[['West mirrors',-.12,-.08],['Inner wedge',.08,-.08]]
}

// Score nearby surface relief, suppressing planar slopes with second
// differences. A centre hit is mandatory. Missing neighbours receive no
// credit, so empty space cannot win on the strength of a silhouette alone.
function scout(s,aim,count=32){
  // Use pixel hits for sparse surfaces. The quaternion field benefits
  // from extra escape iterations before setting the next orbit pivot.
  const field=renderer(s)
  const pick=(x,y)=>field.pick(x,y,s.kind===12)
  const depth=p=>p.reduce((sum,x,i)=>sum+(x-s.eye[i])*s.forward[i],0)
  const hitsByScore=[]
  const extent=aim?.12:Math.min(.5,s.scale*.46)
  for(let i=0;i<=count;i++){
    const radius=extent*i/count,a=i*2.399963
    const u=(aim?.[1]||0)+radius*Math.cos(a),v=(aim?.[2]||0)+radius*Math.sin(a)
    const point=pick(u,v)
    if(!point)continue
    const d=depth(point)
    if(!(d>.38*s.distance&&d<1.6*s.distance))continue
    let relief=0,hits=0
    const step=.034*s.scale
    for(const [x,y] of [[step,0],[0,step]]){
      const left=pick(u-x,v-y),right=pick(u+x,v+y)
      hits+=Number(!!left)+Number(!!right)
      if(left&&right)relief+=Math.min(1,Math.abs(depth(left)+depth(right)-2*d)/(step*d))
    }
    if(!hits&&count===32)continue
    const score=relief+.13*hits-(aim?2.3:.56)*radius/extent
    hitsByScore.push({score,point,d})
  }
  if(hitsByScore.length<2&&count===32)return scout(s,aim,96)
  return hitsByScore.sort((a,b)=>b.score-a.score)
}

// Executed in a short-lived worker. Rebuild the actual field at each
// waypoint so a changed variation or seed does not use stale coordinates.
function planFlight({scene:s,start,home,mode,targets}){
  const path=[start]
  const approach=(p,hit)=>{
    const zoom=Math.min(p.zoom*2,10000)
    const distance=(s.ortho?p.distance:Math.min(p.distance*1.15,hit.d))*p.zoom/zoom
    return {...p,center:hit.point,distance,zoom}
  }
  // In a sphere packing two valid views can be separated by a solid
  // sphere. Sample inside the approach before committing to that branch.
  function crossesSphere(keys,index){
    for(const t of [.125,.25,.375,.5,.625,.75,.875]){
      const frame=cameraFrame(s,cameraPose(keys,(index+t)/(keys.length-1),'Smooth'))
      const hit=renderer(frame).pick(0,0,false)
      if(hit&&hit.every((x,i)=>x===frame.eye[i]))return true
    }
    return false
  }
  // A gap can open when a deeper level appears. Backtrack to the next
  // candidate in that case, with a strict cap on work for sparse scenes.
  let budget=72
  function descend(p,limit,aim,prev,prior){
    if(--budget<0)return []
    const frame=cameraFrame(s,p)
    let hits=scout(frame,aim)
    if(aim&&!hits.length)hits=scout(frame)
    if(!hits.length)return []
    let longest=[p]
    if(p.zoom>=limit)return longest
    for(const hit of hits.slice(0,6)){
      const next=approach(p,hit)
      if(s.kind===6&&prev&&crossesSphere(prior?[prior,prev,p,next]:[prev,p,next],prior?1:0))continue
      if(s.kind===6&&next.zoom>=limit&&crossesSphere(prev?[prev,p,next]:[p,next],prev?1:0))continue
      const tail=descend(next,limit,null,p,prev)
      if(tail.length>=longest.length)longest=[p,...tail]
      if(longest.at(-1).zoom>=limit||budget<=0)break
    }
    return longest
  }
  if(mode==='guide'){
    return descend(start,10000)
  }else{
    if(start.zoom!==1||start.yaw!==home.yaw||start.pitch!==home.pitch||start.center.some(Boolean))path.push(home)
    for(const target of targets){
      budget=24
      const leg=descend(home,8,target).slice(1)
      if(!leg.length)continue
      path.push(...leg)
      if(mode==='tour'){
        if(leg.length>1)path.push(leg[0])
        path.push(home)
      }
    }
    if(path.every(p=>p===start||p===home))return []
  }
  return path
}

function createExplorer(){
  const menu=$('#destination'),go=$('#fly'),status=$('#flightStatus'),save=$('#saveFlight')
  let worker,route=[],begin=null,seconds=0,shape
  function stop(){
    worker?.terminate()
    worker=null
    begin=null
    go.textContent='Start flight'
    menu.disabled=false
  }
  function refresh(){
    stop()
    const id=shapes[kind].id
    if(id!==shape){
      shape=id
      menu.replaceChildren(new Option('Find detail','guide'),new Option('Landmark tour','tour'),
        ...landmarks[id].map(([name],i)=>new Option(name,i)))
    }
    route=[]
    status.textContent=''
    save.hidden=true
  }
  function cancel(){
    if(!worker&&begin===null)return
    status.textContent=worker?'Planning cancelled.':'Flight stopped. Drag to steer and start again.'
    stop()
  }
  function advance(now){
    if(begin===null)return
    const t=Math.max(0,Math.min(1,(now-begin)/(1000*seconds)))
    cameraPath.applyPose(cameraPose(route,t,'Smooth'),false)
    if(t===1){
      stop()
      status.textContent='Arrived at '+zoom.toLocaleString(undefined,{maximumFractionDigits:1})+'×.'
    }
  }
  // Bend the upcoming segment, leaving visited keyframes intact. The
  // same edits then follow the flight into the Studio animation editor.
  function steer(x,y){
    if(begin===null)return false
    const first=Math.max(1,Math.ceil((performance.now()-begin)*(route.length-1)/(1000*seconds)))
    for(let i=first;i<route.length;i++){
      const p=route[i]
      p.yaw-=x
      p.pitch=Math.max(-1.56,Math.min(1.56,p.pitch+y))
    }
    return true
  }
  function fly(){
    if(worker||begin!==null){cancel();request();return}
    const start=cameraPath.capture(),mode=menu.value
    if(mode==='guide'&&start.zoom>=10000){
      status.textContent='Guided zoom ends at 10,000×. Zoom out to explore again.'
      return
    }
    request()
    spin.checked=false
    setAuto(false)
    targetYaw=yaw;targetPitch=pitch
    const {yaw:y,pitch:p}=shapes[kind]
    const home={...start,yaw:y,pitch:p,distance:3.85,center:[0,0,0],zoom:1}
    const targets=mode==='tour'?landmarks[shape]:[landmarks[shape][mode]]
    const s={...scene(),focal:start.focal,aperture:start.aperture,exposure:0}
    if(!s.studio)s.placement='Wall mounted'
    delete s.hdr
    status.textContent='Looking for surface detail…'
    menu.disabled=true
    go.textContent='Stop flight'
    save.hidden=true
    const fail=()=>{
      stop()
      status.textContent='Flight planning needs a browser worker. You can still use Auto-zoom.'
    }
    let url
    try{
      url=URL.createObjectURL(new Blob([workerSource(),'\n',cameraPose.toString(),'\n',cameraFrame.toString(),'\n',scout.toString(),'\n',
        planFlight.toString(),'\nonmessage=e=>postMessage(planFlight(e.data))'],{type:'text/javascript'}))
      worker=new Worker(url,{name:'Forma flight planner'})
      worker.onerror=worker.onmessageerror=fail
      worker.onmessage=({data})=>{
        stop()
        if(data.length<2){status.textContent='No nearby detail. Orbit or zoom out and try again.';return}
        request()
        route=data.map(p=>({...p}))
        seconds=Math.min(60,(route.length-1)*Number(speed.value))
        begin=performance.now()
        menu.disabled=true
        go.textContent='Stop flight'
        save.hidden=false
        status.textContent=route.length+' views · '+seconds+' s · Steer with arrows or drag to stop.'
        schedule()
      }
      worker.postMessage({scene:s,start,home,mode,targets})
    }catch{fail()}finally{if(url)URL.revokeObjectURL(url)}
  }
  go.onclick=fly
  save.onclick=()=>{
    stop()
    $('#pathSeconds').value=seconds
    $('#pathEase').value='Smooth'
    cameraPath.restore(route)
    setStudio(true)
    $('[aria-controls="cameraPanel"]').click()
    $('#cameraPath').open=true
    status.textContent='Saved to Studio camera path.'
  }
  refresh()
  return {refresh,advance,cancel,steer,get flying(){return begin!==null}}
}
