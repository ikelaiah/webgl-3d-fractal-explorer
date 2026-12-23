// Minimal, seekable single-track WebM. Absolute cluster timestamps are
// milliseconds. Each cluster starts with an independently decodable frame.
function webmMux(w,h,fps,codec){
  const bytes=(v,n=1)=>{
    while(v>=256**n)n++
    const a=new Uint8Array(n)
    for(let i=n-1;i>=0;i--){a[i]=v%256;v=Math.floor(v/256)}
    return a
  }
  function element(id,...children){
    const parts=children.map(x=>typeof x==='number'?bytes(x):x)
    const data=new Blob(parts)
    let n=1
    while(data.size>=2**(7*n)-1)n++
    const size=bytes(data.size,n)
    size[0]|=256>>n
    return new Blob([bytes(id),size,data])
  }
  const header=element(0x1a45dfa3,element(0x4286,1),element(0x42f7,1),element(0x42f2,4),
    element(0x42f3,8),element(0x4282,'webm'),element(0x4287,4),element(0x4285,2))
  const track=element(0x1654ae6b,element(0xae,element(0xd7,1),element(0x73c5,1),element(0x83,1),
    element(0x86,codec),element(0x23e383,Math.round(1e9/fps)),element(0xe0,element(0xb0,w),element(0xba,h))))
  const groups=[]
  let count=0
  function add(timestamp,key,data){
    const t=Math.round(timestamp/1000)
    if(key)groups.push({t,blocks:[]})
    const group=groups.at(-1)
    if(!group||t<group.t||t-group.t>32767)throw Error('Invalid video keyframe interval')
    group.blocks.push(element(0xa3,bytes(129),bytes(t-group.t,2),bytes(key?128:0),data))
    count++
  }
  function blob(){
    const duration=new ArrayBuffer(8)
    new DataView(duration).setFloat64(0,1000*count/fps)
    const info=element(0x1549a966,element(0x2ad7b1,1000000),element(0x4d80,'Forma'),
      element(0x5741,'Forma'),element(0x4489,duration))
    const cues=[],clusters=[]
    let offset=info.size+track.size
    for(const {t,blocks} of groups){
      const cluster=element(0x1f43b675,element(0xe7,t),...blocks)
      cues.push(element(0xbb,element(0xb3,t),element(0xb7,element(0xf7,1),element(0xf1,offset))))
      clusters.push(cluster);offset+=cluster.size
    }
    return new Blob([header,element(0x18538067,info,track,...clusters,element(0x1c53bb6b,...cues))],{type:'video/webm'})
  }
  return {add,blob,get count(){return count}}
}

// Video codecs may invoke graphics drivers. Keep setup and encoding off
// the UI thread, bound encoder queue depth and accept one frame at a time.
function videoThread(){
  let encoder,mux,w,h,fps,frames=0,failure
  async function setup(settings){
    ;({w,h,fps}=settings)
    if(typeof VideoEncoder==='undefined')throw Error('WebCodecs unavailable. Choose Camera APNG for lossless animation.')
    const bitrate=Math.round(Math.min(160000000,Math.max(2000000,w*h*fps*(settings.best?.48:.24))))
    for(const [codec,name] of [['vp09.00.51.08','V_VP9'],['vp8','V_VP8']]){
      const config={codec,width:w,height:h,framerate:fps,bitrate,latencyMode:'quality'}
      if(!(await VideoEncoder.isConfigSupported(config)).supported)continue
      mux=webmMux(w,h,fps,name)
      encoder=new VideoEncoder({
        output(chunk){
          try{
            const bytes=new Uint8Array(chunk.byteLength)
            chunk.copyTo(bytes)
            mux.add(chunk.timestamp,chunk.type==='key',bytes)
          }catch(error){failure=error}
        },
        error(e){failure=e}
      })
      encoder.configure(config)
      return
    }
    throw Error('Video size or codec unavailable. Try HD or Camera APNG.')
  }
  onmessage=async({data})=>{
    try{
      if(failure)throw failure
      if(data.setup)await setup(data.setup)
      else if(data.pixels){
        const time=i=>Math.round(i*1000000/fps)
        const frame=new VideoFrame(data.pixels,{format:'RGBA',codedWidth:w,codedHeight:h,
          timestamp:time(frames),duration:time(frames+1)-time(frames)})
        try{encoder.encode(frame,{keyFrame:frames%(2*fps)===0})}finally{frame.close()}
        frames++
        if(encoder.encodeQueueSize>=4)await encoder.flush()
      }else{
        await encoder.flush()
        if(failure)throw failure
        if(mux.count!==frames)throw Error('Encoder dropped a frame. Try Camera APNG.')
        encoder.close()
        postMessage({blob:mux.blob()})
        return
      }
      if(failure)throw failure
      postMessage({})
    }catch(e){postMessage({error:e.message})}
  }
}

function movieEncoder(w,h,fps,best){
  const source=new Blob([webmMux.toString(),'\n(',videoThread.toString(),')()'],{type:'text/javascript'})
  const url=URL.createObjectURL(source)
  let worker,pending,timer,pixels,offset=0
  try{worker=new Worker(url,{name:'Forma WebM'})}finally{URL.revokeObjectURL(url)}
  function close(message='Video export cancelled'){
    clearTimeout(timer);worker.terminate()
    pending?.reject(Error(message));pending=null
  }
  worker.onerror=worker.onmessageerror=()=>close('Video worker unavailable. Try Camera APNG.')
  worker.onmessage=({data})=>{
    clearTimeout(timer)
    if(data.error){close(data.error);return}
    pending?.resolve(data.blob);pending=null
  }
  function send(data,transfer=[]){
    return new Promise((resolve,reject)=>{
      pending={resolve,reject}
      timer=setTimeout(()=>close('Video encoder timed out. Try Camera APNG.'),30000)
      worker.postMessage(data,transfer)
    })
  }
  return {close,ready:send({setup:{w,h,fps,best}}),
    rows(strip){
      pixels??=new Uint8Array(w*h*4)
      pixels.set(strip,offset);offset+=strip.length
    },
    frame(){
      if(offset!==w*h*4)throw Error('Incomplete video frame')
      const frame=pixels
      pixels=null;offset=0
      return send({pixels:frame},[frame.buffer])
    },
    blob:()=>send({finish:true})}
}
