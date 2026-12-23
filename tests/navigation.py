"""Check Studio previews using Chromium software graphics. No Windows GPU required."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url):
    page = browser.new_page(viewport={"width": 980, "height": 640})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
        Object.defineProperty(navigator,'userAgentData',{value:{platform:'Windows'}})
        Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
    """)
    page.goto(url+'?renderer=cpu')
    page.wait_for_function('()=>current?.cached')
    assert page.evaluate("manual&&engine.disabled&&!normalDevice&&$('#device').disabled")
    page.goto(url)
    page.wait_for_function("()=>current?.cached&&engine.textContent==='CPU · Ready'")
    assert page.evaluate("manual&&!normalDevice&&$('#gpuNotice').textContent.includes('Hardware WebGL 2 unavailable')")
    page.evaluate("""()=>{
        window.projected=0
        const paint=ctx.putImageData.bind(ctx)
        ctx.putImageData=(...args)=>{
            if(current?.preview&&moving())projected++
            paint(...args)
        }
        setStudio(true)
    }""")

    def settle():
        page.wait_for_function("""()=>current?.studio&&!current.preview&&!current.intermediate&&
          !current.reduced&&!frame&&!job&&!output.active&&!moving()&&!engine.classList.contains('busy')""",
                               timeout=60000)
        assert not errors, errors

    settle()
    assert page.evaluate("engine.textContent.startsWith('CPU')&&pool.length===6")
    page.evaluate('()=>{spin.checked=true;request()}')
    page.wait_for_function('()=>projected>=3')
    page.evaluate('()=>{spin.checked=false;magnify(1.25);orbit(.14,.04)}')
    settle()
    assert page.evaluate("zoom===1.25&&view.width===current.refW&&view.height===current.refH")
    assert page.evaluate("$('#device').value==='CPU'&&$('#cadence').hidden")
    print('Windows forced CPU and automatic software fallback passed')

    # SwiftShader exercises the real shaders and worker protocol. Simulate
    # hardware identification only in these test workers, never in the app.
    page.add_init_script("""
      const createURL=URL.createObjectURL.bind(URL)
      URL.createObjectURL=blob=>{
        if(blob.type==='text/javascript')blob=new Blob([`
          const getContext=OffscreenCanvas.prototype.getContext
          OffscreenCanvas.prototype.getContext=function(type,options){
            if(type!=='webgl2')return getContext.call(this,type,options)
            const gl=getContext.call(this,type,{...options,failIfMajorPerformanceCaveat:false})
            const get=gl.getParameter.bind(gl)
            const info=gl.getExtension('WEBGL_debug_renderer_info')
            gl.getParameter=p=>p===info?.UNMASKED_RENDERER_WEBGL?'ANGLE (Intel, Intel UHD Graphics, Direct3D11)':get(p)
            return gl
          }
        `,blob],{type:blob.type})
        return createURL(blob)
      }
    """)
    page.reload()
    page.wait_for_function("()=>current?.cached&&engine.textContent==='WebGL 2 · Ready'")
    assert page.evaluate('!manual&&normalDevice.ready')
    page.evaluate('()=>orbit(.1,.02)')
    page.wait_for_function("""()=>!current.cached&&!current.preview&&!current.intermediate&&
      !current.cpu&&!frame&&!engine.classList.contains('busy')""")
    assert page.evaluate("engine.textContent==='WebGL 2 · GPU'")
    page.locator('#engine').click()
    page.wait_for_function('()=>manual&&current.cpu&&!normalDevice')
    page.evaluate('()=>setStudio(true)')
    assert page.evaluate("$('#device').value==='Auto'&&!$('#cadence').hidden")
    print('Windows WebGL 2 default and manual Normal CPU override passed')

    # Auto and explicit WebGL both keep the isolated presentation path.
    for available in (True, False):
        page.evaluate("""available=>{
          if(!available){
            bitmapContext=null
            $('#device').value='WebGL 2';$('#device').onchange()
          }
          spin.checked=true;request()
        }""", available)
        if available:
            page.wait_for_function("""()=>!surface.hidden&&current.preview&&
              $('#readout').textContent.includes('Fresh renders')""")
        else:
            page.wait_for_function('()=>surface.hidden&&current.preview&&view.width<current.refW')
        page.evaluate('()=>{spin.checked=false;request()}')
        settle()
        assert page.evaluate("surface.hidden&&engine.textContent.startsWith('WebGL 2')")
    print('Isolated WebGL presentation and float fallback passed')
    page.evaluate("()=>{$('#renderButton').click();$('#benchmark').open=true;$('#runTest').click()}")
    page.wait_for_function("()=>$('#runTest').textContent==='Test selected engine'", timeout=35000)
    report = page.locator('#scores').text_content()
    assert 'Trace round trip' in report and 'Median / p95' in report and 'Still pass' in report, report
    page.click('#pinRun')
    assert 'Mean RGB change  0.00 / 255' in page.locator('#runComparison').text_content()
    page.click('#clearRun')
    assert page.locator('#clearRun').is_disabled()
    print('WebGL profiler and saved baseline passed')
    page.evaluate("()=>$('#renderPanel').close()")
    settle()

    # Check a retained variation in the isolated Normal worker.
    page.evaluate("""async()=>{
      const d=takeGraphics('Normal',18,4)
      try{
        const s={...scene(),studio:false,kind:18,variant:4,form:.27,w:40,h:32,refH:32}
        const {pixels}=await d.strip(s,0,s.h)
        if(!pixels.some((v,i)=>i%4!==3&&v>60))throw Error('Empty Normal worker image')
      }finally{d.close()}
    }""")
    # Exercise the renderers directly. Production rejects software WebGPU
    # adapters before creating a device, even in explicit WebGPU mode.
    for kind in range(page.evaluate("shapes.length")):
        page.evaluate("""async kind=>{
          const s={...scene(),kind,variant:0,w:48,h:40,refH:40,samples:1,pass:0,bounces:0,bloom:0}
          const adapter=await navigator.gpu.requestAdapter()
          const compute=await createCompute(adapter,kernelSource(kind))
          const canvas=new OffscreenCanvas(1,1)
          const gl=createGPU(canvas,shapeShader(kind,true,0))
          try{
            for(const engine of [gl,compute]){
              const [ref,guide]=await engine.sample(s,0,s.h)
              if(!guide.some((v,i)=>i%4===3&&v>0))throw Error('Empty surface '+kind)
              if(kind===6||kind===11||kind>=15){
                const [,adjusted]=await engine.sample({...s,form:.72},0,s.h)
                if(!adjusted.some((v,i)=>i%4===3&&Math.abs(v-guide[i])>.001))
                  throw Error('Geometry control had no effect '+kind)
              }
              if([6,11,15,17].includes(kind)){
                // Aim at the same repeating corners and the eighth tangent
                // sphere as the CPU tests. Compare geometry at one close pose.
                const anchor=kind===6?[-1.164073108,-.617464866,-.293548871]:
                  kind===15?[1/1.57,1.618033989/1.57,0]:Array(3).fill(1/(kind===11?1.29:1.17))
                const forward=anchor.map(v=>-v/Math.hypot(...anchor))
                const [x,y,z]=forward,n=Math.hypot(x,z),distance=kind===6?.028:.02
                const pose={...s,distance,forward,eye:add(anchor,forward,-distance),lift:0,
                  right:[-z/n,0,x/n],up:[-x*y/n,n,-z*y/n],scale:1,iterations:14,magnification:1}
                const [,coarse]=await engine.sample(pose,0,s.h)
                const fine={...pose,iterations:20,magnification:100}
                const [,deep]=await engine.sample(fine,0,s.h)
                const cpu=new Float32Array(s.w*s.h)
                renderer(fine).linearTile(0,s.h,cpu)
                let changed=0,matched=0
                for(let i=0;i<cpu.length;i++){
                  const value=deep[4*i+3]
                  if(value<=0||value>distance*3)continue
                  if(Math.abs(value-coarse[4*i+3])>.01*distance)changed++
                  if(Math.abs(value-cpu[i])<.02*distance)matched++
                }
                if(!deep.every(Number.isFinite)||changed<100||matched<500)
                  throw Error('GPU zoom detail '+kind+' changed '+changed+' matched '+matched)
              }
              if([11,15,17].includes(kind)){
                // Exercise the actual shader inside a fractional fold
                // transition and above the previous 800x CPU cutoff.
                const anchor=kind===15?[1/1.57,1.618033989/1.57,0]:Array(3).fill(1/(kind===11?1.29:1.17))
                const forward=anchor.map(v=>-v/Math.hypot(...anchor))
                const [x,y,z]=forward,n=Math.hypot(x,z)
                const k=kind===11?3.12:kind===15?2.63:2.72
                for(const zoom of [k**.375,1000]){
                  const distance=2/zoom
                  const pose={...s,distance,forward,eye:add(anchor,forward,-distance),lift:0,
                    right:[-z/n,0,x/n],up:[-x*y/n,n,-z*y/n],scale:1,
                    iterations:14+Math.floor(Math.log2(zoom)),magnification:zoom}
                  if(!gpuPrecisionSafe(pose))throw Error('Precision guard rejected '+kind)
                  const [,guide]=await engine.sample(pose,0,s.h)
                  const cpu=new Float32Array(s.w*s.h)
                  renderer(pose).linearTile(0,s.h,cpu)
                  let visible=0,matched=0
                  for(let i=0;i<cpu.length;i++){
                    if(cpu[i]<=0||cpu[i]>distance*2)continue
                    visible++
                    if(Math.abs(guide[4*i+3]-cpu[i])<.025*distance)matched++
                  }
                  if(!guide.every(Number.isFinite)||visible<150||matched<.92*visible)
                    throw Error('GPU fold mismatch '+kind+' at '+zoom+' '+matched+'/'+visible)
                }
              }
              const frame={...s,resident:true,preview:true}
              for(let y=0;y<s.h;y+=9)await engine.sample(frame,y,Math.min(9,s.h-y))
              const context=new OffscreenCanvas(s.w,s.h).getContext('2d',{willReadFrequently:true})
              function read(pose){
                const bitmap=engine.present(frame,pose)
                context.drawImage(bitmap,0,0);bitmap.close()
                return context.getImageData(0,0,s.w,s.h).data
              }
              const pixels=read(frame), expected=develop(frame,ref)
              if(pixels.some((b,i)=>Math.abs(b-expected[i])>1))throw Error('Preview mismatch '+kind)
              const moved=read({...s,eye:add(s.eye,s.right,.14)})
              if(!moved.some((v,i)=>v!==pixels[i]))throw Error('No camera correction '+kind)
              if(engine===gl&&kind===0){
                const a={...frame,reflection:0,stream:{id:1,fps:60,cache:true,temporal:false}}
                const first=await gl.stream(a,0,s.h)
                function display(){
                  const {bitmap}=gl.reframe(a,1,false)
                  context.drawImage(bitmap,0,0);bitmap.close()
                  return context.getImageData(0,0,s.w,s.h).data
                }
                const front=display()
                if(!front.some((v,i)=>i%4!==3&&v>0))throw Error('Blank front buffer')
                const b={...a,eye:add(a.eye,a.right,.05)}
                await gl.stream(b,0,9)
                if(display().some((v,i)=>v!==front[i]))throw Error('Partially drawn back buffer visible')
                const second=await gl.stream(b,9,s.h-9)
                if(second.serial!==first.serial+1||!display().some((v,i)=>v!==front[i]))
                  throw Error('Completed frame missing')
                const third=await gl.stream({...a,stream:{...a.stream,temporal:true}},0,s.h)
                if(!(third.reuse>0&&third.reuse<=.6))throw Error('Geometry cache failed without temporal smoothing')
                if(gl.reframe(s,99,true).bitmap)throw Error('Stale frame presented')
                const enlarged={...b,refW:2*s.w,refH:2*s.h,stream:{...b.stream,temporal:true,upscale:true}}
                await gl.stream(enlarged,0,s.h)
                const up=gl.reframe(enlarged,1,false)
                if(up.bitmap.width!==2*s.w||up.bitmap.height!==2*s.h)throw Error('Temporal upscaling unavailable')
                up.bitmap.close()
              }
              const [fresh,depth]=await engine.sample(s,0,s.h)
              if(!fresh.every((v,i)=>v===ref[i])||!depth.every((v,i)=>v===guide[i]))
                throw Error('Final render changed '+kind)
            }
          }finally{
            compute.destroy()
            canvas.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()
          }
        }""", kind)
    assert not errors, errors
    print('All 19 WebGL and WebGPU previews and final renders passed')
    page.evaluate("""async()=>{
      // Compile the extended material and light code for each formula.
      const canvas=new OffscreenCanvas(1,1)
      const gl=createGPU(canvas)
      for(const kind of shapes.keys()){
        const s={...scene(),kind,photoGL:true,variant:0,w:12,h:12,refH:12,samples:1,pass:0,bounces:0}
        const [pixels]=await gl.sample(s,0,12)
        if(!pixels.every(Number.isFinite))throw Error('Photo shader '+kind)
      }
      canvas.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()
      for(const name of ['Crystal Showcase','Luxury Jewellery','Fine Art Sculpture','Porcelain Gallery']){
        $('#photograph').value=name;$('#photograph').onchange()
        cancelAnimationFrame(frame);frame=0;clearTimeout(timer)
        const s={...scene(),w:64,h:48,refH:48,samples:16,bounces:3,traced:true,diffusion:.15,pass:2}
        const d=await lab.hardware.choose(s)
        if(d?.name!=='WebGL 2')throw Error('Expected WebGL 2 for '+name)
        const [rgb]=await d.sample(s,0,s.h)
        const [next]=await d.sample({...s,floorMaterial:'Mirror',absorption:3},0,s.h)
        if(!rgb.every(Number.isFinite)||!next.every(Number.isFinite)||!next.some((v,i)=>rgb[i]!==v))
          throw Error('Missing floor or glass response for '+name)
        const [global]=await d.sample({...s,transport:'Global illumination',areaShadows:true,
          squeeze:1.6,dof:true,distortion:.18},0,s.h)
        if(!global.every(Number.isFinite)||!global.some((v,i)=>v!==rgb[i]))
          throw Error('Global illumination and optics failed for '+name)
        if(name==='Crystal Showcase'){
          const [bands]=await d.sample({...s,dispersion:.5,spectral:true},0,s.h)
          const [classic]=await d.sample({...s,dispersion:.5},0,s.h)
          if(!bands.every(Number.isFinite)||!bands.some((v,i)=>v!==classic[i]))throw Error('Missing spectral response')
          const [tinted]=await d.sample({...s,absorption:3},0,s.h)
          if(!tinted.some((v,i)=>rgb[i]!==v))throw Error('Glass absorption ignored')
          if(await lab.hardware.choose({...s,caustics:1}))throw Error('Photon path requires CPU')
        }
      }
      await lab.load('studio_small_03.hdr')
      for(const name of Object.keys(photographs)){
        $('#photograph').value=name;$('#photograph').onchange()
        if(scene().material!==photographs[name][0])throw Error('Missing preset '+name)
      }
      $('#photograph').value='Porcelain Gallery';$('#photograph').onchange()
      const device=graphicsDevice('WebGL 2',0,0,true)
      try{
        for(const hdrId of ['', 'studio_small_03.hdr']){
          const s={...scene(),hdrId,samples:12,bounces:1,w:64,h:48,refH:48,adaptive:true,transport:'Physical',denoise:.72,preserve:.63}
          const n=s.w*s.h,acc=accumulation(s,n)
          for(let pass=0;pass<s.samples;pass++){
            const [rgb,g]=await device.sample({...s,pass,skipGuide:!!pass},0,s.h,acc.active)
            acc.add(rgb,0,pass,g);acc.check(pass+1)
          }
          let res
          for(let pass=0;pass<s.samples;pass++){
            const frame={...s,batchGL:true,pass,showPass:!pass}
            await device.strip(frame,0,20)
            res=await device.strip(frame,20,s.h-20)
            if(!pass&&!res.preview?.some(v=>v>0))throw Error('Empty progressive preview')
          }
          if(res.remaining!==acc.remaining||res.remaining===n)throw Error('GPU convergence mismatch')
          if(!res.data?.every(Number.isFinite)||!acc.guide.every((v,i)=>v===res.data[4*n+i]))
            throw Error('GPU guide mismatch')
          if(!res.filtered||res.data.length!==12*n)throw Error('GPU denoiser failed')
          const reference=denoise(s,res.data.subarray(0,4*n),acc.guide,s.samples)
          if(reference.some((v,i)=>Math.abs(v-res.data[8*n+i])>.00001*(1+Math.abs(v))))
            throw Error('GPU denoising mismatch')
          const expected=develop(s,acc.resolve(s.samples),s.samples)
          const actual=develop(s,res.data.subarray(0,4*n),s.samples)
          if(actual.some((v,i)=>Math.abs(v-expected[i])>1))throw Error('GPU accumulation mismatch')
        }
      }finally{device.close()}
    }""")
    assert not errors, errors
    print('Photographic shaders, HDR sampling and GPU accumulation passed')
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu',
            '--enable-features=Vulkan', '--use-vulkan=swiftshader'])
        exercise(browser, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
