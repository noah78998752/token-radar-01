# Token Radar — build notes

Entry for make.fun bounty **token-radar-01** (“Build the best token launch radar”):
$1,325 total, 1st $1,000, 10 places, deadline **2026-12-14 18:00 Beijing**
(2026-12-14 10:00 UTC). No entry fee. **Not submitted.**

## What was built

- `main.ts` — Node 22, standard library only. Reads the sealed snapshot,
  writes `board.json` + `data.js`, copies `dashboard/` and `screenshots/`,
  writes `dossier.json` with the kit's `buildDossier`.
- `lib/model.ts` — the value model, `radar-2` (see below).
- `vendor/makefun-board.ts` — copied byte-for-byte from the kit
  (sha256 `9ca51b6e…dc326e`); do not edit.
- `dashboard/` — static page, no network: `index.html`, `app.css`, `app.js`
  (25,455 bytes total, under the 65,536-byte dossier text cap). Board,
  per-protocol detail view, filters (search, category, chain, watchlist-only,
  growing-only, sort), live-token view, model explainer + sandbox.
- `screenshots/` — `1-board.png`, `2-detail.png`, `3-filtered.png`,
  all 1440×900, 164–212 KB each (cap 512 KiB). Taken with headless
  Chromium (Playwright) from the built dashboard, file://, no server.
- `LICENSE` — MIT, with an `SPDX-License-Identifier: MIT` line.
- `README.md` — make.fun badges. Owner/repo in the badges is
  `noah78998752/token-radar-01` — **confirm the real repo name at
  submission time and fix the badges if it differs.**

## Data source and snapshot

- The sealed snapshot is the kit's `input/snapshot.json` (NOT shipped in
  this repo — the grader mounts it at `/input/snapshot.json`):
  `DefiLlama https://api.llama.fi/protocols, fetched 2026-11-14T01:18:33.201Z`,
  `as_of` 2026-11-14, floor $50,000,000.
  sha256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`.
- 758 protocols at or above $5M TVL; 40 on the watchlist; 342 record no
  token; **198 rankable** under the watchlist's own exclusion rule.
- Local build run: 2026-11-29 ~19:41 Beijing, Node v24.22.1
  (grader uses Node 22; the code uses only the standard library).
- One data quirk found: protocol `autofinance` carries `mcap_usd: -1`
  (a DefiLlama sentinel, not a real market cap). The calibration excludes
  any `mcap_usd <= 0`, so it does not move the median.

## How ranking was computed (model radar-2)

```
implied = TVL × base multiple × growth × maturity × breadth
```

- **Base multiple 0.246** — calibrated from the snapshot itself: the median
  market-cap-to-TVL ratio of the live-token protocols in the same file
  (119 protocols, CEX excluded, `mcap_usd > 0`). Not a hand-typed number;
  a different snapshot would calibrate a different multiple.
- **Growth** — 7-day TVL change, clamped to −50% … +150%, weight 0.6.
- **Maturity** — 0.55 at launch, rising to 1.00 after 3 years with no token
  (unknown listing date counts as 365 days).
- **Breadth** — +5% per chain beyond the first, up to 6 extra chains.
- Board: all 198 rankable pre-token protocols (40 watchlist + 158 early),
  ranked by implied value, $671,936,482 (Steakhouse Financial) down to
  $648,086. Rankable = records no token AND not a wrapped/staked/bridged
  product of a token that trades (excluded categories Bridge, Canonical
  Bridge, Liquid Staking, Liquid Restaking, Restaked BTC, CEX; no versioned
  names; no whole word wrapped/staked/staking; no exchange-prefixed names).
  Live-token protocols never enter the ranked board.
- Farm plan: 7 steps per row, derived from the protocol's own category,
  chains, TVL and age, each with a cost and a time. No step promises a
  token; the dashboard and the model both say a launch is never guaranteed
  and “records no token” is DefiLlama's record, not proof.

## Verification (all local, 2026-11-29)

- `main.ts` runs clean; two runs produce byte-identical `out/` (determinism).
- `board.json`: 198 rows (≥100), watchlist 40/40 covered, ranks exactly
  1–198, implied value non-increasing with rank, all 198 values distinct,
  every slug in the snapshot, every row 7 farm steps of 128–209 chars
  (gate: 3–12 steps, 20–600 chars). File 341,918 bytes (cap 8 MiB).
- Dashboard: 3 files, no `http://`/`https://` anywhere (grep), renders
  offline — headless-Chromium load made **zero non-file requests** and
  zero JS errors. Board renders 198 rows; detail view works for a top and
  a mid-board protocol (7 steps each); live view 24 rows; model sandbox
  re-ranks live (top implied $671.9M → $1.37B at base multiple 0.50);
  category filter works (Dexs: 21 of 198).
