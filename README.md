# Forma · 3D Fractal Explorer

Open [index.html](index.html) in a current desktop or mobile browser after cloning or downloading the repository. The app runs locally without a build step, packages, or a server.

| Normal | Studio |
| --- | --- |
| ![Mandelbulb with the Verdigris palette on a dark background](examples/normal.png) | ![The same Mandelbulb floating above the shadowed studio floor](examples/studio.png) |

## Explore

Choose a Mandelbulb, Menger sponge, Sierpinski tetrahedron, octahedron, quaternion Julia set, or Apollonian fractal. Each family has three variations. Try a color theme, adjust the light, and twist the geometry around its vertical axis. Double-click the twist slider to straighten it.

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

**Studio** suspends the object above a seamless matte floor. Two white point lights at fixed world positions provide key and fill lighting. The renderer traces shadow rays toward each source for both the fractal and the floor.

![Apollonian fractal in Studio mode with the Solar flare palette](examples/apollonian.png)

## Rendering

- WebGL 2 handles ordinary magnifications on supported GPUs. If WebGL is unavailable or a software driver is detected, the app starts with parallel JavaScript workers. Click the renderer indicator to switch when both are available.
- At 800× the app uses double-precision CPU calculations. The zoom control goes up to 100,000,000×. Visible detail varies with the formula, iteration count, and chosen surface.
- During motion, the CPU stores ray depths and projects recent surface samples into the current camera view. Fresh samples fill newly visible regions. Both renderers use the same lighting distances and ambient occlusion settings during movement and refinement.
- Fast motion can temporarily soften detail, especially on slower devices. For the sharpest PNG, pause movement and wait until the renderer indicator turns green before selecting **Save image**.

## Tests

Run the rendering checks with Node.js 20 or later.

~~~sh
node --test tests/render.test.cjs
~~~

The tests compare matched rays in moving and stationary frames for all six families, check Studio floor lighting, and follow a surface to 32,768×.
