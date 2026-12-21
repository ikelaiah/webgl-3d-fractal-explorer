# Forma · 3D Fractal Explorer

Open [index.html](index.html) in a current desktop or mobile browser after cloning or downloading the repository. The app runs locally without a build step, packages, or a server.

| Normal | Studio |
| --- | --- |
| ![Mandelbulb with the Verdigris palette on a dark background](examples/normal.png) | ![The same Mandelbulb floating above the shadowed studio floor](examples/studio.png) |

## Explore

Under **Shape**, choose from 15 fractal families, each with three variations. Click **Fractal** to collapse or expand the gallery. Use **Twist** to turn the geometry around its vertical axis. Double-click the slider to straighten it. Open **Material** to choose a palette and finish, then **Lighting** to change the lights and surroundings.

| Action | Input |
| --- | --- |
| Orbit | Drag or use the arrow keys |
| Pan | Shift-drag or right-drag |
| Zoom toward a feature | Wheel or pinch over it |
| Center and approach a surface | Double-click |
| Zoom in or out | + or − |
| Start or pause auto-zoom | Z or the play button |
| Switch between Normal and Studio | S |
| Toggle the controls | H |
| Reset the camera and stop motion | R |

**Auto-zoom** travels toward the center of the view. If the center points through a hole, the camera searches for a nearby surface. The speed control sets the time per doubling. For example, **2× / 4s** doubles magnification every four seconds. Manual zoom pauses the automation. You can run auto-rotate and auto-zoom together.

## Studio photography

Try **Apollonian gasket** with **Neutral** and **Carrara marble**. In **Lighting**, choose **Museum**, then **Art gallery**. Open **Set & pedestal** and select **White stone** for the pedestal. Choose **Photo** for a progressively refined image. For metal, try **Kleinian groups**, **Brushed gold** and **Jewellery studio**, with the environment intensity around 40%.

![Nine sculptures rendered with different Studio environments and materials](examples/studio-scenes.png)

### Lighting

Select **Studio** and open **Lighting**. Try **Product photography** for a neutral starting point, **Dramatic** for warm and cool highlights, **Museum** for warm light, **Softbox** for broad shadows, or **Dark studio** for a bright rim and a reflective floor. Changing a preset keeps your palette, material, and shape.

![Copper Mandelbox with all five Studio lighting presets](examples/studio-presets.png)

- **Key**, **Fill**, and **Rim** start at 35, 20, and 14 in Product photography. Each light has its own color swatch and intensity from 0 (off) to 70. Under **Light positions & size**, select a light and adjust X, Y, Z and softbox width. Zero width concentrates the source at a point. Wider boxes spread highlights and soften shadows. Y controls elevation. Positions stay fixed in the scene as you orbit.
- **Shadows & floor** controls shadow softness, ambient occlusion in crevices, floor reflection, and floating height. Height measures the distance from the object's center to the floor. Increasing it lowers the floor while keeping the object framed. A tall pedestal can lower the floor further to keep the top clear of the sculpture.
- **Backdrop & tone** offers a solid color or a two-color gradient. The lower color also tints the floor. Exposure and contrast affect the entire Studio image.

**Environment** changes the reflected light panels, ambient color and initial backdrop gradient. Choose Infinity studio, Luxury showroom, Art gallery, Industrial loft, Black void, Golden hour, Overcast daylight, Neon studio or Jewellery studio. The environments are procedural and work offline. Under **Set & pedestal**, rotate the lighting, set its intensity, select a floor finish and optionally add a cylindrical pedestal. Only the mirror floor shows the light panels directly.

Selecting a lighting preset resets the set and softbox sizes. Choose the preset first, then customize the environment. Editing a setting marks the preset **Custom**. Double-click a lighting slider to restore its default, or use **Reset Studio lighting** to restore Product photography. Normal mode has a separate **Light intensity** slider. Switching modes preserves both sets of controls during the session.

![Apollonian fractal in Studio mode with the Solar flare palette](examples/apollonian.png)

