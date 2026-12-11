# Redesign v2: premium, real 3D, scroll-driven

The site on `redesign` works well technically, but I don't like how it looks. It is flat and feels like a template. Replace the visual layer with something premium and distinctive, with real 3D and smooth scroll animation.

**Keep everything under the surface:** `content/site.ts`, all routes, SEO (metadata, sitemap, robots, structured data, llms.txt), accessibility, the contact form, the image loader, breadcrumbs.

**Replace:** design tokens, typography, the hero, the home page layout, and all motion. Remove the Swiss Design direction and the bento grids completely.

Stay on the `redesign` branch. Never push to `main`.

## Skills to use

- `/taste-skill` with the `/high-end` variant. Dials: `DESIGN_VARIANCE = 8`, `MOTION_INTENSITY = 8`, `VISUAL_DENSITY = 3`. State the token set before building and run its output quality check at the end.
- `/emilkowalski-skills` for every animation: run the decision sequence, take easing and durations from its tables, and run its review checklist before you show me anything. Use its "prototyping multiple variants" method for Step 1.
- `/impeccable` for the final polish pass.

## The brief

- **What this is:** a freelance developer's site, for business owners and founders deciding who to hire.
- **Its job:** make a visitor feel "this person builds precise, high-quality things" in the first five seconds, then get them to "Start a project".
- **Reference space:** a luxury watch movement film, an Apple hardware product page, a high-end WebGL studio site. Dark, cinematic, engineered.
- **What would look wrong:**
  - flat shapes sitting on a grid
  - purple or blue gradient glow, glass cards, floating blobs
  - a generic torus knot or sphere that has nothing to do with the content
  - 3D that sits there as decoration and does not respond to scrolling

## Step 1: three hero prototypes, then stop

I approved two directions from written descriptions and disliked both once built. This time I choose by looking.

Build three hero prototypes at `/lab`, with a picker to switch between them. Keep `/lab` out of the navigation and sitemap, and set it to `noindex`.

Each prototype is a full-viewport scene with real WebGL (three, React Three Fiber, drei), my real headline in HTML on top, and about three screens of scroll that drive the scene. Each has its own palette and type pairing. Build each to full quality: these are not sketches.

**A. Calibre (precision instrument)**
- Concentric machined-metal rings, like a gyroscope or the inside of a watch.
- Brushed metal with real reflections from an environment map, one warm key light, deep shadow.
- Idle: the rings counter-rotate slowly.
- Scroll: the camera pushes in through the rings, and they realign into a new arrangement at each of three stops.
- Pointer: a slight parallax tilt.

**B. Signal (particle field)**
- 40,000 to 60,000 points drawn in one call with a custom shader.
- Scroll morphs them between three forms: a loose cloud, an ordered lattice, a sphere.
- One luminous accent colour, soft fade with depth.
- Pointer: nearby particles move away and settle back.

**C. Monolith (refractive glass)**
- One tall slab of thick glass, using drei's transmission material.
- The headline sits behind it and is read through the refraction.
- Scroll: the slab rotates, then splits into slices that spread apart in depth.
- Subtle colour dispersion at the edges.

Rules for all three:
- Dark by default. Background between `#0A0A0A` and `#141414`, never pure black. Off-white text. One accent colour with one job.
- A display typeface with character, paired with a clean text face. Not Inter. Load through `next/font`.
- The headline is HTML and paints immediately. It never waits for the 3D.
- Hold 60 fps on a mid-range laptop. Measure it and report the number.

**Then stop and show me.** For each prototype give me screenshots at three scroll positions (1440px and 390px), a short screen recording if you can capture one, the token set, and the frame rate. Tell me which one you would pick and why. Wait for my choice.

## Step 2: roll out the one I pick

### The scene
- One fixed, full-viewport canvas behind the home page. The object stays for the whole page and has a defined state for each section: hero, services, work, process, contact. Scrolling moves it between states.
- Only one canvas on the site.

### Scrolling
- Smooth scrolling with Lenis, synced to GSAP ScrollTrigger. GSAP is allowed now.
- Use one scroll system only. Remove the Motion scroll-linked code so two systems don't fight.
- Keyboard scrolling, anchor links, browser back and the native scrollbar must keep working.
- On touch devices keep native scrolling.

### Home page sections (replace the bento layout)
1. **Hero:** headline, one line of intro, two buttons, the scene.
2. **Services:** a pinned section. The four services step through as you scroll, and the object changes state with each one.
3. **Selected work:** large project panels, either a pinned horizontal gallery or full-width panels with image parallax. Each panel is one link to its case study.
4. **Process:** keep the line that draws itself, restyled.
5. **Numbers and tech stack:** quiet, small, no animation beyond a count-up.
6. **Contact:** the object settles into its final state behind very large type and one button.

### Details
- Section headings reveal line by line with a mask.
- Magnetic primary button.
- Custom cursor on desktop only (`pointer: fine`), showing "View" over projects.
- Page transitions under 350ms.
- Micro interactions (hover, focus) between 80 and 120ms. Nothing that fires constantly gets animated.
- No preloader unless the scene needs one. If it does: under 1.2 seconds, and the headline is readable behind it.

### Inner pages
Same tokens, type and motion. No live WebGL. Case studies get large media and a sticky details column.

### Light theme
Dark is the design. Keep the light theme only if it looks as good. If it doesn't, remove the toggle and tell me.

## Performance rules

Real 3D costs something. These are the limits.

- All text is server-rendered HTML and paints first. The canvas and three load after first paint, in their own lazy chunk.
- JavaScript needed before first paint stays under 150 KB gzipped. Report the size of the lazy 3D chunk separately.
- Lighthouse mobile on the home page: performance 90 or higher, accessibility 100, SEO 100, layout shift 0, LCP no worse than today's 2.5 s.
- **Phones get real 3D too,** in a lighter version: fewer particles or simpler materials, pixel ratio capped at 1.5, no post-processing. Measure the frame rate at runtime, and if it stays under 40 fps, swap to a static render of the object.
- `prefers-reduced-motion`: static render, no smooth scrolling, no scroll-driven animation, short opacity fades only.
- No WebGL support: static render.
- Pause the render loop when the tab is hidden or the canvas is off screen.
- Cap pixel ratio at 2 on desktop. Add post-processing (bloom, depth of field) only if the frame rate holds.

## Do not

- Do not push to `main` or deploy.
- Do not invent content, results or testimonials.
- Do not leave any Swiss Design or bento leftovers.
- Do not use purple gradients, glass cards or glow effects.
- Do not break the SEO, accessibility or contact form work already done.

## Hand-off

1. Before and after screenshots of every home section, at 1440px and 390px.
2. Lighthouse mobile scores, before and after.
3. Frame rate on desktop and on a throttled phone profile.
4. Every library added and what it weighs.
5. Anything that fell short of these rules, and why.
