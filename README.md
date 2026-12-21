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

### Quality and camera

The quality selector stays at the top of the Studio controls. Moving the camera or changing a setting starts a fresh preview. When movement stops, Forma renders at the selected quality. **Cancel** stops the current refinement and leaves the last complete view visible.

| Quality | Samples per pixel | Stationary rendering |
| --- | --- | --- |
| Interactive | 1 | Direct lighting, soft shadows and environment reflections |
| High | 4 | Subpixel antialiasing and sampled rectangular softboxes |
| Photo | 2–128 | Adds one bounce for indirect illumination, reflection and transmission |
| Ultra | 2–128 | Allows up to three secondary bounces |

In **Camera**, change the number of samples for Photo and Ultra (default 12). Increase it for smoother shadows and less noise in glossy reflections.

- Choose **Perspective** or **Orthographic**. Focal length from 24 to 200 mm controls framing. Orthographic rays stay parallel.
- Enable **Depth of field** and use **Pick focus on sculpture**. Tap a surface or press Esc to cancel. The focus slider measures distance from the camera as a percentage of the distance to the orbit center. Smaller f-numbers from ƒ/1.4 to ƒ/22 give more blur. Enabling lens blur in Interactive switches to Photo.
- Use the ACES filmic curve, white balance, bloom and vignette to finish the image. Exposure and contrast are under **Lighting**.

### Export a PNG

**Save image** opens the export dialog. Use the current view, 4K UHD (3840 × 2160) or 8K UHD (7680 × 4320). Choose landscape or portrait for UHD. Changing aspect ratio keeps the visible composition in frame. Transparent PNGs isolate the sculpture and exclude the background, pedestal and floor. Reflected colors and transmitted light can still appear on the object.

Choose 1–128 samples for an export. Use at least two for aperture blur. Rendering runs locally with a progress indicator, time estimate and cancel button. Forma processes large images in overlapping bands to limit memory use. The browser still needs space for the output canvas and PNG encoding. On a phone, try the current view before attempting 8K.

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

## 3D Apollonian gasket

Select **Apollonian gasket** below the six original shapes. It opens with **Neutral**, **White porcelain**, and **Studio** lighting. When you leave the gasket, the previous palette and finish return. Any palette or finish you explicitly changed carries over independently. Returning to the first two rows restores the previous lighting mode.

- **Tetrahedral** starts with four mutually tangent spheres and recursively fills the gaps.
- **Open lattice** removes the four largest spheres so you can look inside.
- **Inner core** keeps the four original spheres and the packing inside them, omitting small spheres along the outer boundary.

Increase **Base iterations** to add smaller spheres. The packing has a finite detail limit so it fits in the WebGL shader. For perfectly round spheres, leave **Twist** at zero.

## Rendering

- WebGL 2 accelerates Normal mode and Studio previews with a seamless floor on supported GPUs. Studio final images, exports, custom floors and pedestals use CPU workers. Software drivers start in CPU mode. Click the renderer indicator to switch preview engines when available.
- Studio uses a GGX microfacet model with Schlick Fresnel and Smith masking. Procedural high dynamic range light panels simulate studio reflections. Photo and Ultra trace secondary rays for the fractal and the floor and sample diffuse color bleeding. The worker accumulates linear light before applying bloom, the fitted ACES curve and display gamma.
- These are bounded real-time approximations. Transmissive materials use Snell refraction with an exit search on signed distance fields. Escape-time formulas without a reliable interior use a thin shell approximation. Scattering uses thickness, wrapped lighting and attenuation. Noise and light leaks can remain in fine details, particularly at low sample counts.
- At 800× the app uses double-precision CPU calculations. The zoom control goes up to 100,000,000×. Visible detail varies with the formula, iteration count, and chosen surface.
- During perspective motion, the CPU stores ray depths and projects recent surface samples into the current camera view. Fresh samples fill newly visible regions. Preview shading omits lens sampling and indirect bounces.
- Fast motion can temporarily soften detail, especially on slower devices. Pause movement to refine the view. Exports render independently when a matching finished frame is unavailable.

## Troubleshooting Chrome

If the canvas goes blank or the tab crashes, append `?renderer=cpu` to the page URL (for example, `index.html?renderer=cpu`) and reload. This skips WebGL initialization. Remove the parameter and reload to return to automatic selection.

If the browser loses its WebGL context, Forma switches to CPU workers. After WebGL recovers, click the renderer indicator to try it again.

## Tests

Run the rendering checks with Node.js 20 or later.

~~~sh
node --test tests/render.test.cjs
~~~

The tests compare matched rays in moving and stationary frames for all 15 families, check variation geometry and follow representative surfaces to 32,768×. They also check palette tints on every finish, independent light colors and positions, floor reflections, floating height, shadows, backdrop colors, and tone adjustments. Studio checks include all 27 finishes, all nine environment maps, surface properties, camera projection, progressive pass determinism, secondary bounces, transparent coverage and bloom across image bands.
