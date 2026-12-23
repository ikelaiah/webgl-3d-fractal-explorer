// On Windows, even getContext, shader validation or a one-pixel readback
// can block the calling thread. Keep all driver calls in a disposable worker.
function graphicsThread(){
  let device,verified=false
  onmessage=async({data:{s,from,rows,mask,reframe}})=>{
    if(reframe){
      try{
        const view=device.reframe(s,reframe.id,reframe.warp)
        postMessage({...view,view:true},view.bitmap?[view.bitmap]:[])
      }catch(e){postMessage({view:true,error:e.message||'Presentation failed'})}
      return
    }
    try{
      if(!device){
        postMessage({stage:'device setup'})
        if(mode==='WebGPU'){
          const adapter=await navigator.gpu?.requestAdapter({powerPreference:s.battery?'low-power':'high-performance'})
          if(!adapter)throw Error('No WebGPU adapter')
          const info=adapter.info
          if(info?.isFallbackAdapter||adapter.isFallbackAdapter||
             /swiftshader|llvmpipe|software|basic render driver/i.test([info?.architecture,info?.description].join(' '))){
            throw Error('WebGPU is using a software adapter')
          }
          postMessage({stage:'compute pipeline'})
          device=await createCompute(adapter,source)
        }else{
          const canvas=new OffscreenCanvas(1,1)
          const context=webGLContext(canvas,true)
          if(!context)throw Error('Hardware WebGL 2 unavailable')
          const {gl}=context
          const pixel=new Uint8Array(4)
          gl.clearColor(0,1,0,1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          if(pixel[1]!==255||gl.getError())throw Error('WebGL device test failed')
          postMessage({stage:'shader compilation'})
          device=createGPU(canvas,source,mode==='Normal',{...context,background:true})
          if(device?.ready)await device.ready
          if(!device)throw Error('WebGL 2 unavailable')
        }
        postMessage({stage:'test render',device:device.device})
        if(mode!=='Normal'){
          if(!device.sample)throw Error('Floating point rendering unavailable')
          // Exercise the actual shader, float targets and readback in one
          // workgroup before accepting any full-width Studio requests.
          const probe={...s,w:8,h:8,refH:8,frameWidth:8,frameHeight:8,left:0,top:0,
            samples:1,bounces:0,transparent:false,skipGuide:false,resident:false,stream:null}
          const [rgb,guide]=await device.sample(probe,0,8)
          if(!rgb.every(Number.isFinite)||!guide.every(Number.isFinite)||rgb[3]!==1)
            throw Error('Studio test render failed')
          postMessage({stage:'first strip'})
        }
      }
      if(s.batchGL){
        try{
          const result=await device.batch(s,from,rows)
          const data=result.data||result.preview
          postMessage(result,data?[data.buffer]:[])
        }catch(error){
          console.warn('GPU accumulation unavailable',error.message)
          postMessage({unsupported:true})
        }
      }else if(s.resident){
        // Optional presentation resources are independent of the trace
        // pipeline. Unsupported contexts retry the ordinary float path.
        try{
          if(!verified){
            // Test the optional float-texture-to-bitmap path once. Some
            // drivers return opaque black even with a complete framebuffer.
            const probe={...s,w:8,h:8,refH:8,frameWidth:8,frameHeight:8,left:0,top:0,stream:null}
            const [linear]=await device.sample({...probe,resident:false,stream:null},0,8)
            await device.sample(probe,0,8)
            const test=device.present(probe,probe)
            const ctx=new OffscreenCanvas(8,8).getContext('2d')
            try{ctx.drawImage(test,0,0)}finally{test.close()}
            const pixels=ctx.getImageData(0,0,8,8).data
            const expected=develop(probe,linear)
            if(pixels.some((v,i)=>Math.abs(v-expected[i])>2))throw Error('Preview colour test failed')
            verified=true
          }
          if(s.stream){
            const stats=await device.stream(s,from,rows)
            postMessage({stored:true,stats})
          }else if(s.presentPose){
            const bitmap=device.present(s,s.presentPose)
            postMessage({bitmap},[bitmap])
          }else{
            await device.sample(s,from,rows)
            postMessage({stored:true})
          }
        }catch(error){
          console.warn('GPU preview unavailable',error.message)
          postMessage({unsupported:true})
        }
      }else if(mode==='Normal'){
        const pixels=device.strip(s,from,rows)
        postMessage({pixels},[pixels.buffer])
      }else{
        const [pixels,guide]=await device.sample(s,from,rows,mask)
        postMessage({pixels,guide},guide?[pixels.buffer,guide.buffer]:[pixels.buffer])
      }
    }catch(e){postMessage({error:e.message||'GPU failed'})}
  }
}

// The same worker source works over HTTPS and in the standalone download.
function graphicsSource(mode,kind,variant,photo=false){
  // Reuse the serialized worker even when an idle driver context has
  // been evicted. Cache source only, never a live or failed WebGL device.
  const key=graphicsKey(mode,kind,variant,photo)
  const cache=graphicsSource.cache??=new Map()
  if(cache.has(key)){
    const hit=cache.get(key)
    cache.delete(key);cache.set(key,hit)
    return hit
  }
  const data={mode,materials,surfaceDefaults,studios}
  const functions=[marchRadius,appearance,mandelboxSettings,gasketSpheres,configureShader,graphicsThread]
  if(kind>=15)functions.push(construction)
  if(mode!=='Normal')functions.push(develop,developSteps)
  if(mode==='WebGPU'){
    Object.assign(data,{source:kernelSource(kind),kernelLayout})
    functions.push(createCompute,previewTransform,computePresentation)
  }else{
    data.source=shapeShader(kind,mode!=='Normal',variant,true,photo)
    functions.push(webGLContext,createGPU)
    if(mode!=='Normal')functions.push(previewTransform,glPresentation,glStripDone,realtimeGL,photoUniforms,progressiveGL,agxGL)
  }
  const blob=new Blob(['const {',Object.keys(data).join(','),'}=',JSON.stringify(data),';\n',
    functions.join('\n'),'\ngraphicsThread()'],{type:'text/javascript'})
  cache.set(key,blob)
  if(cache.size>8)cache.delete(cache.keys().next().value)
  return blob
}

// One strip in flight per device. A timeout rejects the pending operation,
// terminates that context and lets the caller resume the scene on the CPU.
function graphicsDevice(mode,kind,variant=0,photo=false){
  const url=URL.createObjectURL(graphicsSource(mode,kind,variant,photo))
  let worker,pending,timeout,device,view,viewTimer,ready=false,uploaded
  try{worker=new Worker(url,{name:'Forma '+mode})}
  finally{URL.revokeObjectURL(url)}
  function close(reason='GPU stopped'){
    clearTimeout(timeout)
    clearTimeout(viewTimer)
    view?.reject(Error(reason))
    view=null
    worker?.terminate()
    worker=null
    pending?.reject(Error(reason))
    pending=null
  }
  worker.onerror=worker.onmessageerror=e=>{e.preventDefault();close(e.message||'Graphics worker unavailable')}
  worker.onmessage=({data})=>{
    if(data.view){
      clearTimeout(viewTimer)
      if(!view){data.bitmap?.close();return}
      const task=view
      view=null
      if(data.error)task.reject(Error(data.error))
      else task.resolve(data)
      return
    }
    if(!pending){data.bitmap?.close();return}
    if(data.device)device=data.device
    if(data.stage){pending.stage=data.stage;return}
    if(data.error){close(data.error);return}
    clearTimeout(timeout)
    ready=true
    const {resolve}=pending
    pending=null
    resolve(data)
  }
  // A display request never owns or resets the trace watchdog.
  function reframe(s,id,warp){
    if(!worker||!ready||view)return Promise.resolve({})
    return new Promise((resolve,reject)=>{
      view={resolve,reject}
      viewTimer=setTimeout(()=>close('GPU presentation timed out'),3500)
      try{worker.postMessage({s,reframe:{id,warp}})}
      catch(error){close(error.message)}
    })
  }
  function strip(s,from,rows,mask){
    return new Promise((resolve,reject)=>{
      if(!worker||pending)throw Error('Graphics worker unavailable')
      pending={resolve,reject}
      timeout=setTimeout(()=>close('GPU timed out during '+(pending.stage||(ready?'rendering':'startup'))),ready?3500:mode==='WebGPU'?12000:7000)
      if(s.hdrId&&uploaded!==s.hdrId)s={...s,hdr:panoramas.get(s.hdrId)}
      uploaded=s.hdrId
      try{worker.postMessage({s,from,rows,mask})}
      catch(e){close(e.message)}
    })
  }
  return {kind,variant,mode,photo,strip,reframe,close,get device(){return device},get pending(){return !!pending||!!view},get ready(){return ready},get closed(){return !worker},
    async sample(s,from,rows,mask){
      const {pixels,guide}=await strip(s,from,rows,mask)
      return [pixels,guide]
    }}
}

// A Windows program belongs to the worker that owns its WebGL context or
// WebGPU device. Keep at most two idle workers shared between both modes.
let idleGraphics
function graphicsKey(mode,kind,variant,photo=false){
  return [mode,kind,mode==='WebGPU'?0:variant,photo||false].join('/')
}
function takeGraphics(mode,kind,variant,photo=false){
  return idleGraphics?.take(graphicsKey(mode,kind,variant,photo))||graphicsDevice(mode,kind,variant,photo)
}
function parkGraphics(d){
  if(!d.ready||d.pending||d.busy||d.closed){d.close();return}
  idleGraphics??=shaderCache(2,worker=>worker.close())
  idleGraphics.park(graphicsKey(d.mode,d.kind,d.variant,d.photo),d)
}
function clearGraphics(){idleGraphics?.clear()}
