# Forma · 3D Fractal Explorer

Open [index.html](index.html) in a current desktop or mobile browser after cloning or downloading the repository. The app runs locally without a build step, packages, or a server.

| Normal | Studio |
| --- | --- |
| ![Mandelbulb with the Verdigris palette on a dark background](examples/normal.png) | ![The same Mandelbulb floating above the shadowed studio floor](examples/studio.png) |

## Explore

Choose from 15 fractal families, each with three variations. Click the **Fractal** heading to collapse or expand the gallery. Try a color or material preset, adjust the light, and twist the geometry around its vertical axis. Double-click the twist slider to straighten it.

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

**Studio** suspends the object above a seamless matte floor. Two white point lights at fixed world positions provide key and fill lighting. Adjust **Key light** (default 35) and **Fill light** (default 20) independently from 0 to 70. Set either to zero to switch it off. Double-click a slider to restore its default. The renderer traces shadow rays toward each source for both the fractal and the floor.

Normal mode has its own **Light intensity** slider. Switching modes preserves all three settings for the session.

![Apollonian fractal in Studio mode with the Solar flare palette](examples/apollonian.png)

## Studio gallery

The following shapes open in Studio with the current color or material preset. Press S to view them against the dark background. The original Mandelbulb, Menger sponge, Sierpinski tetrahedron, octahedron, quaternion Julia set and Apollonian fractal are still available in the first two rows.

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

Select **Mandelbox** to open it in Studio lighting with the current preset. The formula repeatedly reflects points through the faces of a cube, folds them through a sphere, and scales them. Choose **Classic** for recessed panels, **Citadel** for stepped towers, or **Inverted** for a negative scale and rounded cavities. Double-click a detail to move toward it.

## Color and material presets

Choose **White porcelain** under **Color & material** for a glazed white surface with soft shadows in Studio. It works on every shape. Select a different swatch to switch back to a colored surface. Manual preset choices carry over between shapes. The gasket starts with its own porcelain preset.

## 3D Apollonian gasket

Select **Apollonian gasket** below the six original shapes. It opens with **White porcelain** and **Studio** lighting. When you leave the gasket, your previous preset returns unless you chose a new one. Returning to the first two rows restores the previous lighting mode.

- **Tetrahedral** starts with four mutually tangent spheres and recursively fills the gaps.
- **Open lattice** removes the four largest spheres so you can look inside.
- **Inner core** keeps the four original spheres and the packing inside them, omitting small spheres along the outer boundary.

Increase **Base iterations** to add smaller spheres. The packing has a finite detail limit so it fits in the WebGL shader. For perfectly round spheres, leave **Twist** at zero.

## Rendering

- WebGL 2 handles ordinary magnifications on supported GPUs. If WebGL is unavailable or a software driver is detected, the app starts with parallel JavaScript workers. Click the renderer indicator to switch when both are available.
- At 800× the app uses double-precision CPU calculations. The zoom control goes up to 100,000,000×. Visible detail varies with the formula, iteration count, and chosen surface.
- During motion, the CPU stores ray depths and projects recent surface samples into the current camera view. Fresh samples fill newly visible regions. Both renderers use the same lighting distances and ambient occlusion settings during movement and refinement.
- Fast motion can temporarily soften detail, especially on slower devices. For the sharpest PNG, pause movement and wait until the renderer indicator turns green before selecting **Save image**.

## Troubleshooting Chrome

If the canvas goes blank or the tab crashes, append `?renderer=cpu` to the page URL (for example, `index.html?renderer=cpu`) and reload. This skips WebGL initialization. Remove the parameter and reload to return to automatic selection.

If the browser loses its WebGL context, Forma switches to CPU workers. After WebGL recovers, click the renderer indicator to try it again.

## Tests

Run the rendering checks with Node.js 20 or later.

~~~sh
node --test tests/render.test.cjs
~~~

The tests compare matched rays in moving and stationary frames for all 15 families, check variation geometry, porcelain shading and independent Studio lights, and follow representative surfaces to 32,768×.
