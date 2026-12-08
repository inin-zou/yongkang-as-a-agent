# Pixel Runner Intro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the comic intro at `/` with a ~57 s playable pixel runner in which the site's blue figure runs Nanjing → Paris → Shanghai and lands on the existing end card.

**Architecture:** Pure, unit-tested modules (figure raster, level script, trophy placement, simulation, sprite data, layer list) under `frontend/src/components/runner/`, a thin Canvas 2D renderer, and one React shell (`RunnerIntro.tsx`) that owns the loop, input, HUD (DOM), skip, language toggle, reduced motion and the end card. The old `components/intro/` is deleted at the end.

**Tech Stack:** React 19, Vite, TypeScript, Canvas 2D, TanStack Query (existing), vitest + Testing Library, Playwright e2e. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-08-pixel-runner-intro-design.md`

## Global Constraints

- No new runtime or dev dependency. Canvas 2D only; `imageSmoothingEnabled = false` on every context.
- Palette: paper `#FAF9F6`, ink `#171717`, grey = the muted text colour token in `frontend/src/styles/document.css`, accent `#244CB3` (figure and aura only).
- Never a recreation of the Chrome dino game: no dinosaur, cactus, pterodactyl, or its art.
- One action: jump (Space / ArrowUp / click / tap). Hitting an obstacle never ends or restarts the run.
- City windows (run seconds): Nanjing 0–20 (1999→2018), tear 20–22, Paris 22–42 (2018→2026), tear 42–44, Shanghai 44–54 (2026), arrive 54–57. `RUN_END = 57`.
- Gaokao obstacle at year 2017; leave for France at 2018; economics → AI turn at 2022. France is shown only as `PARIS`.
- Labels: `NANJING / 南京`, `PARIS / 巴黎`, `SHANGHAI / 上海`; EN default with an EN/中 toggle.
- End card copy, exact: `yongkang zou`, `ai research engineer, post-training, agents, music`, `explore my work →` linking `/files/soul`.
- `skip →` visible and focusable at all times; activating it shows the end card.
- `/` keeps `usePageMeta({ title: DEFAULT_TITLE, path: '/files/soul' })`; server SEO for `/` unchanged.
- Commits: no `Co-Authored-By`, no tool attribution. Branch `design/pixel-runner-intro` → push → green CI on that commit → fast-forward `main` only after the owner says so.
- All commands below run from `frontend/` unless stated.

## Review Focus

1. **Background tab / long frame gap:** after returning to the tab the run continues where it was; it never teleports through obstacles or past the end. → Task 4 test `clamps a huge dt`.
2. **Holding Space / key repeat / mashing:** exactly one jump per press, no jump in mid-air. → Task 4 test `ignores jump while airborne`; Task 6 test `ignores key repeat`.
3. **Space while `skip →` (or another link/button) has focus:** activates that control, never starts or jumps, and Space never scrolls the page. → Task 6 tests `space on focused skip shows end card` and `prevents page scroll`.
4. **Hackathon data slow or failing:** the run starts and finishes, without trophies and without a trophy count. → Task 6 test `runs without hackathon data`.
5. **Window resize / phone rotation mid-run:** the run keeps its time and year; only the drawing scale changes. → Task 7 e2e `resize keeps progress`.

---

### Task 1: Figure raster and run frames

**Files:**
- Create: `src/components/runner/figure.ts`
- Test: `src/components/runner/figure.test.ts`

**Interfaces:**
- Produces:
  - `type Pixel = 0 | 1 | 2` (0 empty, 1 ink, 2 accent)
  - `interface Mask { w: number; h: number; px: Uint8Array }` (row-major, `px[y * w + x]`)
  - `type RunFrame = 'stride' | 'swap' | 'tuck'`
  - `figureMask(scale: number, frame: RunFrame): Mask` (memoised)
  - `GROWTH: readonly { year: number; scale: number }[]` = `[{1999,1},{2005,1.5},{2012,2},{2017,2.5}]`

