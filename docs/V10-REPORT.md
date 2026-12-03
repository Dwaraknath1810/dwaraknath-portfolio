# Portfolio V10 implementation report

## Implemented

Five coordinated visual environments enhance the existing portfolio: an original portrait reveal with light rings, a connected 3D intelligence network, a mechanical time machine, a project environment with floating frames and HTML case studies, and a back-facing closing portrait with contact actions. Native scrolling advances and reverses authored camera tracks and transforms. Pose changes pass through a shader blackout rather than a direct two-face blend. No video or simulated walking is used.

Dark mode uses graphite, restrained crimson and cool metal; light mode uses pearl, warm silver and muted crimson. A darker crimson button fill maintains contrast for small white labels. Theme changes preserve scroll, active content and canvas state. Navigation remains fixed and functional, the recruiter overview is directly accessible, and the 3D toggle offers a static experience.

All six projects, filters, architecture/evidence disclosures, public and private source destinations, original professional wording, historical titles, dates, certifications, tools and current resume are retained. `src/data/cinematic.ts`, `public/projects/`, the PDF and `index.html` are unchanged from the baseline commit `844e483`.

## Architecture and performance choices

The shared director owns scroll state. R3F owns camera and geometry updates. Framer Motion remains limited to independent HTML reveals and card hover behavior. Chapter transitions fade the canvas near boundaries. Each chapter uses a deterministic progress value derived from its actual HTML height. Camera states damp toward that value without intercepting scrolling.

The renderer is lazy loaded after HTML. It uses a single demand-rendered canvas, instanced network nodes, small procedural geometry, reusable textures, active-scene mounting, progressive character textures and capped adaptive DPR. Frames stop when settled, when outside a cinematic chapter and when the document is hidden. Mobile uses fewer particles and HTML character placement to protect facial framing. Clock geometry follows the HTML clock zone. Full history remains mounted, with the active year highlighted, so changing years cannot change section height and destabilize the scroll calculation.

WebGL2 capability checks, low-memory detection, reduced motion, a manual static toggle, a React error boundary and context loss handling preserve a functional HTML portfolio. No important text is rendered only inside canvas. The back photograph is an image plane, not a 360-degree human reconstruction.

## Asset audit and optimization

All seven supplied assets were inspected visually and through image metadata. Six images measure 1086 × 1448; the original portrait measures 1122 × 1402. The full-body poses and original have alpha extrema 0–255. The close-up has alpha extrema 3–253 and a visible photographic backdrop: it is not a usable clean cutout. Several generated poses have small colored edge fringes. Their supplied pixels are preserved; restrained scale and lighting reduce their visibility. No facial retouching or synthesis was applied.

The supplied source files total 6,206,451 bytes. Full-size WebP assets plus all seven 560px variants total 1,315,248 bytes, approximately 78.8% smaller than the supplied set even including the responsive variants. Only original, three-quarter and back are used by the live sequence. Remaining references are retained intentionally. The original full-size WebP is copied byte for byte. Per-image sizes are in [character-assets.json](character-assets.json).

## Cleanup

An import audit from `main.tsx` and `App.tsx`, source/CSS URL searches, public URLs, scripts, metadata and workflow references confirmed that the older `src/sections/`, `src/components/` and `src/data/portfolio.ts` tree was unreachable. Its exclusive styles and obsolete photo variants were removed. The duplicate cutout is replaced by the canonical cinematic path. [cleanup.json](cleanup.json) records every removed file, bytes, reason and replacement: 1,910,390 bytes removed, before additional removal of old global style rules. The 122,718-byte cutout was relocated without re-encoding, so its move is counted as zero recovered bytes. New optimized textures and visual evidence are additional files; this is not a claim of equivalent net repository shrinkage.

The root owner-supplied `dwaraknath-portrait.png` is retained as a source artifact. `src/assets/dwaraknath-portrait.jpg` remains the fallback. Current resume, favicon, grain, OpenAI logo, evidence and all seven optimized character references remain. No videos or tracked build artifacts were found. Generated output, browser profiles, captures, source footage and compiler caches are ignored.

