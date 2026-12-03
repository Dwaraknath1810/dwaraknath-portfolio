# Dwaraknath Balaji — AI Engineer Portfolio

React, TypeScript and Vite portfolio with graphite/crimson dark mode and pearl/crimson light mode. Full V10 layouts cover the opening, recruiter brief, Intelligence Universe, workbench, Project Universe and contact section. The original Time Machine and the original portrait are preserved by explicit owner preference.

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

Node 22.12+ is required. Browser checks use installed Chrome. Set `CHROME_BINARY` on Linux or another local installation, and `PORTFOLIO_URL` to choose a different server. Screenshots and JSON reports are written under ignored `.qa/v10/` and uploaded by GitHub Actions.

## Architecture

`src/cinematic/director.ts` uses one passive GSAP ScrollTrigger to coordinate chapter progress, camera movement, transitions and the reading indicator. Native scrolling works in both directions. `CinematicLayer.tsx` lazy-loads an optional, demand-rendered Three.js / React Three Fiber canvas. `World.tsx` mounts the active neural network or project environment, with particles, theme-aware materials, camera tracks and reduced mobile detail. Rendering settles at rest and pauses in hidden documents. Important content stays in accessible HTML.

`V10.css` styles the full updated section layouts. `TimelineLegacy.css` protects the original clock, timeline spacing and colours. The timeline's original pointer/year controls remain independent of the 3D director, and the canvas is hidden over that section. Framer Motion handles independent HTML entrances and card hover interactions.

Both the opening and finale use the existing `public/hero-portrait-cutout.webp`. There are no alternate poses, photo textures, image switches or decorative rings at those sections. The image stays in HTML in all modes. The original JPEG remains the loading-error fallback.

Reduced motion, WebGL2 capability checks, low-memory detection, context loss, an error boundary and a manual static toggle preserve the full portfolio without WebGL. Mobile uses fewer particles and dedicated portrait framing.

## Content and privacy

`src/data/cinematic.ts` remains the authoritative career/project source. The six projects, original professional descriptions and titles, resume PDF, certifications, tool logos, architecture diagrams, real notebook training evidence, public source links, private-source disclosures and SEO are preserved. Agent Intelligence and JARVIS are independent personal applications; their implementation/testing limitations remain disclosed. Enterprise diagrams are conceptual. Resume metrics are not independent production benchmarks. Do not add confidential platform names, customers or unsupported claims.

## Deployment

Use only the existing GitHub repository and Vercel project. Development stays on the feature branch and consolidated PR. Preview authentication remains enabled; automation without a Vercel session cannot inspect the deployed page. Production stays unchanged until owner approval. Roll back through a revert PR or the existing Vercel deployment history, without force-pushing.
