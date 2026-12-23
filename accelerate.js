// Decide before calling getContext or requesting a WebGPU adapter. A stalled
// driver can block JavaScript before a catch handler or a timeout can run.
function rendererPolicy(nav,search){
  const forcedCPU=new URLSearchParams(search).get('renderer')==='cpu'
  const windows=/^Win/i.test(nav.userAgentData?.platform||'')||
    /^Win/i.test(nav.platform||'')||/Windows NT/i.test(nav.userAgent||'')
  function resolve(mode){
    if(forcedCPU)return 'CPU'
    return windows&&mode==='Auto'?'WebGL 2':mode
  }
  return {forcedCPU,windows,resolve,allows:mode=>resolve(mode)!=='CPU'}
}

function workerCount(cores,choice,load=1){
  const limit=Number.isInteger(+choice)&&+choice>0?Math.min(cores,+choice):Math.max(1,cores-2)
  return Math.max(1,Math.round(limit*Math.min(1,load)))
}

// Keep only idle, fully compiled resources. Taking an entry transfers
// ownership to the active renderer until it returns the entry or closes it.
function shaderCache(capacity,dispose){
  const entries=new Map()
  function take(key){
    const item=entries.get(key)
    entries.delete(key)
    return item
  }
  function park(key,item){
    if(entries.has(key))dispose(take(key))
    entries.set(key,item)
    if(entries.size>capacity)dispose(take(entries.keys().next().value))
  }
  function clear(){for(const item of entries.values())dispose(item);entries.clear()}
  return {take,park,clear}
}

// Adjust from completed work, never from the speed of the submission loop.
// Limit growth so a cheap sky strip cannot trigger a large central dispatch.
function stripBudget(previous,pixels,ms,ceiling,interval=18){
  const target=pixels*interval/Math.max(1,ms)
  return Math.round(Math.max(512,Math.min(ceiling,previous*1.5,previous*.4+target*.6)))
}
// Single-row readbacks can be as expensive as an entire raster tile.
// Use several rows after the probe, within a bounded pixel allowance.
function stripRows(width,budget,remaining,load=1){
  const minimum=Math.min(8192,Math.max(4096,8*width))
  const rows=Math.max(1,Math.floor(Math.max(minimum,budget)*load/width))
  // Rounding a preview to an integer size can leave a single extra row.
  return remaining<=rows*1.05?remaining:rows
}
function previewBudget(previous,pixels,ms,ceiling=350000){
  const target=pixels*42/Math.max(1,ms)
  return Math.round(Math.max(4096,Math.min(ceiling,previous*1.35,previous*.25+target*.75)))
}
function refinementBudget(preview){
  return Math.round(Math.min(320000,Math.max(32000,preview*4)))
}

// A short live preview measures this particular camera and distance field.
// Bound automatic refinement on Windows. Full detail and exports bypass it.
function interactiveBudget(rate,studio){
  return Math.max(24000,Math.min(780000,Math.round(rate*(studio?950:1350))))
}

