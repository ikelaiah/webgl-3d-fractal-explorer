// Tune only Auto while navigating. The user-selected cap and workload
// remain upper bounds. Settled views and exports always use the full pool.
function navigationCalibration(){
  let cap=0,count=0,slow=0,fast=0,average=0
  function limit(max){
    if(cap!==max){
      cap=max;count=Math.max(1,Math.ceil(max*.6))
      average=slow=fast=0
    }
    return count
  }
  function sample(interval){
    if(!cap||interval<=0||interval>250)return
    average=average ? .75*average+.25*interval : interval
    slow=average>48?slow+1:0
    fast=average<26?fast+1:0
    // Hysteresis keeps a single GC pause or a cheap background tile
    // from changing concurrency. Never starve the fresh sample stream.
    if(slow>=4){count=Math.max(Math.min(2,cap),count-1);slow=0}
    if(fast>=10){count=Math.min(cap,count+1);fast=0}
  }
  return {limit,sample}
}

// A coarse importance map describes holes in the last projection, before
// interpolation. Every job still covers its complete sample grid once.
function navigationTiles(w,h,workers,target,focus,importance){
  const area=Math.max(1,Math.min(target,Math.ceil(w*h/(workers*2))))
  const columns=Math.min(w,Math.max(1,Math.min(6,Math.round(w/Math.sqrt(area*1.6)))))
  const width=Math.ceil(w/columns),rows=Math.max(1,Math.floor(area/width))
  const tiles=[]
  for(let y=0;y<h;y+=rows)for(let x=0;x<w;x+=width){
    const end=Math.min(y+rows,h),size=Math.min(width,w-x)
    const u=(x+.5*size)/w,v=(y+end)/2/h
    const gap=importance?.[Math.floor(v*12)*16+Math.floor(u*16)]||0
    const priority=gap/255+1.2/(1+20*((u-focus[0])**2+(v-focus[1])**2))+
      .5/(1+12*((u-.5)**2+(v-.5)**2))
    tiles.push({start:y,end,left:x,width:size,priority})
  }
  return tiles.sort((a,b)=>a.priority-b.priority)
}

// Reproject CPU samples off the UI thread. A single outstanding frame and
// one replaceable pose bound both memory and input latency during a drag.
function projectionThread(){
  let image,importance
  const buffer=createMotionBuffer({},{
    createImageData:(w,h)=>new ImageData(w,h),
    putImageData:data=>{image=data}
  },110000,map=>{importance=map})
  onmessage=({data:{frame,pose}})=>{
    if(frame){buffer.remember(frame);return}
    if(!buffer.present(pose)){postMessage({});return}
    // The motion buffer retains its own typed views for the next pose.
    const pixels=image.data.slice()
    postMessage({pixels,width:image.width,importance},[pixels.buffer])
  }
}

function studioMotion(fallback,paint){
  let worker,failed=false,pending,queued,alarm,latest,importance,key
  function stop(){
    clearTimeout(alarm)
    worker?.terminate()
    worker=pending=queued=latest=importance=key=null
  }
  function disable(){
    const saved=latest
    stop();failed=true
    if(saved)fallback.remember(saved)
  }
  function send(pose){
    pending=pose
    alarm=setTimeout(disable,2000)
    try{worker.postMessage({pose})}catch{disable()}
  }
  function start(){
    const url=URL.createObjectURL(new Blob([createMotionBuffer.toString(),'\n(',projectionThread.toString(),')()'],{type:'text/javascript'}))
    try{worker=new Worker(url,{name:'Forma motion'})}
    finally{URL.revokeObjectURL(url)}
    const active=worker
    worker.onerror=worker.onmessageerror=e=>{
      e.preventDefault()
      if(active===worker)disable()
    }
    worker.onmessage=({data})=>{
      if(active!==worker)return
      clearTimeout(alarm)
      const pose=pending
      pending=null
      if(data.pixels&&key===pose.key&&paint(pose,data))importance=data.importance
      if(queued){const next=queued;queued=null;send(next)}
    }
  }
  function remember(frame){
    if(failed){fallback.remember(frame);return}
    if(key!==frame.s.key){key=frame.s.key;importance=null}
    latest=frame
    // Defer cloning the stationary image until the first gesture.
    if(!frame.s.preview&&!pending){worker?.terminate();worker=null;return}
    try{
      if(!worker)start()
      worker.postMessage({frame})
    }catch{disable()}
  }
  function present(s){
    if(failed)return fallback.present(s)
    if(key!==s.key||!latest)return false
    if(!worker){
      try{start();worker.postMessage({frame:latest})}
      catch{disable();return fallback.present(s)}
    }
    if(pending)queued=s
    else send(s)
    return false
  }
  return {remember,present,stop,priority:s=>key===s.key?importance:null}
}

// Keep the same linear samples for refinement and subsequent tone edits.
// Clone the inputs once and transfer only the finished display bytes back.
function displayThread(){
  onmessage=({data:{s,sum,guide,pass,done,prepared}})=>{
    const filtered=prepared||denoise(s,sum,guide,pass)
    const pixels=develop(s,filtered,pass)
    const raw=done&&filtered!==sum?develop(s,sum,pass):null
    postMessage({pixels,raw},raw?[pixels.buffer,raw.buffer]:[pixels.buffer])
  }
}

function displayProcessor(){
  let worker,pending,alarm,disabled=false
  function finish(result){
    clearTimeout(alarm)
    pending?.(result);pending=null
  }
  function stop(){
    worker?.terminate();worker=null
    finish(null)
  }
  function fail(){
    disabled=true;stop()
  }
  function start(){
    const code=[denoise,developSteps,develop].join('\n')+'\n('+displayThread+')()'
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    try{worker=new Worker(url,{name:'Forma display'})}
    finally{URL.revokeObjectURL(url)}
    const active=worker
    worker.onmessage=e=>{if(worker===active)finish(e.data)}
    worker.onerror=worker.onmessageerror=e=>{
      e.preventDefault()
      if(worker===active)fail()
    }
  }
  function run(s,sum,guide,pass,done,prepared){
    if(disabled||s.w*s.h<100000)return null
    return new Promise(resolve=>{
      pending=resolve
      try{
        if(!worker)start()
        alarm=setTimeout(fail,8000)
        worker.postMessage({s,sum,prepared,guide:!prepared&&s.denoise&&pass>1?guide:null,pass,done})
      }catch{fail()}
    })
  }
  return {run,dispose:stop,cancel(){if(pending)stop()}}
}
