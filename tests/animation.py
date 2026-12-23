"""Check keyframes and exported frame count with Chromium and FFmpeg."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from json import loads
from pathlib import Path
from shutil import which
from subprocess import check_output
from tempfile import TemporaryDirectory
from threading import Thread
import sys
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, folder):
    page = browser.new_page(viewport={'width': 360, 'height': 262})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
      Object.defineProperty(navigator,'userAgentData',{value:{platform:'Windows'}})
      Object.defineProperty(navigator,'hardwareConcurrency',{value:6})
    """)
    if len(sys.argv) > 1:
        # Serve just the standalone file, so any missing asset fails.
        page.route('**/*', lambda r: r.fulfill(path=sys.argv[1], content_type='text/html'))
    page.goto(url + '?renderer=cpu')
    page.wait_for_function('()=>!!current')
    page.evaluate("""async()=>{
      setStudio(true);choose(1)
      $('#pathSeconds').value=1;$('#addKey').click()
      targetYaw=yaw+=.75
      editor.setLens({focal:44,focus:.7,aperture:4})
      $('#addKey').click()
      const saved=JSON.parse(JSON.stringify(library.capture()))
      cameraPath.restore([])
      await library.restore(saved)
      if(cameraPath.length!==2)throw Error('Path not restored')
      $('#playPath').click()
    }""")
    page.wait_for_function('()=>!cameraPath.playing')
    assert page.evaluate('scene().focal===44&&scene().focus===.7')
    page.evaluate("""()=>{
      $('#exportPath').click();$('#resolution').value='0'
      $('#movieFPS').value='12';$('#movieFPS').onchange()
    }""")
    for fmt, ext, codecs in [('Camera WebM', 'webm', ['vp8', 'vp9']), ('Camera APNG', 'png', ['apng'])]:
        if not page.locator('#exportPanel').is_visible():
            page.evaluate('()=>output.open()')
        page.evaluate("""fmt=>{
          $('#format').value=fmt;$('#resolution').value='0';$('#resolution').onchange()
        }""", fmt)
        with page.expect_download(timeout=60000) as download:
            page.locator('#exportStart').click()
        path = str(Path(folder, 'path.' + ext))
        download.value.save_as(path)
        probe = loads(check_output(['ffprobe', '-v', 'error', '-count_frames', '-show_streams',
                                    '-of', 'json', path]))['streams'][0]
        assert probe['codec_name'] in codecs and int(probe['nb_read_frames']) == 12
        assert probe['avg_frame_rate'] == '12/1'
        images = check_output(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=32:16',
                               '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
        size = 32 * 16 * 3
        assert len(images) == size * 12 and images[:size] != images[-size:]
        print(fmt, 'decoded 12 distinct-time frames at 12 fps')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw, TemporaryDirectory() as folder:
            browser = pw.chromium.launch(executable_path=which('chromium'))
            exercise(browser, f'http://127.0.0.1:{server.server_port}/', folder)
            browser.close()
        server.shutdown()