- `dossier.json`: 803,309 bytes (cap 1.5 MiB), byte-identical to a fresh
  `buildDossier` rebuild from `out/`. Text 25,720 bytes (cap 65,536).
- Screenshots: 1440×900 PNGs, each under the 512 KiB cap, long side
  ≤1440, short side ≥800. Visually checked: board, detail (factor
  breakdown + 7 farm steps + live comparables), filtered (watchlist-only,
  “40 of 198 protocols shown”).

## Redesign (29 Nov evening) — presentation only

Noah's feedback: the dark-navy/teal dashboard looked like a generic AI SaaS
table, no character. Redone as a **printed broadsheet / field manual**:
cream paper (#f7f2e7), ink black, signal red (#c1272d) plus one deep green
(#1d5c3f), big serif display type (system serif stacks only — the page still
fetches nothing), a radar-sweep / concentric-ring figure in the masthead,
oversized rank numerals (01, 02, 03…), TVL and implied value drawn as ink
bars under the numbers, and a "TOP 10 — THE HOT LIST" hero strip with the
top 3 as large cards. Masthead now reads **"THE PRE-TOKEN 198"** with the
headline "Who is worth farming next?" — not "Token Radar · Sealed Snapshot".
The detail view is now a dossier card ("DOSSIER · FILE No. 001", red stamp,
factor ledger, red-numbered farm steps).

- Changed: `dashboard/index.html`, `dashboard/app.css`, `dashboard/app.js`
  only. Dashboard total 33,518 bytes (cap 65,536).
- **Unchanged: `main.ts`, `lib/model.ts`, `out/board.json` (md5
  `09fbf49827bb06eaf21e36a2c028c155`, still 198 rows, top Steakhouse
  Financial $671,936,482) and `out/data.js` (md5 `ef560988a8a1b7af89e2559da21824a2`).
  No re-ranking, no number changed.**
- `out/dossier.json` regenerated with the same vendored `buildDossier` and
  the same caps main.ts uses: 616,716 bytes (cap 1.5 MiB), text 33,673 bytes
  (cap 65,536); two rebuilds byte-identical. Note: `main.ts` itself was not
  re-run end to end because the sealed snapshot file (`input/snapshot.json`)
  is no longer on this machine (it lived in the kit's ephemeral /tmp from
  the first build); the rebuild above replays main.ts's final step exactly
  with identical board/data inputs, so `out/` is what main.ts would write.
- Screenshots retaken at 1440×900 with headless Chromium from `file://`,
  scrolled to each view (the masthead + hot list now fill the first screen,
  so the first attempt's three shots were all of the page top and were
  discarded): `1-board.png` (board table, ink bars), `2-detail.png`
  (dossier card, Steakhouse Financial), `3-filtered.png` (watchlist-only,
  "40 of 198"). Each 143–147 KB (cap 512 KiB). All three visually read
  back: legible, nothing clipped or overlapping.
- Re-verified after the redesign: zero non-file requests, zero JS errors;
  board 198 rows; watchlist filter 40/198; TVL sort reorders correctly
  (Sentora $2.76B first — it is not watchlist, so on the filtered board
  Steakhouse correctly stays first); detail view works (stamp + 7 steps);
  live view 24 rows; model sandbox still re-ranks.

## Redesign v3 (29 Nov night) — presentation only

Noah's feedback on v2 (cream broadsheet): still too ordinary, no memorable
hook. Redone as a **literal radar scope**: near-black green scope background
(#04120a), phosphor green (#39ff6a / #7dff9e) and amber (#ffb000) only — no
blue/teal, no cream. Monospace throughout (system stacks only, still zero
network). The hero is a real circular sonar scope: concentric range rings
labelled with the implied value each ring stands for, crosshairs, a rotating
sweep beam, and all **198 protocols plotted as blips on the scope** — angle =
category sector (33 categories, bearing listed per category), radius =
implied value (log scale), blip size = TVL (log scale), amber ring =
watchlist; top 40 plotted bright with glow, the other 158 as faint dots.
Hovering a blip shows its contact line in the readout; clicking a blip opens
its contact file. Beside the scope: a "STRONGEST CONTACT" card (Steakhouse
Financial, $671.9M) and a bearing legend. Under the scope: a "CONTACTS —
TOP 10" sonar log ("CONTACT 01 — STEAKHOUSE FINANCIAL — BRG 295° — RNG
$671.9M — TVL $2.75B"). The full board below is a phosphor terminal table
with the same filters/sort/detail/live/model views.

- Changed: `dashboard/index.html`, `dashboard/app.css`, `dashboard/app.js`
  only. Dashboard total 40,544 bytes (cap 65,536).
- **Unchanged: `main.ts`, `lib/model.ts`, `out/board.json` (md5
  `09fbf49827bb06eaf21e36a2c028c155`, still 198 rows, top Steakhouse
  Financial $671,936,482) and `out/data.js` (md5 `ef560988a8a1b7af89e2559da21824a2`).
  No re-ranking, no number changed.**
- Bugs found and fixed while re-shooting: (1) the v3 first pass forgot
  `class="top-contact"` on the strongest-contact div, so none of its card
  CSS applied and "$671.9M" ran into its caption — fixed, card now has its
  amber border and the value on its own line; (2) the outer ring label read
  $1.25B because the label scale ran past the max implied value — clamped,
  outer ring now reads $671.9M; (3) the detail screenshot showed the page
  top instead of the contact file — `showDetail` now scrolls the detail
  into view (a real UX fix, not just for the screenshot); (4) the header
  was tall enough to cut the scope circle off at the 900px viewport —
  header and scope shrunk so the whole circle fits in the first screen.
- `out/dossier.json` regenerated with the same vendored `buildDossier` and
  the same caps main.ts uses: 998,748 bytes (cap 1.5 MiB); two rebuilds
  byte-identical (md5 `bae42b7e980cbc7ccd84e1c471241062`). Note: `main.ts`
  itself was not re-run end to end because the sealed snapshot file
  (`input/snapshot.json`) is no longer on this machine (it lived in the
  kit's ephemeral /tmp from the first build); the rebuild above replays
  main.ts's final step exactly with identical board/data inputs, so `out/`
  is what main.ts would write — a full re-run before submitting is still
  the right final check.
- Screenshots retaken at 1440×900 with headless Chromium from `file://`:
  `1-board.png` (scope hero + strongest contact, 407 KB), `2-detail.png`
  (Steakhouse contact file, factor table + 7 steps, 145 KB),
  `3-filtered.png` (watchlist-only, "40 of 198", 165 KB). Each under the
  512 KiB cap. All three visually read back: scope is the dominant element
  on shot 1, text legible, nothing clipped or overlapping. Thumbnail test:
  1-board shrunk to 300px wide still reads instantly as a green scope
  circle under a "TOKEN RADAR" headline.
- Re-verified after the redesign: zero non-file requests, zero JS errors;
  scope plots 198 blips (40 bright); board 198 rows; watchlist filter
  40/198; TVL sort reorders correctly; clicking a scope blip opens the
  contact file (Steakhouse, 7 steps); live view 24 rows; model sandbox
  still re-ranks (top implied $671.9M → $1.37B at base multiple 0.50).

## Redesign v4 (29 Nov night) — presentation only

Noah's verdict on v3 (phosphor-green radar scope): too ugly. The scope was
thrown away entirely; v4 is a new concept, elegant this time: a **midnight
star chart / celestial atlas**. Deep midnight blue (`#0b1026`), warm gold
(`#d4a017` / `#e8c15a`), ivory. Serif display type, generous whitespace.

- Hero is a star chart, not a scope: the 198 protocols are stars on a dark
  sky, laid out as constellations by category using a slice-and-dice
  treemap (each category's region sized by its star count, so the sky fills
  evenly). Star size/glow = implied value (log scale); gold stars are
  watchlist, ivory are off-watchlist; thin gold lines join each
  constellation's three brightest stars; the twelve largest constellations
  are labelled, each label sized to its own region so it never overflows.
  Star positions are fixed by a deterministic hash of the slug, so the sky
  is stable across renders. Beside the chart: a "Brightest Star" card
  (Steakhouse Financial, $671.9M) and a reading legend. Under it: a
  "Brightest Stars" top-10 list, then the full 198-row catalogue as a clean
  star-catalogue table (ivory on midnight, gold for implied value), with the
  same filters/sort/detail/live/model views.
- Changed: `dashboard/index.html`, `dashboard/app.css`, `dashboard/app.js`
  only. Dashboard total 41,773 bytes (cap 65,536).
- **Unchanged: `main.ts`, `lib/model.ts`, `out/board.json` (md5
  `09fbf49827bb06eaf21e36a2c028c155`, still 198 rows, top Steakhouse
  Financial $671,936,482) and `out/data.js` (md5
  `ef560988a8a1b7af89e2559da21824a2`). No re-ranking, no number changed.**
- Fixes found while re-shooting: (1) the first grid layout left the lower
  half of the sky empty and let long constellation labels run into each
  other — replaced by the treemap and region-sized labels; (2) labels were
  painted under the stars, so a star could sit on a label — labels now
  paint last, on top.
- `out/dossier.json` regenerated with the same vendored `buildDossier` and
  the same caps main.ts uses: 803,415 bytes (cap 1.5 MiB), text 42,040 bytes
  (cap 65,536); the written file is byte-identical to a fresh rebuild (md5
  `1edb565d7de5a401270d1a280b893dbc`). Note: `main.ts` itself was not re-run
  end to end because the sealed snapshot file (`input/snapshot.json`) is no
  longer on this machine (it lived in the kit's ephemeral /tmp from the
  first build); the rebuild above replays main.ts's final step exactly with
  identical board/data inputs, so `out/` is what main.ts would write — a
  full re-run before submitting is still the right final check.
- Screenshots retaken at 1440×900 with headless Chromium (Playwright) from
  `file://`: `1-board.png` (chart hero + brightest star, 265 KB),
  `2-detail.png` (Steakhouse chart entry, factor table + 7 steps, 139 KB),
  `3-filtered.png` (watchlist-only, "40 of 198", 154 KB). Each under the
  512 KiB cap. All three visually read back: the chart is the dominant
  element on shot 1, labels legible with no overlaps, nothing clipped.
  Thumbnail test: 1-board shrunk to 300px wide still reads instantly as a
  dark star chart with gold stars under "The Pre-Token Atlas".
- Re-verified after the redesign: zero non-file requests, zero JS errors;
  chart plots 198 stars; board 198 rows; watchlist filter 40/198; detail
  opens with 7 steps; live view 24 rows; model view renders.

## Polish v5 (29 Nov night) — presentation only, same star-chart concept

Noah's feedback on v4: fine at a glance, rough up close. Detail work only;
`main.ts`, `lib/model.ts`, `out/board.json` (md5
`09fbf49827bb06eaf21e36a2c028c155`, 198 rows, top Steakhouse Financial
$671,936,482) and `out/data.js` are untouched — no re-ranking, no number
changed.

- **Chart labels** (`dashboard/app.js`, `#chartLabels`): all twelve
  constellation labels are now one size (11px, 1.6 tracking, brighter gold
  `#d8b45e`) with a dark halo (`paint-order: stroke` in `app.css`) so they
  stay legible over lines and faint stars. Placement tries four baselines
  and three horizontal shifts per label and draws a label whole or not at
  all — never cut mid-word, never on one of the 40 bright stars, never on
  another label. This fixed the v4 defects: "LENDING" had a star sitting on
  its L, "CHAIN" sat on a star, and a first polish pass had cut "BASIS
  TRADING" / "DERIVATIVES" / "YIELD AGGREGATOR" mid-word (a too-strict
  per-region width cap) and then dropped seven labels outright (too-strict
  star-avoidance over all 198 stars). Final state: all twelve labels
  present and whole.
- **Brightest Star card**: hierarchy is now value → label → meta. The big
  `$671.9M` is followed by a single-line small-caps `IMPLIED VALUE` (the
  old long label wrapped to an orphan "WORTH"); the explanatory sentence
  already lives in the header lede, so nothing was lost.
- **Detail factor table**: the "What it means" column is left-aligned
  again (it had been right-aligned with the figures, which made long
  sentences ragged); cell padding widened from 9px 4px to 10px 14px so the
  Figure and What-it-means headers no longer run together.
- **Catalogue table**: headers are `white-space: nowrap` ("IMPLIED VALUE"
  no longer wraps to two lines), row padding 11px → 12px, value bars
  4px → 5px with a slightly stronger track; numbers already right-aligned
  with tabular figures.
- **Controls**: checkboxes now use the gold `accent-color` instead of the
  default browser style; all inputs/buttons/selects get a gold
  `:focus-visible` outline; header top padding 44px → 52px so the dateline
  is never clipped at a 1440×900 viewport.
- **Spacing**: section headings unified at 30px; brightest-stars section
  and controls margins evened out (32px / 24px / 28px).
- **Verification** (headless Chromium, `file://` from `out/dashboard/`,
  2026-11-29 ~22:40 Beijing): zero non-file requests, zero JS errors;
  198 stars, 198 board rows, watchlist filter 40/198, detail opens with
  7 steps, live view 24 rows, TVL sort correct (Sentora Curator first),
  model sandbox re-ranks live ($671.9M → $1.37B at base multiple 0.50).
  Screenshots retaken at 1440×900 and read back at full size and at a
  300px thumbnail (still reads instantly as a dark star chart with gold
  stars): `1-board.png` 268,833 bytes, `2-detail.png` 143,424 bytes,
  `3-filtered.png` 147,658 bytes, all under the 512 KiB cap.
  `out/dossier.json` rebuilt with the vendored `buildDossier`: 792,249
  bytes (cap 1.5 MiB), md5 `42f60f2120c22c67ddaf87df83a215b0`, two rebuilds
  byte-identical; dashboard text 43,881 bytes (cap 65,536).
- Carried caveat: the sealed snapshot (`input/snapshot.json`) is no longer
  on this machine, so `main.ts` cannot be re-run end-to-end here; the
  dossier rebuild replays its final step with byte-identical inputs — a
  full re-run before submitting is still the right final check.

## What is still missing for submission (needs Noah)

1. **A public GitHub repo in his name**, created after the competition
   opened (2026-11-14). This folder is the repo content; it has not been
   pushed anywhere. (The repo must also carry `.makefun/owner.json` naming
   his wallet, or be submitted from a GitHub-signed-in account that owns it.)
2. **A Solana wallet** (for sign-in, entry signature, and the USDC payout).
3. **Non-US-tax-resident confirmation** (claim clearance; US persons file a W-9).
4. **Transcript bundle** — the kit CLI (`node cli/makefun.mjs bundle`)
   must bundle the agent sessions that built this entry; that step runs at
   submission time from the kit, not now.
5. Re-run `main.ts` after any repo change and confirm the gate again
   before submitting (the kit CLI's `check` does this).

## Uncertainties

- Judging is pairwise by an AI judge against ~40,000 entries; a valid,
  well-built board is necessary but no guarantee of a paid place. The
  starter entry is the judge's “plain” anchor — this entry differs from it
  in the model (calibrated multiple, breadth factor, full-rule rankability),
  the board (198 rows, all rankable, vs the starter's 200 with bridges /
  liquid-staking early rows), the farm plans (7 steps, second-chain /
  second-action step), and the dashboard (live calibration view, model
  sandbox, factor breakdown in every detail view).
- The README badge owner/repo (`noah78998752/token-radar-01`) is a
  placeholder until the real repo exists.
- The kit used is the dev-phase kit downloaded 2026-11-29; if make.fun
  publishes a final kit, re-check `competition.yaml` / `RULES.txt` for
  changes before submitting.
