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
    page.goto(url)
    page.wait_for_function('()=>current?.cached')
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
    print('Windows Auto motion and refinement passed')

    # Use the real isolated WebGL path. Also exercise the optional bitmap
    # fallback by simulating a browser without bitmaprenderer support.
    for available in (True, False):
        page.evaluate("""available=>{
          if(!available)bitmapContext=null
          $('#device').value='WebGL 2';$('#device').onchange()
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

    # Exercise the renderers directly. Production rejects software WebGPU
    # adapters before creating a device, even in explicit WebGPU mode.
    for kind in range(15):
        page.evaluate("""async kind=>{
          const s={...scene(),kind,variant:0,w:48,h:40,refH:40,samples:1,pass:0,bounces:0,bloom:0}
          const adapter=await navigator.gpu.requestAdapter()
          const compute=await createCompute(adapter,kernelSource(kind))
          const canvas=new OffscreenCanvas(1,1)
          const gl=createGPU(canvas,shapeShader(kind,true,0))
          try{
            for(const engine of [gl,compute]){
              const [ref,guide]=await engine.sample(s,0,s.h)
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
    print('All 15 WebGL and WebGPU previews and final renders passed')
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