The source is the mark in `src/components/doc/DocumentLayout.tsx:76`: head ellipse `cx 11, cy 3, rx 2.5, ry 3` (ink); body = the relative path `m9 7 4 0 3 9-3 1-2-5-1 7 7 7-3 2-6-8-3 8-4-1 5-12 1-6z` (accent), whose absolute polygon is:
`(9,7) (13,7) (16,16) (13,17) (11,12) (10,19) (17,26) (14,28) (8,20) (5,28) (1,27) (6,15) (7,9)`.
Front foot = `(17,26),(14,28)`; back foot = `(5,28),(1,27)`. Frames replace only these four points:
- `stride`: unchanged.
- `swap`: front `(13,26),(10,28)`, back `(8,28),(4,27)` (legs closer, crossed phase).
- `tuck` (airborne): front `(14,23),(12,25)`, back `(7,25),(4,23)`.
These are starting values; adjust by eye in Task 6's owner review, keeping rows 0–15 untouched.

Rasterise at scale `s` onto a `ceil(20s) × ceil(28s)` grid by sampling pixel centres: point-in-polygon for the body, ellipse test for the head (head wins).

- [ ] **Step 1: Write the failing tests** — `figure.test.ts`:
  - `figureMask(1,'stride')` has `w 20, h 28`; pixel `(11,3)` is `1`; pixel `(11,9)` is `2`; pixel `(0,0)` is `0`.
  - `figureMask(2,'stride')` has `w 40, h 56`; `figureMask(2.5,'stride')` has `w 50, h 70`.
  - For every frame, rows `0..15` at scale 1 are identical to `stride`.
  - Accent pixel count of `swap` and `tuck` is within ±20% of `stride`.
  - `figureMask(1,'stride') === figureMask(1,'stride')` (memoised).
- [ ] **Step 2: Run** `npx vitest run src/components/runner/figure.test.ts` — expect FAIL (module not found).
- [ ] **Step 3: Implement** `figureMask` and `GROWTH` in `figure.ts`.
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `git add src/components/runner/figure.* && git commit -m "feat(runner): rasterise the site figure with run frames"`

---

### Task 2: Level script and timeline

**Files:**
- Create: `src/components/runner/script.ts`
- Test: `src/components/runner/script.test.ts`

**Interfaces:**
- Consumes: `GROWTH` (Task 1).
- Produces:
  - `type City = 'nanjing' | 'paris' | 'shanghai'`
  - `type ObstacleKind = 'step' | 'railing' | 'lantern' | 'gaokao' | 'textbook' | 'curve' | 'turn' | 'bug' | 'error' | 'lossSpike'`
  - `type CollectibleKind = 'knowledge'` (trophies come from Task 3)
  - `interface Spawn { t: number; kind: ObstacleKind | CollectibleKind }`
  - `TIMELINE` with the windows from Global Constraints; `RUN_END = 57`; `MIN_OBSTACLE_GAP = 0.9`
  - `yearAt(t: number): number` — integer year; linear within a city window, `2018` during tear 1, `2026` from 42 on.
  - `cityAt(t: number): City` — Nanjing until 21 (switch at the middle of the tear), Paris until 43, then Shanghai.
  - `scaleAt(t: number): number` — last `GROWTH.scale` whose `year ≤ yearAt(t)`.
  - `inTear(t: number): 0 | 1 | 2` (0 = not in a tear) and `tearProgress(t: number): number` (0..1 within the tear).
  - `SCRIPT: readonly Spawn[]` — authored, sorted by `t`.

