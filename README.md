# Dwaraknath Balaji — AI Engineer Portfolio

React, TypeScript and Vite portfolio with a continuous scroll through the portrait, work overview, skills, career timeline, engineering tools, case studies and contact section. Both dark and light themes use locally hosted Barlow Condensed, Space Grotesk and IBM Plex Mono.

## Development and verification

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# In a second terminal:
npm run test:browser
```

Node 22.12+ is required. Browser checks use installed Chrome. Set `CHROME_BINARY` on Linux or another local installation, and `PORTFOLIO_URL` to choose a different server. Screenshots and JSON reports are written under ignored `.qa/v10/` and uploaded by GitHub Actions. To run a subset locally, set `QA_GROUP` to `dark-small`, `dark-large`, `light-small`, `light-large` or `interactions`. Each group writes to its own subdirectory.

## Architecture

`src/cinematic/director.ts` uses a single GSAP ScrollTrigger to coordinate chapter progress, camera movement, transitions and the reading indicator. Native scrolling works in both directions. `CinematicLayer.tsx` lazy-loads a Three.js / React Three Fiber canvas. `World.tsx` positions the lens, neural network, clock bezel, knot and circuit layers relative to elements in the page. Rendering settles at rest and pauses in hidden documents. Important content stays in accessible HTML.

`Spatial.css` defines the new typography, themes, scene layouts and card depth over the base styles. `Depth.css` controls the opening title and photo masks. The timeline’s year controls work independently of the canvas. Framer Motion handles HTML entrances and project card movement.

The opening and finale share the original HTML portrait, `public/hero-portrait-cutout.webp`. On capable devices, a scroll-driven scan reveals a point cloud, then the points move onto intersecting orbits. The contact scene reverses this transition, using the remaining page distance to finish the scan even on tall screens. The original JPEG remains the opening fallback.

Reduced motion, WebGL2 capability checks, low-memory detection, context loss, and an error boundary preserve the full portfolio without WebGL. Mobile uses fewer particles and dedicated portrait framing.

## Regenerating portrait depth

Keep the local MapAnything checkpoint in `.local-models/map-anything-apache/` through PR and production deployment approval. This directory is excluded from Git and Vercel uploads. Preserve it when switching branches or cleaning the workspace.

The web build needs only the checked-in `public/portrait-depth.bin`. It contains a 224 × 280 row-major grid of unsigned bytes. Zero means transparent and values 1–255 encode relative depth from far to near. This is a single-view estimate. It cannot reconstruct the back of a subject.

If you replace the cutout, use a separate Python 3.12 environment with [MapAnything](https://github.com/facebookresearch/map-anything/tree/b9e220cd778b8559e8a868a553bc6890e684ae94) and PyTorch installed. Run `python scripts/portrait-depth.py` from the portfolio root. For offline inference, pass `--model /path/to/checkpoint` with the model config and weights and cache the DINOv2 source in Torch Hub first. The portrait is processed locally. The [Apache checkpoint](https://huggingface.co/facebook/map-anything-apache/tree/00f9c245bbcb60522d1ed7f9e9d88462c6e3f38a) takes approximately 4.9 GB and should stay outside the repository. Run `npm test` and check the alignment of the scan in both themes after regenerating the field.

## Content and privacy

`src/data/cinematic.ts` remains the authoritative career/project source. The six projects, original professional descriptions and titles, resume PDF, certifications, tool logos, architecture diagrams, real notebook training evidence, public source links, private-source disclosures and SEO are preserved. Agent Intelligence and JARVIS are independent personal applications; their implementation/testing limitations remain disclosed. Enterprise diagrams are conceptual. Resume metrics are not independent production benchmarks. Do not add confidential platform names, customers or unsupported claims.

## Deployment

Use only the existing GitHub repository and Vercel project. Development stays on the feature branch and consolidated PR. Preview authentication remains enabled; automation without a Vercel session cannot inspect the deployed page. Production stays unchanged until owner approval. Roll back through a revert PR or the existing Vercel deployment history, without force-pushing.
