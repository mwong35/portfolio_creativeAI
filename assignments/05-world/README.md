# Village in Washes

Open index.html in a modern browser with WebGL 2. Drag the scene or focus it and use arrow keys. Select the garden, archway, or blue tower to call the moth. The included bundle uses Three.js 0.180.0 and runs directly from disk. See LICENSE-three.txt.

Paul Klee’s 1914 watercolor Hammamet with Its Mosque supplies a composition reference. The artwork uses seeded 3D coordinates, hand-shaped procedural layers, and anisotropic Gaussian kernels in an instanced billboard shader. It is a synthetic splat field, with no trained model or scene capture. A solid painted surface beneath the splats gives the roofs, back walls and vaulted passage depth from either side. Drag to orbit all the way around, or select Fly. Use WASD to travel, Q/E for altitude, and arrows or dragging to look. The movement buttons also work on touchscreens.

To rebuild using npm dependencies three@0.180.0 and esbuild@0.25.12, run npx esbuild scene.mjs --bundle --minify --format=iife --legal-comments=none --outfile=world.js in an environment where those dependencies are installed.
