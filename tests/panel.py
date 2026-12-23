"""Run with Python Playwright and Chromium. Exercise actual pointer hit testing."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


def exercise(browser, url, width, height, mobile):
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if not mobile:
        page.add_init_script("""
            Object.defineProperty(navigator, 'userAgentData', {value: {platform: 'Windows'}})
            Object.defineProperty(navigator, 'hardwareConcurrency', {value: 8})
        """)
    page.goto(url)
    page.wait_for_function("()=>!!current")
    page.set_default_timeout(6000)

    def click(selector):
        target = page.locator(selector)
        if mobile:
            target.tap()
        else:
            target.click()

    def tab(name):
        click(f'#panels [aria-controls="{name}"]')
        assert page.locator('#'+name).is_visible()

    if mobile:
        click('[title="Show controls"]')
    else:
        # A drag ending over the panel must not capture subsequent clicks.
        edge = page.locator('aside').bounding_box()['x']
        assert page.locator('#view').bounding_box()['width'] <= edge
        page.mouse.move(edge-60, 200)
        page.mouse.down()
        page.mouse.move(edge+60, 200, steps=4)
        page.mouse.up()
        assert page.evaluate('pointers.size === 0')

    # Changing shapes preserves the viewing mode, even when applying
    # and restoring the gasket's temporary palette and finish.
    def check_gallery(expected_studio):
        assert page.evaluate("""expected=>{
            const buttons=[...document.querySelectorAll('#shapes button')]
            for(const [i,button] of buttons.entries()){
                button.click()
                if(kind!==i||studio!==expected||$('#qualityRow').hidden===expected)return false
                if(shapes[i].porcelain){
                    if(theme!==neutral||material!=='porcelain')return false
                }else if(theme!==0||material!=='classic')return false
            }
            return buttons.length===19
        }""", expected_studio)

    check_gallery(False)
    click('[data-icon="studio"]')
    check_gallery(True)
    click('[data-icon="normal"]')
    click('#shapes [title="Apollonian gasket"]')
    assert page.evaluate('''async()=>{
        const normal=library.capture()
        setStudio(true)
        const lit=library.capture()
        await library.restore(normal)
        if(studio||kind!==normal.kind)return false
        await library.restore(lit)
        return studio&&kind===lit.kind
    }''')
    click('[data-icon="normal"]')
    click('#shapes [title="Mandelbulb"]')
    assert page.evaluate('!studio')
    tab('surfacePanel')
    click('#materials [title="White porcelain"]')
    assert page.evaluate("material==='porcelain'")
    click('[data-icon="studio"]')
    page.wait_for_function('()=>studio')
    tab('lighting')
    page.locator('#photograph').select_option('Porcelain Gallery')
    assert page.evaluate("scene().placement==='Grounded'&&scene().cards[0].type===0")
    click('#positions >> xpath=../summary')
    page.locator('#keyShape').select_option('Spot')
    click('#positions .lightPad:visible')
    assert page.evaluate("scene().cards[0].type===3&&scene().keyPosition[0]===0")
    tab('cameraPanel')
    click('summary:text-is("Photographic effects")')
    click('#meter')
    click('#agx')
    assert page.evaluate("scene().agx&&$('#filmic').disabled")
    click('summary:text-is("Viewfinder")')
    click('#thirds')
    assert page.evaluate("!$('#viewfinder').hidden&&getComputedStyle($('#viewfinder')).pointerEvents==='none'")
    click('#resetCamera')
    assert page.evaluate("!scene().agx&&$('#viewfinder').hidden")
    tab('geometry')
    click('#shapes [title="Menger sponge"]')
    assert page.evaluate('kind===1&&studio')
    page.locator('#variant').select_option(index=1)
    assert page.evaluate('variant===1')
    click('#shapes [title="Mandelbulb"]')
    slider = page.locator('input[aria-label="Power"]')
    slider.scroll_into_view_if_needed()
    slider.click(position={'x': 20, 'y': 5})
    assert int(slider.input_value()) < 8
    tab('surfacePanel')
    click('#materials button:last-child')
    assert page.evaluate("$('#panelBody').scrollTop>0")
    tab('geometry')
    assert page.evaluate("$('#panelBody').scrollTop===0")
    page.select_option('#category', 'Architecture')
    assert page.locator('#shapes button:visible').count() == 3
    click('#shapes [title="Cantor dust"]')
    click('#starShape')
    click('#variations [title="Dense grid"]')
    click('#starVariant')
    assert page.evaluate("kind===17&&variant===3&&studio&&shapeForm.getAttribute('aria-label')==='Separation'")
    assert set(page.evaluate("JSON.parse(localStorage.getItem('forma.favourites'))")) == {'21/', '21/3'}
    page.select_option('#category', 'stars')
    click('#savedShapes button:first-child')
    assert page.evaluate("kind===17&&variant===0&&studio")
    click('#savedShapes button:last-child')
    assert page.evaluate("variant===3&&$('#variant').selectedIndex===3")
    click('#starVariant')
    assert page.locator('#savedShapes button').count() == 1
    page.locator('#shapeSeed').fill('1024')
    click('#generateShape')
    snapshot = '()=>[kind,variant,shapeForm.value,twist.value,power.value,detail.value,studio]'
    expected = page.evaluate(snapshot)
    click('#shuffleShape')
    page.locator('#shapeSeed').fill('1024')
    click('#generateShape')
    assert page.evaluate(snapshot) == expected
    assert page.evaluate("""async()=>{
        choose(18,4);shapeForm.value='31'
        const record=library.capture()
        if(record.kind!==23)return false
        choose(0)
        for(const id of [15,17,18,19,22,24]){
          try{await library.restore({...record,kind:id});return false}
          catch(e){if(!/retired/.test(e.message)||kind!==0)return false}
        }
        await library.restore(record)
        if(kind!==18||variant!==4||scene().form!==.31||!studio)return false
        choose(1,2)
        const old=library.capture()
        delete old.values.form
        shapeForm.value='92'
        await library.restore(old)
        return kind===1&&variant===2&&scene().form===0&&$('#variant').selectedIndex===2
    }""")
    click('#performanceButton')
    assert page.locator('#renderPanel').is_visible()
    assert not page.locator('#gpuAccumulation').is_checked()
    click('#gpuAccumulation')
    assert page.locator('#gpuAccumulation').is_checked()
    click('[title="Close render settings"]')
    click('[title="Hide controls"]')
    click('[title="Show controls"]')
    click('#renderButton')
    assert page.locator('#renderPanel').is_visible()
    assert not errors, errors
    print(f'Panel interactions passed at {width} × {height}')
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        for viewport in [(1903, 942, False), (1152, 648, False), (390, 795, True)]:
            exercise(browser, url, *viewport)
        browser.close()
        server.shutdown()