Authoring rules for `SCRIPT` (values are the builder's within these): Nanjing obstacles from `step/railing/lantern` sized for the current growth step, exactly one `gaokao` whose `yearAt(t) === 2017`, ~10 `knowledge` collectibles; Paris obstacles `textbook/curve` before 2022, one `turn` at the first `t` with `yearAt(t) === 2022`, `bug/error` after; Shanghai at most 3 `lossSpike`, nothing else; no spawn in tear windows or at `t ≥ 54`.

- [ ] **Step 1: Write the failing tests** — `script.test.ts`:
  - `yearAt(0) === 1999`, `yearAt(19.99) === 2018`, `yearAt(21) === 2018`, `yearAt(22) === 2018`, `yearAt(41.99) === 2026`, `yearAt(50) === 2026`.
  - `cityAt(10) === 'nanjing'`, `cityAt(30) === 'paris'`, `cityAt(50) === 'shanghai'`.
  - `scaleAt` at the first `t` of years 2004/2005/2012/2017 → `1 / 1.5 / 2 / 2.5`; `scaleAt(40) === 2.5`.
  - exactly one `gaokao`, with `yearAt(t) === 2017`; exactly one `turn`, with `yearAt(t) === 2022`.
  - `SCRIPT` sorted; no spawn with `inTear(t) !== 0` or `t >= 54`.
  - only `knowledge` collectibles, all with `cityAt(t) === 'nanjing'`; Shanghai spawns ⊆ `lossSpike`, count ≤ 3.
  - consecutive obstacle spawns are ≥ `MIN_OBSTACLE_GAP` apart.
- [ ] **Step 2: Run** `npx vitest run src/components/runner/script.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `script.ts`.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(runner): scripted Nanjing → Paris → Shanghai timeline"`

---

### Task 3: Hackathon trophies

**Files:**
- Create: `src/components/runner/trophies.ts`
- Test: `src/components/runner/trophies.test.ts`

**Interfaces:**
- Consumes: `Hackathon` from `src/types/index.ts` (`date` is `"YYYY.MM"`, `result?: string`); `TIMELINE` (Task 2).
- Produces:
  - `isWin(h: Hackathon): boolean` — `!!h.result && !/finalist/i.test(h.result)` (same rule as `HackathonsView` / `content.go`).
  - `interface TrophySpawn { t: number; win: boolean }`
  - `placeTrophies(hs: readonly Hackathon[], from: number, to: number, minGap = 0.3): TrophySpawn[]` — sorted by `date`, evenly spread over `[from, to]`, never closer than `minGap`; if they can't fit, keep all and compress spacing to `(to - from) / n`.
  - `TROPHY_WINDOW = { from: <t where yearAt = 2022>, to: 41.5 }` exported for the shell.

- [ ] **Step 1: Write the failing tests:** `isWin({result:'Winner'})` true, `'Finalist'` false, `undefined`/`''` false, `'3rd place'` true; `placeTrophies` of 29 fixtures returns 29 items, sorted by date order, all `t` in `[from,to]`, gaps ≥ `min(0.3, (to-from)/29)`, `win` flags match `isWin`; empty input → `[]`.
- [ ] **Step 2: Run** `npx vitest run src/components/runner/trophies.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(runner): place real hackathon trophies in Paris"`

---

### Task 4: Simulation

**Files:**
- Create: `src/components/runner/sim.ts`
- Test: `src/components/runner/sim.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3 (`figureMask` dims via `scaleAt`, `SCRIPT`, `TIMELINE`, `RUN_END`, `TrophySpawn`).
- Produces:
  - Constants: `GRID_W = 640`, `GRID_H = 200`, `GROUND_Y = 170`, `FIGURE_X = 72`, `MAX_DT = 0.25`, `FIXED_DT = 1/120`, `STUMBLE_S = 0.6`, `INVULNERABLE_S = 1`.
  - `interface Entity { id: number; kind: ObstacleKind | CollectibleKind | 'trophy'; win?: boolean; x: number; y: number; w: number; h: number; taken: boolean }`
  - `interface RunnerState { t: number; started: boolean; done: boolean; y: number; vy: number; grounded: boolean; speed: number; stumbleUntil: number; invulnerableUntil: number; stumbles: number; aura: number; trophies: { won: number; total: number; shown: boolean }; frame: RunFrame; entities: Entity[]; nextSpawn: number; nextTrophy: number }`
  - `createState(trophies: TrophySpawn[] | null): RunnerState` (`null` → `trophies.shown = false`)
  - `step(s: RunnerState, dt: number, input: { jump: boolean }): RunnerState` — mutates and returns `s`.
  - `entitySize(kind, scale): { w: number; h: number }` (used by Task 5's sprite test).

Behaviour: not started → `t` frozen until `input.jump`; the first jump input starts the run and also jumps. Clamp `dt` to `MAX_DT`, advance in `FIXED_DT` sub-steps. Spawns enter at `x = GRID_W` when `t ≥ spawn.t` and move left by `speed`. Jump only when `grounded`. Collision with an obstacle while `t ≥ invulnerableUntil`: `stumbles++`, `stumbleUntil = t + STUMBLE_S`, `invulnerableUntil = t + INVULNERABLE_S`, `speed` halved until `stumbleUntil`; never `done`. Collectibles: `knowledge` → `aura = min(1, aura + 0.1)`; `trophy` → `trophies.won++` (total = placed count). `t ≥ 54`: speed eases to 0 (figure stops by the Oriental Pearl Tower); `done = t ≥ RUN_END`. Frame: `tuck` when airborne, else alternate `stride/swap` by distance.

- [ ] **Step 1: Write the failing tests** — `sim.test.ts` (helper `run(s, seconds, jumpAt?)` stepping at 1/60):
  - `does not advance before start`; `first jump starts the run`.
  - `finishes without input`: from start, 60 s of no input → `done`, `t ≤ RUN_END + MAX_DT`, `stumbles > 0`.
  - `fair jumps`: an autopilot that sets `jump` when the nearest obstacle's left edge is within `speed * 0.18` of the figure → `done` with `stumbles === 0`.
  - `stumble never ends the run`: force a collision → `stumbles === 1`, `done === false`, speed < base for `STUMBLE_S`, no second stumble within `INVULNERABLE_S`.
  - `ignores jump while airborne`: jump, then `jump: true` on the next 20 steps → `vy` follows gravity only (no reset).
  - `clamps a huge dt`: `step(s, 5, …)` advances `t` by ≤ `MAX_DT` and no obstacle is skipped (an obstacle overlapping the figure's x-range before and after is still collided with).
  - `collects`: passing a knowledge item at figure height raises `aura` by 0.1; a trophy raises `trophies.won`.
  - `createState(null)` → `trophies.shown === false`; with trophies → `shown === true`, `total === length`.
  - `stops in Shanghai`: at `t = 55.5`, `speed === 0` and figure grounded.
- [ ] **Step 2: Run** `npx vitest run src/components/runner/sim.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Pick jump velocity and gravity so the apex clears the tallest obstacle at the current scale with ≥ 6 px margin (the `fair jumps` test pins this).
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(runner): fixed-step simulation that stumbles, never dies"`

---

### Task 5: Pixel art

**Files:**
- Create: `src/components/runner/sprites.ts`
- Test: `src/components/runner/sprites.test.ts`

**Interfaces:**
- Consumes: `ObstacleKind`, `CollectibleKind`, `City` (Task 2); `entitySize` (Task 4).
- Produces: `interface PixelArt { rows: readonly string[] }` with chars `.` empty, `#` ink, `+` grey; exports `LANDMARKS: Record<City, PixelArt>`, `NOTE: PixelArt` (music note beside the Eiffel Tower), `CLOUD: PixelArt`, `OBSTACLES: Record<ObstacleKind, PixelArt>`, `KNOWLEDGE: readonly PixelArt[]` (book, abacus, ABC, π…), `TROPHY: { win: PixelArt; other: PixelArt }`.

Art brief (for Astra/Codex, or Claude if Codex is unavailable): single-colour line pixels, mostly outline, no fills larger than 3×3 except the gaokao paper stack; landmarks: Nanjing = Qinhuai river edge with Fuzimiao gate and eaves (≤ 220×110), Eiffel Tower (≤ 90×140), the Bund skyline with the Oriental Pearl Tower (≤ 260×140); win trophy solid ink, other trophy grey outline. No dinosaur, cactus or pterodactyl shapes.

- [ ] **Step 1: Write the failing tests:** every `PixelArt` has ≥ 1 row, equal row widths, only `.#+`; every `ObstacleKind` has an entry in `OBSTACLES`; each obstacle sprite's `w×h` equals `entitySize(kind, scale)` at the scale it is scripted for (so hitboxes match pixels); landmark bounds as in the brief.
- [ ] **Step 2: Run** `npx vitest run src/components/runner/sprites.test.ts` — expect FAIL.
- [ ] **Step 3: Author the sprites** per the brief.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(runner): pixel landmarks, obstacles and collectibles"`

---

### Task 6: Renderer, shell, end card

**Files:**
- Create: `src/components/runner/render.ts`, `src/components/runner/RunnerIntro.tsx`, `src/components/runner/EndCard.tsx`, `src/components/runner/runner.css`
- Test: `src/components/runner/render.test.ts`, `src/components/runner/RunnerIntro.test.tsx`
- Modify: `src/App.tsx` (route `/` → `RunnerIntro`, lazy like today)

**Interfaces:**
- Consumes: everything above; `fetchHackathons` (`src/lib/api/hackathons.ts`), `queryKeys.hackathons()`, `usePageMeta`, `DEFAULT_TITLE` (`src/lib/seo.ts`).
- Produces:
  - `type Layer = { kind: 'paper' } | { kind: 'cloud'; x: number; y: number } | { kind: 'landmark'; city: City; x: number; y: number } | { kind: 'note'; x: number; y: number } | { kind: 'tear'; progress: number; from: City; to: City } | { kind: 'ground'; offset: number } | { kind: 'entity'; entity: Entity } | { kind: 'figure'; scale: number; frame: RunFrame; y: number; blink: boolean; levelUp: boolean; aura: number }`
  - `layersFor(s: RunnerState): Layer[]` (pure, ordered back to front)
  - `drawLayers(ctx: CanvasRenderingContext2D, layers: Layer[]): void`
  - `drawStatic(ctx: CanvasRenderingContext2D): void` (three landmarks on one horizon + figure at 2.5×)
  - `<EndCard />` and `<RunnerIntro />` (default export)

Shell behaviour: canvas `GRID_W×GRID_H` scaled to the viewport by the largest whole factor that fits (fractional if < 1 on small phones) with CSS `image-rendering: pixelated`; in phone portrait, scale so the grid height is ~40% of the viewport height and crop horizontally, keeping `FIGURE_X` and the current landmark in view; `requestAnimationFrame` loop calling `step` with real elapsed time; `keydown` Space/ArrowUp → jump unless `e.repeat` or `e.target` is a link/button, `preventDefault` for Space; `pointerdown` on the canvas → jump. HUD (DOM, top-right): `<year> · <CITY>` and, when `trophies.shown && cityAt(t) !== 'nanjing'`, `🏆 <won>`; hint `press space / tap to run` (中: `按空格 / 点击 开始`) until started; `skip →` link (中 `跳过 →`) that shows `<EndCard />`; EN/中 toggle button. `done` → `<EndCard />`. `prefers-reduced-motion: reduce` → canvas with `drawStatic`, plus `<EndCard />` and skip, no loop. Hackathons via `useQuery`; trophies placed with `placeTrophies(data, TROPHY_WINDOW.from, TROPHY_WINDOW.to)` at the moment the run starts, `null` if not loaded. Canvas `aria-label`: "A pixel runner: Yongkang grows up in Nanjing, moves to Paris, then Shanghai." `getContext` may be null (jsdom): skip drawing, keep the loop. End card: horizontal rules + the exact copy from Global Constraints.

- [ ] **Step 1: Write the failing tests:**
  - `render.test.ts`: `layersFor` at `t=10` has a `landmark` for `nanjing` and no `note`; at `t=30` has `landmark` `paris` and a `note`; at `t=21` contains one `tear` with `progress` in (0,1); `figure` is last; at `t=50` landmark is `shanghai`; `figure.blink` true during a stumble; `figure.levelUp` true for 0.3 s after each `scaleAt` change (e.g. just after the first `t` of 2005) and false otherwise.
  - `RunnerIntro.test.tsx` (wrap in `QueryClientProvider`, mock `fetchHackathons`, stub `matchMedia`): shows the hint and `skip →`; pressing Space hides the hint (`starts on space`); `ignores key repeat` (a `repeat: true` keydown doesn't start); `space on focused skip shows end card` (focus the skip link, Space → end card text `ai research engineer, post-training, agents, music`, hint never removed by a jump); `prevents page scroll` (Space keydown on body is `defaultPrevented`); `reduced motion shows end card` immediately; `runs without hackathon data` (fetch rejects → start works, no `🏆` in HUD); EN/中 toggle switches `NANJING` ↔ `南京`; end card link `href="/files/soul"`.
- [ ] **Step 2: Run** `npx vitest run src/components/runner` — expect FAIL.
- [ ] **Step 3: Implement** `render.ts`, `EndCard.tsx`, `RunnerIntro.tsx`, `runner.css`; switch the `/` route in `App.tsx` to `RunnerIntro` (leave `/lab/intro` for Task 7).
- [ ] **Step 4: Run** `npx vitest run src/components/runner && npx tsc -b && npx eslint src/components/runner src/App.tsx` — expect PASS / no errors.
- [ ] **Step 5: Owner review (gate).** With `make dev` running, capture `localhost:5173` at t ≈ 5, 15, 21, 30, 38, 43, 50, 56 s and the end card (Playwright script in the scratchpad, not committed) and show the owner. Apply their changes to sprites, figure frames, sizes or colours before continuing.
- [ ] **Step 6: Commit** `git commit -m "feat(runner): canvas runner replaces the intro at /"`

---

### Task 7: Remove the comic intro, docs, e2e

**Files:**
- Delete: `src/components/intro/` (all files), `public/intro/shots/`
- Modify: `src/App.tsx` (remove `/lab/intro` route and `IntroLab` import), `../backend/pkg/service/seo.go:114` (drop the `/lab/intro` case → falls to 404), `../backend/pkg/service/seo_test.go:84` (expect `404`), `../README.md` (intro section/screenshot text), `../.claude/CLAUDE.md` ("Journey intro" bullet and overview sentence → the runner)
- Test: `e2e/runner.spec.ts`

**Interfaces:**
- Consumes: Task 6 (`RunnerIntro`, `.runner-hud`, `EndCard` text).

- [ ] **Step 1: Tag the old intro** (repo root): `git tag intro-comic-v1 main`.
- [ ] **Step 2: Write the failing e2e** `e2e/runner.spec.ts` using `page.clock.install()`:
  - `plays to the end card`: goto `/`, press Space, `page.clock.runFor(60_000)` → end card text visible, link `/files/soul`.
  - `skip shows the end card`: click `skip →` → end card visible.
  - `reduced motion`: `page.emulateMedia({ reducedMotion: 'reduce' })` → end card visible without input.
  - `resize keeps progress`: press Space, `runFor(30_000)`, `setViewportSize({ width: 390, height: 844 })`, HUD still shows a year ≥ 2021 and `PARIS`.
- [ ] **Step 3: Run** `npx playwright test e2e/runner.spec.ts` (dev server on :5173) — expect the reduced-motion/skip tests to pass and any failure to point at real gaps; fix in the runner, not the test.
- [ ] **Step 4: Delete the old intro** files and route, update `seo.go`/`seo_test.go`, README and CLAUDE.md.
- [ ] **Step 5: Full check:** `npm run lint && npx tsc -b && npx vitest run && npm run build` (frontend), then from repo root `gofmt -l backend api` (prints nothing), `go vet ./... && go test -race ./...`, and `npx playwright test` from `frontend/`. All green.
- [ ] **Step 6: Commit** `git commit -m "feat(intro): retire the comic intro for the pixel runner"`, push the branch (and the tag), wait for green CI on that exact commit, then ask the owner before fast-forwarding `main`.
