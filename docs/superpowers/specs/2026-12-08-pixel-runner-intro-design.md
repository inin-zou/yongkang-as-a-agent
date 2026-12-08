# Pixel runner intro: design

Date: 2026-12-08 · Status: ready for owner approval

Replaces the scroll-driven comic intro at `/` (`frontend/src/components/intro/IntroLab.tsx`) with a short playable pixel runner that tells the same life story, now ending in Shanghai.

## Intent

The current intro tells Nanjing → Paris and ends "2026 · Paris". Yongkang now lives and works in Shanghai (Research Engineer, Post-Training, MX AI Lab, since 2026-12), so the story's ending is wrong. Rather than add a shot to the comic, the owner wants a small pixel game in the genre of an endless runner (one-button jump, horizon line, running score) that tells the story Nanjing → Paris → Shanghai, starring the site's existing IP: the blue walking figure in the top-left of every page.

It is **a playable title sequence**, about 55 seconds, not a game to beat. Every visitor reaches the end.

## Goals

- One run tells the whole story: Nanjing (growing up) → Paris (economics → AI, hackathons) → Shanghai (just started), then the existing "now" end card.
- The protagonist is the existing blue figure, recognisably the same shape as the top-left mark, favicon and share card.
- Looks like the rest of the site: paper ground, black/grey line pixels, the figure as the only strong colour.
- Works with keyboard, mouse and touch; phone portrait and landscape.
- Anyone can leave at any moment (skip).

## Non-goals

- Not an endless mode, no high scores, no leaderboard, no game over.
- No new characters: no dinosaur, no cactus, no pterodactyl. The genre and its feel are borrowed, never the Chrome game's characters, art or monochrome-dino look.
- No full illustrated scenes like the current intro's WebP layers.
- No sound.

## Anti-goals (would be a failure even if it works)

- A reskin of the Chrome dino game.
- A visitor stuck in the game: no visible skip, or the site unreachable without playing.
- Story hidden behind skill: anyone who can't jump well must still see Shanghai.
- A janky or blurry figure (smoothed pixel scaling, dropped frames on phones).

## The experience (decided with the owner)

**Start.** `/` opens on a mostly empty paper canvas: horizon line, a few pixel clouds, Nanjing's landmark silhouette far back, and the figure at its smallest (the size of the top-left mark). Hint: `press space / tap to run`. Nothing moves until the first input. `skip →` is visible top-right the whole time and goes straight to the end card.

**Controls.** One action: jump. Space / ArrowUp / click / tap.

**Score is the year.** Top-right counter shows the year and the city, e.g. `2016 · NANJING`, counting up as the figure runs.

**Hitting an obstacle never ends the run.** The figure stumbles: a short knock-back/blink and a brief slowdown, then keeps running. No restart.

**Three cities, each with one fixed landmark.** The landmark is a single-colour pixel line silhouette that stays put in the background for the whole city (it does not scroll). Clouds drift slowly in the background layer. The foreground (horizon, ground specks, obstacles, collectibles) scrolls right-to-left. Background is mostly empty paper, like the reference runner's clouds-and-horizon minimalism.

| City | Duration | Year counter | Landmark (fixed) | Obstacles | Collectibles |
|---|---|---|---|---|---|
| Nanjing | ~20 s | 1999 → 2018 (leaves for France in 2018) | Jiangnan water town: Qinhuai river / Fuzimiao gate and eaves | steps, railings, lanterns; the big one is the **2017 gaokao** paper stack, then a short calm stretch to 2018 | knowledge icons (book, abacus, ABC, π…) — each one makes an aura around the figure brighter |
| Paris | ~20 s | 2018 → 2026 | Eiffel Tower, with a small music note beside it (decoration only, the inhibitor nod) | first half economics (textbooks, curves); at the turn a jump where a textbook becomes the Transformer paper; second half bugs / errors | 6–8 hackathon trophies, written into the script (some gold = wins, some grey = took part); no count shown |
| Shanghai | ~10 s | stays at 2026 | the Bund with the Oriental Pearl Tower | few or none | none ("just started") |

**Growing up in Nanjing.** The figure grows in steps, not continuously: 1× (1999), 1.5× (2005), 2× (2012), final size from 2017 (2.5× or 3×; builder picks what reads best), with a small "level-up" blink at each step. It keeps the final size in Paris and Shanghai. Obstacles in Nanjing scale with it so every jump stays fair.

**City changes.** Between cities (~2 s each) the background tears into horizontal bands and re-forms as the next city's landmark — the pixel-stretch motif from the current intro (04 Cross). The foreground keeps running; the figure never stops.

**Aura carries over.** The aura earned in Nanjing stays on the figure. Trophies are only things to grab; the HUD never shows a trophy count.

