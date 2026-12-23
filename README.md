# Forma · 3D Fractal Explorer

[**Open Forma in your browser**](https://ikelaiah.github.io/webgl-3d-fractal-explorer/) · [**Download the v0.2.1 offline ZIP**](https://github.com/ikelaiah/webgl-3d-fractal-explorer/archive/refs/tags/v0.2.1.zip) · [Release notes](https://github.com/ikelaiah/webgl-3d-fractal-explorer/releases/latest)

Explore **19 fractal families and 95 variations**. Orbit and zoom in **Normal**, then switch to **Studio** to light the sculpture, adjust its material and render a still, turntable or camera animation. Rendering runs on your device.

| Normal | Studio |
| --- | --- |
| ![Mandelbulb with the Verdigris palette on a dark background](examples/normal.png) | ![The same Mandelbulb floating above the shadowed studio floor](examples/studio.png) |

## How Forma renders a fractal

Look straight down a tunnel in the classic Menger sponge with **Twist** set to zero. The walls are full of tiny openings. For a ray that passes cleanly through the main tunnel, Studio can prove it will miss every wall **before it evaluates a single recursive fold**.

Forma uses **ray marching**. For each camera ray, a formula estimates the distance to the nearest surface. The ray takes long steps through open space and short ones near fine detail. As you zoom in, Forma increases the iteration budget so the formula can reveal smaller structures.

### Three ways to skip work

| Where | What Forma does | Why it helps |
| --- | --- | --- |
| When you select a shape | WebGL 2 compiles a shader for the selected shape and variation. WebGPU loads just the selected family's formula. | The graphics driver can ignore the rest of the gallery. Forma caches recent programs for when you switch back. |
| Inside the Mandelbulb | At power 8, Forma doubles each angle three times using multiplication and addition. | It avoids inverse trigonometry inside a loop that runs many times along each ray. |
| Inside an Apollonian gap | A small table holds the larger spheres. When you zoom in, the renderer uses sphere inversions to find smaller neighbours near each sample. | The GPU can trace new generations without uploading the entire packing. |

### While you move, then when you stop

During a fast orbit, the camera can move again before the GPU finishes tracing the next view. On supported Windows WebGL 2 setups, **Adaptive** motion uses saved depth to project the last complete frame into the latest camera view. Depth and surface normals help reject old samples at silhouettes. Newly exposed details can take another pass to appear.

Once you stop, Studio leaves motion history behind. In progressive renders it averages light samples before tone mapping. With **Stop converged pixels** enabled, it checks every four passes for pixels that have settled. A smooth patch of floor can finish early while a glossy highlight or a thin edge keeps getting samples.

**Try it yourself.** Run **Studio → Render → Studio benchmark & profiler** and compare **displayed FPS** with **fresh FPS**. The first counts screen updates. The second counts completed tracing passes, which can reuse samples. See [Rendering](#rendering) for benchmark results and [Windows Studio motion](#windows-studio-motion) for preview settings.

## Forma v0.8.0

Open **Shape → Guided flight** and choose **Find detail**. On the Mandelbulb, watch the camera follow successive ridges. Then try **Landmark tour** on Cantor dust to move between clusters of smaller cubes. Guided flight works in Normal and Studio.

- **Find detail** starts at your current view. A temporary background worker traces candidate rays, scores changes in depth and tries another direction when a gap opens. It plans up to **10,000×** and can end earlier if it loses the surface. If browser policy blocks workers, ordinary Auto-zoom remains available.
- **Landmark tour** visits two locations from the family’s home view. Each of the 19 families has two named starting points. Pick either name for a one-way flight. Forma looks for a surface near that point on the active variation.
- **Steering** uses the arrow keys to turn the remaining camera path. Drag, scroll or choose **Stop flight** to take over. The Auto-zoom speed selector sets the time per segment when planning, with a 60-second cap on the whole path.
- **Use as Studio camera path** copies the planned route, including steering edits, to the animation editor. If a path exists, the button reads **Replace Studio camera path**. Previewing a flight leaves that path intact. Choose **Export animation** to render WebM or APNG. Switching from Normal to Studio applies the Studio lens and lighting, which may change the framing.

Cantor dust and the two golden-ratio polyhedral clusters now blend their last subdivision into view. At high output resolutions, they can add more detail as you zoom. The renderer uses the final pixel scale so a change in preview resolution alone cannot change the geometry. In Studio, adaptive sampling applies a tighter variance test at depth and normal boundaries, in dark areas under area lights and on bright reflective surfaces. The selected sample ceiling still applies.

### Compare versions on your device

Open **Studio → Render → Studio benchmark & profiler**. Run **Test selected engine**, then choose **Save baseline**. Test again after an update with the same device, browser and engine. The baseline stays in this browser’s local storage on the same origin until you replace or clear it. Separately downloaded files may have separate storage.

Forma flags a drop of more than 5% in displayed or fresh FPS, or an increase of more than 5% in first-preview time, still time or reported JavaScript heap size. The heap reading is approximate when available and excludes GPU memory. A mean absolute RGB change above 1 on a 0–255 scale in the 32 × 18 still thumbnail also prompts review. Repeat a flagged run under similar conditions. Background activity, shader compilation and garbage collection can affect the results.

## Forma v0.7.0

Try **Shape → Architecture → Cantor dust**. Double-click a corner of a cube and zoom towards the smaller cubes inside it. Then try the tips of the **Icosahedral** and **Dodecahedral** clusters, or follow a gap between two spheres in the **Apollonian gasket**. The centre of a large sphere stays smooth. The smaller spheres grow in the gaps.

![CPU renders of Cantor dust, Dodecahedral, Icosahedral and Apollonian gasket at 1×, 10×, 100×, 1,000× and 10,000×](examples/deep-zoom.webp)

The close-ups follow a repeating corner or successively smaller tangent spheres. They use **Normal** mode with 14 base iterations. Where you aim matters.

The [gallery](#fractal-gallery) now has 19 families. Romanesco, Fractal torus, 3D Hilbert curve, Pythagoras tree, Fractal coral and Fractal lotus have been retired. Their small-scale detail stopped at a fixed construction depth. To revisit an old scene that uses one of them, extract the [v0.6.0 source snapshot](https://github.com/ikelaiah/webgl-3d-fractal-explorer/archive/621719cc73a883fceb0f48bac629f14fe9d92744.zip) and open `index.html`. Forma keeps scene IDs and favourites for the remaining families. Seeds that previously picked a retired shape now select a supported one.

- The star beside the category menu saves a family. The star beside **Variation** saves that specific variation. Find both under **Favourites**. Stars stay in this browser when local storage is available. Use **Scenes** to keep custom slider values, lighting and camera settings.
- **Shuffle** picks a random seed. To repeat the geometry, enter the same integer from 0 to 4294967295 in **Seed** and click **Generate**. This sets the family, variation, shape adjustment, twist, power and base iterations and returns the camera to the starting pose.
- Each family has its own adjustment below the variation previews. The percentage is an offset from the preset. Double-click to reset it. Choosing a family resets this adjustment to zero. Scenes from v0.5.0 open at zero with their existing family and variation IDs.

## Studio lighting

To try the lighting, choose **Studio → Lighting → Scene → Porcelain Gallery**, then switch quality to **Photo**. Set **Lighting → Shadows & floor → Shadow model** to **Sampled area** and **Camera → Light transport** to **Global illumination**. Try a saturated material and watch for color reflected onto the floor as the image refines.

The lighting, spectral glass, lens effects and offline Ultra presets are optional. For a repeatable speed check, use **Studio → Render → Studio benchmark & profiler**.

Studio now learns a WebGL 2 preview resolution as you navigate. On Windows, adaptive motion can also reconstruct a sharper preview from successive frames. The preview settings leave the sample count and resolution of stills and exports unchanged.

WebGL 2 can render transparent finishes, custom floors and pedestals. Try **Diffusion** for translucent surfaces or **Traced** reflections for progressive renders. Record a [camera path](#camera-paths) to export a WebM video or lossless animated PNG.

For a first look, select **Studio → Lighting → Scene → Porcelain Gallery**. Choose a progressive quality level to refine the shadows. Orbit or zoom, then let the camera settle. The scene menu combines lighting, placement, environment, material and lens settings while preserving the fractal and render budget.

| Scene | Finish | Setting |
| --- | --- | --- |
| Porcelain Gallery | White porcelain | Grounded under a rectangular softbox |
| Luxury Jewellery | Brushed gold | Warm strip light above a pedestal |
| Architectural Model | Bone china | Orthographic camera and directional light |
| Museum Exhibition | Tarnished brass | Spotlight and gallery pedestal |
| Crystal Showcase | Clear crystal | Cool strip light and reflective floor |
| Product Photography | Polished silver | Broad softbox in the infinity studio |
| Industrial Design | Anodised aluminium | Grounded in the industrial loft |
| Nordic Minimalism | Satin ceramic | Suspended under a disc light |
| Midnight Chrome | Polished chrome | Strip lights against black |
| Fine Art Sculpture | Black marble | Golden hour lighting on a pedestal |

**Render → Studio benchmark & profiler** compares engines on the same 256 × 144 Mandelbulb. Test one engine at a time with the tab visible and any current render finished. It measures first preview including startup, an orbit and zoom over 3.2 seconds, and a four-sample still. Displayed FPS counts canvas updates. Fresh FPS counts completed traces, which can include reused samples. WebGL 2 can show intermediate camera poses and reports GPU time when the driver provides timer queries. Results stay in the tab unless you save a local baseline.

The profiler shows median and 95th percentile latency plus observation counts. Trace round trip includes worker communication. Presentation measures bitmap delivery and drawing. Frame interval measures time between displayed updates. Still pass includes sample readback. These measurements can overlap. GPU timer queries can arrive late or be unavailable. Compare runs on the same device, with hardware acceleration enabled and the same engine selected.

### Viewing modes

Forma starts in **Normal**. Choosing a fractal now keeps your current viewing mode across all 19 shapes. If you turn on **Studio**, it stays on as you browse the gallery. Saved scenes still restore the mode you saved.

The Apollonian gasket keeps its white porcelain preset in either mode.

## Getting started

- **Online** — Open the [live app](https://ikelaiah.github.io/webgl-3d-fractal-explorer/) in a current desktop or mobile browser.
- **Offline v0.8.0** — From the repository root, run `node tools/standalone.cjs Forma.html` and open the generated file.
- **Offline v0.2.1** — On the [v0.2.1 release page](https://github.com/ikelaiah/webgl-3d-fractal-explorer/releases/tag/v0.2.1), choose **Source code (zip)** under **Assets**. Extract [`Forma.html`](https://github.com/ikelaiah/webgl-3d-fractal-explorer/blob/v0.2.1/Forma.html) and open it in a browser. That one file includes the scripts, previews and nine HDR lighting maps.
- **From source** — Clone the repository or extract the source ZIP, then open `index.html` from the repository root. Keep the accompanying files and folders together. No package installation, build step or server is required.

For a first Studio render, choose **Shape → Apollonian gasket**. It opens in white porcelain. Click **Studio** or press **S**, drag to orbit, then try **Lighting → Preset → Dramatic**. Leave quality on **Interactive** while composing, switch to **Photo** to refine, and use **Save image** to export.

On Windows, Forma automatically checks for hardware WebGL 2 and falls back to CPU. See [Windows and browser compatibility](#windows-and-browser-compatibility) for the engine controls and troubleshooting.

## Explore

Under **Shape**, click **Fractal** to collapse or expand the gallery. Choose a variation below the thumbnails. Use **Twist** to turn the geometry around its vertical axis. Double-click the slider to straighten it. Open **Material** to choose a palette and finish, then **Lighting** to change the lights and surroundings.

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

In **Studio**, try **Apollonian gasket** with **Neutral** and **Carrara marble**. In **Lighting**, set **Preset** to **Museum** and **Environment** to **Art gallery**. Open **Set & pedestal** and select **White stone** for the pedestal. Choose **Photo** for a progressively refined image. For metal, try **Kleinian groups**, **Brushed gold** and **Jewellery studio**, with the environment intensity around 40%.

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

### Photographic lighting and placement

Under **Light positions & size**, drag on the pad to position the selected light in X and Y, then use Z to adjust depth. Choose Classic, Rectangle, Disc, Strip, Spot, Point or Directional. Softboxes aim at the origin. Width sets the diameter of a disc. Strips compress the height to 15%. Temperature tints the light colour, with zero leaving it unchanged. A falloff exponent of 2 gives inverse-square attenuation. Progressive sampling traces different points on area emitters, so wider sources cast softer shadows. Interactive previews approximate them.

For physically sampled penumbrae, select **Shadow model → Sampled area** under **Shadows & floor**. Each progressive pass tests visibility to a different point on a rectangular, disc or strip light. Wider lights soften distant shadows while contact shadows stay tight. Classic sources use a rectangular emitter in this mode. Start with Photo to reduce sampling noise.

**Shadows & floor** adds occlusion radius, floor roughness and five placements. Floating uses the height slider. Grounded, Pedestal and Suspended estimate the lowest point from a grid of surface probes. Suspended adds an adjustable gap. Wall mounted probes from behind and uses a vertical receiver. The estimate can miss narrow protrusions. Pedestals work on WebGL 2 and CPU. Wall mounting uses CPU rendering. For rough surfaces, set **Reflections → Traced** and use a progressive quality with at least one bounce. This samples glossy paths using the distribution of visible GGX microfacets. More samples reduce noise.

### HDR lighting

Under **Lighting → HDR lighting**, choose a photographic panorama or import a local Radiance RGBE `.hdr` file. **Show panorama** replaces the backdrop behind the floor. Leave it off to keep the solid or gradient background while using the photograph for illumination and reflections. **Set & pedestal** controls horizontal rotation and energy. HDR lighting adds elevation, blur, reflection intensity and atmospheric haze. The rim light illuminates the haze.

![Six materials under different photographic light maps](examples/hdr-lighting.png)

The nine bundled lighting maps are 512 × 256 reductions of [Poly Haven / HDRI Haven](https://polyhaven.com/license) CC0 panoramas distributed in [drei-assets](https://github.com/pmndrs/drei-assets/tree/master/hdri). Forma loads them on demand from the `environments/` folder or the standalone file. Imported panoramas stay on your device. The importer accepts files up to 120 MiB and downsamples them to at most 1024 × 512 for lighting.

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

Click the pulse icon beside **Controls** to open **Performance settings** in Normal or **Render settings** in Studio. Choose **CPU workers** from 1 through the number of logical processors the browser reports. **Auto** subtracts two from that count, with a minimum of one worker. For example, an eight-thread machine uses up to six workers. The browser stores the choice locally when storage is available. Opening a scene preserves this machine setting. Studio workload and battery saver can reduce the active count.

In **Camera**, progressive quality levels expose **Light transport**. Classic retains the earlier bounce model. Physical samples cosine-weighted diffuse and GGX specular paths using their combined probability, limits very bright secondary paths and terminates some long paths early. **Global illumination** extends Physical with light bouncing from the sculpture onto the floor and pedestal. The renderer samples a cone around the sculpture to concentrate rays where they can hit it. Choose a progressive quality with at least one bounce. Previews keep the fast lighting model.

Open **Camera → Photographic effects** to set a round or polygonal aperture for depth of field, or enable physical exposure. Its reference is ISO 100, ƒ/2.8 and 1/125 s. Shutter speed controls exposure only. **Lens distortion** bends the image radially. Nonzero distortion disables perspective reprojection to keep the preview and focus picking aligned. **Bokeh aspect** stretches out-of-focus highlights horizontally or vertically while preserving aperture area. AgX replaces the ACES curve when enabled. Film grain and chromatic aberration apply to developed images. **Viewfinder** adds a thirds grid, focus peaking, highlight warnings and a histogram. These guides stay out of exports.

Enable **Live statistics** for the rendering engine, resolution, frame time, navigation FPS and graphics adapter when the browser exposes it. Navigation FPS tracks preview updates and keeps the last reading when motion stops. Windows WebGL 2 has separate motion statistics for displayed frames and fresh renders. Studio also reports samples, bounces and adaptive convergence. Direct WebGL uses GPU timer queries when available and frame timing otherwise.

Open **Render** next to the quality selector to choose an engine, enable live statistics, change the workload, use battery saver or limit the time spent refining the viewport. The limit excludes pauses. Choose **Draft** or higher to reveal the **Samples** and **Light bounces** sliders under **Camera**. Editing either selects **Custom**.

- **Adaptive sampling** checks per-pixel variation every four passes when **Stop converged pixels** is enabled and the sample limit is at least eight. Smooth areas can stop early. Edges, metal and glass get a higher minimum. Lower the noise threshold for a stricter test. Live convergence reports the share of pixels that stopped early.
- **Denoiser** uses color, surface normals and depth to smooth noise while preserving edges. Set strength to zero to disable. Compare raw and filtered results after completing a multi-sample view with the filter enabled.
- **Select render region** lets you drag a rectangle. The surrounding view stays at preview quality while just that rectangle refines. Reopen Render to inspect it at full resolution or clear it. Exports use the full composition.

Under **Camera** you can adjust the lens and image settings.

- Choose **Perspective** or **Orthographic**. Focal length from 24 to 200 mm controls framing. Orthographic rays stay parallel.
- Enable **Depth of field** and use **Pick focus on sculpture**. Tap a surface or press Esc to cancel. The focus slider measures distance from the camera as a percentage of the distance to the orbit center. Smaller f-numbers from ƒ/1.4 to ƒ/22 give more blur. Enabling lens blur in Interactive switches to Photo.
- Use the ACES filmic curve, white balance, bloom and vignette to finish the image. Exposure and contrast are under **Lighting**.

### Camera paths

In **Studio → Camera → Camera path**, click **Add view**, orbit or zoom, then click **Add view** again. A path holds 2–64 evenly spaced views over 1–60 seconds. Each view records the orbit centre, orientation, distance, zoom, focal length, focus and aperture. The fractal, lighting and material stay constant.

Choose **Smooth** or **Linear**, drag the playhead or press **Play**. Select a view to revisit it, **Update** to replace it or **×** to remove it. **Export animation** opens the export settings. For a full circular orbit, use **Turntable APNG**. Camera paths take the shortest turn between neighbouring views.

For camera WebM or APNG, set **Camera → Photographic effects → Motion blur angle**. Zero disables blur. A 180° shutter samples half a frame interval. Set at least two samples per pixel in Export. The renderer uses the full sample budget across the exposure so every image band sees the same motion. The first and last exposures stay within the path.

### Library and comparisons

Open the library icon beside Help to save and load **Scenes**, **Materials** and **Lighting** in this browser. A scene includes geometry, camera pose, camera path, palette, material, lighting, render region and quality. Use **Save JSON** and **Open JSON** to transfer individual presets. For a custom HDR panorama, import the same file again before loading its preset. Browser storage for local files can vary. JSON is the portable option.

**History** keeps previews and settings for up to ten completed Studio views in memory until you reload. Select **Compare** on two entries to reveal them with the divider. Open an entry to restore its settings.

### Export stills, layers and animation

Open **Save image** to export the current viewport or choose 640 × 360, HD, Full HD, 4K UHD or 8K UHD. Fixed sizes offer landscape and portrait orientations. A transparent background isolates the sculpture in formats that support alpha. Select at least two samples for aperture blur.

| Format | Available in | Output |
| --- | --- | --- |
| PNG | Both modes | Display-ready 8-bit image |
| PNG 16-bit | Studio | 16 bits per channel after the display transform |
| Radiance HDR | Studio | RGBE radiance before the display transform, without alpha |
| Render passes | Studio | ZIP of beauty, depth, normal, shadow and reflection PNGs |
| Material batch | Both modes | ZIP of selected finishes using the current palette and composition |
| Turntable APNG | Both modes | One looping orbit with 12, 36, 72 or 120 frames at 12, 24 or 30 fps |
| Camera WebM | Studio | Silent VP9 video with VP8 fallback, High or Very high quality |
| Camera APNG | Studio | Lossless looping animation with optional transparency |

Camera exports render each frame at the selected resolution and sample count. Choose 12, 24, 30 or 60 fps. Rendering can take longer than playback, especially with depth of field or multiple bounces. WebM needs an available WebCodecs encoder in a secure context and uses even dimensions and an opaque background. If encoding is unavailable, choose Camera APNG.

**Still quality** offers two offline Studio presets for PNG, PNG 16-bit and Radiance HDR. Ultra 2,048 uses at least eight bounces. Ultra 4,096 uses twelve. Both disable early convergence, keep the chosen light transport and lens settings, and render fresh samples. They can take a long time. Start at 640 × 360 and use a smaller Custom budget to check the composition. These choices leave the viewport quality unchanged.

The diagnostic layers visualize individual components. Their sum can differ from the beauty image. Forma processes large renders in bands and keeps compressed animation and batch data in memory until download. Start turntables at 640 × 360 with a low sample count. You can pause, resume or cancel from the export dialog. PNG encoding for newly rendered exports requires the browser’s Compression Streams API.

## Fractal gallery

Press **S** to switch between Normal and Studio for any shape. Use **Variation** below the gallery to try the five versions of each fractal.

| Shape | Geometry | Adjustment | Variations |
| --- | --- | --- | --- |
| Mandelbulb | Power-based spherical iteration | Polar offset | Classic, Equatorial bloom, Mirror bulb, Polar fold, Burning bulb |
| Menger sponge | Recursive cube with channels | Cell offset | Classic, Woven lattice, Tilted vaults, Braided grid, Twisted columns |
| Sierpinski | Recursive tetrahedral folds | Apex shift | Tetrahedron, Pinwheel, Spiral reef, Windmill, Forked reef |
| Octahedron | Repeated octahedral folds | Branch offset | Classic, Star cluster, Crystal fern, Crystal braid, Winged star |
| Julia | A 3D slice of a quaternion Julia set | Real constant | Coral, Twin lobes, Dragon, Seahorse, Lantern |
| Apollonian | Repeated sphere inversions | Inversion strength | Pearls, Honeycomb, Sea foam, Filigree, Foam cells |
| [Apollonian gasket](#3d-apollonian-gasket) | Recursive packing of tangent spheres | Sphere radius | Tetrahedral, Open lattice, Inner core, Loose packing, Hollow pearls |
| [Mandelbox](#mandelbox) | Box and sphere folds | Inversion radius | Classic, Citadel, Inverted, Fortress, Deep vault |
| Kleinian groups | A shell or ring repeated by inversions in eight mirror spheres | Shell thickness | Chambers, Tangent mirrors, Interlocking rings, Wide chambers, Rib cage |
| Jerusalem cube | Eight large corner cubes and twelve smaller edge cubes at each subdivision | Corner ratio | Classic, Open frame, Narrow gates, Deep recess, Thin arches |
| Menger snowflake | A sixfold Menger construction and a rotated cubic weave | Branch reach | Crystal, Branching cross, Hexagonal weave, Stellar, Woven arms |
| Dodecahedral fractal | Scaled copies at the 20 vertices of a dodecahedron | Fold scale | Golden cluster, Open lattice, Facets, Dense cluster, Golden twist |
| Quaternion Mandelbrot | A 3D slice with a different constant quaternion at each point | Fourth coordinate | Quadratic, Cubic, Quaternion twist, Offset slice, Spindle |
| 3D Koch snowflake | An octahedral seed with recursively raised tetrahedral peaks | Peak height | Octahedral, Pyramid peaks, Rotated folds, Low facets, Needle peaks |
| Amazing Surf | A two-axis box fold followed by sphere inversion, scaling and rotation | Inversion scale | Breaking wave, Terraces, Whirlpool, Breaking foam, Sandbar |
| Icosahedral fractal | Repeated clusters at the twelve vertices of an icosahedron | Fold scale | Golden tips, Open star, Beaded, First shell, Twisted tips |
| Mandelbulb–Mandelbox hybrid | Alternating spherical power, box folds and sphere inversions | Box fold | Quartic, Cubic, Inverted, Quintic, Open poles |
| Cantor dust | Separated corner copies with selectable solid shapes | Separation | Cubes, Spheres, Octahedra, Dense grid, Rotated dust |
| Kaleidoscopic IFS | Repeated mirror folds in a dihedral wedge | Fold scale | Fivefold, Triangular, Sixfold, Twisted mirror, Eightfold |

At standard resolution, Cantor dust and the two polyhedral clusters add one subdivision whenever magnification grows by the shape’s fold scale. The default Cantor dust scale is 2.72, so zooming from 1× to 10,000× increases the depth from 3 to 12 levels. Adjusting **Separation** or **Fold scale** changes that spacing. The renderer evaluates only the local sequence of folds. It never needs to create every cube or polyhedron in memory.

These are finite renderings. Some families add levels in steps and individual facets can stay flat. **Pyramid peaks** in the 3D Koch snowflake uses a separate, slower progression to keep the peaks visible.

A ray through an opening can miss the surface. Double-click a visible edge to focus on it.

## Mandelbox

Select **Mandelbox** to use the current palette and finish. The formula repeatedly reflects points through the faces of a cube, folds them through a sphere, and scales them. Choose **Classic** for recessed panels, **Citadel** for stepped towers, or **Inverted** for a negative scale and rounded cavities. Double-click a detail to move toward it.

## Color and material presets

Under **Material**, pair any of 39 finishes with one of ten color palettes or choose **Neutral** for the material’s own color. The finish and palette can be changed independently on every shape in either mode. For example, try **Neutral** with **Brushed gold**, then switch to **Copper** to compare the metals. Select **Classic** to see the original palette shading.

The first 12 finishes are **Classic**, **White porcelain**, **Polished chrome**, **Brushed gold**, **Obsidian**, **Frosted glass**, **Jade**, **Iridescent pearl**, **Black porcelain**, **Satin ceramic**, **Neon emissive**, and **Copper**.

![The original finishes on the same gasket under Product photography, using Neutral except for Verdigris on Neon emissive](examples/materials.png)

The next 15 finishes include Carrara marble, travertine, brushed aluminium, titanium, rose gold, platinum, clear crystal, smoked glass, amber, translucent wax, terracotta, velvet, carbon fibre, holographic metal and matte concrete.

![The additional 15 finishes on the Apollonian gasket](examples/finishes.png)

The 12 finishes added in v0.3.0 are Bone china, Rose quartz, Black marble, Polished silver, Tarnished brass, Anodised aluminium, Opal, Smoked acrylic, Sandstone, Glazed terracotta, Iridescent titanium and Liquid mercury.

In Studio, open **Surface properties** to change roughness, metalness, reflectivity, transparency, refractive index, texture strength, clear coat, emission and subsurface scattering. Each finish remembers its own edits for the session. Double-click a slider to reset one property, or use **Restore finish** to reset the selected material. Normal mode uses simplified shading.

Set **Scattering → Diffusion** in **Surface properties** and raise the subsurface amount to spread light beneath the surface. Adjust **Scatter radius** for the scale of the effect. Classic shading remains the default.

Under **Surface imperfections**, choose scratches, pores, fingerprints, cracked glaze, dust, inclusions, edge wear or fine grain. Strength, scale and seed control the pattern. Anisotropy stretches the specular lobe and thin film adds angle-dependent color. **Glass & caustics** controls dispersion, absorption and light concentrated on the floor by a transparent material.

In **Glass & caustics**, choose **Glass optics → Spectral** with a transparent finish and nonzero dispersion. The renderer approximates dispersion by sampling wavelengths within three color bands. Signed surfaces support entry and exit refraction. Unsigned fractal fields use a thin shell. Raising **Floor caustics** switches to CPU rendering. Spectral caustics use up to 8,192 paths per light and a 256 × 256 photon map. The map is prepared in a worker when available.

## 3D Apollonian gasket

Select **Inversions → Apollonian gasket**. It starts with the **Neutral** palette and **White porcelain** finish. When you leave the gasket, the previous palette and finish return. Any palette or finish you explicitly changed carries over independently.

- **Tetrahedral** starts with four mutually tangent spheres and recursively fills the gaps.
- **Open lattice** removes the four largest spheres so you can look inside.
- **Inner core** keeps the four original spheres and the packing inside them, omitting small spheres along the outer boundary.
- **Loose packing** shrinks the spheres to leave gaps.
- **Hollow pearls** shrinks the spheres in the open lattice.

Increase **Base iterations** to add smaller spheres. From 2× onwards, each doubling of the zoom raises the curvature limit. The renderer uses Descartes reflections to calculate smaller spheres near the point being traced. Each search has a finite iteration budget. For perfectly round spheres, leave **Twist** at zero.

## Rendering

### How much work does adaptive sampling save?

In the [single-threaded CPU benchmark](tests/benchmark.cjs), Forma rendered a white porcelain Apollonian gasket at 112 × 84 pixels with up to 16 samples per pixel and two secondary bounces.

| Sampling | Pixel samples traced | Median time over three runs |
| --- | ---: | ---: |
| Fixed | 150,528 | 571 ms |
| Adaptive | 85,432 | 463 ms |

That scene used **43% fewer pixel samples** and took **19% less time**. After denoising and display processing, the mean absolute difference was **0.070 per RGB channel** on a 0–255 scale. This measures the average across the image. Individual pixels can differ more.

Reproduce the comparison with `node tests/benchmark.cjs --compare-sampling`. These v0.8.0 timings come from one Linux machine running Node.js 24.22.3. Savings depend on the scene and hardware. Use the in-app profiler to measure interactive GPU performance.

### Engine selection

| Mode | Windows default | Other platforms |
| --- | --- | --- |
| Normal | Hardware WebGL 2 with CPU fallback | WebGL 2 when available and hardware accelerated, otherwise CPU |
| Studio | **Auto** tries hardware WebGL 2, then CPU | **Auto** prefers a hardware WebGPU pipeline when ready, then WebGL 2 with floating-point render targets, then CPU |

Studio previews and final renders can use different engines. Outside Windows, WebGL 2 can draw a preview while a WebGPU pipeline compiles. On Windows, WebGPU is available by explicit selection in **Studio → Render → Engine**.

- **GPU support** covers procedural Studio lighting with a seamless floor. Auto prefers WebGL 2 for photographic lights, physical transport, AgX, HDR panoramas, transparent finishes, custom floors, pedestals, diffusion and traced reflections. WebGL 2 requires floating-point filtering for HDR maps. It caches the reflection mipmaps, diffuse irradiance and importance distribution. Explicit WebGPU selection can fall back to CPU for the extended features. Walls, surface imperfections, anisotropy, thin film, glass with caustics, haze and diagnostic layers can also switch rendering to CPU. GPU and CPU shading can differ.
- **Ray marching** uses nested bounds on the classic untwisted Menger sponge to reject empty tunnels. CPU and WebGL 2 Studio rays can skip empty gaps between the first eight cubes in default Cantor dust. WebGL 2 also groups the larger Apollonian gasket spheres into bounded clusters. Several families can skip a whole shadow ray when a conservative distance bound proves the path is clear.
- **Auto GPU calibration** in **Studio → Render** adjusts WebGL 2 motion previews in bounded steps using the median of five timings. It combines GPU time with elapsed time when timer queries are available. The browser remembers up to 48 local settings for a week. Choose **Reset calibration** to clear them or turn calibration off for standard sizing. The renderer reuses recently compiled programs and checks for shader completion asynchronously on supported worker contexts.
- **GPU accumulation** is opt-in under **Render**. It keeps linear samples and convergence on WebGL 2 for eligible full viewport renders with at least eight samples and 65,536 pixels. The upper bound is 1.6 million pixels, or 640,000 when the browser reports 4 GB of device memory or less. Progress previews use GPU filtering, bloom and tone mapping. With denoising enabled, WebGL 2 also filters final frames up to one million pixels using the same depth, normal, alpha and color tests as the CPU filter. Larger frames retain CPU filtering. Final pixels use the full display transform after asynchronous readback. Time limits, regions, AgX, film grain, chromatic aberration and exports use the strip accumulator. Disable GPU accumulation to save graphics memory or if a driver performs better with strips.
- **Workload** adjusts CPU concurrency or GPU strip size and pacing. Battery saver caps the workload at 45%. The slider does not measure GPU utilization.
- **Deep zoom** generally switches to double-precision CPU calculations at 800×. Studio can switch earlier when the camera is very close. The default, untwisted Menger sponge, Sierpinski, Octahedron, Dodecahedral, Icosahedral and Cantor dust formulas can stay on the GPU up to 4,096× when the estimated world-space pixel size is large enough for the shader’s precision. The limit depends on camera distance, lens and output resolution. Motion-blurred paths retain the conservative CPU cutoff. The zoom control reaches 100,000,000×. Visible detail depends on the formula, iteration count and chosen surface.
- **Motion** can temporarily soften detail. During perspective navigation the CPU projects recent surface samples from stored ray depths. New samples fill gaps. Adaptive motion previews omit lens sampling and indirect bounces. Pause to refine the view.
- **Studio shading** uses a GGX microfacet model, Schlick Fresnel, Smith masking and linear accumulation before denoising, bloom, tone mapping and display gamma. HDR lighting combines environment and cosine sampling. Glass and caustics use approximate thickness and light transport, which can produce noise or light leaks in complex geometry.

## Windows and browser compatibility

Windows opens with a cached Mandelbulb while a background worker tests hardware WebGL 2. You can drag or zoom immediately. The bottom-left indicator shows **WebGL 2 · Ready** on success or **CPU · Ready** on fallback.

- In **Normal**, click the bottom-left indicator to switch engines. **Testing GPU · Cancel** stops the check. Forma rejects detected software drivers such as WARP and SwiftShader before compiling the selected fractal and testing a 32 × 24 image.
- In **Studio → Render → Engine**, choose **Auto**, **WebGPU**, **WebGL 2** or **CPU**. The GPU worker checks an 8 × 8 render for valid color and depth. Normal and Studio have independent engine selections. Opening a saved scene on Windows keeps your current engine choices. Reload to retry automatic detection.
- On **CPU**, Normal and Interactive Studio can show a reduced preview and refine it after motion stops. **Full detail** starts refinement immediately. Automatic refinement runs when the page is visible, dialogs are closed, background workers are available and battery saver is off. In Normal mode on Windows, full-resolution CPU views use two subpixel samples per pixel when workers are available.
- With **CPU workers → Auto**, Studio adjusts worker count during perspective navigation and restores the available concurrency for settled frames and exports. Manual worker counts override this adjustment. Workload limits still apply.

### Windows Studio motion

Open **Studio → Render** with **Auto** or **WebGL 2** selected. These navigation settings apply to compatible WebGL 2 scenes and persist when browser storage is available.

- **Profile** sets motion budgets for Battery saver (30 FPS), Balanced (60), Performance (90), Quality (60 with a larger preview budget) or Native (uncapped). Changing individual controls selects Custom. During cursor-centred zoom the renderer refreshes the pointer area and rejects neighbouring history across depth and normal discontinuities.
- **Target FPS** sets a display target of 30, 45, 60 (default), 90 or 120 frames per second. Actual rates depend on the display refresh rate, GPU, browser and scene complexity.
- **Adaptive** updates the camera independently while the worker traces the next preview in strips. It retains the last complete frame, including surface normals and depth. During motion it uses the usual adaptive resolution and simplified preview lighting. It never uses motion history for a settled render or export.
- **Native** traces each new view at the full Studio viewport size, with the selected sampling, bounces and post-processing. This disables prediction and temporal reuse. Complex scenes can take seconds per frame.
- **Motion settings** control depth reprojection, temporal accumulation, geometry caching and camera prediction. Reprojection enables the other three options for perspective views. The cache can reuse alternating samples on smooth patches. It refreshes more pixels during zoom or rotation and reduces the contribution of old samples as their screen displacement grows. The renderer checks depth, normals and brightness and refreshes previously skipped samples. Temporal accumulation uses subpixel offsets and limits old colours to the current neighbourhood.
- **Temporal upscaling** can double the preview width and height when there is time and display space. It requires adaptive perspective motion, reprojection and temporal accumulation, with at most 200,000 source pixels. It checks depth and surface normals to reject mismatched history. Battery saver disables it.
- **Live statistics** shows **Displayed** for completed canvas updates and **Fresh renders** for completed trace passes, which can include cached samples. **Reused samples** estimates the share skipped during a pass. **GPU trace** reports asynchronous GPU timing when available. **Trace** reports elapsed time otherwise.

During Windows Studio navigation, compatible GPUs keep linear colour and depth on the device between strips. A small presentation shader uses the latest camera pose to correct the view just before display. Large jumps, orthographic cameras and uncertain depth crossings keep the traced samples. Newly uncovered details and reflections can lag until the next trace. Studio checks an 8 × 8 preview against the ordinary display transform before enabling this path. If bitmap presentation is unavailable or fails the check, the worker retries the existing float transfer path. Final renders and exports always use freshly traced samples or a matching completed render.

### Recovery

If a GPU request times out, the notice names the last stage reached. A worker timeout can recover from a stalled request while the browser is responsive. A hang in the browser’s shared graphics process can also stop the page from updating.

If Chrome unexpectedly selects CPU, check **Use graphics acceleration when available** in `chrome://settings/system`, relaunch Chrome and check the WebGL status in `chrome://gpu`.

If the hosted version freezes or shows controls over a blank canvas, [open Forma in CPU mode](https://ikelaiah.github.io/webgl-3d-fractal-explorer/?renderer=cpu) or append `?renderer=cpu` to its address and reload. If the address already contains a query, append `&renderer=cpu` instead, before any # fragment. This locks rendering to the CPU on all platforms. Remove the parameter and reload to allow acceleration again.

If the browser loses its WebGL context, Forma falls back to the CPU. If a browser policy blocks background workers, it renders smaller tiles on the main thread. This is slower.

## Tests

Run the rendering checks with Node.js 20 or later.

~~~sh
node --test tests/*.test.cjs
node tests/benchmark.cjs --gallery --compare-sampling
~~~

Run `node --test tests/flight.test.cjs` for the [guided-flight audit](tests/flight.test.cjs). It checks both landmarks for each family and samples the interpolated flight for all 95 variations at 10×, 100×, 1,000× and 10,000×. The 760 CPU depth maps across Normal and Studio test for finite values, visible surfaces and depth changes or silhouettes at a fixed reference resolution. This covers one route per default variation. A silhouette alone can satisfy the depth-change test, so the audit cannot establish mathematical self-similarity.

For the [deep-zoom regression suite](tests/deep-zoom.test.cjs) alone, run `node --test tests/deep-zoom.test.cjs`. It checks the four rebuilt families at 10×, 100×, 1,000× and 10,000×. Each folded shape must reveal new surface relief and reproduce its corner at the expected scale. The gasket tests predict the positions and radii of tangent spheres independently, then verify the actual ray hits.

With Python Playwright and Chromium installed, run `python tests/panel.py` to check the controls with mouse and touch input at desktop and mobile sizes.

Run `python tests/animation.py` with Playwright, Chromium, FFmpeg and ffprobe to check camera path restoration, decode both animation formats and export a small 2,048-sample Ultra still. Pass the standalone HTML path as an optional argument to test that build.

Run `python tests/navigation.py` with Playwright and Chromium with SwiftShader support to exercise the Windows policy, CPU navigation, isolated WebGL presentation, buffer swaps, history invalidation, geometry reuse, temporal upscaling, the profiler, spectral glass, global illumination, GPU denoising, pedestals, float fallback and the WebGL and WebGPU shaders for all 19 shapes. It compares close-up WebGL 2 and WebGPU depth samples against the CPU for the four rebuilt families. This test runs under software graphics. It verifies CPU fallback first, then simulates a hardware adapter name to exercise the accelerated path. Native Windows drivers require a separate check.

The tests compare matched rays in moving and stationary frames for the original 15 families, check distinct geometry for all 95 variations and follow representative surfaces to 32,768×. They also check palette tints on every finish, independent light colors and positions, floor reflections, floating height, shadows, backdrop colors, and tone adjustments. Studio checks include all 39 finishes, all nine environment maps, surface properties, camera projection, progressive pass determinism, secondary bounces, transparent coverage and bloom across image bands.

The benchmark runs single-threaded. It reports warmed medians for four reference scenes and, with `--gallery`, five additional families. The `--compare-sampling` option compares fixed and adaptive 16-sample rendering on the same porcelain gasket. Use the same device and load when comparing revisions. These figures do not predict interactive frame rates or full-resolution GPU times.

### Maintaining the offline assets

The app runs without a build step. To create an optional single-file download with the scripts, styles and HDR lighting embedded, run `node tools/standalone.cjs Forma.html` from the repository root.

After changing the default camera, shapes or materials, regenerate the three WebP files in `previews/` using `node tools/build-previews.cjs` with FFmpeg on PATH. Use `node tools/build-previews.cjs --shapes` to rebuild just the gallery. The generator uses Forma's CPU renderer. The application does not need FFmpeg at runtime.

After changing the shared GLSL shader in `gpu.js`, regenerate `kernel.js` from the repository root with `node tools/build-webgpu.cjs` and the `naga` executable from `naga-wasi-cli@0.1.0` on PATH. To repack the nine HDRIs, use `node tools/pack-lights.cjs path/to/hdri` with a directory containing the named 1K RGBE sources.