// Compute in short strips so the browser can respond between submissions.
// Configuration is populated by the same code as the WebGL uniform block.
async function createCompute(adapter,source){
  const device=await adapter.requestDevice()
  try{
    const module=device.createShaderModule({code:source})
    const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
    const values=new Float32Array(kernelLayout.rows+1)
    const put=(key,value)=>{
      const offset=kernelLayout[key.replace('[0]','')]
      if(typeof value==='number')values[offset]=value
      else values.set(value,offset)
    }
    const uniform={uniform1f:put,uniform1i:put,uniform3fv:put,uniform4fv:put}
    const allocate=(size,usage)=>device.createBuffer({size,usage})
    const params=allocate(values.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST)
    let capacity=0,buffers=[],staging,maskData,group,presenter,lost=false
    device.lost.then(()=>{lost=true})
    device.onuncapturederror=event=>{console.warn(event.error.message);lost=true}
    async function sample(s,from,rows,mask){
      if(lost)throw Error('WebGPU device lost')
      const bytes=s.w*rows*16
      if(bytes>capacity){
        for(const b of buffers)b.destroy()
        staging?.destroy()
        maskData?.destroy()
        maskData=allocate(bytes/4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST)
        capacity=bytes
        buffers=[0,1].map(()=>allocate(bytes,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC))
        staging=allocate(2*bytes,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ)
        group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
          entries:[params,...buffers,maskData].map((buffer,binding)=>({binding,resource:{buffer}}))})
      }
      if(mask)device.queue.writeBuffer(maskData,0,Uint32Array.from(mask))
      configureShader({...s,strip:from,linear:true,masked:!!mask},uniform,k=>k)
      values[kernelLayout.rows]=rows
      device.queue.writeBuffer(params,0,values)
      const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0,group)
      pass.dispatchWorkgroups(Math.ceil(s.w/8),Math.ceil(rows/8))
      pass.end()
      if(s.resident){
        presenter??=await computePresentation(device)
        presenter.store(encoder,buffers,s,from,bytes)
        device.queue.submit([encoder.finish()])
        await device.queue.onSubmittedWorkDone()
        if(lost)throw Error('WebGPU preview failed')
        return
      }
      const size=s.skipGuide?bytes:2*bytes
      encoder.copyBufferToBuffer(buffers[0],0,staging,0,bytes)
      if(!s.skipGuide)encoder.copyBufferToBuffer(buffers[1],0,staging,bytes,bytes)
      device.queue.submit([encoder.finish()])
      await staging.mapAsync(GPUMapMode.READ,0,size)
      try{
        if(lost)throw Error('WebGPU readback failed')
        const data=staging.getMappedRange(0,size)
        return [new Float32Array(data.slice(0,bytes)),s.skipGuide?null:new Float32Array(data.slice(bytes))]
      }finally{staging.unmap()}
    }
    const info=adapter.info
    const name=info?.description||[info?.vendor,info?.architecture].filter(Boolean).join(' ')
    return {sample,present:(s,to)=>presenter.present(s,to),device:name||'GPU',destroy:()=>device.destroy()}
  }catch(e){device.destroy();throw e}
}

// Budget at least two shader hit tolerances and several float32 ULPs
// per pixel. Only extend the old limit on axis-aligned, stable folds.
function gpuPrecisionSafe(s){
  const z=s.magnification||1
  if(z<800&&(!s.studio||!(s.distance<.005)))return true
  if(z>4096||s.twist||s.form||s.variant||![1,2,3,11,15,17].includes(s.kind)||
    !s.eye||!(s.refH>0)||!(s.scale>0)||!(s.distance>0))return false
  const magnitude=Math.max(1,...s.eye.map(Math.abs))
  const pixel=s.distance*s.scale/s.refH
  return Number.isFinite(pixel)&&pixel>=Math.max(1e-6,12*2**-23*magnitude)
}