Added runtime libraries: Three.js, React Three Fiber and GSAP. Added development libraries: Three.js types and Sharp for deterministic image optimization. Removed Tailwind and its Vite integration after confirming the active portfolio uses authored CSS, and replaced its font token declaration with standard CSS. Compatible npm advisory fixes updated the lockfile without forced major upgrades.

## Verification

The repository's confidentiality/provenance assertions remain in place and now also check all dynamic character texture paths. Production build includes TypeScript compilation. ESLint and the portfolio validation pass. The GitHub Actions workflow retains those checks and adds headless Chrome interaction/layout verification and visual evidence upload.

The browser suite checks both themes at 320, 375, 390, 430, 768, 1024, 1440 and 1920px; valid anchors, title/portrait bounds, six projects, overflow in each scene, filters, year buttons, keyboard disclosures, architecture images, all current image URLs, PDF response, source destinations, mobile Escape/focus behavior, theme persistence/scroll, forward/reverse progress, normal 3D startup, context loss, reduced motion and WebGL-disabled fallback. Screenshots cover all five scenes at 390 and 1440px in both themes.

Final measured results, preview verification and overview sheets are recorded below after the final production browser pass.

## Known limitations

Physical iPhone/Android devices, Safari, Firefox, tablet GPU behavior and screen-reader usability are not directly tested in this environment. Responsive Chrome emulation does not establish coverage on those browsers. Automated checks and theme token contrast do not constitute a comprehensive WCAG audit.

The lazy Three.js/R3F engine is a substantial additional download; the hybrid 3D version is heavier than the previous CSS-only portfolio. The bundler reports the engine chunk above its 500kB warning threshold. It stays separate from the initial HTML application and is not requested for reduced motion or WebGL-disabled visitors. No hardware FPS or universal smoothness claim is made.

The supplied image edges retain minor source imperfections. The close-up, side and walking references are unused deliberately. Mobile uses lighter 3D scenery with static HTML character images. Source-loading failure uses the preserved JPEG; renderer failure switches to the static composition. The design supports photo planes and controlled perspective, not arbitrary human rotation.

## Final local results — 3 December 2026

All **212 browser checks passed**, with 0 runtime/console errors and 0 HTTP errors. Build, TypeScript, ESLint, portfolio validation and diff whitespace checks passed. The compatible npm audit fix reported **zero vulnerabilities**.

Core theme token contrast against the primary background: dark primary 18.28:1, muted 8.83:1, accent 5.30:1; light primary 14.29:1, muted 6.04:1, accent 5.98:1. White labels on the crimson button fill measure 6.56:1. These are token calculations, not a complete per-pixel accessibility audit.

| Local measurement | Previous CSS portfolio | V10 |
|---|---:|---:|
| LCP (ms) | 2432 | 140 |
| CLS | 0 | 0.00007808641975308643 |
| Resource transfer at sample (bytes) | 274186 | 560113 |
| Initial JS bundle, gzip (kB) | 105.49 | 149.77 |
| Lazy 3D engine, gzip (kB) | — | 247.58 |
| Stylesheet, gzip (kB) | 18.97 | 16.43 |

These are single, unthrottled localhost samples on the same headless Chrome installation, captured after 2.2 seconds of settling. Browser caches and local hardware affect results. **WebGL pixels are not LCP candidates**; the lower V10 LCP does not measure character readiness and must not be interpreted as an equivalent visual speedup. V10 adds a real rendering engine and transfers more data.

A 90-frame scripted scroll through the intelligence scene recorded a median frame interval of 16.70ms and p95 of 16.70ms in software WebGL. This is a local scheduling observation, not a measured hardware rendering FPS guarantee.

[Full browser report](verification/browser-report.json) · [Baseline measurements](verification/baseline.json). Full-resolution screenshots are generated under `.qa/v10/` and uploaded by CI.

Overview sheets show Opening, Intelligence Universe, Time Machine, Project Universe and Finale from top to bottom; dark is left, light is right. Mobile frames capture the visible viewport, with more content available through normal scrolling.

![Desktop scenes](verification/desktop-scenes.webp)

![Mobile scenes](verification/mobile-scenes.webp)

Opening comparison: previous version on the left, V10 on the right.

![Before and after](verification/before-after.webp)