### HDR lighting

Under **Lighting → HDR lighting**, choose a photographic panorama or import a local Radiance RGBE `.hdr` file. **Show panorama** replaces the backdrop behind the floor. Leave it off to keep the solid or gradient background while using the photograph for illumination and reflections. **Set & pedestal** controls horizontal rotation and energy. HDR lighting adds elevation, blur, reflection intensity and atmospheric haze. The rim light illuminates the haze.

![Six materials under different photographic light maps](examples/hdr-lighting.png)

The nine bundled lighting probes are 512 × 256 reductions of [Poly Haven / HDRI Haven](https://polyhaven.com/license) CC0 panoramas distributed in [drei-assets](https://github.com/pmndrs/drei-assets/tree/master/hdri). They load from the local environments folder on demand. Imports are downsampled to at most 1024 × 512 for lighting and remain on the device.

| Menu | Source | Menu | Source |
| --- | --- | --- | --- |
| Photo studio | studio_small_03 | Modern apartment | lebombo |
| Warehouse | empty_warehouse_01 | Historic interior | st_fagans_interior |
| Forest slope | forest_slope | Venice sunset | venice_sunset |
| City bridge | adams_place_bridge | City plaza | potsdamer_platz |
| Mountain ridge | immenstadter_horn | | |

### Rendering and camera

The quality selector stays at the top of the Studio controls. Movement starts a fresh preview. When motion stops, the renderer accumulates samples until the limit or convergence. **Pause** keeps completed work. **Resume** continues it. **Cancel** retains the last fully displayed pass. Editing the camera or scene invalidates the old samples.

| Quality | Maximum samples per pixel | Secondary bounce limit |
| --- | ---: | ---: |
| Interactive | 1 | 0 |
| Draft | 4 | 1 |
| High | 16 | 2 |
| Photo | 64 | 4 |
| Ultra | 256 | 8 |
| Cinematic | 1024 | 12 |
| Custom | 1–1024 | 0–12 |

In either mode, click the pulse icon beside **Controls** to open **Performance settings**. Choose **CPU workers** from 1 through the number of logical processors the browser reports. **Auto** subtracts two from that count, with a minimum of one worker. For example, an eight-thread machine uses up to six workers. The browser stores the choice locally when storage is available. Opening a scene preserves this machine setting. Studio workload and battery saver can reduce the active count.

Enable **Live statistics** for the rendering engine, resolution, frame time, navigation FPS and graphics adapter when the browser exposes it. Navigation FPS tracks preview updates and keeps the last reading when motion stops. Windows WebGL 2 has separate motion statistics for displayed frames and fresh renders. Studio also reports samples, bounces and adaptive convergence. Direct WebGL uses the interval until the next animation frame as a timing estimate.

Open **Render** next to the quality selector to choose an engine, enable live statistics, change the workload, use battery saver or limit the time spent refining the viewport. The limit excludes pauses. Use **Camera** to change samples and bounce limits. Editing either selects Custom.

- **Adaptive sampling** estimates per-pixel variation every four passes. Smooth areas can stop early. Edges, metal and glass get a higher minimum. Lower the noise threshold for a stricter test. Live convergence reports the share of pixels that stopped early.
- **Denoiser** uses color, surface normals and depth to smooth noise while preserving edges. Set strength to zero to disable. Compare raw and filtered results after completing a multi-sample view with the filter enabled.
- **Select render region** lets you drag a rectangle. The surrounding view stays at preview quality while just that rectangle refines. Reopen Render to inspect it at full resolution or clear it. Exports use the full composition.

- Choose **Perspective** or **Orthographic**. Focal length from 24 to 200 mm controls framing. Orthographic rays stay parallel.
- Enable **Depth of field** and use **Pick focus on sculpture**. Tap a surface or press Esc to cancel. The focus slider measures distance from the camera as a percentage of the distance to the orbit center. Smaller f-numbers from ƒ/1.4 to ƒ/22 give more blur. Enabling lens blur in Interactive switches to Photo.
- Use the ACES filmic curve, white balance, bloom and vignette to finish the image. Exposure and contrast are under **Lighting**.

### Library and comparisons

Open the library icon beside Help to save and load **Scenes**, **Materials** and **Lighting** in this browser. A scene includes geometry, camera pose, palette, material, lighting, render region and quality. Use **Save JSON** and **Open JSON** to transfer individual presets. For a custom HDR panorama, import the same file again before loading its preset. Browser storage for local files can vary. JSON is the portable option.

**History** keeps the last ten completed Studio views in memory. Select **Compare** on two entries to reveal them with the divider. Open an entry to restore its settings.

### Export stills, layers and animation

**Save image** supports the current viewport, 640 × 360, HD, Full HD, 4K and 8K, with a portrait option. Changing aspect ratio preserves the viewport within the new frame. Transparent output isolates the sculpture. Use at least two samples for aperture blur. Large renders are processed in bands with overlap for bloom and filtering. Pause, resume or cancel from the export dialog.

| Format | Output |
| --- | --- |
| PNG | Display-ready 8-bit image, optionally transparent |
| PNG 16-bit | Studio image with 16 bits per channel after the display transform |
| Radiance HDR | Studio RGBE radiance before the display transform, without alpha |
| Render passes | ZIP of beauty, normalized depth, world-space normals, shadow and reflection diagnostic PNGs |
| Material batch | ZIP of selected finishes using the current palette and composition |
| Turntable APNG | One looping camera orbit in an animated PNG at 12, 24 or 30 fps |

The diagnostic layers visualize components and do not sum exactly to the beauty image. Start turntables at 640 × 360 and a low sample count. Animated PNG and batch exports hold compressed results until download. Large settings can exhaust browser memory. Advanced encoders use the browser's Compression Streams API.

## Studio gallery

The following shapes open in Studio with the current palette and finish. Press S to view them against the dark background. The original Mandelbulb, Menger sponge, Sierpinski tetrahedron, octahedron, quaternion Julia set and Apollonian fractal are still available in the first two rows.

| Shape | Geometry | Variations |
| --- | --- | --- |
| Kleinian groups | A shell or ring repeated by inversions in eight mirror spheres | Chambers, Tangent mirrors, Interlocking rings |
| Jerusalem cube | Eight large corner cubes and twelve smaller edge cubes at each subdivision | Classic, Open frame, Narrow gates |
| Menger snowflake | A sixfold Menger construction and a rotated cubic weave | Crystal, Branching cross, Hexagonal weave |
| Dodecahedral fractal | Scaled copies at the 20 vertices of a dodecahedron | Golden cluster, Open lattice, Facets |
| Quaternion Mandelbrot | A 3D slice with a different constant quaternion at each point | Quadratic, Cubic, Quaternion twist |
| 3D Koch snowflake | An octahedral seed with recursively raised tetrahedral peaks | Octahedral, Pyramid peaks, Rotated folds |
| Amazing Surf | A two-axis box fold followed by sphere inversion, scaling and rotation | Breaking wave, Terraces, Whirlpool |

These are finite renderings. Dodecahedral clusters and Pyramid peaks use stepped recursion depths to keep the individual facets visible. A ray through an opening can miss the surface. Double-click a visible edge to focus on it.

## Mandelbox

Select **Mandelbox** to open it in Studio lighting with the current palette and finish. The formula repeatedly reflects points through the faces of a cube, folds them through a sphere, and scales them. Choose **Classic** for recessed panels, **Citadel** for stepped towers, or **Inverted** for a negative scale and rounded cavities. Double-click a detail to move toward it.

## Color and material presets

Under **Material**, choose any of ten color palettes to tint the surface, or **Neutral** to see the material's own color. The finish and palette can be changed independently on every shape in either mode. For example, try **Neutral** with **Brushed gold**, then switch to **Copper** to compare the metals. Select **Classic** to see the original palette shading.

The first 12 finishes are **Classic**, **White porcelain**, **Polished chrome**, **Brushed gold**, **Obsidian**, **Frosted glass**, **Jade**, **Iridescent pearl**, **Black porcelain**, **Satin ceramic**, **Neon emissive**, and **Copper**.

![The original finishes on the same gasket under Product photography, using Neutral except for Verdigris on Neon emissive](examples/materials.png)

The additional 15 finishes include Carrara marble, travertine, brushed aluminium, titanium, rose gold, platinum, clear crystal, smoked glass, amber, translucent wax, terracotta, velvet, carbon fibre, holographic metal and matte concrete.

![The additional 15 finishes on the Apollonian gasket](examples/finishes.png)

In Studio, open **Surface properties** to change roughness, metalness, reflectivity, transparency, refractive index, texture strength, clear coat, emission and subsurface scattering. Each finish remembers its own edits for the session. Double-click a slider to reset one property, or use **Restore finish** to reset the selected material. Normal mode uses simplified shading.

Under **Surface imperfections**, choose scratches, pores, fingerprints, cracked glaze, dust, inclusions, edge wear or fine grain. Strength, scale and seed control the pattern. Anisotropy stretches the specular lobe and thin film adds angle-dependent color. **Glass & caustics** controls dispersion, absorption and light concentrated on the floor by a transparent material.

## 3D Apollonian gasket

Select **Apollonian gasket** below the six original shapes. It opens with **Neutral**, **White porcelain**, and **Studio** lighting. When you leave the gasket, the previous palette and finish return. Any palette or finish you explicitly changed carries over independently. Returning to the first two rows restores the previous lighting mode.

- **Tetrahedral** starts with four mutually tangent spheres and recursively fills the gaps.
- **Open lattice** removes the four largest spheres so you can look inside.
- **Inner core** keeps the four original spheres and the packing inside them, omitting small spheres along the outer boundary.

Increase **Base iterations** to add smaller spheres. The packing has a finite detail limit so it fits in the WebGL shader. For perfectly round spheres, leave **Twist** at zero.

## Rendering

- **Auto** tries hardware WebGL 2 first on Windows and falls back to CPU. WebGPU remains an explicit choice on Windows. On other platforms it prefers a hardware WebGPU compute pipeline when ready, then WebGL 2 with floating-point render targets, then CPU workers. GPU passes run in strips and share a shader, while CPU jobs prioritize central tiles. The WebGPU shader may take time to compile. Auto avoids detected software GPU drivers. An explicitly selected unavailable engine can fall back.
- The GPU path handles procedural Studio lighting on seamless floors. HDR panoramas, custom floors, pedestals, micro-surface effects, transmissive glass, haze, diagnostic passes and deep zoom use CPU workers. Simplifications differ between GPU and CPU, so pixels may vary. The workload slider adjusts worker concurrency or GPU strip size and pacing. It is not a percentage of physical GPU utilization.
- CPU acceleration includes conservative ray bounds, distance-dependent stepping, cached sphere candidates in folded space, skipped converged tiles and per-worker lighting caches. Studio uses a GGX microfacet model, Schlick Fresnel, Smith masking and linear accumulation before denoising, bloom, the fitted ACES curve and display gamma.
- Progressive HDR lighting combines environment luminance and cosine sampling. Signed fields support exit searches, internal reflections and thickness-dependent absorption. Unsigned distance estimators use a thin-shell approximation. The caustic map projects sampled light paths onto the floor. These bounded effects can show noise, bias or light leaks in intricate geometry.
- At 800× the app uses double-precision CPU calculations. The zoom control goes up to 100,000,000×. Visible detail varies with the formula, iteration count, and chosen surface.
- During perspective motion, the CPU stores ray depths and projects recent surface samples into the current camera view. Fresh samples fill newly visible regions. Preview shading omits lens sampling and indirect bounces.
- Fast motion can temporarily soften detail, especially on slower devices. Pause movement to refine the view. Exports render independently when a matching finished frame is unavailable.

## Windows and browser compatibility

Windows opens with a cached Mandelbulb so you can drag or zoom immediately. A background worker checks hardware WebGL 2 while the starting pose stays visible. The bottom-left indicator shows **WebGL 2 · Ready** on success or **CPU · Ready** on fallback. The gallery uses pre-rendered thumbnails on all platforms.

When Windows uses CPU rendering, workers start on demand as you interact with the scene. In Normal mode and Studio's Interactive setting, the preview resolution adapts to measured rendering speed. After the reduced stationary preview, automatic refinement waits 120 ms in Studio and 750 ms in Normal mode. It then renders the full viewport unless battery saver is on, the page is hidden, a dialog is open or background workers are unavailable. **Full detail** starts refinement immediately. Full-resolution Windows CPU views in Normal mode use two subpixel samples per pixel to smooth edges when workers are available. You can stop it or move the camera to interrupt it. Higher Studio quality settings, selected regions and exports keep their requested resolution. Saving an image always renders the scene if only a cached or reduced preview is available.

During perspective navigation in Windows Studio, **Auto** worker count responds to sustained changes in animation frame time. It starts with part of the worker pool, adjusts within the workload limit and restores full available concurrency for the settled frame and exports. A manual worker count overrides this adjustment. Calibration runs during use and resets on reload.

The CPU traces small preview tiles around the zoom target, the subject and edges with gaps in the last depth projection. It sends the first group of samples to a motion worker before the whole grid finishes. The motion worker keeps only one waiting camera pose. A separate display worker handles denoising, bloom and tone mapping for larger views. Both have local fallbacks. For several formulas the CPU can exclude an entire shadow segment when a conservative distance bound proves that even the soft shadow cannot reach it.

Click the bottom-left renderer indicator in **Normal** to switch between CPU and WebGL 2. Windows requests a context without a major performance caveat and checks for software drivers such as WARP and SwiftShader before compiling the selected shape and variation. The previous image stays visible while a 32 × 24 test runs. Click **Testing GPU · Cancel** to stop. A failed test, a detected software renderer or a stalled frame returns to CPU rendering with an explanation.

In **Studio → Render → Engine**, leave **Auto** selected to use WebGL 2 on Windows, or select WebGPU, WebGL 2 or CPU manually. Both engines compile the selected fractal separately. On Windows, a separate worker tests the selected engine with an 8 × 8 Studio render. It checks color and depth before processing the selected scene. Compatible scenes then use the selected GPU for navigation and final rendering. Normal and Studio engine choices are independent. Reopening a scene on Windows keeps the current engine selection. Reload to retry automatic hardware detection.

Adaptive GPU previews adjust their resolution to the cost of recent frames, targeting about 24 fresh previews per second when possible. Once the camera stops, large views receive an intermediate pass when useful, then render at full viewport detail. Exports retain their requested size and sampling. The renderer adjusts the number of rows per GPU request using completed timings. Returning to a recent shape can reuse its compiled shader. On Windows up to two idle graphics workers stay available for reuse. Switching back to CPU manually clears that cache.

### Windows Studio motion

The navigation controls are available under **Studio → Render** for **Auto** and **WebGL 2**. These settings persist in the browser.

- **Target FPS** sets a display target of 30, 45, 60 (default), 90 or 120 frames per second. Actual rates depend on the display refresh rate, GPU, browser and scene complexity.
- **Adaptive** updates the camera independently while the worker traces the next preview in strips. It retains the last complete frame, including surface normals and depth. During motion it uses the usual adaptive resolution and simplified preview lighting. It never uses motion history for a settled render or export.
- **Native** traces each new view at the full Studio viewport size, with the selected sampling, bounces and post-processing. This disables prediction and temporal reuse. Complex scenes can take seconds per frame.
- **Motion settings** control depth reprojection, temporal accumulation, geometry caching and camera prediction. Reprojection enables the other three options for perspective views. The cache can reuse alternating samples on smooth patches. The renderer checks depth, normals and brightness and refreshes previously skipped samples. Temporal accumulation uses subpixel offsets and limits old colours to the current neighbourhood.
- **Live statistics** shows **Displayed** for completed canvas updates and **Fresh renders** for completed trace passes, which can include cached samples. **Reused samples** estimates the share skipped during a pass. **GPU trace** reports asynchronous GPU timing when available. **Trace** reports elapsed time otherwise.

During Windows Studio navigation, compatible GPUs keep linear colour and depth on the device between strips. A small presentation shader uses the latest camera pose to correct the view just before display. Large jumps, orthographic cameras and uncertain depth crossings keep the traced samples. Newly uncovered details and reflections can lag until the next trace. Studio checks an 8 × 8 preview against the ordinary display transform before enabling this path. If bitmap presentation is unavailable or fails the check, the worker retries the existing float transfer path. Final renders and exports always use freshly traced samples or a matching completed render.

### Recovery

If a GPU request times out, the notice names the last stage reached. A worker timeout can recover from a stalled request while the browser is responsive. A hang in the browser’s shared graphics process can also stop the page from updating.

If Chrome unexpectedly selects CPU, check **Use graphics acceleration when available** in `chrome://settings/system`, relaunch Chrome and check the WebGL status in `chrome://gpu`.

If a hosted version freezes or shows controls over a blank canvas, append `?renderer=cpu` to its address and reload. If the address already contains a query, append `&renderer=cpu` instead, before any # fragment. This locks rendering to the CPU on all platforms. Remove the parameter and reload to allow acceleration again.

If the browser loses its WebGL context, Forma falls back to the CPU. If a browser policy blocks background workers, it renders smaller tiles on the main thread. This is slower. The single-file version includes the lighting maps and can run without a network connection.

## Tests

Run the rendering checks with Node.js 20 or later.

~~~sh
node --test tests/*.test.cjs
node tests/benchmark.cjs --compare-sampling
~~~

With Python Playwright and Chromium installed, run `python tests/panel.py` to check the controls with mouse and touch input at desktop and mobile sizes.

Run `python tests/navigation.py` with Playwright and Chromium with SwiftShader support to exercise the Windows policy, CPU navigation, isolated WebGL presentation, buffer swaps, history invalidation, geometry reuse, float fallback and the WebGL and WebGPU shaders for all 15 shapes. This test runs under software graphics. It verifies CPU fallback first, then simulates a hardware adapter name to exercise the accelerated path. Native Windows drivers require a separate check.

The tests compare matched rays in moving and stationary frames for all 15 families, check variation geometry and follow representative surfaces to 32,768×. They also check palette tints on every finish, independent light colors and positions, floor reflections, floating height, shadows, backdrop colors, and tone adjustments. Studio checks include all 27 finishes, all nine environment maps, surface properties, camera projection, progressive pass determinism, secondary bounces, transparent coverage and bloom across image bands.


The benchmark runs single-threaded. It reports warmed medians for four small scenes, then compares fixed and adaptive 16-sample rendering on the same porcelain gasket. Use the same device and load when comparing revisions. These figures do not predict interactive frame rates or full-resolution GPU times.

### Maintaining the offline assets

The app runs without a build step. To create an optional single-file download with the scripts, styles and HDR lighting embedded, run `node tools/standalone.cjs Forma.html` from the repository root.

After changing the default camera, shapes or materials, regenerate the three WebP files in `previews/` using `node tools/build-previews.cjs` with FFmpeg on PATH. The generator uses Forma's CPU renderer. The application does not need FFmpeg at runtime.

After changing the shared GLSL shader in `gpu.js`, regenerate `kernel.js` from the repository root with `node tools/build-webgpu.cjs` and the `naga` executable from `naga-wasi-cli@0.1.0` on PATH. To repack the nine HDRIs, use `node tools/pack-lights.cjs path/to/hdri` with a directory containing the named 1K RGBE sources.
