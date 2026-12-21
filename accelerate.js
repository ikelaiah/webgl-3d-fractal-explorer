// Decide before calling getContext or requesting a WebGPU adapter. A stalled
// driver can block JavaScript before a catch handler or a timeout can run.
function rendererPolicy(nav,search){
  const forcedCPU=new URLSearchParams(search).get('renderer')==='cpu'
  const windows=/^Win/i.test(nav.userAgentData?.platform||'')||
    /^Win/i.test(nav.platform||'')||/Windows NT/i.test(nav.userAgent||'')
  return {forcedCPU,windows,allows(mode){
    if(forcedCPU||mode==='CPU')return false
    return !windows||mode==='WebGL 2'||mode==='WebGPU'
  }}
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
    let capacity=0,buffers=[],staging,maskData,group,lost=false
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
      buffers.forEach((b,i)=>encoder.copyBufferToBuffer(b,0,staging,i*bytes,bytes))
      device.queue.submit([encoder.finish()])
      await staging.mapAsync(GPUMapMode.READ)
      try{
        if(lost)throw Error('WebGPU readback failed')
        const data=staging.getMappedRange(0,2*bytes)
        return [new Float32Array(data.slice(0,bytes)),new Float32Array(data.slice(bytes))]
      }finally{staging.unmap()}
    }
    return {sample,device:adapter.info?.description||adapter.info?.vendor||'GPU',destroy:()=>device.destroy()}
  }catch(e){device.destroy();throw e}
}

function hardwareScheduler(){
  let compute,attempt,computeKind,serial=Promise.resolve(),brokenGL=false,isolated
  function release(){
    isolated?.close()
    isolated=null
  }
  async function choose(s){
    const mode=s.engineMode
    if(driverBlocked||!s.studio||!policy.allows(mode)||s.magnification>=800||s.distance<.005||s.pedestal!=='None'||s.floorMaterial!=='Seamless'||
      s.hdrId||s.layer||s.imperfection||s.anisotropy||s.properties[3]>.01||s.fog||s.film||s.reflectPower!==1)return null
    if(policy.windows){
      if(!isolated||isolated.closed||isolated.mode!==mode||isolated.kind!==s.kind||isolated.variant!==s.variant){
        release()
        try{isolated=graphicsDevice(mode,s.kind,s.variant)}
        catch(e){gpuNotice(e.message+' · Using CPU');return null}
      }
      return {name:mode,sample:isolated.sample}
    }
    if(mode!=='WebGL 2'&&navigator.gpu&&!(mode==='Auto'&&gpu?.software)){
      // A camera change can race compilation. Discard stale pipelines and
      // never submit a scene to a distance field for a different shape.
      if(computeKind!==s.kind){
        compute?.destroy()
        compute=attempt=null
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
    if(!brokenGL&&gpu?.sample&&(mode==='WebGL 2'||!gpu.software))return {name:'WebGL 2',sample:gpu.sample,device:gpu.device}
    return null
  }
  async function run(state,s,from,to,mask,alive,update){
    const backend=state.backend
    const pixels=new Float32Array((to-from)*s.w*4),guides=new Float32Array(pixels.length)
    let budget=policy.windows?1024:backend.name==='WebGPU'?32768:8192
    for(let y=from;y<to;){
      if(!alive())return
      if(state.paused){await new Promise(r=>setTimeout(r,60));continue}
      const rows=Math.min(to-y,Math.max(1,Math.floor(budget*s.load/s.w)))
      const offset=(y-from)*s.w,next=offset+s.w*rows
      if(!mask||mask.subarray(offset,next).includes(1)){
        const t=performance.now()
        const [rgb,g]=await backend.sample(s,y,rows,mask?.subarray(offset,next))
        pixels.set(rgb,offset*4);guides.set(g,offset*4)
        budget=Math.min(policy.windows?8192:131072,Math.max(policy.windows?512:4096,budget*Math.min(1.5,22/Math.max(1,performance.now()-t))))
        if(s.load<1||backend.name==='WebGL 2')await new Promise(resolve=>setTimeout(resolve,s.load<1?12:0))
      }
      y+=rows
      update((y-from)/(to-from))
    }
    return {pixels,guides}
  }
  return {choose,release,submit(...args){
    const task=serial.then(()=>run(...args))
    serial=task.catch(()=>{})
    return task
  },disable(name){
    if(policy.windows){release();return}
    if(name==='WebGPU'){compute?.destroy();compute=null}
    else brokenGL=true
  },retry(){release();if(!compute)attempt=null;brokenGL=false}}
}