**Ending.** In Shanghai the counter stops at `2026 · SHANGHAI`. The figure runs up to the Oriental Pearl Tower and stops. The scene then collapses into the existing "08 Now" end card: rules, `yongkang zou`, `ai research engineer, post-training, agents, music` (owner's wording, replaces `ai engineer. agents, voice, and music.`), `explore my work →` (link to `/files/soul`).

**Total length:** ~55 s (20 + 2 + 20 + 2 + 10 + ~3 s ending).

## The figure

Source of truth: the SVG in `frontend/src/components/doc/DocumentLayout.tsx:76` (same shape as `public/favicon.svg` and the share card): black ellipse head + angular blue body path, 20×28 viewBox, body colour `--soul-accent` (`#244CB3`).

- Rasterise that path on the 20×28 grid; scale by whole or half steps with smoothing off (`imageSmoothingEnabled = false`), so it reads as pixel art and stays the same silhouette.
- Run cycle: 2–3 frames made by moving only the leg vertices of the same path (legs swapped; legs together for jump/land). Head and torso unchanged. No newly drawn character.

## Approaches considered

1. **Canvas 2D runner, hand-written (chosen).** One React component with a `<canvas>`, fixed-step game loop, pixel sprites, scripted level. Small, no new dependency, stable 60 fps, simple collision; can reuse `pixelStretch.ts` and the 08 end card. Cost: we write jump physics, collision and stumble ourselves (small for this genre).
2. SVG + GSAP (current intro's stack). Crisp vectors, familiar tooling, but loses the pixel feel and gets janky with many moving DOM nodes on phones. Rejected: works against "pixel game".
3. Game engine (Phaser etc.). Physics and sprites for free, but ~1 MB for a 55 s title sequence and its renderer doesn't connect to `pixelStretch` or the end card. Rejected.

## Decided by the owner

- Pixel runner replaces the comic intro at `/`; it tells the story Nanjing → Paris → Shanghai.
- Canvas 2D, hand-written.
- Protagonist: a purpose-drawn pixel figure for the game (owner's change after review, 2026-12-08), keeping the mark's identity: black round head, cobalt blue angular body, similar proportions; hand-drawn run cycle, jump and stumble poses; a separate drawing per growth step (baby → adult); faces right; the final standing pose at the Oriental Pearl Tower echoes the site mark. The site mark itself (top-left, favicon, share card) is unchanged.
- Stumble, never die. No endless mode. Ends at the Oriental Pearl Tower, then the existing 08 end card.
- Per city: fixed landmark silhouette (Jiangnan water town / Eiffel Tower / Bund + Oriental Pearl), background otherwise mostly transparent paper with clouds.
- Figure grows up during Nanjing, then fixed size.
- Collectibles: Nanjing knowledge icons / aura; Paris a few hard-coded hackathon trophies, no count shown; Shanghai nothing.
- A small decorative music note beside the Eiffel Tower.
- End card subtitle: `ai research engineer, post-training, agents, music`.
- Gaokao in 2017; left for France in 2018 (the Nanjing → Paris tear happens at 2018).
- 2018.08–2021.07 were in Toulouse, then Paris; the game deliberately shows the whole France stretch as Paris (one landmark, label `PARIS`). Don't add Toulouse.
- Durations: Nanjing ~20 s, Paris ~20 s, Shanghai ~10 s. Shanghai shows no day counter.

## Calls made in this design (owner can overrule)

- **Level is a fixed script, not random.** A table keyed by time/year places every obstacle, collectible, growth step and transition, so everyone sees the same story and timings are testable.
- **Waits for the first input** before running (hint on screen). No autoplay of the run.
- **Economics → AI turn at 2022** in the Paris timeline (MSc CS / Paris-Saclay 2022–2023).
- **Trophies are hard-coded** (owner's call): 6–8 placed in the script in Paris after 2022, a mix of gold (wins) and grey (took part). No fetch, no count in the HUD.
- **Labels in English with the existing EN/中 toggle** (`NANJING / 南京` etc.), as the current intro does.
- **Reduced motion** (`prefers-reduced-motion: reduce`): no run. Show a static frame with the three landmark silhouettes on one horizon and the figure, plus the end card and skip — mirrors today's `StaticIntro`.
- **Phone**: tap to jump; portrait crops around the figure with the landmark kept in view; game area keeps a fixed logical resolution (e.g. 480×160 or similar pixel grid) scaled up by whole steps where possible.
- **No sound.**
- **Old intro**: removed from `/` and `/lab/intro`; the comic intro stays recoverable from git history (tag the last commit that has it, e.g. `intro-comic-v1`). Its WebP layers in `public/intro/shots/` are deleted once nothing references them.
- **SEO unchanged**: `/` keeps its canonical to `/files/soul` and the server-rendered body; the server's `/` page resolution and the `usePageMeta` call carry over to the new component.

## Constraints

- React 19 + Vite; no new runtime dependency for the game.
- Respect the site palette: paper `#FAF9F6`, ink, grey lines, accent `#244CB3` for the figure (and its aura). Landmarks, obstacles, icons, clouds are single-colour line pixels.
- Art (landmarks, obstacles, icons, trophies, clouds) is new pixel art, generated by Astra (Codex) and checked by Claude, per the project's usual split. The owner owns the look and approves the sprites before they ship.
- Keep the whole asset set small (target well under 300 KB).
- `skip →` always reachable by keyboard (focusable link) and pointer; the canvas has an accessible label describing the story.
- CI must stay green (eslint, tsc, vitest, build). Main is updated by branch → green CI → fast-forward.

## Left to the builder

- Exact pixel grid, sprite sizes, jump arc, speeds and obstacle spacing, as long as the city durations and "every jump is fair" hold.
- Which aura look (glow ring, sparkle pixels) and how the stumble looks.
- How the tear transition is implemented (reuse `pixelStretch.ts` on a snapshot of the canvas, or a simpler canvas-only band shift), as long as it reads as the same motif.
- Code structure: e.g. pure simulation module (state, step, collisions, script) unit-tested with vitest, separate renderer and React shell; Playwright smoke test that the run reaches the end card and that skip works.
- Which current intro modules to delete vs. keep (`palette.ts` paper colours, 08 end-card bits are likely kept).
