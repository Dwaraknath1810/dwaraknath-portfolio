# Dwaraknath Balaji — Portfolio V10

A React / TypeScript / Vite portfolio with five scroll-directed real-time Three.js chapters. All career information, projects, evidence and navigation remain semantic HTML. The visual layer is optional.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# In another terminal (uses installed Chrome, no browser download):
npm run test:browser
```

Node 22.12+ is required by the Vite toolchain. `CHROME_BINARY` overrides the default macOS Chrome path; CI uses `/usr/bin/google-chrome`. `PORTFOLIO_URL` selects another local or preview URL. Browser results and full screenshots are written to ignored `.qa/v10/`; CI uploads them as an artifact.

## Architecture

- `src/cinematic/director.ts`: one GSAP ScrollTrigger reads native scroll and publishes chapter, normalized progress, transition opacity, pointer position, year and reading progress. A ResizeObserver refreshes after layout changes. No wheel interception, snapping or GSAP pinning.
- `src/cinematic/CinematicLayer.tsx`: lazy engine loading, WebGL2 / memory checks, reduced motion, manual static mode, error isolation and context-loss fallback. HTML renders before the engine.
- `src/cinematic/World.tsx`: one demand-rendered R3F canvas, perspective camera tracks, photo planes, a shader curtain separating poses, instanced neural nodes, line connections, particles, a metallic mechanical clock and six spatial project frames. Only the active environment is mounted. Themes update materials, background, fog and lights in place. Photos preserve their aspect ratio and identity.
- `src/cinematic/CinematicStory.tsx`: accessible chapter content, year selection, project filters, contacts and persistent theme selection. The original portrait is the initial facial reveal; a three-quarter pose supports later framing; the back pose closes the story. Mobile uses HTML portraits within a dedicated composition while retaining the lighter 3D environments.
- `src/cinematic/V10.css`: graphite and pearl palettes, responsive typography, card surfaces, safe controls, and mobile composition. Framer Motion handles independent HTML entrances and existing card hover interactions; it does not drive camera or scene scroll properties.
- `src/data/cinematic.ts`: authoritative professional content. The resume PDF, all six projects, source URLs, private-source disclosures, architecture diagrams, training evidence, credentials, tool logos and SEO remain preserved.

Canvas updates on scroll, pointer or UI changes and settles with damping. It stops scheduling frames at rest, outside the cinematic chapters, and while the document is hidden. DPR is capped at 1.5 and can drop to 1 after a slow frame. Mobile has 65 particles instead of 210. Textures load on demand; the original uses responsive HTML sources and is retained byte for byte at full resolution.

## Reports and assets

- [Implementation, measurements and limitations](docs/V10-REPORT.md)
- [Per-file cleanup report](docs/cleanup.json)
- [Image dimensions, alpha ranges and compression sizes](docs/character-assets.json)
- Visual overview sheets are in `docs/verification/`; full images and JSON are also produced by the browser suite.

To regenerate the character assets from the owner's supplied folder:

```sh
node scripts/optimise-character.mjs '/absolute/path/to/3d cinematic sources'
```

The six PNGs are encoded as transparent WebP plus 560px variants. `original.webp` is copied without re-encoding. No generative media, video, external API, backend or secret is needed. The close-up contains a studio background despite having alpha; side, walking and close-up images are retained as references and are intentionally not forced into the sequence. The root source photograph is retained; the JPEG remains an accessibility/loading fallback.

## Provenance and privacy

Agent Intelligence and JARVIS are independent personal applications with private source and explicit implementation/testing limitations. Enterprise diagrams are conceptual. Public ML notebooks and their links remain verifiable. Resume metrics are reported outcomes, not independently audited production benchmarks. Historical Zscaler titles are preserved. Never add confidential platform names, customer information or unsupported claims.

## Deployment and rollback

Use the existing GitHub repository and linked Vercel project. Review the feature branch preview before merging. Production stays on `main`. To roll back after an approved merge, revert the consolidated merge commit through a new PR, or promote the previous deployment in the existing Vercel project. Never rewrite history or force-push.
