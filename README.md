# ZOMBORIE

3D mobile-first squad bridge survival shooter built with Three.js WebGL2, articulated instanced animations, procedural Web Audio SFX, and offline PWA support.

- **Live Play:** https://zomborie.pages.dev
- **Mirror (GitHub Pages):** https://belikemustafa.github.io/zomborie/

## Features & Highlights

- **Articulated 3D Characters & High-Visibility Combat**:
  - Detailed multi-part soldiers (tactical helmet + brim + ear guards, armored vest, radio backpack, articulated sprinting legs, recoil, muzzle flashes) and zombies (Walkers, Runners, Brutes, and radioactive Exploder canisters; sculpted skull/jaw, glowing eyes, hunched shoulders, articulated clawing arms & shambling legs, hats).
  - Dual-layer luminous plasma bolts (vivid colored halo + white-hot core) across 4 weapon tiers: **Pulse Carbine**, **Striker AR-74**, **Vulcan Rotary**, and **Nova Cannon**.
- **5 Maps & 15 Uncapped Campaign Stages**:
  - **Crimson Bridge**, **Neon Overpass**, **Canyon Convoy**, **Arctic Causeway**, and **Volcanic Citadel** (with custom lighting, terrain/water themes, and ambient weather particles).
  - **Uncapped troop count** in Campaign Mode (with up to 160 soldiers individually rendered at 60 FPS and full DPS scaling beyond).
- **5 Distinct Zombie Boss Archetypes**:
  - **Riot Juggernaut** (riot shield + spiked mace + heavy ground slam)
  - **Plague / Venom Matriarch** (pulsing acid sacs + scythe claws + dual acid barrages)
  - **Iron Butcher** (welded skull mask + giant cleaver + half-lane sweep attacks)
  - **Cryo Behemoth** (ice spires + frost ribcage + triple ice-spike cascade)
  - **Omega Bio-Mech Tyrant** (twin plasma cannons + back tendrils + multi-pattern strikes)
- **Relentless Troop-Capped Endless Mode**:
  - Strict **60-troop cap** (overflow promotes into Veteran Firepower `PWR ×`), with selectable maps.
  - Scales aggressively every minute in zombie HP, sprint speed, Brute/Runner density, encounter tempo, and contact damage so hordes actively push into and drain your front line.
- **Earned Skills, Armory Upgrades & Controls**:
  - High-value weapon barrels, **Mech Hero** barrels, and multiplier/fire-rate gates require deliberate focus fire to break or flip.
  - Persistent Armory upgrades (**Squad Size**, **Firepower**, **Rapid Loader**, **Bounty**) plus Audio, Graphics quality (`HIGH` / `MEDIUM`), and Vibration settings.
  - **Controls:** Drag/touch anywhere on the canvas to steer on mobile, or use `A`/`D` and `←`/`→` (`P` or `Esc` to pause) on desktop.

## Mobile & Phone Compatibility

- **Responsive Phone Layouts**: Tailored for 360px–430px portrait viewports (`@media (max-width: 420px)` and `@media (max-height: 640px)` rules) with a centered `500px` shell on desktop.
- **Safe-Area & Touch Ergonomics**: Uses `viewport-fit=cover` with `env(safe-area-inset-*)` padding, 44px+ hit targets for HUD/modal buttons, `touch-action: manipulation` / `none`, and `overscroll-behavior: none` to prevent accidental pull-to-refresh or panning.
- **Virtual-Keyboard & Viewport Stability**: Configures `interactive-widget=overlays-content`, width-locked `--stable-vh` (`100svh` / locked `window.innerHeight`) resize guards so height-only browser bar or keyboard changes do not cause screen jumping, `16px` input sizing on coarse/mobile viewports to prevent iOS auto-zoom, and `visualViewport` scroll stabilization.

## Tech Stack

- **Frontend**: Static HTML5, CSS3, and vanilla ES Modules (`index.html`, `css/style.css`, `js/*.js`)
- **3D Engine**: Three.js (`vendor/three.module.min.js`) with instanced meshes, soft shadows, and ACES Filmic tone mapping
- **Audio & Persistence**: Procedural Web Audio API synthesizer (`js/audio.js`) and `localStorage` save state (`js/storage.js`)
- **PWA & Hosting**: Web App Manifest (`manifest.json`) + Service Worker (`sw.js`) for offline caching; hosted on **Cloudflare Pages**

## Run Locally

No build step or package installation is required. Serve the repository root with any static HTTP server (required for ES modules):

```bash
python -m http.server 8080
# or
npx serve .
```

Then open `http://localhost:8080` in your browser.
