// On Windows, even getContext, shader validation or a one-pixel readback
// can block the calling thread. Keep all driver calls in a disposable worker.
function graphicsThread(){
  let device
  onmessage=async({data:{s,from,rows,mask}})=>{
    try{
      if(!device){
        if(mode==='WebGPU'){
          const adapter=await navigator.gpu?.requestAdapter({powerPreference:s.battery?'low-power':'high-performance'})
          if(!adapter)throw Error('No WebGPU adapter')
          const info=adapter.info
          if(info?.isFallbackAdapter||adapter.isFallbackAdapter||
             /swiftshader|llvmpipe|software|basic render driver/i.test([info?.architecture,info?.description].join(' '))){
            throw Error('WebGPU is using a software adapter')
          }
          device=await createCompute(adapter)
        }else{
          device=createGPU(new OffscreenCanvas(1,1),source,mode==='Normal')
          if(!device)throw Error('WebGL 2 unavailable')
        }
      }
      if(mode==='Normal'){
        const pixels=device.strip(s,from,rows)
        postMessage({pixels,software:device.software},[pixels.buffer])
      }else{
        if(!device.sample)throw Error('Floating point rendering unavailable')
        const [pixels,guide]=await device.sample(s,from,rows,mask)
        postMessage({pixels,guide},[pixels.buffer,guide.buffer])
      }
    }catch(e){postMessage({error:e.message||'GPU failed'})}
  }
}

// The same worker source works over HTTPS and in the standalone download.
function graphicsSource(mode,kind,variant){
  const data={mode,materials,surfaceDefaults,studios}
  const functions=[marchRadius,appearance,mandelboxSettings,gasketSpheres,configureShader,graphicsThread]
  if(mode==='WebGPU'){
    Object.assign(data,{kernelSource,kernelLayout})
    functions.push(createCompute)
  }else{
    data.source=shapeShader(kind,mode!=='Normal',variant)
    functions.push(createGPU)
  }
  return new Blob(['const {',Object.keys(data).join(','),'}=',JSON.stringify(data),';\n',
    functions.join('\n'),'\ngraphicsThread()'],{type:'text/javascript'})
}

// One strip in flight per device. A timeout rejects the pending operation,
// terminates that context and lets the caller resume the scene on the CPU.
function graphicsDevice(mode,kind,variant=0){
  const url=URL.createObjectURL(graphicsSource(mode,kind,variant))
  let worker,pending,timeout,ready=false
  try{worker=new Worker(url,{name:'Forma '+mode})}
  finally{URL.revokeObjectURL(url)}
  function close(reason='GPU stopped'){
    clearTimeout(timeout)
    worker?.terminate()
    worker=null
    pending?.reject(Error(reason))
    pending=null
  }
  worker.onerror=worker.onmessageerror=e=>{e.preventDefault();close(e.message||'Graphics worker unavailable')}
  worker.onmessage=({data})=>{
    if(!pending)return
    if(data.error){close(data.error);return}
    clearTimeout(timeout)
    ready=true
    const {resolve}=pending
    pending=null
    resolve(data)
  }
  function strip(s,from,rows,mask){
    return new Promise((resolve,reject)=>{
      if(!worker||pending)throw Error('Graphics worker unavailable')
      pending={resolve,reject}
      timeout=setTimeout(()=>close('GPU timed out'),ready?3500:mode==='WebGPU'?12000:7000)
      try{worker.postMessage({s,from,rows,mask})}
      catch(e){close(e.message)}
    })
  }
  return {kind,variant,mode,strip,close,get ready(){return ready},get closed(){return !worker},
    async sample(s,from,rows,mask){
      const {pixels,guide}=await strip(s,from,rows,mask)
      return [pixels,guide]
    }}
}