function hardwareScheduler(){
  const pipelines=shaderCache(2,d=>d.destroy())
  let compute,attempt,computeKind,serial=Promise.resolve(),brokenGL=false,isolated
  function release(reuse=false){
    if(isolated){
      if(reuse)parkGraphics(isolated)
      else isolated.close()
    }
    isolated=null
  }
  function supports(s){
    const mode=s.engineMode
    return !(driverBlocked||!s.studio||!policy.allows(mode)||!gpuPrecisionSafe(s)||
      s.photoGL&&mode==='WebGPU'||s.placement==='Wall mounted'||s.layer||s.imperfection||s.anisotropy||(s.properties[3]>.01&&(s.caustics||s.photoGL!=='glass'))||s.fog||s.film)
  }
  async function choose(s){
    if(!supports(s))return null
    const mode=policy.windows?policy.resolve(s.engineMode):s.engineMode
    if(policy.windows){
      if(!isolated||isolated.closed||isolated.mode!==mode||(isolated.photo||false)!==(s.photoGL||false)||isolated.kind!==s.kind||(mode!=='WebGPU'&&isolated.variant!==s.variant)){
        release(true)
        try{isolated=takeGraphics(mode,s.kind,s.variant,s.photoGL)}
        catch(e){gpuNotice(e.message+' · Using CPU');return null}
      }
      const worker=isolated
      return {name:mode,batch:mode==='WebGL 2'?worker.strip:null,sample:worker.sample,strip:worker.strip,get device(){return worker.device},pace:worker}
    }
    if(!s.photoGL&&mode!=='WebGL 2'&&navigator.gpu&&!(mode==='Auto'&&gpu?.software)){
      // A camera change can race compilation. Discard stale pipelines and
      // never submit a scene to a distance field for a different shape.
      if(computeKind!==s.kind){
        if(compute)pipelines.park(computeKind,compute)
        compute=pipelines.take(s.kind)
        attempt=compute?Promise.resolve():null
        computeKind=s.kind
      }
      if(!attempt){
        const pending=(async()=>{
          const adapter=await navigator.gpu.requestAdapter({powerPreference:s.battery?'low-power':'high-performance'})
          if(!adapter||mode==='Auto'&&(gpu?.software||adapter.info?.isFallbackAdapter||/swiftshader|llvmpipe/i.test(adapter.info?.description))){
            if(attempt===pending)attempt=null
            return
          }
          if(attempt!==pending)return
          const device=await createCompute(adapter,kernelSource(s.kind))
          if(attempt===pending)compute=device
          else device.destroy()
        })().catch(e=>console.warn('WebGPU unavailable',e.message))
        attempt=pending
      }
      if(mode==='Auto')await Promise.race([attempt,new Promise(resolve=>setTimeout(resolve,550))])
      else await attempt
      if(compute&&computeKind===s.kind)return {name:'WebGPU',...compute}
    }
    if(!brokenGL&&gpu?.sample&&(mode==='WebGL 2'||!gpu.software))return {name:'WebGL 2',batch:gpu.batch,sample:gpu.sample,device:gpu.device}
    return null
  }
  async function run(state,s,from,to,mask,alive,update,tile){
    const backend=state.backend
    // Geometry is only consumed by the first accumulation pass. Skip the
    // second float readback during navigation and on subsequent samples.
    const skipGuide=!!(s.preview||s.intermediate||s.pass)
    const resident=!!(state.camera&&s.preview&&backend.strip&&!backend.pace.noBitmap)
    const stream=resident&&!backend.pace.noStream&&state.stream
    const frame=skipGuide?{...s,skipGuide,resident,stream}:s
    // Accumulate final strips directly. Only previews need a staging image.
    const pixels=tile||resident?null:new Float32Array((to-from)*s.w*4)
    const guides=tile||skipGuide?null:new Float32Array(pixels.length)
    const pace=backend.pace||backend
    const interval=stream?Math.min(8,400/stream.fps):18
    let budget=stream?(pace.motionBudget||4096):pace.budget||(policy.windows?1024:backend.name==='WebGPU'?32768:8192)
    for(let y=from;y<to;){
      if(!alive())return
      if(state.paused){await new Promise(r=>setTimeout(r,60));continue}
      const rows=stripRows(s.w,budget,to-y,s.load)
      const offset=(y-from)*s.w,next=offset+s.w*rows
      let stats
      const region=mask?.subarray(offset,next)
      if(!region||region.includes(1)){
        const t=performance.now()
        if(s.batchGL){
          const result=await backend.batch(frame,y,rows)
          if(result.unsupported||y+rows===to)return result
        }else if(resident){
          const result=await backend.strip(frame,y,rows)
          stats=result.stats
          if(result.unsupported){
            if(stream)pace.noStream=true
            else pace.noBitmap=true
            return run(state,s,from,to,mask,alive,update,tile)
          }
        }else{
          const [rgb,g]=await backend.sample(frame,y,rows,region?.includes(0)?region:null)
          if(!alive())return
          if(tile)tile(rgb,offset*4,g)
          else{pixels.set(rgb,offset*4);guides?.set(g,offset*4)}
        }
        // The shortened last strip is not a throughput sample.
        if(y+rows<to||rows*s.w>=budget*s.load*.75){
          budget=stripBudget(budget,rows*s.w/s.load,performance.now()-t,policy.windows?32768:131072,interval)
          if(stream)pace.motionBudget=Math.max(4096,budget)
          else pace.budget=budget
        }
        if(s.load<1||(!policy.windows&&backend.name==='WebGL 2'))await new Promise(resolve=>setTimeout(resolve,s.load<1?12:0))
      }
      y+=rows
      update((y-from)/(to-from))
      if(stats)return alive()?{stats}:undefined
    }
    if(resident){
      if(!alive())return
      const result=await backend.strip({...frame,presentPose:state.camera()},0,0)
      if(result.unsupported){
        pace.noBitmap=true
        return run(state,s,from,to,mask,alive,update,tile)
      }
      if(!alive()){result.bitmap.close();return}
      return result
    }
    return {pixels,guides}
  }
  return {choose,supports,release,submit(...args){
    const task=serial.then(()=>run(...args))
    serial=task.catch(()=>{})
    return task
  },disable(name){
    if(policy.windows){release();clearGraphics();return}
    if(name==='WebGPU'){compute?.destroy();compute=null;pipelines.clear()}
    else brokenGL=true
  },retry(){
    release()
    if(policy.windows)clearGraphics()
    if(!compute)attempt=null
    brokenGL=false
  }}
}
