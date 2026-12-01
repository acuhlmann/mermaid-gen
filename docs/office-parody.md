# The Office Update™ — office-parody ambience layer

> Design + roadmap for making archislop feel like working inside a parody corporate-IT office:
> emails, instant messages, walk-bys, coffee breaks, and working-group meetings, delivered by a
> cast of fictional colleagues who mix meaningless smalltalk with occasionally-useful input about
> the user's actual diagram.

## 1. Vision & tone

archislop already ships an enterprise-parody **cast** (seven named Silicon Valley advisors in
`VARIANT_PERSONAS`, plus dual-home Barker as CEO) — but a cast without a workplace. The office
layer builds the workplace around the user: the diagram is the thing the office keeps interrupting
you about. Comedy rules:

- **Comedy from specificity.** The best moments reference the user's actual node labels ("the
  fridge email" is funny; "the fridge email about _Bake → Slice_" is funnier).
- **Chaos with accidental competence.** Roughly 1 in 3 moments says something genuinely useful
  about the diagram (advisor-style "voice, not topic" rule); the rest is pure office noise. The
  useful ones are what make the parody land.
- **Bite is a per-character dial, capped by target and never by presence.** Colleagues may be
  sarcastic, contemptuous and self-interested — the contempt lands on the work, the process, each
  other, or the speaker's own territory, and never on the user's worth. A cast uniformly denied bite
  is one voice wearing seven names; the named seats are already tuned sharp, so a blanket cap flattened
  exactly the invented characters that needed the room.
- **Never blocking, always dismissible.** Every surface has an ✕, an escape hatch, and a hard cap.
  "Focus Time" mutes the whole office. This one is a mechanical invariant, not a comedy rule.
- **Degrade in-fiction.** Offline / LLM-less sessions still get canned office noise; a failed
  meeting becomes a cancellation email ("Rescheduled to: never."), not an error toast.

## 2. Systems map

The office layer is a **fourth character system**, orthogonal to the existing three:

| System                            | Cast                                | Delivery                                |
| --------------------------------- | ----------------------------------- | --------------------------------------- |
| A. Stakeholders (advisor)         | 7 personas (`VARIANT_PERSONAS`)     | Proactive speech bubble, radial actions |
| B. External agents (MCP)          | Real Cursor/Claude/VS Code guests   | session-events SSE, presence, proposals |
| C. Run gamification               | XP/levels/achievements              | StreakHud, XP bar                       |
| **D. Office ambience (this doc)** | **7 colleagues + the stakeholders** | **OfficeLayer chrome, `/api/office/*`** |

Key boundary: **colleagues never appear in the radial action menu** — they live purely in the
ambience layer. Stakeholders participate in office life (send emails, take meeting seats) by
reference. Office XP flows into System C through the same reducer/emission pipeline; meeting
minutes flow into the Thinking pane through System B's attributed-note rendering path.

## 3. Character roster

The cast is split into **three tiers** (`apps/web/src/utils/castTiers.js` — `CAST_TIERS` /
`tierOf`). The tier is a tag, not a data move: `barker` lives in both `VARIANT_PERSONAS` (his
advisor seat) and `SENIOR_STAKEHOLDERS` (his tier), and `ciso` in `OFFICE_COLLEAGUES`.

| Tier       | Who                                                                   | How they reach you                                                                                                                                                                                   |
| ---------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **team**   | gilfoyle, dinesh, erlich, russ, jared, richard (+ `barker` dual-home) | Proactive roundtable (`ADVISOR_ORDER`) + agent actions. Full-weight peers; Barker at **throttled** pick weight (`ADVISOR_PICK_WEIGHTS.barker` = 0.5) — ≈8% of a long rotation against ≈15% per peer. |
| **senior** | barker (Jack), ciso (Sasha), belson (Gavin), cfo (Diane)              | Steering meetings + ≤1 high-stakes email/session. Never ambient walk-bys/IMs. Belson scarcer than Barker — never roundtable; Jack reports to him.                                                    |
| **office** | intern, scrumMaster, helpdesk, facilities, hr, greybeard              | Emails, IMs, walk-bys, coffee, battles. The floor around you.                                                                                                                                        |

Boundary rules worth keeping: senior stakeholders are excluded from
`OFFICE_{WALKBY,EMAIL,IM}_LLM_CAST` and from the canned day-to-day banks — their one ambient
outlet is `SENIOR_EMAIL_TEMPLATES`. They **may still be overheard** in coffee/battle set pieces
(Sasha's DNS postmortem, the Friday-deploy war): overhearing leadership argue is not the same as
leadership pinging your desk.

### Senior stakeholders

| id       | Name         | Title                                | Emoji | Bit                                                                                                                                                                                                                                                          |
| -------- | ------------ | ------------------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `barker` | Jack Barker  | CEO — Success Theater                | 🧘    | **Named Silicon Valley replication** — inherited the ex-`exec` seat (6th when he joined; 7th in today's `ADVISOR_ORDER` after Dinesh's new seat); dual-home team+senior; throttled roundtable (see note)                                                     |
| `ciso`   | Sasha        | CISO — The Department of No          | 🔐    | Everything is an attack surface; runs the phishing sims                                                                                                                                                                                                      |
| `belson` | Gavin Belson | CTO — Makes the World a Better Place | 🌐    | **Named Silicon Valley replication** (Session 8; ex-Marcus/`cto`) — messianic vision with a two-gear register (measured manifesto **or** cold fury / clipped swears when thinking is undersized); scarcer than Barker; Jack reports to him; never roundtable |
| `cfo`    | Diane        | CFO — The Budget Is a No             | 🧮    | Every box is a cost center; asks what the diagram costs per month                                                                                                                                                                                            |

> **The Barker experiment / SV program.** `barker` is a deliberate replication of Jack Barker from
> HBO's _Silicon Valley_ — the first test of how faithfully a named TV character can live in this
> cast. His voice cards (`STAKEHOLDER_MEETING_VOICES.barker` in
> `apps/server/src/agents/officePersonas.js`, `ADVISOR_PERSONAS.barker` in
> `apps/server/src/agents/advisorPrompts.js`) were tuned against `scripts/barker-fidelity.mjs`
> (final sustained score ≈ 4.2/5). In July 2026 he **inherited The VP's team seat** (the retired
> `exec` id): sixth radial advisor, board-deck simplify, senior trappings (steering meetings, one
> rare email). **Reachability (locked 2026-07-27; shipped in Session 2):** he is part of Your Team
> and appears in the proactive roundtable at **throttled** weight — `ADVISOR_PICK_WEIGHTS.barker`
> = 0.5, so roughly half as often as a peer advisor — not summoned-only. He does not get office
> walk-by/IM spam. Fiction: he reports to
> **Gavin Belson** (`belson`, Session 8 — shipped), who stays harder to reach (senior-only; never
> roundtable). Locked roster: Erlich → `erlich` (shipped), Gilfoyle → `gilfoyle` (shipped),
> Dinesh → new seventh engineer seat (`dinesh`, gilfoyle-class, core team + battle dual-home),
> Jared → `jared` (shipped), Russ → `russ` (shipped, ex-`goMad`), Richard → `richard` (shipped, ex-`explain`, comment-only), Belson → `belson` (shipped; Marcus/`cto` retired).
> Single source of truth:
> [docs/recipes/replicate-tv-character.md](recipes/replicate-tv-character.md).

> **Gilfoyle inherits the engineer seat (Session 3, 2026-07-27).** `gilfoyle` is the third named
> replication and the second seat inheritance: **Bertram Gilfoyle** took over the retired generic
> `refine` id wholesale — wire mode, transform/analyze behavior, radial action, hotkey `R`, mascot
> row, floor desk, TTS/narration rows, XP variant. The seat contract travelled unchanged (always
> actionable, never a pure comment; same node/edge budgets and temperature 0.42/0.55) and only the
> voice was re-skinned: flat terminal declaratives, unmarked sarcasm, a verdict on the state the
> diagram was left in, contempt aimed at the work rather than the user. Cards live in
> `STAKEHOLDER_MEETING_VOICES.gilfoyle` and `ADVISOR_PERSONAS.gilfoyle`; tuned against
> `node scripts/barker-fidelity.mjs gilfoyle`. Two invented colleagues who used to be described
> _as_ him (Dave "Gilfoyle-adjacent", Ulrich "Gilfoyle-calm") were re-worded so the real character
> is the only Gilfoyle on the floor. He stays a full-weight roundtable peer — the throttle is
> Barker's alone.

> **Dinesh takes a new seventh seat (Session 4, 2026-07-27).** The fourth named replication and
> the first that is **not** an inheritance: **Dinesh Chugtai** got a brand-new wire mode
> (`dinesh` in `TransformModeSchema`) cloned from Gilfoyle's budgets and temperatures — same
> diagram-type lock, same ~4 node / 6 edge ceiling, same 0.42 transform temperature — so both
> engineers sit on the floor at once instead of one replacing the other. Because the budgets are
> identical by design, the two share a single branch in `mermaidTransformPolicy.ts` /
> `infographicTransformPolicy.ts`; split it only on a deliberate retune. Everything else is his
> own: radial action, hotkey `D`, mascot row, persona face, XP variant, chime family, violet
> accent, and the desk at (7, 4) directly beside Gilfoyle's — which is the entire joke. The voice
> diverges where it matters: where Gilfoyle is a flat verdict on the state the work was left in,
> Dinesh is the correct fix **plus a bid for credit**, and unlike Gilfoyle he mixes in pure
> comments (~1 in 4). Two playbook lessons applied: a character with a real-world specialty needs
> an explicit topic refusal (he may love Java on his own time, but the seat is subject-agnostic),
> and the needling is aimed — it lands on the work and on Gilfoyle, never on the user, who is the
> one person he actually wants to impress. Cards live in `STAKEHOLDER_MEETING_VOICES.dinesh` and
> `ADVISOR_PERSONAS.dinesh`; harness profile: `node scripts/barker-fidelity.mjs dinesh`. The
> battle dual-home landed as one canned scene, `battle-commit-credit` — the two of them arguing
> over whose name goes on the fix.
>
> **The engineers get different instincts (2026-07-27).** Cloned budgets left the two seats doing
> the same job in different accents, so each now has a **tendency** — what it reaches for first when
> you ask for help. Jack Barker is the seat that makes your diagram _smaller_; both engineers make
> it _bigger_, but not in the same way. **Gilfoyle draws what is already true and simply undrawn** —
> the dependency nobody admitted, the box quietly doing two jobs; he invents nothing, the drawing
> was lying and he corrected it. **Dinesh draws what has not survived contact yet** — the failure
> branch nobody drew, the handoff with no owner, the trigger someone will misread; he is the one who
> gets paged when the happy path ends. Which is the whole rivalry in one line: Gilfoyle thinks
> Dinesh is drawing hypotheticals, and Dinesh knows Gilfoyle's "it was always there" is the thing
> that woke him at 3am. It is a **tendency, not a rule** — both can still make any correct small
> fix, and the hard node/edge caps stay shared in `mermaidTransformPolicy.ts`. See §1b of
> [the recipe](recipes/replicate-tv-character.md) for the axis table and what it cost to measure.

> **Jared inherits the Auditor seat (Session 5, 2026-07-28).** The fifth named replication and the
> first **analyze-path** inheritance: **Jared Dunn** took over the retired generic `critique` id —
> `DiagramAnalyzeSchema.kind`, advisor analyze kind, radial Critique action (label kept as the
> generic verb), hotkey `C`, mascot row, floor desk, TTS/narration, XP variant. The seat contract
> travelled unchanged (findings-only; no diagram mutation; temp 0.5) and only the voice was
> re-skinned: anxious earnestness, soft openers that never soften the finding, process and
> accountability as religion. Cards live in `STAKEHOLDER_MEETING_VOICES.jared` and
> `ADVISOR_PERSONAS.jared`; harness profile: `node scripts/barker-fidelity.mjs jared`. Full-weight
> roundtable peer. The Critique _feature_ (A2UI checklist, Fix-from-critique, MCP critique-map)
> keeps its product name — only the persona seat id moved.

> **Russ inherits the Go Mad seat (Session 6, 2026-07-28).** The sixth named replication: **Russ
> Hanneman** took over the retired generic `goMad` id wholesale — `TransformModeSchema` mode,
> depth/streak escalation (`russDepth` / `russStreak`, ex-`goMadDepth`), radial action with streak
> labels (Russ → This Guy Ships → Tres Commas → Radio Silence), hotkey `M`, mascot row, floor desk,
> TTS/narration, XP variant, ceremony FX. The seat contract travelled unchanged (subject-rooted
> escalation; type/template roulette by depth; hottest advisor temp 1.45; transform temp ramp
> 0.95→1.15) and only the voice was re-skinned: tres commas, tequila, cars/garage, "this guy
> SHIPS", Like-button claim + Radio Silence as rare war stories, mocks empty synergy-speak;
> TV-Russ swearing OK (`fuck` / what the
> fuck when hyped) — bro swagger, never sexual/explicit, never mean to the user. Cards live in
> `STAKEHOLDER_MEETING_VOICES.russ` and `ADVISOR_PERSONAS.russ`; harness profile:
> `node scripts/barker-fidelity.mjs russ`. Full-weight roundtable peer.

> **Richard inherits the Explain seat (Session 7, 2026-07-28).** The seventh named replication and
> another **analyze-path** inheritance: **Richard Hendricks** took over the retired generic
> `explain` id — `DiagramAnalyzeSchema.kind`, advisor comment-only kind, radial Explain action
> (label kept as the generic verb), hotkey `E`, mascot row, floor desk, TTS/narration, XP variant,
> dumb-down ladder. The seat contract travelled unchanged (comment-only; never mutates the canvas;
> ADR-0010; temp 0.75) and only the voice was re-skinned: anxious pattern-naming, hedge-then-precision,
> over-explain catch. Cards live in `STAKEHOLDER_MEETING_VOICES.richard` and
> `ADVISOR_PERSONAS.richard`; harness profile: `node scripts/barker-fidelity.mjs richard`.
> Full-weight roundtable peer. The Explain _feature_ (structured sections, dumb-down, label "?")
> keeps its product name — only the persona seat id moved.

> **Belson inherits the CTO seat (Session 8, 2026-07-28).** The eighth named replication and the
> first **senior-only** one (§4a): **Gavin Belson** took over the retired Marcus/`cto` display id
> as `belson` — `SENIOR_MEETING_VOICES`, `SENIOR_STAKEHOLDERS`, `MEETING_SENIOR_POOL`, senior email
> bank, TTS/narration, persona face, floor leadership desk. No advisor seat, no roundtable, no
> transform mode: scarcer than Barker by design; fiction: Jack reports to him. Voice card is
> two-gear Belson — measured messianic altitude **or** cold fury with clipped swears when the
> vision is undersized (altitude, manifesto cadence, enlarge-the-vision) rather than the old
> Marcus homage. Harness profile: `node scripts/barker-fidelity.mjs belson` (`advisor:
false`, `seniorEmail: true`).

### Shipped colleagues (v1)

| id            | Name            | Title                             | Emoji | Bit                                                                                                  |
| ------------- | --------------- | --------------------------------- | ----- | ---------------------------------------------------------------------------------------------------- |
| `intern`      | Chad            | The Intern (Unpaid, Strategic)    | 🧃    | Reply-alls the apology for the reply-all; naive questions that are accidentally profound ~1 in 5     |
| `scrumMaster` | Pam             | Agile Coach — CSM, CSPO, SAFe 6.0 | 📅    | Way-too-friendly facilitator cheese; everything is a ceremony; parking-lot enthusiast                |
| `helpdesk`    | Ticket Bot Dave | IT Helpdesk — Tier 1 (of 1)       | 🖥️    | Closes tickets as duplicates of themselves; canned-email workhorse (zero LLM)                        |
| `facilities`  | Gary            | Facilities & Fridge Czar          | 🧹    | ALL-CAPS fridge cleanouts; controls the thermostat with an iron fist                                 |
| `hr`          | Linda           | People Ops Business Partner       | 📎    | Weaponized cheerfulness; 847-days-overdue trainings; Craig's birthday card                           |
| `greybeard`   | Ulrich          | Staff Engineer Emeritus           | 🧓    | "We tried that in '79"; darker mainframe punchlines; unsettlingly good advice                        |
| `ciso`        | Sasha           | CISO — The Department of No       | 🔐    | Everything is an attack surface, especially the arrows; runs the phishing sims; "noted in your file" |

### How a character is drawn

The emoji column above is now a **fallback**, not the render path. Every avatar surface
renders `<PersonaFace id={...} />`
(`apps/web/src/components/personaFaces/index.jsx`) — one parametric SVG face driven by a
trait row per character in `./registry.js` (skin, face shape, hair + color, brows, eyes,
nose, facial hair, glasses, accessory, expression, garment `top`, floor `build`). The
accent disc/ring uses the character's existing `accentColor` from `officeSenderInfo`, so
faces stay distinguishable at a glance even at 16 px.

Rules worth knowing before you touch it:

- **Named Silicon Valley seats are drawn toward their actors.** Gilfoyle gets Martin
  Starr's centre-part `curtain`, `beard` and half-`lidded` eyes on a black `tee`; Erlich
  gets the dirty-blond `shag`, `scruff`, round face and `hawaiian` on a `broad` build;
  Jared the porcelain long face, neat `sweep`, big `round` eyes and slim blue `oxford`;
  Belson the slicked grey `vneck`; Russ the `spiky` hair, `chain` and manic `wide` grin.
  The invented office staff (Sasha, Diane, Pam, Linda, Chad, Dave, Gary, Ulrich) stay
  **read off the character's prose** — Dave "Tier 1 (of 1)" wears the `headset`.
- **All face shapes share one cranium** (crown y9.6, temples x11.8/28.2); only the jaw
  below y18 changes, so one set of hair paths fits every head. New hair styles must span
  at least x11–29 to cover the round jaw's cheeks, and part lines are thin skin slivers
  hugging the hairline's lower edge — a blob floating on the scalp reads as a bald spot.
- **A new cast member costs a trait row, not new art** — that is the whole reason this is
  parametric rather than 15 hand-drawn SVGs. The future bench below needs one row each.
- **Below ~24 px the component drops fine detail** (glasses, facial hair, brows, nose,
  garment cut, accessory) and keeps silhouette + ring, so the 1.35 rem cast strip stays
  legible.
- **Faces stay `aria-hidden`.** Every call site already shows the name next to the avatar;
  passing `title` promotes the SVG to a named image and duplicates that text in the a11y
  tree. Where a hover tooltip is wanted, put `title` on a wrapper span instead.
- Emoji deliberately remain where a glyph sits **inline in a sentence** (meeting minutes,
  battle verdict, invite toast) and in the Markdown transcript — those are text, not
  avatars.
- **You have a row too, and it lives next door.** `PLAYER_FACE_TRAITS` sits beside
  `PERSONA_FACE_TRAITS` rather than inside it, because that object's keys are asserted to
  be exactly `CAST_TIERS` and you are not cast. Before the isometric floor started drawing
  what people are doing you rendered as a 🙋 through the unknown-id fallback below, which
  is fine for a silhouette and useless the moment anything has to go **on** you — an emoji
  cannot wear headphones. The row is deliberately unremarkable: every cast row is drawn
  toward somebody and the app has no idea what you look like, so what identifies you stays
  what always did — your own `--accent` and the name on the badge, which the figure wears
  as a `lanyard`.
- **Two things sit on top of a face rather than in it**, and both are override-only:
  `accessoryOverride` (a headset for a remote sync, `headphones` for the Admin menu's
  posture — same band, no boom, and the boom is the entire distinction) and, on the floor,
  a **held item** drawn by `FloorFigure` in its own layer. What is in whose hand is one
  derivation for every surface — see
  [`office-isometric-mode.md`](office-isometric-mode.md) § 5 slice 13 and § 6 rule 31 for
  why the layer is over the head rather than in the torso.
- Unknown ids fall back to `avatarEmoji` (or an explicit `fallbackEmoji`, which is how a
  future non-persona seat would degrade).

### Retuning a face: where the next agent starts

The 2026-08 actor-likeness pass shipped the trait space (`faceShape`, `brows`, `eyes`, `nose`,
`top`, `build`) and tuned all nine named seats with a **screenshot loop**, not by eyeballing path
math. To continue the work, re-create the throwaway harness it used (deleted after use, per the
verify skill's rule):

1. `apps/web/personaPreview.html` — any root-level html vite serves: a `#root` div, a module
   script tag, and `:root { --accent: #2563eb; }` (the value from `App.css`). The `--accent`
   line is **not optional**: `var(--accent)` accents (Gilfoyle, the "you" figure) silently
   fall back to grey/black without it and you will tune against a lie.
2. `apps/web/src/personaPreviewHarness.jsx` — mount every `PERSONA_FACE_TRAITS` id as
   `PersonaFace` at 110 px (chrome detail), 40 px (ring), 34 px ringless, and `FloorFigure`
   (accent from `officeSenderInfo(id).accentColor`) at 2×, plus a **true-scale 34 px strip**
   and a 24 px low-detail row. Judge likeness at 34 px (the floor) and 110 px (desktop chrome)
   — anything between is a size nothing ships.
3. `npx vite --port 5199 --strictPort` in `apps/web` (no backend — these are pure-data
   components), then headless-Chrome screenshot
   (`--headless=new --virtual-time-budget=8000 --window-size=1000,2000`). Windows Chrome and
   the ms-playwright Chromium are both on this machine; the generic recipe + blank-page gotchas
   are in `apps/web/.claude/skills/verify/SKILL.md`.
4. **Delete both files before committing** and run `npm run check:affected`.

What pins the art (will fail if you break it): `apps/web/test/personaFaces.test.jsx` (trait-row
key-set matches `CAST_TIERS`, all faces' innerHTML distinct, low-detail shrinks markup, no
top-level circles with `accentRing={false}`, enum fields in range),
`officeFloorModuleInventory.test.js` (file names), `officeFloorStyles.test.js` (person CSS
rules), and the figure geometry `FIGURE_*` in `apps/web/src/utils/officeFloorPlan.js` if you
ever change the 34×58 proportions.

Known rough edges, in priority order — each is a self-contained next step:

- **Erlich's `shag` is the weakest likeness.** Warmer than v1 but still cap-adjacent; TJ
  Miller's mop wants deeper wave scallops and a more broken fringe. Iterate in `Hair`'s
  `case 'shag'` only — nobody else uses the style.
- **The `wide` grin is one shape doing two jobs.** Russ's toothy salesman grin and Chad's
  surprised-bro gasp share the white-smile path. Splitting `grin` from `gasp` means a new
  `expression` enum value — sweep `expressionOverride` consumers (`FloorScene`'s battle scowl
  is `frown`, unaffected) and the typedef.
- **Hair is flat silhouette.** One or two 0.5-opacity strand lines would help pale hair
  (Barker's grey, Chad's blond) read as hair rather than helmet — but verify at 34 px first;
  fine lines are exactly what the low-detail cutoff exists to avoid.
- **`build` is floor-only by design.** The 40×40 portrait shoulders are one width for everyone
  because the clip circle is tight; widening them for `broad` touches every chrome surface at
  once (presence strip, inbox, meeting, huddle). Only attempt with the harness above.
- **Barker's glasses** were dropped to keep four glasses-wearers distinct (Sasha, Diane,
  Linda, Ulrich); Tobolowsky does wear readers in-show. Re-add only alongside another change
  to one of those four rows, or the distinctness test does it for you.
- **The Future bench below will need new hair** (bun, curly, fade, afro at minimum). Add
  styles as data rows demand them — span x11–29 per the cranium rule, and never hand a bench
  character a recycled combo (the distinctness test is the backstop).

### Future bench (roadmap)

- **The Product Manager** 🗺️ — "quick question" that is never quick; scope creep as a love language.
- **The Consultant** 💼 — external, billable in 6-minute increments; answers live on slide 87; while
  present, applies an hourly multiplier to the Stakeholder Damage Report™.
- **The CEO** 🏆 — rare cameo; vague inspiration; suddenly cares deeply about AI.
- **Sales** 📈 — already sold the customer a feature that appears nowhere in the diagram.
- **The Data Scientist** 📊 — "the numbers don't say that"; brings a notebook nobody can run.

## 4. Moment catalog

A **moment** is one interruption: `{kind, colleague, channel, content source}`. Shipped kinds:

| Kind             | Channel                                   | Content                                                                   | Interruption level          |
| ---------------- | ----------------------------------------- | ------------------------------------------------------------------------- | --------------------------- |
| `email`          | Inbox dock (envelope + unread badge)      | 2-in-3 canned noise, 1-in-3 LLM about the diagram                         | Passive (badge + soft ding) |
| `im`             | Slop Chat™ ping bubbles (TTL ~9 s, max 2) | Mostly canned with `{label}` slot fills                                   | Low                         |
| `walkby`         | Colleague slides in beside the canvas     | **Always LLM** (must reference a real label); canned fallback             | Medium (~11 s)              |
| `coffee`         | Invite pill → watercooler scene overlay   | Canned two-hander scenes                                                  | Opt-in (+10 XP)             |
| `battle`         | Invite pill → battle arena overlay        | Canned holy-war scenes; the user votes a winner                           | Opt-in (+5 XP for settling) |
| `meeting-invite` | Calendar-invite toast                     | Canned invite; the meeting itself is LLM                                  | Opt-in (the flagship)       |
| `run-reaction`   | Slop Chat™ ping, right after a run lands  | Canned IM (occasional LLM); a colleague reacts to what you just generated | Low                         |

Actionable moments carry an `actionPrompt` — a "Do it" button that feeds the normal intent-prompt
path (same adopt flow as the stakeholder advisor).

**Any kind can carry one, and most do not.** Emails and walk-bys always could; IMs joined them so
that a colleague who says something useful at your desk or in Slop Chat can hand it over instead of
just having been right. A pitch reaches every surface the line does: the desk speech card
(`OfficeDeskSpeech`), the thread in Slop Chat (`OfficeMessenger` — where a suggestion outlives the
nine-second toast), the inbox, and the walk-by card. The floor's talk bubble is the one renderer
without an adopt affordance.

Whether a pitch exists is a **condition, not a rate**. The moment prompt asks for one only when the
speaker genuinely has a specific change in mind for what is on the canvas, and in a reply the
trigger is what the user just said — asked what to change, pushed back, left an obvious opening.
Vague pitches ("clean this up") are forbidden, voices that observe rather than propose (Richard) are
told to omit it, and a "Do it" under small talk is treated as a defect: a button under every line is
wallpaper, which costs the button its meaning. ADR-0010 is unchanged — a pitch is inert text until
the user presses it.

**Every surface shows who is talking**: name **and** role ride along on IM pings, inbox rows,
meeting-invite attendee chips, meeting seats, transcript bubbles, coffee scenes, and battle
arenas (tooltips where space is tight) — never a bare emoji.

### Cubicle battles (the holy-war system)

From time to time two colleagues go to war over the eternal questions — tabs vs. spaces, the
Friday deploy, the thermostat (20.5°C, allegedly), monolith vs. microservices, "it was DNS", the
unlabeled tupperware. Three-phase flow, all in `OfficeBattleOverlay`:

1. **Invite pill** — "🥊 {a} and {b} are at it again" with [Grab popcorn] / [Not my circus].
2. **The arena** — both combatants' avatars face off under the topic; their lines **pace in one
   by one** (`BATTLE_LINE_PACE_MS`) so the escalation lands like a live spat. The boxing bell
   (`playBattleBell`) rings the match in.
3. **The verdict** — the user settles the holy war by siding with someone ("You've heard both
   sides. Someone has to be wrong."). The winner gets a closing zinger (per-side `verdicts` in
   the scene bank), a victory sting plays, and settling is worth **+5 XP**. Walking away
   ("Escalate to HR") costs nothing and resolves nothing, like real life.

Battles are **pure canned theater** — zero LLM, fully offline-capable (`OFFICE_BATTLE_SCENES` in
`officeCast.js`, localized like every other bank), never mean, and rare by design: weight 1.25 in
the cadence mix and a hard cap of **2 per session** (`OFFICE_BATTLES_PER_SESSION`). Scenes may
reference the diagram via `{label}` slots (the monolith battle argues about splitting the user's
actual node). Store lifecycle mirrors coffee: invite → accept → vote → dismiss
(`pushOfficeBattleInvite` / `acceptOfficeBattle` / `voteOfficeBattle` / `dismissOfficeBattle`).

### First-run onboarding (the office introduces itself)

Two once-ever beats, gated by `archislop:office-welcomed` (`useOfficeWelcome`):

1. **Linda's welcome email** — introduces the whole floor by name/role, plus the desk menu
   Focus / Noise / Voice escape hatches, and greets the user by their chosen name (`{userName}`). Timed
   ~1.5 s after the user's first pointer/key gesture (so the sound gate is open and the
   **"You've got mail!"** announce — speech synthesis, chime-only fallback — actually plays),
   with a 15 s no-interaction fallback.
2. **Chad's welcome IM** ~8 s later (also on a first-name basis).

The entry screen additionally mounts the **office directory** (`OfficeDirectory`): an
interactive game-style **"Meet the Team"** orientation. **First run it is the entire
app is** — nothing else mounts until the tour is dismissed or skipped — then the empty
state, Day One badge, and the rest of the chrome appear. The cinematic flow is reception
check-in → name badge with Linda's auto-voiced **speed-run cast rundown** (Dinesh,
Erlich, Jared, Richard, Barker named in one monologue — **not** sequential desk
self-intros; Gilfoyle/Russ still skipped on purpose) → Linda's closing handoff into
the **desk wizard** → auto sit / EntryDeskIntro, persisted via
`archislop:office-directory-seen`; afterwards reopen via the **desk verb** once you
have canvas content, so individual ▶ intros remain available anytime.
On the isometric floor the same beats are a **short walk**: you leave reception, hear
Linda at People Ops, then walk home while her closing plays, and land in the desk wizard.
While the directory is open it publishes pause state (`officeDirectoryUiStore`)
so ambience IMs/walk-bys, Linda's welcome email, and the advisor stay quiet.
On first visit the rest of the shell does not mount until the tour completes;
reopens use a dimmed modal overlay so Day One / starters stay behind but visible.
Floating office surfaces (directory, IM pings, walk-bys, coffee invites) use an opaque
`--office-surface-bg` so canvas ink underneath never bleeds through the copy.

Three things make the orientation more than a static list:

- **Cinematic voice (gesture-unlocked).** Check in at reception / Meet the team are the
  user gestures that unlock speech. Linda's welcome (cast rundown) and closing handoff
  then **auto-play** (`useIntroNarrator` + Cloud TTS), advancing when each line
  finishes — no per-character sequential intros on Day One. Roster revisit and ▶
  buttons remain for full self-intro replay/stop. Cost guardrail: nothing speaks on
  cold mount (scrapers can't burn Chirp). `useIntroNarrator` and `OfficeLayer` share
  one Cloud-audio fetcher (`officeSpeechClient.js`).
- **Name yourself in the intro.** The welcome step embeds the editable **name badge**
  (`NameTag`, see Day One below). Spoken copy stays voice-first; a **Transcript (CC)**
  toggle at reception, on the isometric arrival / floor bar, and in the Inbox ambience
  controls reveals text for users who cannot listen (or want to read along). Off by
  default so the floor is not buried under balloons when voice is playing; a silent TTS
  beat still falls back to the bubble so the line is never lost. The preference is shared
  (`archislop:office-captions`) across the card tour, isometric arrival, and ambient
  floor speech.
- **Language at reception — and on the desk.** First run opens on the isometric
  `FloorArrival` reception card with **IntroLocaleToggle** in its `intro` variant: all four
  locales laid out at the top, above the name badge, each labelled with its **endonym**
  (English / Aussie Slang / 简体中文 / 繁體中文). The endonyms are a constant inside the
  component, never copy — reception is the one screen a user may not be able to read yet, so a
  language name written in the language they are trying to leave is useless, and a collapsed
  pill is worse. `OfficeDirectory`'s card-tour welcome keeps the same strip for replays. After
  check-in the same control lives in the desk actions menu as **Language pack** (IT TICKET,
  `inline` variant), next to Concentration, because sticky `archislop.uiLocale` survives
  session wipes and reception only shows sometimes. Do **not** auto-advance past reception —
  Check in is both the name-badge edit window and the gesture that unlocks speech.
- **Skip the ceremony.** A persistent "Skip the ceremony — just let me build →" button dismisses
  the whole orientation (marking it seen) and focuses the empty-state topic input, for anyone who
  has seen the bit or just wants the canvas.

### Day One (the new-hire frame)

The empty state is staged as **your first day at ArchiSlop Corp.** — the user is the
newest architect on the floor and the diagram slots are their work deliverables:

- **`DayOneBadge`** (`apps/web/src/components/DayOneBadge.jsx`) tops the entry cluster:
  "ArchiSlop Corp. · Employee Badge / New Hire — {userTitle}" (the gamification level
  title), one HR gag line, and the rockstar pitch line. Dismiss persists via
  `archislop:day-one-badge-seen` (`officeAmbienceStorage`), like the directory tour.
- **Name badge** — the lanyard carries an editable "HELLO, my name is ___" tag (`NameTag`).
  The chosen name lives in a small reactive store (`userIdentityStore.js`, persisted at
  `archislop:user-name`) and is the source for the `{userName}` slot (`fillOfficeSlots`), so the
  instant the user names themselves the whole office — Linda's welcome, Chad's IMs, the
  orientation greeting, and any canned line carrying `{userName}` — starts addressing them by it.
  `writeUserName` trims whitespace and caps at **`USER_NAME_MAX_LENGTH` (24)** in
  `officeAmbienceStorage.js` — a paste-bomb cannot bloat every slot fill; whitespace-only clears
  the key so `resolveUserName` falls back to "Newbie". Blank badge falls back to the same default.
  The same badge shows in the orientation welcome step; both edit the one store, so they stay in sync live. `{userName}`
  threads through `readSlotContext` alongside `{userTitle}`, so it is available to every ambient
  moment, not just onboarding.
- **Assignment chips** — `controls.prompt.starters` entries carry `fromId` (any cast id
  `officeSenderInfo` can resolve — stakeholders and colleagues both work) and `ask` (the
  requester's one-liner). `TopicStarters` renders a From-attribution stack; entries
  without `fromId` (untranslated locale bundles) fall back to plain chips. The
  `label`/`prompt` fields stay the real generation inputs — the fiction never touches
  prompt quality.
- **"Pitch your own initiative"** — the free-prompt placeholder; Deliverable format
  lives in the **Desk tray** (🗄️), walked through on first visit instead of a separate
  empty-state chip row.

Assignments are canned-only for now. Roadmap: an LLM-refreshable assignment inbox
(new requests referencing the user's recent work), budgeted like other office LLM calls.

Roadmap moments: the desk phone nobody answers, desk-drop pastries from Facilities, the fire
drill (all surfaces evacuate for 30 s), the printer that prints one page reading "soon".

### Desk verbs (what _you_ do)

The ambience director decides when the office interrupts you; the **desk verbs** are the other
direction — you deciding to act from your cube. `DeskActionsDock` is a **comms cluster** on the
composer band — three direct icons (mail, Slop Chat, meeting) with independent unread badges,
wired to `useDeskActions`. Meet the Office is no longer a desk verb — first-visit boot and the
level panel's "Meet the team" CTA cover the directory.

**Comms icons are reachability only** (updated after the parody-OS frame slice — see
[`office-isometric-mode.md`](office-isometric-mode.md) §4b). The old helmet stamp menu answered
too many unrelated questions. Mail / IM / meeting sit as visible composer icons; Headphones,
Focus, and the Approved vendors strip live in menu-bar **Admin**. Everything else already moved:

| Left the desk stamp for…              | New home                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| Take it to the mailroom               | Menu bar → **Mailroom** (`DeskOsMenuBar`)                                               |
| Onboard a contractor · HR             | Menu bar → **Admin**                                                                    |
| Language pack · Hotkeys               | Menu bar → **Admin**                                                                    |
| Headphones · Focus · Approved vendors | Menu bar → **Admin** (footer)                                                           |
| Concentration                         | Taskbar tray (`DeskOsTaskbar`) — still on the Work Order footer and Thinking header too |
| 🧍 Stand up                           | Taskbar leading corner, labelled, still `Shift+O`                                       |

The **Desk tray** row is gone with `DeskDrawer`: Deliverable format and Shredder are menu-bar
items now, and Facilities (Fix) rejoins the team beside Jared, whose critique it acts on.

**Zones on the desk**

| Zone                | Fiction                      | Controls                                                                                                                                                      |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your seat           | Personal cognition           | Notebook (Thinking pane), Concentration (Rush job / Deep work → wire `fast` / `quality`)                                                                      |
| Work surface        | The deliverable              | Work order; Deliverable format + Shredder on the menu bar; **Spaghetti** (🍝) code drawer as a one-click menu-bar toggle or inside Deliverable                |
| People around you   | Colleagues at adjacent desks | Your Team menu (delegate to a teammate, Huddle up) + desk **Have a meeting**                                                                                  |
| Get up              | Leave the chair              | Mail, IM (+ Stand up in the taskbar's leading corner; coffee is on the floor)                                                                                 |
| Under the desk / IT | Cubicle plumbing             | Menu bar → Admin (contractors, HR, headphones, language, hotkeys, Approved vendors); code drawer (**Spaghetti**) on the menu bar and notebook / canvas chrome |

| Verb                        | Does                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 📓 Open your notebook       | Toggles the Thinking / insights pane — Your seat; replaces the old Thinking board label                                                                                                                                                                                                                                                                                                                               |
| 🎚️ Concentration            | Rush job / Deep work segment in the taskbar tray, the Work Order footer and the Thinking header. Wire value unchanged: `modelProfile: "fast" \| "quality"`                                                                                                                                                                                                                                                            |
| ↳ Delegate to a teammate    | A roster row hands the work to a **person**: `runTransform` / `runAnalyze` for that persona, with an arrow, a "Delegate to {name}" accessible name, and a "{name} took it" acknowledgement for `HANDOFF_ACK_MS`. Same verbs as the radial menu; the difference is that somebody's name is on it                                                                                                                       |
| 🤝 Everyone over here       | **Mob.** Pulls the whole `CAST_TIERS.team` tier around your canvas, face to face — see § 5b. In the **Your Team** roster menu, above the rows                                                                                                                                                                                                                                                                         |
| 🪑 Pair                     | **Pair.** Seats one teammate in the chair beside you and keeps them there until you end it — see § 5b. A chip on that person's own roster row, next to their delegate chip                                                                                                                                                                                                                                            |
| 📅 Have a meeting           | Opens the people/group picker (same as inbox / Slop Chat) — composer **Meeting** icon. Toggle **Book the glass room** vs **Slap on headsets**; blank canvas is fine                                                                                                                                                                                                                                                   |
| 🧍 Stand up and look around | Leading corner of the taskbar (`DeskStandUpButton` inside `DeskOsTaskbar`) — enters isometric floor mode. Not a menu item. The taskbar hides while you are standing; the floor carries its own way back (`FloorTopBar`)                                                                                                                                                                                               |
| 👥 Who's around             | **Presence strip.** `DeskOsPresenceStrip`, beside Stand up — faces + one line for what the room is doing. Pressing it **follows** that presence (`presenceFollowOf`): floor-native moments stand you up; unread IMs open Slop Chat; a huddle / meeting invite already on your screen stays put. Stand up remains the always-floor control. Produces nothing: pure `officePresenceOf` over the moment store — see § 5c |
| 📥 Check your mail          | Composer **Mail** icon — opens the inbox popover (`openSignal` counter prop); unread badge on the icon                                                                                                                                                                                                                                                                                                                |
| 📤 Take it to the mailroom  | Menu bar → **Mailroom**: the export/share panel inline, one click deep. Was an expandable row inside this menu, two clicks deep behind a menu you had to know to open                                                                                                                                                                                                                                                 |
| 💬 Open Slop Chat / Message | Composer **Chat** icon — messenger history / DM a teammate or colleague; IM unread badge on the icon                                                                                                                                                                                                                                                                                                                  |
| ⚙️ Adjust your workstation  | Removed — guest agents are **Admin → Onboard a contractor**; code drawer lives on the notebook / canvas chrome                                                                                                                                                                                                                                                                                                        |
| 📈 Check my HR progression  | Menu bar → **Admin**: toggles the level-up / People Ops scorecard (`LevelUpInfoPanel`, now anchored to the taskbar tray's XP chip) — always enabled; that panel also links to Meet the team                                                                                                                                                                                                                           |

### The talk channel — say it out loud (slice 3)

The desk had only ever had **one** prompt and it went to the production pipeline. There was no way
to say something to the room from your chair, which meant every throwaway remark cost a run. Lane 2
of the composer band is that missing channel.

| Act                         | Composer           | Verb                                 | Yields                        |
| --------------------------- | ------------------ | ------------------------------------ | ----------------------------- |
| Say something out loud      | lane 2, no target  | `talkOutLoud(null, { userMessage })` | one of **four** answers below |
| Turn to the person next you | lane 2, target set | `talkOutLoud(id, { userMessage })`   | a reply, sometimes a pitch    |
| Get everyone over (mob)     | roster team block  | `startHuddle(team, {mode:'mob'})`    | a remark each, then it ends   |
| Sit with one of them (pair) | roster 🪑 chip     | `startHuddle([id], {mode:'pair'})`   | a train of thought that stays |
| "Can you do this for me?"   | roster action chip | `runTransform` / `runAnalyze`        | **a pipeline run**            |

Four of the five never touch a slot (ADR-0010). Only the last one produces.

Undirected and directed are **the same verb** with and without an id — `imSomeone` has always
resolved a null colleague by picking whoever is apt (`colleagueId ?? pickRandomFrom(DESK_IM_CAST)`).
Three things are new:

- **Its own budget.** `DESK_LLM_CAP = 3` is the _ambient_ verb cap; a conversation exhausts it in
  three sentences and falls back to the canned bank, which reads as broken rather than in-character.
  `TALK_LLM_CAP = 12` is the reactive class ADR-0010 calls generous and self-limiting: you only
  spend it by typing.
- **Its own gate.** Blocked only by an open meeting — deliberately _not_ by `pause` or
  one-surface-at-a-time. Talking while a run streams is exactly when you would, and being unable to
  speak because an IM toast is up would be absurd.
- **A desk speech surface.** `OfficeDeskSpeech` renders the answer as speech at your desk on the
  shared `OfficeMomentShell` chrome. It is not `OfficeDeskArrival`: an arrival announces _that_
  somebody messaged you, this is the line itself, because you are standing in the conversation.
  `pushOfficeImPing` skips the arrival toast for `channel: 'talk'` so the two never double up.

#### What the room does back (the four answer shapes)

Saying something out loud shipped with exactly **one** outcome — a reply card, every time, from
somebody who had apparently been waiting for you to speak. That is a chat window in a costume, and
it is the tell: an office where every remark is answered is a room full of people facing you.
`pickTalkAnswer` (`officeCadence.js`, weights beside the rest of the office's appetite) rolls the
other two; being addressed by name is the fourth and never rolls.

| Shape      | Rolled?             | Renders as                                                     | Wire `situation` |
| ---------- | ------------------- | -------------------------------------------------------------- | ---------------- |
| `turnedTo` | no — you named them | `OfficeDeskSpeech`, unmarked ("At your desk")                  | `turnedTo`       |
| `shout`    | ~59 %               | `OfficeDeskSpeech`, `voice: 'across'` ("From across the room") | `outLoud`        |
| `walkover` | ~24 %               | **a `walkby` moment** — `OfficeWalkBy` / `FloorWalker`         | `walkover`       |
| `ignored`  | ~17 %               | a self-clearing "Nobody looks up." beat                        | —                |

Three things are load-bearing:

- **A walk-over is a walk-by, not a fifth renderer.** It goes through `pushOfficeWalkBy`, so it
  inherits both renderers the over-the-shoulder moment already owns: a head dropping into your
  screen at the desk, and a colleague who actually **gets up and walks across the floor** in
  isometric mode, then walks back. Nothing new draws a person, and the `walkby` prompt already
  demands the line name something visible on the canvas — which is the difference between somebody
  who came over for a reason and somebody who could have said it from their chair. It is gated on
  there being a diagram for the same reason an ambient walk-by is.
- **Silence is a feature and it needs a beat.** `TALK_SILENCE_DELAY_MIN_MS` exists because "nobody
  answered" is only legible after the moment in which they might have; instant silence reads as a
  broken send button. Your line is still recorded — you said it — so the next thing that colleague
  says knows you did. The card clears itself: there is nothing to read in it, so leaving it up
  would turn "nobody answered" into paperwork about nobody answering.
- **A walk-over pauses first.** Somebody has to stand up and cross the floor. The isometric
  renderer animates that; `TALK_WALKOVER_DELAY_MIN_MS` is the desk renderer paying the same fare.

**The reply used to reach the model as a chat message, and that was the other half of the problem.**
`kind: 'im'` carries "Lowercase chat energy welcome", and reply mode opens "The user just sent you a
chat message" — both false about somebody who said it out loud two desks away, and together they
are why the channel came back written like Slack. The wire's `situation` field grew a **spoken**
half for it (`outLoud` / `turnedTo` / `walkover` / `walkedUp`, `OFFICE_MOMENT_SITUATIONS` in
shared). Unlike the
silent ones (`dwell`, `run`), which stand down when the user typed, a spoken situation **replaces**
the typed reply mode — see `isSpokenMomentSituation` — and swaps the body rule for `imSpoken`.
Each block states its own geometry (how far away they are, who else heard it, and which of the two
of you crossed the room), because that is what
sets the length and register of the answer and it is the one thing the model cannot infer from the
words it is answering: a shout across a floor is one short sentence, a swivel-chair answer is two.

**`walkedUp` is the floor's own shape, and it is `walkover` read backwards.** The four shapes above
are the **desk** composer's; the floor talk card is a fifth act and not one of them — you leave
your own desk, cross the room and type at somebody where they sit (`imSomeone(id, said, 'talk')`,
the one caller that passes the channel). It rode `turnedTo` until 2026-12-01, whose block opens
"they swivelled round in their chair", so the speaker answered from the wrong body and the one fact
that was true — _you came to them_ — never reached the prompt. `walkover` has had a block of its
own from the start for exactly that reason, with its own "you came over for a reason"; this is the
same argument with the walk on the other foot. Measured on the scripted visit: the answer
acknowledges the trip in **3 of 3** runs against **0 of 3** before, with every other counted axis of
the trace unchanged.

**Lane 2 has its own mic.** Lane 1 had dictation from the beginning, which left the band reading
"the expensive input takes dictation, the free one makes you type" — backwards for the one lane
whose whole fiction is that you are talking rather than writing. It is the shared `VoiceMicButton`
(Slop Chat, floor talk and the meeting raise-hand all use it), so hold-to-speak, tap-to-toggle on a
phone and unsupported-browser handling cannot drift from the other surfaces.

**The floor mirror still shares state.** Talk lands in the same `imHistory`
`FloorTalk` already reads, so a line said at your desk is over their head if you
walk up. Slop Chat is typed IM only — `channel: 'talk'` keeps physical speech out
of the messenger window, unread badge, and presence-strip "open chat" path.
That is still ADR-0011 rule 1 (one conversation log, two speech renderers); the
messenger is a third medium, not a third copy of the same words.

**The mirror was not free after all, and the bill was a pitch.** Reading the same state renders the
same _words_, not the same _offer_: the floor showed their remark and dropped the `actionPrompt`
attached to it, so an idea you could act on at your desk was only an observation standing up. Fixed
by having `lastInboundFrom` return the line and its pitch from one scan, and by putting the Do-it in
the **talk card** rather than the speech bubble — the bubble is suppressed while narration speaks it
aloud, and an offer that disappears when captions go off is worse than no offer. The general form
is worth carrying to the next surface: **one state, two renderers guarantees the same data, never
the same affordances.** Every renderer owes each surface its own audit.

**The roster gained a second gesture.** A row is now two buttons: the **action chip delegates**
(the only channel that spends pipeline compute), the **name / face addresses** (sets lane 2's
target). Jared's row also carries **Fix**, which acts on the critique he just wrote and had been
living in three places, none of them next to him.

**Two composers, not a toggle.** A toggle would make you choose before you know which one you meant.
On phone the lanes stack, with the Work Order nearest the thumb.

**Two postures, not four checkboxes** (adopted 2026-07-29). The desk menu footer used to carry
**Focus / Noise / Voice / CC**, and the Your Team roster carried a fifth control, Headphones, which
muted the advisor roundtable. That was two mute concepts in two menus for one intent. Both
postures now live in menu-bar **Admin**; it is:

| Posture           | Question it answers              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🎧 **Headphones** | _How_ does the office reach you? | OFF (default) = you hear it: narration on, room tone on, captions off. ON = you read it: both off, captions on. A **macro** over `narration`/`soundscape`/`captions`, not a fifth flag — every consumer reads the same fields it always did. Persisted at `archislop:office-headphones`. Boot calls `reconcileOfficeHeadphonesPosture()` so a stale pre-macro Voice key cannot leave the menu saying “hear it” while narration is still off. |
| 🔕 **Focus**      | _Whether_ it reaches you at all. | The office DND. Holds every ambient moment, the welcome flow, run reactions, room tone, narration — **and now the advisor roundtable**, absorbing the old Headphones button. `archislop:office-focus-time`.                                                                                                                                                                                                                                  |

**Why Focus is not folded into Headphones.** Focus is the broadest kill switch in the app. If
headphones-on also stopped interruptions, read-first mode would have nothing left to read, and
there would be no way to get quiet without switching the office off. The advisor mute rides on
`isMuted` rather than `pause` so that an explicit ask ("Grab whoever is free", delegating, huddling)
still clears it via `promptNext` — the "your own initiative bypasses Focus Time" rule below.

Per-scene **CC** buttons still exist on the floor (`FloorTopBar`, `FloorArrival`, `OfficeDirectory`)
and nudge `captions` directly. Headphones sets the posture; it does not own captions forever.

**Headphones is also the one posture you can see.** In isometric mode your figure wears them
(`floorActivityFor` — [`office-isometric-mode.md`](office-isometric-mode.md) § 5 slice 13), which
is the first time a preference reaches the room rather than only the speakers. Read `headphones`
for that and never `narration`/`soundscape`: they are this macro's outputs, and a figure drawn
from them would take its headphones off the moment a per-scene CC button touched one. A remote
sync's headset overrides the drawing while the call is on — you did not join it for the music.

**Over-the-shoulder walk-bys are ambient only.** There is no "Walk the floor" desk verb — like
real life, you cannot decide when somebody leans over your shoulder. The ambience director still
delivers `walkby` moments; desk-mode chrome renders them as a big head dropping in from the top
of the screen (`OfficeWalkBy`). When Headphones are off (you hear the office) and CC is off, the
speech text is hidden — you hear them. What you _can_ summon is the whole team at once — see
§ 5b. Coffee is a floor prop — stand up and walk to the machine.

**Gating differs from the ambient director on purpose.** Verbs skip the random scheduler and
**bypass Focus Time** (it mutes interruptions, not your own initiative). Floor coffee also bypasses a
streaming agent run — you can step away from a deliverable in progress. Other verbs still respect
one-surface-at-a-time, an open meeting, and a streaming agent run. Blocked verbs stay visible and
disabled with an in-fiction tooltip ("Deploy in progress — nobody leaves their desk." for
deliverable-tied verbs), so the menu never silently no-ops.

**Budget.** Verb-triggered LLM calls have their own cap (`DESK_LLM_CAP` = 3/session) and never
spend the ambient `OFFICE_LLM_MOMENT_CAP`; asking for something yourself should not use up the
office's background allowance. Verbs stamp `lastFiredAt` (so the ambient director backs off
afterwards) but never consume its session caps. XP reuses the existing awards, plus
`walkedFloor` (+2).

Both producers share `apps/web/src/utils/officeMomentDelivery.js` — the canned-bank and
LLM-moment paths live there, so a desk verb and an ambient moment resolve content identically.

## 5. The WG sync system (flagship)

**Invite** (cadence-driven, max 1/session) or **"Have a meeting"** (inbox, Slop Chat, or desk
menu) → **people/group picker** with a modality toggle → playback:

| Modality                             | Desk chrome                                 | Floor                                                                                 |
| ------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Book the glass room** (`physical`) | Call window while seated                    | Auto **Stand up**, pan/zoom to the glass room; attendees + you seated at the table    |
| **Slap on headsets** (`remote`)      | Call window (default for inbox / Slop Chat) | Everyone stays at their desk wearing headsets; speaking bubble above the active chair |

Calling a meeting works like grabbing people on a real floor:

- **Inbox** — "Hop on a call" from one or more emails → starts a **remote headset** meeting with
  those senders (topic from subjects). Opens the picker only when you need a cold roster.
- **Slop Chat™** — "Hop on a call" on the active thread starts a remote headset meeting with that
  colleague; open the roster with no thread via "Have a meeting".
- **Desk** — **Have a meeting** opens the empty picker (defaults to glass room) with
  quick groups: Your team, Steering, The floor, Leadership.
- **Ambient calendar invite** — still accepts straight into the **glass room** (no picker).

Blank canvas is allowed: huddles and syncs no longer require a diagram. When the slot is empty the
script ribs you for not having started and substantive beats suggest a first stroke.

- **One LLM call generates the whole beat script** (`POST /api/office/meeting`, `scriptVersion: 1`);
  the client paces playback beat-by-beat so it feels live. Join latency hides behind an in-fiction
  gag ("Waiting for the organizer to admit you…"). Deliberately no SSE in v1 — the script exists
  before the first byte is useful, and local timers are trivially testable; `scriptVersion` leaves
  room for a per-turn v2.
- **Beat grammar** (`MeetingBeatSchema`): `procedural` (facilitation), `smalltalk`, `offRails`
  (derailments: tangents, fridge politics, war stories), `substantive` (a concrete diagram idea
  with an `actionPrompt`). Server enforces: 6–14 beats, ≥1 substantive, speakers from the attendee
  list only, facilitator opens and closes.
- **Attendees**: user-picked roster via `CallMeetingPicker` / `normalizeMeetingRoster` (2–8 seats;
  Pam facilitates by default). Ambient invites and the **Steering** preset still draw a
  **steering committee** (`pickMeetingAttendees`) — Pam + 1–2 seniors + one team presenter. The
  showrunner prompt tells seniors to ask for the headline, the cost, and the risk while the
  presenter defends the diagram. Server-side the seat allowlist is `isOfficeSpeaker`
  (`officePersonas.js`), which spans colleagues + stakeholders + `SENIOR_MEETING_VOICES`.
- **Interjections**: the user speaks up to 2× per meeting; `POST /api/office/meeting/interject`
  rewrites only the remaining beats to react to the user's point. On failure, Pam parks the point
  ("Great point — parking-lotting that.") and the meeting rolls on.
- **Outcomes**: substantive beats become **meeting minutes** — posted to the Thinking pane as an
  attributed note (origin "📅 WG Meeting") with per-item "Do it" buttons. Surviving a full meeting
  is +25 XP and an achievement; leaving early is +5 XP and zero judgment (some judgment). A
  completed meeting below the top of the escalation ladder (§10.10) offers to carry the same
  change up a level — one button, no picker, roster scripted.

### §5a. The escalation ladder (WG → steering → CAB)

A meeting that wrapped is the **same change under review, one rung up** — the ladder changes the
register of the room, never the diagram. The rung rides the wire as `venue` on
`POST /api/office/meeting` (`MEETING_VENUES` in `packages/shared/src/officeScript.ts`;
re-exported from `officeCast.js` and `officePersonas.js`; the server defaults an omitted venue
to `workingGroup`).

- **One button books the next rung.** `nextMeetingVenue` climbs workingGroup → steering → cab and
  stops at the top (a `cab` meeting escalates nowhere). A working group that already seats the
  steering committee (seniors + Pam) jumps straight to the CAB. Escalation is scripted, never a
  picker: `escalationRosterFor` reuses the current room when it already qualifies, staffs steering
  with `pickMeetingAttendees`, and staffs the CAB with the board (senior pool + the facilitator).
  The topic rides up, so the review stays about the same diagram.
- **The steering review evaluates; it does not build.** `meetingVenueRules('steering')` swaps the
  working-group register for a formal review — seniors lead, the recommendation has to stay
  concrete (real labels + `actionPrompt`), and the facilitator closes by taking it to the CAB.
- **The CAB is the one meeting that decides.** `meetingVenueRules('cab')` turns the room into a
  formal hearing: roll call, change request, risk, outage window, rollback plan — and a mandatory
  procedural **verdict** from the facilitator: **APPROVED WITH CONDITIONS**. The approval is real
  but provisional; substantive beats are the board's conditions, and every condition resolves into
  more process, never straight to "shipped" (ADR-0010 — the cast never ships anything).
- **A verdict pays out its own achievement.** Completing a CAB hearing fires `cabApproved` (not
  `meetingSurvived`): +40 XP and the **CHANGE APPROVED (WITH CONDITIONS)** achievement, unlocked
  once. Every rung's copy (escalate lede, button labels) lives in `OFFICE_MEETING_COPY` and is
  translated in every `office.*.js` bundle.

Roadmap: recurring meeting series with memory ("as discussed last sync") and the all-hands (CEO
cameo, everyone attends, nothing is decided, confetti).

## 5b. The huddle slice — mob and pair (the face-to-face ones)

One slice, two acts. **Mob** ("Everyone over here", in the Your Team menu) is the whole team.
**Pair** (the 🪑 chip on a teammate's own row) is one of them in the chair next to you. They share
`officeMomentStore.huddle` because they share almost everything — seated faces, paced remarks, a
Do-it, going quiet for a delegated run — and `huddle.mode` names which one you are in.

What differs is the shape of the script and how it ends:

|                       | Mob                                             | Pair                                                   |
| --------------------- | ----------------------------------------------- | ------------------------------------------------------ |
| Roster                | `CAST_TIERS.team`, ≥ `HUDDLE_MIN_SEATS` (2)     | exactly one (`PAIR_SEATS`)                             |
| Script                | one beat per person, attendee order             | four beats from one voice, then **one beat per reply** |
| Server                | `buildHuddleSystemPrompt` / `parseHuddleScript` | `buildPairSystemPrompt` / `parsePairScript`            |
| Canvas edit mid-scene | re-scripts unspoken remarks                     | picked up on the next reply turn (see below)           |
| Points at the diagram | yes — each speaker, while they speak            | yes — `beat.focusId`, a hand on the node (see below)   |
| Waits for you         | no                                              | yes — `phase: 'listening'` after every turn            |
| Speaks unprompted     | no                                              | yes — reacts to your edits, and the odd lull remark    |
| Can be interrupted    | raise a hand (🙋 Hold on) and ask the speaker   | start typing or editing and they stop mid-sentence     |
| Faces look at         | whoever has the floor; the speaker at their box | the box the moment is about                            |
| Ends                  | last remark times out, Hard stop, or Escape     | **only** when you end it                               |

A pair is deliberately _not_ "a mob with one seat": every huddle prompt rule breaks at one attendee
(one beat each, react to the person before you by name, two action prompts across the ring), and
`parseHuddleScript` keeps only the first line per speaker — which is exactly the wrong contract for
one person with a train of thought.

**A pair is a conversation, and each turn is its own scene.** The opening call asks for four beats;
every reply asks for exactly one. `huddle.turns` is the transcript that goes back up, `huddle.turnIndex`
counts the turns, and `huddle.beats` always holds **only the current turn's** lines. That last part is
load-bearing rather than tidy: `useScenePacing` keys its loop on the line count, so a script that grew
underneath a running loop would restart it and re-speak lines the user had already heard — which is
exactly why a pair used to be scripted once and could not be extended. Making the pacing scene id
`${huddle.id}:${turnIndex}` turns that restart into the intent: one turn, its own lines, history never
in it. `beginOfficeHuddleTurn` therefore **replaces** the queue; it never appends to a live one (and
`upsertOfficeHuddleBeat` is the wrong tool here for a second reason — it replaces by `speakerId`, and
in a pair every beat has the same speaker).

This is also what replaces the mob's mid-scene re-script. A reply turn reads the canvas as it is at
that moment, so a pair that has been sitting through your edits is not still talking about the diagram
you both stopped looking at — and no already-spoken line is ever rewritten to get there.

**A mob reads as a room, not a row of portraits.** Listeners lean toward whoever has the floor and
the speaker toward the box they mean (`huddleLookTargets` → `--gaze-x/y` on each face, via the
`translate` property so it composes with the seat's own transforms). The prompt has them pass the
word ("…right, Dinesh?", 1–2 beats, `PASS THE WORD`) and, when one disagrees with the last, point at
both boxes. And you can stop it: **🙋 Hold on** lets the speaker finish their sentence (narration is
deliberately not cancelled), holds the stand-up on their pinned seat, and opens an ask strip. The
question goes up as a one-seat `pair` turn with `cue: 'ask'` (their remark, then your question), and
the answer plays as their pinned line; when it ends the stand-up carries on. Escape with a hand up
takes the hand down rather than ending the huddle.

The rest of this section is the mob unless it says otherwise; everything in it applies to a pair too
except the roster, the ending, and the copy (pairing has its own register throughout — you thank the
person next to you, you do not hard-stop them).

### 5b-i. Pointing, waiting, and handing over the keyboard

Three things a pair does that a mob does not, because all three need somebody sitting next to you
rather than six people facing your monitor.

- **They point at what they mean.** A beat can carry `focusId`, and the client draws a 👉 on that node
  (`OfficePairPointer`) plus a ring (`is-office-pointed`). The id is chosen from a closed list:
  `huddleContext` ships `visibleIds` — the node ids the label walk already resolved — and
  `normalizeHuddleBeat` strips any `focusId` that is not in it, so a hallucinated node can never
  become a hand over empty canvas. Mermaid only: every other content type's extractor returns the
  labels themselves as ids, and only a rendered `g.node` resolves.
- **Two boxes at once.** A line about a pair of boxes ("these two should not talk directly") also
  carries `alsoFocusId`, validated the same way; a surviving second id is promoted when the first
  was a ghost, and a repeat collapses to one point. Both get the ring, and each gets its own hand.
- **The hand sits beside the box, never on it.** `pointHandPlacement` puts the fingertip just off
  the node's left or right edge at mid-height, so the label stays readable. With two points each
  hand takes the far side from the other box, bracketing the pair rather than crossing the arrow
  between them; a side with no room flips.
- **Fullscreen keeps the pair.** Native fullscreen paints only the fullscreen element, so the desk
  ring, the reply strip and the hands portal into it (`useFullscreenElement`) while the canvas is
  fullscreen, with the taskbar and side-pane insets dropped.
- **The camera moves only when it has to.** `computeViewportFocusIfOffscreen` is the rule a person at
  your shoulder follows: point at what you can both see, scroll it into view when you cannot. Yanking
  the canvas on every remark would make pairing feel like being grabbed by the diagram. The ring and
  the camera live in `useDiagramPointFocus` — a hook `DiagramCanvas` calls, because that file sits at
  its ratchet budget and may not grow.
- **They wait for you.** A turn ends in `phase: 'listening'`, not in a dissolve: the last remark
  landing is precisely the moment it is your turn. The reply strip (`OfficePairReply`, shared by both
  renderers) offers free text plus three chips, and is disabled while `awaitingReply` so a second
  question cannot queue on top of the first. Their line stays on screen while you answer — as a
  bubble only when it was not voiced; a line you heard aloud is not repeated as text (captions on
  still show it).
- **They react to what you do.** While a pair is `listening`, an edit to the canvas is a turn of its
  own: once the canvas has sat still for 2.5 s, `usePairInitiative` diffs it against the canvas their
  last line was about (`describePairEdit`: boxes added, removed or renamed by **label**, never by
  rendered id, because Mermaid numbers node ids by position and one new box renumbers the rest; the
  new source lines when no box changed) and asks for one beat with `cue: 'edit'`. The edit enters the
  transcript as an `edit` turn, so the next reply knows what you did as well as what you said. An
  edit made while they are still talking waits for them to finish, and so does one you have not
  finished making: while the inline name field is open (`.graph-edit-label-inline`) or you are typing
  in a text field, `isEditingCanvas` holds the reaction, because a box added from the radial menu
  lands under its placeholder id (`n1`) and reacting then meant commenting on `n1`. That name field
  now also opens empty, with "Name this node" as its placeholder, instead of holding `n1` selected.
- **And sometimes they just speak up.** A quiet stretch (45 s, doubling each time, ±20%) gets one
  unprompted beat, `cue: 'lull'`, with nothing of yours in the transcript. Any edit, reply or line of
  theirs restarts the clock; there are at most 3 per pairing; and never while you are typing (a text
  field with something in it, Monaco excepted) or into a hidden tab. Edit reactions and lulls share a
  15 s gap so an edit streak is not narrated, and edit reactions are capped at 10 per pairing. A
  lull is timer-driven, which § 11 would normally make canned; it is LLM because you seated this
  person and it is the same conversation, and a canned line from them would be the loudest "nobody
  is home" in the office — so it is held to the hard cap instead. Both only ever **speak**: nothing
  here runs the agent or touches the diagram (ADR-0010).
- **Their points are topics you can steer by.** An opening raises several points in a row, and
  the strip's Do it and chips used to mean only the last one with nothing saying so (and a click
  on their face repeated the first). When a turn made more than one point, the strip now leads with
  one chip per point actually said, named by the box(es) it pointed at or its first words
  (`pairTopicLabel`). Picking one moves the hand and bubble to it, aims Do it at it, makes a click
  on their face repeat it, and tags what you send with it (`pairReplyAbout` → `… (about your point:
"…")`, which the reply rule tells them to stay on). The pick is per turn: their next line starts
  from what they just said. No request is spent on picking.
- **Small edits get a nod, not a line.** `describePairEdit` reports a `kind`: `boxes` (one came or
  went) is worth words; `rename` and `source` (an arrow, a label on one) are the tweaks a person at
  your shoulder nods at. A nod is `setOfficeHuddleGesture({ kind: 'nod' })` — the face bobs and a 👍
  appears beside the box for 1.8 s — and costs no request. After `PAIR_NODS_BEFORE_WORDS` (3) nods
  in a row the next small edit gets words again, so a long run of tweaks is not met with silence;
  once the 10 spoken reactions are spent, everything is a nod.
- **They notice whether you took their advice.** The first spoken edit after a turn that proposed
  something carries it: `…. You had suggested: "…"`, and the edit rule asks for "pleased if they
  took it, a raised eyebrow if they went another way, and let it go". Clamped to the server's
  400-character line, which the edit text alone could already exceed with long labels.
- **You can cut them off.** While they are talking, a key typed into any field, the inline label
  box opening, or the diagram changing under them stops them mid-sentence (`usePairPresence` →
  `interruptOfficeHuddle`): narration is cancelled and the turn goes to `listening`. The lines they
  never got to leave the transcript too, so the model does not later answer as if you heard them.
- **They look where you look.** While it is your turn, picking up a node (`.is-diagram-selected`,
  or `.is-connect-source` while you drag a connection) gets a glance: a 👀 beside it and the face
  leaning toward it, at most one per 1.2 s and never at a box they are already pointing to. No
  request — a glance that cost a round trip would arrive after you had moved on.
- **They sit beside the box, and out of your way.** The pair's chair is not fixed at the right edge
  any more: `useHuddleStaging` docks it (`pairDockPlacement`) on the side nearest the box the moment
  is about, level with it, at the first spot where face _and bubble_ cover no box, no selection and
  no open label. It is sticky — it moves when it is in your way or the talk goes clear across the
  screen, not every sentence — and the move replays the lean-in from the new edge. In a mob, a face
  over your selection or label box steps back instead (`is-yielding`: faded, clicks pass through),
  since six people have nowhere free to shuffle to. Same in fullscreen, where the layer is the
  fullscreen element.
- **Do-it runs it.** For a pair, Do-it is the first chip in the reply strip, never a button in their
  bubble (it overlapped the canvas and repeated what they had just said), and it only exists while
  it is your turn. It runs the ask through `submitIntentWithPrompt`, exactly as a mob's does, and
  the pair sits in `watching` while it runs. It used to only prefill the Work Order and slide a ⌨️
  across, which read as a button that did nothing — and in fullscreen the Work Order is not on
  screen at all. When the run lands a pair returns to `listening`, not `speaking`
  (`resumeOfficeHuddleSpeaking`; their line was already said), and the changed canvas becomes their
  next edit reaction, phrased as "ran your suggestion, which …" so they react to their own idea
  landing rather than to something you did by hand.

**Auditioned, with a control arm** (throwaway script, one fixed five-node flowchart, 2 colleagues, 4
samples per arm, latency lane; the script is deleted, this is the record). Three arms, 24 calls:

| Arm                       | beats | `focusId` present | invented id | survived validation | beats per call |
| ------------------------- | ----- | ----------------- | ----------- | ------------------- | -------------- |
| control — no ids sent     | 32    | 12                | **12**      | 0                   | 4.0            |
| point — `visibleIds` sent | 32    | 29                | **0**       | 29                  | 4.0            |
| reply — continue turn     | 8     | 8                 | **0**       | 8                   | **1.0** (8/8)  |

Two findings, and the control arm is what makes both of them mean something. **The point ask is
live, not inert** — 0 of 32 beats point in the control against 29 of 32 pointing at a real id, with
zero invented. This is the third prompt block added to this domain and the first that was not
inert on the first draft, which is what the control arm is for. **Naming a field is an invitation
to fill it**: the control arm was never asked to point, yet produced 12 `focusId`s anyway, all of
them logical names like `"Auth"` that resolve to nothing. `normalizeHuddleBeat` stripped all 12, so
the guard did its job — but the schema line now names `focusId` only when `visibleIds` is non-empty,
because offering a field the canvas cannot use buys nothing and costs a hallucination. The reply arm
also held "EXACTLY 1 beat" in 8 of 8 at a mean 90 chars, so a continue turn is one line and not a
re-run of the opening tour.

**Mob** → the six `CAST_TIERS.team` members snap in from all four
edges of the canvas and each says one thing about the diagram, one at a time, then everyone goes
back to their desk. It is the counterpart to a summoned meeting (inbox / Slop Chat / Have a meeting):
a meeting is either _in the glass room_ or _on headsets_ (picker, roster, optional agenda); a huddle is
_at your monitor_ (no picker, no agenda, no facilitator, and Barker stays Upstairs — you huddle with
peers). Blank canvas is allowed — then they rib you for not having started. Starting a huddle closes
the team roster.

- **Seated before scripted.** `startOfficeHuddle(attendees)` draws the ring at `phase: 'gathering'`
  the moment you click, then `POST /api/office/huddle` fills it in and flips to `'speaking'`. The
  crowd arriving _is_ the feedback that the click landed, so nothing waits on the LLM.
- **Click a head to pin their Do-it.** Any teammate's face is a hit target. Pinning
  freezes turn-taking and they **repeat** their remark aloud (never flash stale text
  from earlier in the queue). The Do-it button in the bottom chrome (desk) or on the
  floor card delegates the ask; clicking anywhere else unpins. Do-it is never drawn in
  a speech bubble: there it overlapped the canvas and repeated the remark that had
  just been said aloud, so a bubble only ever carries their words. If they have not said anything yet, the click fetches an on-spot
  suggestion via `/api/advisor/suggest` into `huddle.suggestions` (beside the spoken
  queue, so pacing does not restart). Without Do-it, the repeat ends and the huddle
  resumes where it paused.
- **Do it keeps the ring watching.** Adopting a prompt sets `phase: 'watching'`, opens the notebook,
  and freezes turn-taking (`useScenePacing` `paused`) while faces stay seated. When the agent run
  finishes, the huddle resumes `speaking` from where it left off.
- **Motion is the deliberate opposite of the walk-by.** The walk-by is one head dropping in over
  720 ms and then looming at you forever (`office-shoulder-loom`) — it is an interruption you did
  not ask for. The huddle snaps six faces in at **240 ms with a 55 ms stagger** and then **holds
  still**: no idle loom, because you called this one. Per-side keyframes
  (`office-huddle-in{,-bottom,-left,-right}`) live inside `prefers-reduced-motion: no-preference`,
  with a plain fade under `reduce`.
- **One remark each, in attendee order.** `parseHuddleScript` re-sorts the model's beats into the
  order the seats were drawn, drops speakers who were not invited, and keeps the first line per
  person — a duplicate or a stranger would light the wrong face.
- **Voice-first, same rule as everywhere else.** Headphones off + CC off shows only "{name} is talking"
  and never the line. `HuddleOverlay` always hands `useScenePacing` a narrator (a wrapper that
  reports `spoken:false` when narration is off) — otherwise the hook's silent branch reveals every line
  at once, which is right for a card of overheard chat and wrong for a ring of faces.
- **"Hard stop ✋"**, Escape, or the last remark timing out (`HUDDLE_TAIL_MS`) all end a mob. A
  huddle that got as far as speaking (or watched a Do-it) is worth `huddled` XP; one you cut short
  before anyone spoke is not. **A pair's tail is a hand-back, not an ending**: `useHuddleRingControls`
  swaps `useScenePacing`'s `onDone` for `handleTurnDone`, which sets `phase: 'listening'` — the last
  remark holds on screen and the chair stays until you press "Thanks — I've got it" (or Escape).
  Somebody who pulled up a chair does not evaporate because they finished a sentence; they wait to
  hear what you make of it.
- **Replaces the advisor bubble while it runs.** Ambient advising is retired entirely; `huddleActive`
  still feeds `useAdvisorPause` so nothing talks over the six you called. An active huddle also
  counts in `hasActiveOfficeSurface()`, so the ambience director and desk verbs back off.
- **Cost:** one LLM call per huddle **turn**, `purpose: 'meeting'` with `live: true` — which resolves
  to the latency lane (flash-lite), the same fast tier as `/meeting`. `modelProfile` cannot upgrade
  it: `resolveOfficeModelId` ignores the profile on the latency lane, so the Brain toggle never makes
  a reply turn slower. That is deliberate — a reply is the interaction the whole scene waits on, and
  it is pinned by a test rather than left to chance. Plus optional `/api/advisor/suggest` calls when
  you click a silent head. An empty or failed script dissolves a mob silently (no error toast) and
  leaves a pair seated with the strip still available.
- **ADR-0011 status: desk + floor.** Desk crowds the monitor edges (`HuddleOverlay`); floor rings
  your desk (`FloorHuddle` + `FloorHuddleCard`) via shared `useHuddleRingControls`. Starting a
  huddle while standing no longer forces sit-down.

Code: `apps/server/src/routes/office.js` (`createHuddleHandler`, `planHuddleTurn`,
`huddleAttendeesForMode`), `officePersonas.js` (`buildHuddleSystemPrompt` / `buildHuddleUserPrompt` /
`parseHuddleScript`, and `buildPairSystemPrompt` / `parsePairScript`),
`apps/web/src/hooks/useHuddlePlayback.js`, `apps/web/src/components/HuddleOverlay.jsx`,
huddle slice in `apps/web/src/state/officeMomentStore.js`.

## 5c. The presence strip — who is around (slice 6)

Every other surface in this document is the office **doing** something. The presence strip is the
one that only ever **looks**: faces and one line, in the taskbar next to Stand up, saying what the
room is up to right now. Pressing it **follows** that presence via `presenceFollowOf`: floor-native
moments (`walkby` / `battle` / `coffee` / `quiet`) stand you up; unread IMs (`talk`) open Slop Chat
through `officeMessengerUiStore` (shell chrome must not prop-drill into `OfficeLayer`); a huddle or
meeting invite already on your screen stays put. Stand up remains the labelled always-floor control
beside it.

That it produces nothing is not a side effect, it is the licence. § 11's carve-out lets ambient
floor life exist precisely because it writes to no store and fires no moment; the strip claims the
same standing from a chair. `officePresenceOf` (`utils/officePresence.js`) is a pure function from
the moment-store snapshot to `{ kind, ids }` — no timer, no fetch, no LLM call, no budget line. It
is tested in a node environment, which is the proof: a presence surface you can exercise with no
DOM has nowhere to hide a side effect.

**What a seated person can honestly know.** The plan proposed deriving "who is up" from
`officeFloorWander`, but wandering is floor-local by construction — it dies when the floor
unmounts, which is every moment you are sitting down. Reading it from the desk would have shown
_who could get up_ and called it _who is around_. So the strip answers from two sources that are
true from a chair: whoever a moment has brought to you, and — when nothing is happening — **your
pod**, the six advisor desks adjoining yours (`zone: 'pod'` in `FLOOR_SEATS`). Leadership behind
glass never appear, which nobody had to write down: it falls out of the seating plan, the same way
the fishbowl already explained why executives never fetch their own coffee.

One kind wins at a time, ordered by **proximity to your chair** rather than by loudness:

| Kind           | Reads                    | From                                      |
| -------------- | ------------------------ | ----------------------------------------- |
| `pair` / `mob` | at your screen           | `huddle.attendees` + `huddle.mode`        |
| `walkby`       | at your desk             | `walkBy.colleagueId`                      |
| `battle`       | "{name} vs {other}"      | `sceneParticipants(battle.lines)`         |
| `coffee`       | the kitchen has the room | `sceneParticipants(coffee.lines)`         |
| `meeting`      | convener, then the room  | `meetingInvite`                           |
| `talk`         | waiting on you           | unread inbound `imHistory`                |
| `quiet`        | your pod, at their desks | `FLOOR_SEATS` — the only never-empty kind |

Two rules worth keeping:

- **A holy war is a two-hander**, enforced in the derivation rather than the view. A malformed
  scene falls through to the next kind instead of captioning "Gilfoyle vs " — the renderer never
  has to own a half-a-fight string.
- **Unread IMs are presence; unread email is not.** Slop Chat is somebody typing at you now; an
  inbox is somebody who typed at some point, and it already has its own badge. `quiet` never being
  empty is what lets the strip be a permanent taskbar resident instead of something that flickers
  in and out all session.

Code: `apps/web/src/utils/officePresence.js` (`officePresenceOf` + `presenceFollowOf`),
`apps/web/src/components/DeskOsPresenceStrip.jsx`,
`apps/web/src/state/officeMessengerUiStore.js`. Geometry and the demotion ladder (including why
`min-width: 0` on the leading cluster was the bug, and why the XP chip yields before the
presence faces on phone widths) are in [`office-isometric-mode.md`](office-isometric-mode.md) §4d.

## 6. Cadence & cost policy

The **ambience director** (`useOfficeAmbience`, client-side — the server stays request-driven) asks
the pure cadence brain (`officeCadence.js`) on a 5 s tick:

- Quiet first ~20 s of a session, then a **warm-up**: the first 2 moments arrive on a short
  45–75 s leash (the office notices the new arrival) before the cadence settles to the 3–5 min
  jittered cruise gap; **hard cap ~10 moments/session**; 1 meeting invite/session; 2 cubicle
  battles/session; **1 senior email/session** (`OFFICE_SENIOR_EMAILS_PER_SESSION`) — a canned email
  has a ~20 % chance of coming from upstairs instead of the floor while that cap is open, and the
  senior draw never spends an LLM call.
- Never fires while: an agent run streams, the stakeholder advisor bubble is up, a meeting is
  open, another office surface is on screen, the tab is hidden, or **Focus Time** is on
  (persisted; colleagues mostly respect it).
- **LLM budget ≤3 ambient calls/session** + ≤2 per meeting, all on the fast/decorative model tier
  (same policy as the advisor), all billed to the **Stakeholder Damage Report™** via the same
  usage sink. ~70 % of content is canned (template banks in `officeCast.js` with `{label}` /
  `{userTitle}` slot fills; seen-template memory prevents repeats across sessions).
- LLM failure → 30 s backoff + canned fallback. Offline sessions keep a fully-functional office.

**Run reactions** are a third producer alongside the ambient director and the desk verbs: when an
agent run lands a fresh diagram, `useOfficeRunReactions` (pure brain `planRunReaction`) has a
colleague **IM** you about the thing you just made — the office reacting to _your_ output rather
than a timer. It shares the canned/LLM IM ladder and the cadence memory (so it backs the ambient
director off), but keeps its own tiny budget: ~55 % chance per run, a 40 s cooldown, **≤5
reactions/session**, of which **≤2 spend an LLM call**. It respects the same hard gates (streaming
run, meeting, advisor bubble, active surface, hidden tab, Focus Time) and stays silent on a blank
canvas — there is no response to react to.

### Soundscape (room tone)

A second, sound-only cadence: sporadic cues — the desk textures **keyboard clatter**,
**mouse clicks** (with the occasional scroll-wheel ratchet), and **paper shuffle** (may repeat),
plus the set pieces **distant printer**, **chair squeak** (with caster roll), **desk phone**
(nobody answers), **watercooler glugs**, **espresso machine**, **vending machine** (coin, spiral
motor, thunk), **fridge door**, **whiteboard marker**, **front door**, **server rack**, and
**elevator ding** (nobody gets out) — never back-to-back — in `agentChimes.js` /
`officeCueSamples.js`, all quieter than any event chime.

**And, since slice 3, people.** Every cue in that list is an _object_. The bed murmurs distant
conversation, but a bed is a texture — it has no position and cannot be an event — so across a
whole session nothing in this office ever coughed or laughed. `laugh`, `cough` and `phoneBuzz`
close that hole, on the lowest weights in the table: a person is far more attention-grabbing than a
machine at equal loudness (you look up), so the budget is once or twice a session. `laugh` is the
quietest-weighted cue in the office at 0.45 — a joke you were not part of should be rare, or it
stops being one. These are also the office's first cues with **no synth fallback at all**
(`SILENT_UNTIL_SAMPLED`): a synthesized cough would not read as a cheap cough, it would read as a
bug, and silence is a thing offices genuinely do.

The whiteboard and the front door were **diegetic-only until they were not**: both were baked for
one walk-up moment each (standing at the board; the Day One check-in), which meant two paid samples
that could play at most once in a session and never at all for a returning user who skipped the
gesture. Ambient rows in `CUE_WEIGHTS` cost nothing and are what the sounds already were — somebody
_else_ writing on the board, somebody _else_ coming through the entrance. Both sit on low weights,
because the elevator ding is already telling the "a person arrived" joke. The door's `spread` went
from 0 to the widest in the table at the same time: it was dead while the cue was Day-One-only
(`makePanner` short-circuits on `near` before it reads `spread`), and the entrance is the one thing
in this room that is definitely not where you are sitting.

**Diegetic prop cues.** Walking up to a usable floor prop fires the matching sample at near
gain (centred, louder): the **printer** plays `printer` then `paper` ~1.6 s later (the page that
says "soon"); accepting a **coffee** break plays `espresso`. The **water cooler** is scenery-only
today (§6 rule 21 of the isometric doc — no standable mark in the crowded kitchen corner), so its
sample stays ambient-only ("someone at the cooler down the hall"). Standing up / sitting down
plays `chair`. Shared path: `officeCuePlayers.js` (`playOfficeCue` / `playPropCues`).

**Sampled where synthesis loses.** Most cues now play baked recordings from
`apps/web/src/assets/audio/cue-*.mp3` (23 cues plus the bed, 648 KB for the set) via
`officeCueSamples.js` — the broadband mechanical and textural ones, where oscillators read as synth
buzz rather than as a room, plus the slice-3 human ones, where they do not read as anything at all.
Three cues keep their synthesized versions **on purpose**: the elevator ding, the desk phone ring
and the mouse click _are_ tones, and synthesis is the right tool for a bell. Four of the sampled
cues have **no** synthesized version, also on purpose (`SILENT_UNTIL_SAMPLED`, above). Exact
inventory, costs and the gain derivation live in [`docs/audio-assets.md`](audio-assets.md) rather
than here, so this section cannot go stale about a number again.

Sampling is best-effort, never load-bearing. `playCueSample` reports whether it played and
`playOfficeCue` falls back to the synthesized cue whenever it did not — while the buffer is still
decoding (the first play of each cue always falls back, and warms the sample for the next one), if
the asset is missing, or where Web Audio is unavailable. A cue is never dropped waiting on a
download. Each asset is peak-normalized to −3 dBFS, so its playback gain is just the hand-tuned
synth `peakGain` divided by 0.708 — the sampled cue peaks exactly where its predecessor did, which
keeps the balance against the event chimes that was already tuned by ear. Desk textures (keyboard /
paper) sit a notch louder so typing reads as the room's heartbeat. Diegetic `near` plays multiply
gain and centre the pan. Per play, rate and gain jitter slightly and ambient set pieces are panned
randomly across the room.

The pure brain (`officeSoundscape.js`,
mirroring `officeCadence.js`) enforces a ~4 s quiet start, a 7–15 s warm-up gap for the first
~2 min (the room fades in), then a jittered 18–38 s cruise gap; while you are **at your desk** the
brain heavily prefers keyboard/mouse/paper, and on the **floor** kitchen/printer set pieces step
forward. The `useOfficeSoundscape` director holds while the tab is hidden or Focus Time is on and
plays through App's sound gate (global sound toggle + user gesture). Defaults ON with a persisted
opt-out toggle ("Soundscape" / Noise) next to Focus in the desk menu footer. Zero LLM, zero network.

**The director also holds while a colleague is speaking** (`isOfficeNarrationBusy`, the same check
the walk-by surfaces make). The bed handles narration by _ducking_ to 0.03; a cue cannot duck,
because it is an event rather than a level — by the time the line starts, a 2 s espresso machine is
already committed. So the cue is never started. Until this, a keyboard burst at 0.028 could land on
top of a spoken line, i.e. **louder than the bed it is supposed to be sitting under**. The hold
defers rather than drops: `lastPlayedAt` is untouched while waiting, so the cue the room owed you
arrives on the next tick instead of costing another full cruise gap.

**Room-tone bed.** Underneath those cues runs one continuous ~30 s seamless loop of open-plan
office ambience — distant unintelligible conversation over a soft air-handling hum. The cues are
_events_ in the room; the bed is the room. It is the layer's **only binary asset**
(`apps/web/src/assets/audio/office-room-tone.mp3`, 240 KB, stereo — the loop has real width and
collapsing it to mono flattens the room), generated once at build time and committed; see
[`docs/audio-assets.md`](audio-assets.md). Still zero LLM and — after one cache-hit fetch — zero
network, so the office keeps working offline.

`useOfficeRoomTone` owns the lifecycle and `officeRoomTone.js` owns the playback. The director is
declarative, not event-driven: one `sync()` reads whether the room should be audible (Soundscape
on, Focus Time off, tab visible, sound gate open) and makes reality match. It runs on every store
change — so Focus Time and the Soundscape toggle mute the bed _instantly_ rather than waiting out
a tick — on `visibilitychange`, and on a 5 s tick that self-heals the one transition nothing
notifies us about: the sound gate opening when the user first interacts with the page. For that
last case `playChime` now reports whether it let the call through, so muting the app mid-session
also stops a bed that is already looping. The bed fades in over 3 s, fades out over 1.2 s, and
**ducks to a third of its level while a colleague is speaking** so narration stays intelligible.

Level lives in `officeRoomTone.js` — the bed is mixed to sit under the cues (which peak at
0.006–0.014), present but never competing. It is two constants rather than the one this used to
claim: `ROOM_TONE_GAIN_DESK` (0.055) and `ROOM_TONE_GAIN_FLOOR` (0.115), because standing in the
room should be louder than hearing it through your monitor. `ROOM_TONE_GAIN` remains as a
deprecated alias.

**Which room you are in shapes the bed and the cues.** `setRoomToneZone` filters the single loop
per floor zone (kitchen brighter, glass muffled, pod bassier), and `ZONE_CUES` in
`officeSoundscape.js` weights that room's own _events_ — standing in the kitchen makes the fridge,
espresso machine, cooler and vending machine three-ish times as likely, and standing in the
**pod** brings up the server rack (×3.2) and somebody's phone buzzing on a desk (×1.6). The rack
was a `FLOOR_PROPS` entry sitting in that zone with nothing to say; it now gives the engineering
corner an identity for 20 credits and a table row, exactly as `cue-fridge` did for the kitchen. The two halves read the
same zone: the director asks `getRoomToneZone()` rather than deriving its own, so a filter setting
and a cue table cannot disagree about where you are standing. Together they are the cheap
substitute for per-room beds, which would cost 300 credits and a crossfading multi-buffer player
each.

**Footsteps, and the floor finally having a body.** `useWalkAnimation` fires `onLeg` as each walk
leg starts, and every walker on the floor sounds one footstep cue per leg — you (`near`, centred),
a colleague walking over, and the ambient wanderer (both placed by `stereoPanForTile`, the sibling
of `bubbleAlignForTile`, so a sound and a speech bubble never disagree about which side of the room
somebody is on). The surface comes from `floorSurfaceAt`, which reads zone **ids** rather than
tones because reception and the HR corner are both `neutral` and only one of them is a lobby.
Reduced motion is silent for free: that branch teleports and never enters the leg loop, so there is
no second preference check to drift.

Note what this replaced. `playFootsteps` fired once, at your desk, for an incoming walk-by — the
screen renderer's idea of somebody approaching. On the floor, where people literally walk, nothing
was heard at all until this.

Event SFX on top of the room tone: the session's first email plays **"You've got mail!"**
(speech synthesis via the localized `mailAnnounce` line; plain chime fallback), walk-bys get
approaching **footsteps** plus the colleague **speaking the line** when Narration is on (per-cast
pitch/rate profiles in `officeNarration.js`; emails stay silent — nobody reads your inbox out
loud), meeting invites a **calendar bing-bong**, accepting a coffee break fires the espresso
machine, entering a cubicle battle rings the **boxing bell**, and settling one lands a small
**victory sting**. WG meeting beats are paced to the spoken line when Narration is on (fallback
to the reading-pace timer when synthesis is muted or unavailable). Admin menu **Headphones** sets
that posture (macro over narration / soundscape / captions; defaults to hear-it); Focus cancels
in-flight speech.

**The all-hands now sounds like one** (§10.4). It draws an audience row of faces for "the company
is watching" and fired confetti "for an outcome that does not exist" — while making no more noise
than a two-person headset sync. A `crowdSettle` cue lands when the meeting reaches `playing`
(after the join blip, not instead of it: you did still join a call, there are simply a great many
people already in it), and `applause` lands with the confetti at the end — scattered, polite, from
people who cannot leave yet. Both gate on the same `audience.length > 0` the confetti does, because
the cue is worth nothing without the contrast: if every meeting sounds like forty people, the
all-hands sounds like nothing in particular.

Slice 2 closed the loudest gaps in that list:

- **The talk channel had no cue in either direction.** `pushOfficeImPing` skips the arrival toast
  for `channel: 'talk'` — correctly, since announcing a reply to something you just said is absurd
  — but `playImPing` hung off that toast, so the whole out-loud conversation channel was silent.
  It now murmurs, and only when the line will not actually be **voiced** (`onFloor && narration`),
  because a ping over a colleague speaking is noise rather than detail. Sending gets a soft tick.
- **A huddle seating is audible, and pair no longer sounds like mob.** `chairsGather` fires for a
  mob, the existing single `chair` for a pair, from `handleStartHuddle` in `OfficeLayer.jsx` —
  behind the "a pair of nobody is not a pair" guard, so the office never makes the sound of a
  thing that did not happen. It lands while the ring is drawn and before the script exists, so it
  doubles as the feedback that the click registered.

  **This bullet described the future for four days.** Slice 2 shipped the asset, the `SAMPLES` row,
  the `SYNTH_CUE_PLAYERS` row, the manifest line, 30 spent credits and this paragraph — and no call
  site. `cue-chairs-gather.mp3` had never made a sound. Both assertions in
  `officeCuePlayers.test.js` passed throughout, because both ask whether a cue _could_ play; nothing
  asked whether anything plays it. That gap only closes at the call site, which is what
  `officeLayerHuddleCue.test.jsx` now pins — by mocking `officeCueChime` and asserting on the **cue
  name**, since a `playChime` spy only ever sees an opaque function. Worth copying for the next cue
  whose trigger lives in a component.

- **Day One has a door.** Checking in is the gesture that opens the audio gate and it made no sound
  at all; `FloorArrival` had been receiving `playChime` as a deliberately-unused prop since it was
  written. The cue fires one render _after_ the click — `primeOfficeAudio` starts an async decode on
  that tick, and a beat's delay both stages better and lets the sample win over the synth fallback.
- **Inbox zero rings.** It was already detected for the XP beat (`onOfficeEvent('emailRead',
{ inboxZero })`) and simply never sounded.
- **A prop that will not answer buzzes.** `useFloorPropUse`'s own header said a machine that
  silently does nothing reads as a broken machine; the card saying so was half the answer.
- **Desk-OS chrome has window sounds** — open, close, raise, and a paper sweep for "Tidy up",
  driven by one `overlayStack` subscriber rather than a call at each site, so a new floating window
  gets its sound without anybody remembering to add it. Pitched well under the event chimes: chrome
  that clicks on every window is exhausting inside a minute.

## 7. Gamification

`applyOfficeEvent` (same reducer/emission contract as `applyCompletedRun`): email read +1, IM
quick-reply +2, battle settled +5, coffee break +10, meeting left early +5, meeting survived +25,
CAB verdict +40. Deliberately small — attending meetings must never out-earn shipping slop.
Achievements: 📭 INBOX ZERO, 📅 SURVIVED THE SYNC, ☕ THIRD SHIFT, 💬 REPLY GUY, 🥊 HOLY WAR
REFEREE (three battles settled in one session), ✅ CHANGE APPROVED (WITH CONDITIONS) (one per CAB
hearing — §10.10).

Roadmap: the **performance review** (quarterly A2UI self-assessment pre-filled from real XP/streak/
Damage-Report stats), promotion ceremonies, "meeting-free day" streak bonuses (broken by the app
itself, obviously).

## 8. Wire contracts

Shared schemas in `packages/shared/src/officeScript.ts` (`OfficeMomentKindSchema`,
`OfficeMomentSituationSchema`, `OfficeMomentResponseSchema`, `MeetingBeatSchema`,
`MeetingScriptSchema`, `normalizeMeetingScript`). Routes
(`apps/server/src/routes/office.js`, advisor-route pattern:
zod → 400, unconfigured LLM → 503, invoke → parse-with-rescue → 200 + `usage`/`model`):

- `POST /api/office/moment` — `{kind, colleagueId, contentType, diagramSource, visibleLabels,
recentMoments, situation?}` → `{moment: {colleagueId, kind, subject?, body, actionPrompt?} |
null, usage?, model?}`. `situation` is **why** the colleague is speaking when the user did
  something rather than said something (`dwell` | `run`, zod-validated against
  `OFFICE_MOMENT_SITUATIONS` — an invented value is a 400). Omitting it is the normal case and
  keeps the cold-open framing every ambient moment is written for; see § 11's context contract
  for what each one instructs and why it is an enum rather than free text.
- `POST /api/office/meeting` — `{contentType, diagramSource, visibleLabels, attendees, topic?,
venue?}` → `{script: MeetingScript | null, usage?, model?}`. `venue` is the escalation rung
  (`workingGroup` default | `steering` | `cab`, zod-validated against `MEETING_VENUES` — an
  unknown rung is a 400).
- `POST /api/office/meeting/interject` — `{…context, attendees, transcriptSoFar, interjection}` →
  `{beats: MeetingBeat[] | null, usage?, model?}`.

`diagramSource` is truncated to `OFFICE_DIAGRAM_SOURCE_MAX_CHARS` (20k, in
`packages/shared/src/officeScript.ts`) on both the client (`officeMomentDelivery` /
`useMeetingPlayback` / `useHuddlePlayback`) and the route preprocess — oversized anything/forms
slots get a prefix of the source, not a 400. Do not tighten Zod to reject oversize; that turns
meetings into Pam CANCELLED emails.

`attendees` accepts any id that passes `isOfficeSpeaker` — colleagues, stakeholders, and (since the
tier split) the senior execs. Seat bounds are **2–8** (`MEETING_MIN_ATTENDEES` /
`MEETING_MAX_ATTENDEES` in `packages/shared`). Producer is the client's `CallMeetingPicker` →
`normalizeMeetingRoster` (ambient invites still use `pickMeetingAttendees`); consumer is
`normalizeAttendees`.

The session-events bus is **not involved in v1** (client-driven request/response, no second
consumer). Reserved for later MCP-app parity: `office_moment` / `meeting_started` event types (per
`docs/recipes/add-session-event.md`) so real external agents can join the watercooler.

## 9. Code map

| Piece                                                                                | Path                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schemas                                                                       | `packages/shared/src/officeScript.ts`                                                                                                                                                                                                                                                                                                                                                                                                           |
| Colleague voices + prompt builders + parsers + model factory                         | `apps/server/src/agents/officePersonas.js`                                                                                                                                                                                                                                                                                                                                                                                                      |
| Routes                                                                               | `apps/server/src/routes/office.js` (mounted at `/api/office`)                                                                                                                                                                                                                                                                                                                                                                                   |
| Cast + canned template banks + chrome copy                                           | `apps/web/src/utils/officeCast.js`                                                                                                                                                                                                                                                                                                                                                                                                              |
| Locale bundles (en-AU, zh-CN, zh-TW office copy)                                     | `apps/web/src/i18n/locales/office.*.js` → merged in `getUiLocaleBundle.js`, applied via `setActiveOfficeBundle` (UiLocaleContext)                                                                                                                                                                                                                                                                                                               |
| Pure cadence brain                                                                   | `apps/web/src/utils/officeCadence.js`                                                                                                                                                                                                                                                                                                                                                                                                           |
| Soundscape brain (pure) + director hook                                              | `apps/web/src/utils/officeSoundscape.js`, `apps/web/src/hooks/useOfficeSoundscape.js`                                                                                                                                                                                                                                                                                                                                                           |
| DND + soundscape + narration + cadence + welcome/directory persistence               | `apps/web/src/utils/officeAmbienceStorage.js`                                                                                                                                                                                                                                                                                                                                                                                                   |
| First-run welcome sequence                                                           | `apps/web/src/hooks/useOfficeWelcome.js` (beats: `OFFICE_WELCOME_EMAIL` / `OFFICE_WELCOME_IM` in `officeCast.js`)                                                                                                                                                                                                                                                                                                                               |
| Entry-screen office directory                                                        | `apps/web/src/components/OfficeDirectory.jsx` (mounted in App's entry cluster; colleague `blurb`s in `officeCast.js`)                                                                                                                                                                                                                                                                                                                           |
| User display name (editable, reactive)                                               | `apps/web/src/state/userIdentityStore.js` (`resolveUserName`, persisted `archislop:user-name` via `officeAmbienceStorage.js`), edited through `apps/web/src/components/NameTag.jsx`                                                                                                                                                                                                                                                             |
| Orientation voice showcase (click-only)                                              | `apps/web/src/hooks/useIntroNarrator.js` + `apps/web/src/components/IntroVoiceButton.jsx`; shared Cloud-audio fetcher `apps/web/src/utils/officeSpeechClient.js` (also used by `OfficeLayer`)                                                                                                                                                                                                                                                   |
| Ambience store (useSyncExternalStore)                                                | `apps/web/src/state/officeMomentStore.js`                                                                                                                                                                                                                                                                                                                                                                                                       |
| Director hook (cadence + caps)                                                       | `apps/web/src/hooks/useOfficeAmbience.js`                                                                                                                                                                                                                                                                                                                                                                                                       |
| Run-reaction hook (colleague pings you about the run you just made)                  | `apps/web/src/hooks/useOfficeRunReactions.js` (pure `planRunReaction` brain; App bumps `runSignal` from `triggerCompletionDelight`; delivers an IM through the shared ladder)                                                                                                                                                                                                                                                                   |     |
| Shared moment delivery (both producers)                                              | `apps/web/src/utils/officeMomentDelivery.js`                                                                                                                                                                                                                                                                                                                                                                                                    |
| Desk verbs (player-initiated)                                                        | `apps/web/src/hooks/useDeskActions.js` + `apps/web/src/components/DeskActionsDock.jsx`                                                                                                                                                                                                                                                                                                                                                          |
| Cast tiers (team / senior / office)                                                  | `apps/web/src/utils/castTiers.js`                                                                                                                                                                                                                                                                                                                                                                                                               |
| Day One entry framing                                                                | `apps/web/src/components/DayOneBadge.jsx` + attributed `controls.prompt.starters` (`TopicStarters.jsx`)                                                                                                                                                                                                                                                                                                                                         |
| Meeting playback state machine                                                       | `apps/web/src/hooks/useMeetingPlayback.js`                                                                                                                                                                                                                                                                                                                                                                                                      |
| Chrome                                                                               | `apps/web/src/components/OfficeLayer.jsx` (+ `DeskActionsDock`, `OfficeInboxDock`, `OfficeImPing`, `OfficeMessenger`, `OfficeWalkBy`, `CoffeeBreakOverlay`, `OfficeBattleOverlay`, `CallMeetingPicker`, `MeetingInviteToast`, `MeetingOverlay`)                                                                                                                                                                                                 |
| Window management (draggable shell + global focus z + center open)                   | `FloatingWindow.jsx`, `hooks/useDraggablePosition.js` (+ `utils/viewportBounds.js` `center`), `hooks/useOverlayLayer.js` + `state/overlayStack.js` (global focus elevation so desk menus / level panel / office windows cover each other by last focus), `state/floatingWindowControl.js` (programmatic position reset)                                                                                                                         |
| Office XP reducer                                                                    | `applyOfficeEvent` in `apps/web/src/state/runGamificationStore.js`                                                                                                                                                                                                                                                                                                                                                                              |
| Minutes → Thinking pane                                                              | `officeMinutesToInsightEntry` in `apps/web/src/utils/appInsightHelpers.js`                                                                                                                                                                                                                                                                                                                                                                      |
| SFX                                                                                  | `playMailChime` / `playYouveGotMail` / `playImPing` / `playFootsteps` / `playCalendarDing` / `playMeetingJoinBlip` / `playBattleBell` / `playVictoryDing` + soundscape / diegetic cues via `officeCuePlayers.js` (`playOfficeCue` / `playPropCues` — sample-first for keyboard / paper / printer / chair / watercooler / espresso / vending; synth for elevator / phone / mouse) in `apps/web/src/utils/agentChimes.js` + `officeCueSamples.js` |
| Walk-by / meeting / battle / coffee narration                                        | `apps/web/src/utils/officeNarration.js` + `POST /api/office/speak` (`apps/server/src/agents/officeTts.js` Chirp3-HD default with a Chirp3-HD → Neural2 → WaveNet → Web Speech fallback ladder; zh-TW is WaveNet-only — no cmn-TW Chirp voices; `OFFICE_TTS_VOICE_TIER=chirp3\|neural2\|wavenet` pins the ladder top); emails/IMs stay silent; Admin menu **Headphones** posture (not a Voice toggle)                                            |
| Messenger open signal (presence strip → Slop Chat)                                   | `apps/web/src/state/officeMessengerUiStore.js` (`requestOfficeMessengerOpen`; mirrors `officeDirectoryUiStore`) — shell chrome opens the window without prop-drilling through `OfficeLayer`                                                                                                                                                                                                                                                     |
| Presence follow                                                                      | `presenceFollowOf` in `apps/web/src/utils/officePresence.js` → `standUp` \| `messenger` \| `stay`                                                                                                                                                                                                                                                                                                                                               |
| What of _your_ work the room is showing (your monitor, whiteboard, glass-room table) | `apps/web/src/utils/officeFloorBoard.js` (`boardFrom` — pure, DOM-free, one derivation for all three surfaces), sampled by `apps/web/src/hooks/useOfficeBoard.js` on run / stand-up / meeting and **never subscribed** (the office must not re-render while you type); art in `officeFloor/isoArt.jsx` (`IsoPanelInk` / `IsoTopInk`); the readable half is the whiteboard's `lineYours` / `detailsYours` copy in `officeCast.js`                |
| Walking to a set piece / huddle and back afterwards                                  | `apps/web/src/utils/officeFloorCommute.js` (pure `out ▸ there ▸ home` machine) + `officeFloor/useFloorCommute.js` + `officeFloor/FloorCommuters.jsx`; merged into `awayIds` by `officeFloor/useFloorAway.js` so the desk stays empty for the whole trip. The glass-room meeting still cuts — its chairs are behind sealed glass                                                                                                                 |
| Narration roadmap (TTS follow-ups)                                                   | [`docs/office-narration-roadmap.md`](office-narration-roadmap.md)                                                                                                                                                                                                                                                                                                                                                                               |
| App integration                                                                      | one `<OfficeLayer/>` mount via `apps/web/src/features/shell/OfficeLayerSlot.jsx` (ADR-0005 shell split)                                                                                                                                                                                                                                                                                                                                         |

## 10. Future roadmap (beyond v1)

1. ~~**Compliance-training minigame**~~ — ✅ **shipped**. "Working Safely With Diagrams — Module 3
   of 11" is a real, fillable A2UI gauntlet: `POST /api/office/training` has Linda author the form,
   it is validated through `parseFormsA2ui` (the same gate the `forms` slot uses), and it renders in
   a new `training` `FloatingWindow` kind via the **interactive** `FormsRenderer`. Two forms per
   sitting (`TRAINING_STEPS`, shared) — the module, then the attestation the module generated —
   then XP, the `complianceOfficer` achievement, and a certificate email whose last line makes
   Module 4 overdue.

   Four things are load-bearing and easy to undo by accident:
   - **The document never touches the user's `forms` slot** (ADR-0010 — the cast produces no slot
     content). It lives in `useOfficeTraining`'s state. `officeTraining.test.jsx` pins it by
     asserting the feature has no _import path_ to a slot mutator, not merely that this flow
     avoided one.
   - **Do not pass `preview`.** That prop is the thinking-pane read-only mirror and it early-returns
     out of `FormsRenderer`'s action handler — a preview module renders perfectly and silently
     refuses to submit.
   - **Do pass `exportable={false}`.** The PNG exporter registry is a `Map` keyed by content type
     and unregistering is identity-matched, so a second live forms renderer hijacks the slot's
     Export-PNG and then fails to hand it back on unmount.
   - **Nothing persists.** Closing the window discards the module. Abandoning a compliance training
     halfway is the most realistic thing this feature does, and it keeps the state model to one
     `useState`.

   `OFFICE_TRAINING_LLM_CAP` (2, in `officeCadence.js`) buys exactly one personalized sitting;
   after that — or on an unconfigured server, or on a document the allowlist rejects —
   `officeTrainingModule.js` serves the canned forms. Those are held to the same contract: a test
   parses them through `parseFormsA2ui`, because a fallback that fails validation degrades into the
   error state the fallback exists to prevent.

2. ~~**Phishing test**~~ — ✅ **shipped**. Sasha's bait (`email-ciso-phishing-bait`, senior bank)
   carries deliberate tells — "Dear Valued Colleauge", "Our system have detected", a 24-hour
   deadline. The reading pane offers **both** endings: click the fake link (achievement
   "Security Incident #1", Sasha's IM, and auto-enrolment in item 1's module — the chain is the
   payoff) or **Report phishing** (XP plus Sasha's approval). The link is a `<button>` styled as a
   link: there is nowhere to navigate and nowhere it should be able to. Each bait email is
   one-shot per session, or the inbox fills with identical enrolment emails.

   The set-piece markers (`training: 3`, `phishing: true`) are template _fields_, not text, so the
   locale slot-fill test sails straight past a missing one and the whole set piece silently
   disappears in that locale — `officeLocale.test.js` now pins them across all three bundles.

3. **Performance review** — quarterly A2UI self-assessment pre-filled from real gamification stats.
4. ~~**All-hands**~~ — ✅ **shipped**. Belson hosts, the whole cast attends, nothing is decided,
   confetti. Its own once-a-session budget (`OFFICE_ALL_HANDS_PER_SESSION`) so it never eats the
   ordinary meeting invite, and it needs a diagram for the same reason a walk-by does.

   **The design decision worth carrying: the roster and the speakers are different lists.**
   `attendees` had always meant both "who is in the room" and "who may be scripted" — at every
   other roster size those coincide. An all-hands is where they come apart: sixteen attend, four
   speak. The two obvious routes both cost more than they look:

   - _Raise `MEETING_MAX_ATTENDEES` to 16_ — a shared-schema change that also lets **every**
     ordinary meeting seat sixteen, and asks the model to give sixteen people lines inside
     `MEETING_MAX_BEATS` (14). Most attendees would get no beat, and `normalizeMeetingScript` would
     be silently dropping the overflow.
   - _A parallel all-hands endpoint_ — a second copy of the meeting machinery to keep in step.

   Instead, `/meeting` gained an optional **`audience`**: everyone present who will not speak. The
   speaking roster stays bounded by `MEETING_MAX_ATTENDEES`, so **the shared schema did not move at
   all** — the meeting request schema is route-local (`routes/office.js`), the same property that
   made the §11 office log cheap to thread. `meetingAllHandsRules` names the audience _by
   speakerId_ and forbids them one in the same breath, because a beat from a speaker outside the
   attendee list is dropped and the script then comes up short of `MEETING_MIN_BEATS` — a cancelled
   meeting rather than a big one. The overlay renders them as a separate dimmed wrapping row rather
   than more film-strip cells: the strip highlights the active speaker, and an audience member can
   never be one.

   "Nothing is decided" is a prompt rule, not a hope: substantive beats must still name real
   diagram labels (that is the accidental competence the parody runs on), but every one of them has
   to resolve into more process — a working group, a task force, a commitment to circle back.

5. ~~**The Re-org**~~ — ✅ **shipped** (the org-chart half; the title/accent reshuffle is
   deliberately _not_ built — it was scoped as optional polish and turns heavy fast). Barker emails
   the Conjoined Triangles of Success, and its **Do-it goes through the ordinary `onAdoptPrompt` →
   `submitIntentWithPrompt` path**, so the new org chart lands as a normal, undoable,
   revision-history-safe Mermaid diagram that the human commissioned. The product satirizing itself
   without the cast ever authoring a slot (ADR-0010). Cost: one email template plus its three
   locale mirrors — the whole feature is its `actionPrompt`, which is why
   `officeLocale.test.js` now pins `actionPrompt` presence across bundles.
6. ~~**Office soundscape**~~ — ✅ shipped: keyboard clatter, distant printer, espresso machine
   (see §6 "Soundscape"). **Extended 2026-07-27** with a continuous room-tone bed and baked
   ElevenLabs samples for the seven cues synthesis loses on (see §6 and
   [`docs/audio-assets.md`](audio-assets.md)). Outstanding: `ROOM_TONE_GAIN` has been balanced
   against the cues on paper and approved from a rendered mix, but never tuned by ear in the
   running app — that is a one-constant change in `officeRoomTone.js`. Natural next steps, in
   rough order of value: per-room beds so the isometric floor changes character as you move
   (meeting room, kitchen — 300 credits each), and a second variant for the highest-weight cues
   (`keyboard` fires ~4× more often than anything else, so it wears first).
7. **Seasonal events** — Q4 budget freeze (Auditor rampant), Hackathon week (SLOPITECT rampant),
   "no-meeting Wednesday" (meetings double).
8. **Multiplayer watercooler** — real external MCP agents (System B) join coffee breaks alongside
   the fictional cast via the session event bus. Superseded by the full multi-human design spec:
   [`docs/multi-human-office.md`](multi-human-office.md) (backburnered; adopted decisions + vocabulary).
9. **Desk booking / hybrid days** — some days a colleague "isn't in" and IMs instead of walk-bys.
10. ~~**Meeting escalation ladder**~~ — ✅ shipped: WG → steering committee → CAB hearing (§10.10).
    A completed meeting that is below the top of the ladder offers to carry the same change up a
    level; the roster is scripted, not a picker. The CAB is the one meeting that decides — a
    provisional verdict, **CHANGE APPROVED (WITH CONDITIONS)**, with its own XP award and
    achievement — but every condition resolves back into more process, never straight to "shipped"
    (ADR-0010).
11. **The Consultant's invoice** — while the Consultant is in any meeting, the Damage Report ticks
    visibly per minute.
12. ~~**The Night Shift standup**~~ — ✅ **shipped**. The scheduled fleet (the NFR routines and
    feature automations) is cast as the night crew. A kanban on the north-west wall shows, from
    across the room, who shipped, who clocked in with nothing to merge, who did not clock in, and
    who is on leave; pressing it opens the board card with each crew member's summary and PR
    links. A one-time invite each morning offers the standup itself, hosted by Pam, where the crew
    report in "yesterday, today, blockers" form. Everything is read from the fleet's own ledgers
    at build time, so the office reports what the product did to itself overnight without asking
    GitHub, a model or the server. Gotchas: `docs/agents/domains/office.md` ("The Night Shift
    board reads the fleet's ledgers").
13. ~~**The building: an elevator and the Machine Room**~~ — ✅ **shipped**. Reception has
    elevator doors; call it, walk over, pick a floor. **B1 is the Machine Room**, where the night
    crew live as racks — one per routine, lit green for a night that shipped, amber for a run that
    merged nothing, dark with one red lamp for a no-show, dim violet for parked — read from the
    same columns as the kanban upstairs. Walk up to a rack to read its night, with its PRs and the
    way to the board. **4, Leadership** is on the panel and locked until Chief Slopitect Officer
    (Lvl 10); at Lvl 10 it is still being fitted out ("Facilities says Q3"). Anything you agreed
    to upstairs brings you back up. Gotchas: `docs/agents/domains/office.md` ("A second floor is
    its own plan and its own stage").

## 11. Agency & reactivity doctrine (adopted 2026-07-25)

Decisions from the design grilling; canonical vocabulary in [`GLOSSARY.md`](../GLOSSARY.md)
(entries: _Sign-off rule / one-producer model_, _Pitch_, _Reactive vs. ambient_, _Office log_,
_Working memory_, _runWalk_, _Two-beat proximity_, _Their own work_). The isometric floor design is
[`office-isometric-mode.md`](office-isometric-mode.md); the locked continuity slice (working memory +
floor run-walk, implementation pending) is [`office-continuity.md`](office-continuity.md) and
[ADR-0013](decisions/0013-office-continuity.md); the backburnered multi-human future is
[`multi-human-office.md`](multi-human-office.md).

- **One producer, many commentators.** The human's pipeline is the sole producer of slot
  content. The built-in cast (all tiers) never generates DSLs or code and never initiates
  runs — they comment, pitch, and chat. Contractors (explicitly invited external MCP agents)
  keep their validated-proposal path. The discovery loop stays exactly as-is: the user
  decides what they work on.
- **Pitch / proposal split.** A cast suggestion is a **pitch** — instruction + rationale,
  attributed, persistent as a card in the unified review queue; accepting it triggers a run
  through the user's own pipeline, attributed to the pitcher. Today's ephemeral "Do it"
  `actionPrompt` is the pitch's ancestor. Concrete validated **proposals** remain
  contractor-only.
- **Reactive vs. ambient spend.** Ambient (timer-driven) content stays canned-heavy on the
  existing tiny budget. _Reactive_ content — anything the user initiates or directly answers
  (IM/DM replies, email replies, walk-by responses, meeting interjections) — is **always
  LLM** in persona voice, under a generous per-session reactive cap, degrading in character
  when exhausted ("gotta run, sprint planning 🏃"), never with an error. Carve-outs by
  character design: Ticket Bot Dave stays 100% canned (being a bot is the bit); battles and
  coffee scenes stay canned theater. Note the split is about **who started it**, not about where
  somebody is standing: a colleague who has ambiently wandered to the printer costs nothing while
  they are loitering, and walking up to talk to them (isometric slice 12) is ordinary reactive
  spend through the same `imSomeone` path — you crossed the room for it, which is what makes
  reactive spend self-limiting.
- **Context contract.** Reactive calls carry: token-capped per-character thread memory; the
  **office log** (a rolling client-built digest of runs, pitches, meetings, notable
  moments — what makes six voices one office); deliverable context (source, labels, last-run
  summary); persisted across reloads (capped localStorage). **DM privacy:** a character never
  sees the user's threads with other characters.

  **Partly shipped.** `apps/web/src/state/officeLogStore.js` records the day (runs, pitches,
  walk-bys, emails, chats, coffee, battles, meetings, huddles) and
  `apps/web/src/utils/officeLogDigest.js` renders it as capped English prompt lines. It reaches
  `POST /api/office/moment` as the `officeLog` field and lands in the prompt through
  `buildOfficeLogBlock` (`officePersonas.js`), so IM replies and walk-bys can refer back.
  Three deliberate lines were drawn while building it:

  - **DM privacy is enforced in the digest, not by convention** — a `chat` entry stores who,
    never the body, and `officeLogDigest.test.js` pins it. Email _subjects_ do appear: in the
    fiction a subject line is office gossip and a direct message is not.
  - **The log is day-stamped** (`readOfficeLog`). A reload should not cost the office its
    morning; yesterday recounted as today is a character being wrong. Slop Chat scrollback is
    deliberately _not_ day-stamped — a messenger that forgets overnight is a broken messenger.
  - **The digest is always English** and names cast ids, because it is prompt context rather
    than UI copy; `buildOfficeLanguageRule` still owns output language.

  **Every office LLM surface now carries it**: `/moment`, `/meeting`, `/huddle`,
  `/meeting/interject`, and `/advisor/suggest`. The block itself is
  `apps/server/src/agents/_lib/officeLogPrompt.js` — in `_lib/` because the two prompt systems
  are deliberately kept apart (`officePersonas.js` owns dialogue contracts, `advisorPrompts.js`
  owns the `{suggestion, highlightIds, kind}` envelope) and neither should import the other.

  It ships with **two rules, not one**. Dialogue surfaces get "glance back at one thing if it
  lands naturally, never summarize the day". The advisor gets `purpose: 'work'` — the opposite
  instruction: _do not mention it at all_, use it only to avoid re-proposing what the user just
  did. A suggestion is one fragment under 80 characters that must name a visible label; invited
  to reference the day, it spends that budget on chit-chat and stops being a suggestion.

  **The same entries, read twice.** The digest is the office's _shared_ memory and it is
  budgeted as one — 12 lines, 700 characters, dropping from the front — so a colleague's own
  history with the user competes with everything else the office did, and by mid-afternoon it
  has scrolled off. The one person who should remember your four exchanges is the one who
  cannot. `buildOfficeRelationship(entries, colleagueId)` is a second **projection** over the
  same store (no new state, no new write path, still only recording — ADR-0010) answering the
  narrower question that survives that budget: counts, recency and texture for one speaker,
  shipped as `officeRelationship` and rendered by `buildOfficeRelationshipBlock`.

  - **Only `/moment` takes it.** It is the one office surface with a single speaker; "your
    history with them" has no referent across a meeting roster, and the advisor is excluded for
    the same reason `purpose: 'work'` exists.
  - **Only the four kinds that name a colleague** (`email`, `chat`, `walkby`, `pitch`).
    `battle` is deliberately out: its id rides in `detail` as the _winner_, so counting it would
    mean reading one kind's detail as an id, and the fact is about the argument rather than
    about the two of you.
  - **No history means no block**, same as the digest — "we have not spoken today" is not a
    thing anyone remarks on in an office they have sat in all day.

  **Its rule had to be rebalanced, and the first draft was measured inert.** Written as three
  prohibitions (don't recite, never count back, say nothing if nothing earns it) against one
  hedged permission, an audition against a fixed diagram could not tell its arm from the
  control at all — same register, same openers, no sign the block had been read. Prohibitions
  crowd out a hedged instruction, and "say nothing if nothing earns it" is a blanket licence to
  ignore the block, which is the branch a model takes. Leading with the **register** in the
  imperative ("you have already dealt with this person today, so do not talk to them like a
  stranger; pick up mid-thread"), keeping the single load-bearing guard and dropping the escape
  hatch makes the arms separable — fewer greetings, mid-thread openers ("re: the reject
  branch", "okay but real talk", "finally"). The effect is **modest and was measured on one
  fixture at n=5 per colleague**, so it is worth re-auditioning before anybody builds on it.
  The failure the guard exists for — counting the history back at the user — ran **1 in 27**
  against 0 in 27 for the control.

  **"Their own work" is now the fourth block** (`officeDeskWork`, 2026-09-10). `officeDeskWork.js`
  had carried a `look` and a `doing` per cast member since slice 13, shown when you peek over a
  shoulder and fed to no prompt at all; `deskWorkPromptLines` turns the two closed sets into two
  sentences and the moment funnel ships them on every `/moment`. It is the only block on that
  request that is about the **speaker** rather than the user, which is why it sits last — the
  ordering argument is narrowness, and one person's own afternoon is narrower than anything they
  share with you.

  **Its rule was measured inert too, in exactly the same way, and the fix was the same fix.** The
  first draft closed with two prohibitions ("never describe your own work at them", "never claim
  it touched their diagram") against one hedged permission ("let it colour how you sound"), and an
  audition against a fixed diagram at n=4 × 3 colleagues could not separate it from the control:
  **0 of 12 either side** carried a first-person present-activity clause, and only one line of
  twelve showed the block at all. Re-led with the register in the imperative ("answer them from
  inside that — let it show; half a clause is plenty") and cut to the **one** guard the
  measurement justifies, the same audition ran **0 of 12 control → 6 of 12** (nearer 10 by eye:
  "i'm on hour two of a call about a call", "sorry alex, mid-printout here", "my terminal and i
  are still arguing"), at slightly _shorter_ mean length, 271 → 258 chars. That the drafting rule
  reproduced itself on a second block, unprompted, is the strongest evidence this domain has that
  it is a real property of these prompts and not a one-fixture artefact.

  The guard that survived is the diagram one, and the audition says it was the right one to keep:
  the risk this block carries is the situation-fabricates-a-delta failure (8 of 12) wearing a
  different hat, since a circumstance is precisely what a model will invent a consequence for.
  Measured **0 of 12 in both arms** — the block did not buy a fabrication.

  Still open: deliverable context (last-run summary).

  **The context contract had a hole beside the log, and it was the harder one to see.** The log
  answers "what has happened today"; nothing answered **"why are you speaking right now"**.
  `kind` says what shape a moment takes and `userMessage` says what it is answering, but between
  them sat every moment the user physically _caused_ without addressing anybody — and for those
  the prompt's default framing is a cold open ("MUST SURPRISE", avoid every recent angle), which
  is exactly right for a timer and exactly wrong for something you crossed the room to trigger.
  The model was being asked to open a conversation it was in fact continuing, so the line came
  back a non-sequitur: right voice, right diagram, no connection to what had just happened —
  and worst precisely when the user was paying most attention, because they had just done
  something.

  `situation` closes it: an optional, **enum-bounded** field on `POST /api/office/moment`
  (`OFFICE_MOMENT_SITUATIONS` in `packages/shared/src/officeScript.ts`) that selects one rule
  block in `buildMomentSystemPrompt`, restated in one terse line at the end of the user prompt
  for the same recency reason `buildOfficeLanguageReminder` exists. Four things are deliberate:

  - **A closed set, not free text.** Client-supplied prose interpolated into a system prompt is
    an injection surface for no benefit — the server already knows how each circumstance should
    read, and keeping the phrasing in `officePersonas.js` keeps tone and locale beside the rest
    of the voice. The route 400s an invented value.
  - **Absent is the honest default.** Every ambient, timer-driven moment omits the field and
    keeps the cold-open framing it was written for. This is the § 11 split expressed on the
    wire: the field only ever appears on the reactive side.
  - **A reply beats a situation.** They contradict each other outright — the dwell block's whole
    premise is that nothing has been said — so `isReply` suppresses it. No caller sends both
    today; the guard is what keeps that from being something a future one has to know.
  - **Two situations, because two surfaces were blind.** `dwell` (isometric slice 19 — you have
    been standing next to somebody for five seconds) and `run` (a run has this second landed, the
    trigger `useOfficeRunReactions` exists for and never told anybody about). Adding a third is a
    constant, a rule block and a reminder line.
  - **A situation may say why you are speaking, never what you cannot see.** Learned by
    auditioning the field for the first time (36 real DeepSeek calls, three colleagues, one
    _fixed_ diagram, `situation` the only variable). `dwell` read right out of the box — 12 of 12
    acknowledged the hovering in voice. `run` did not: it had ended the user prompt with "React to
    what changed", and since the prompt carries **no diff — only the current diagram** — the model
    obligingly invented the change in **8 of 12** samples ("you added the rejection branch", "the
    archive got a cylinder", "the new validate branch"), every one of them describing something
    that had always been there. The same prompt with **no situation at all fabricated 0 of 12**,
    so the field was _causing_ the failure, and the block's own guard against blandness ("React to
    the WORK, not to the fact that work happened") made the invention more specific rather than
    less. This is strictly worse than the non-sequitur `situation` was added to fix: a cold open
    reads as absent-minded, while a confident wrong account of what you just did reads as a lie,
    in the same spotlight. The fix is one bullet and one reminder line telling the model it can
    see the diagram only as it stands — after it, 0 of 12, with the reactions no less specific.
    The general rule: tell a situation the **circumstance** (it is why they are pinging _now_);
    never tell it a **delta the prompt does not carry**.

  - **`runWalk` shipped in v1.** A run landing while the user is idle on the floor
    cannot reuse `run` (silent IM) or `walkover` (they answered a shout). Spec:
    [`office-continuity.md`](office-continuity.md). Adding a situation is still the usual
    four-place contract: enum, `isSpokenMomentSituation`, rule block, reminder.

- **The medium rule: speech is spoken, writing is read.** The ambient/reactive split decides
  _how much a line costs_; this one decides _whether it reaches a voice at all_, and the two are
  independent. A colleague standing in front of you gets a voice — walk-bys, meetings, battles,
  coffee, huddles, desk and floor talk, dwell remarks, overheard shop talk. An **email or a Slop
  Chat™ message does not**, because in an office you read those yourself. Nobody recites their
  inbox at you, and a message the user _typed_ coming back in somebody's voice is the single
  clearest tell that nothing in the room is real.

  Text is the **fallback channel, not the primary one.** With narration on and CC off the balloon
  is suppressed for anything actually spoken (`shouldShowSpokenText`), so voice carries the line
  and the bubble exists for when voice cannot: TTS off, TTS failed, or a user who wants captions.
  That ordering is why bubble _geometry_ is no longer worth optimizing (isometric § 6 rules 29 and
  32 are closed on exactly this reasoning) — and why **captions are not therefore removable**.
  They are the accessibility path and the failure path; "voice-first" is a statement about which
  channel leads, never about deleting the other one.

  **The rule lived as a comment for a year and was false in one renderer the whole time.** Both
  media share a single `imHistory`, told apart only by `channel` — and `pushOfficeImPing` omits
  the field entirely for `'im'`, so _written is the unmarked default_ and any consumer that
  forgets the question treats writing as speech rather than the other way round. The desk asked
  it; the floor did not. So walking up to somebody lifted their newest **typed** message into a
  balloon over their head and read it aloud in their voice — worst on a restored session, since
  `persistImHistory` keeps Slop Chat lines only, which means after any reload every candidate the
  floor could find was written. A message from another day, delivered as though they had just
  thought of it. Two renderers of one conversation disagreeing about what the conversation _is_
  is precisely what ADR-0011 rule 1 forbids, which is what settles it without appeal to taste.

  `isSpokenLine` (`officeImThreads.js`) is now the one answer, the exact complement of
  `isSlopChatMessage`, and `officeVoiceMedium.test.jsx` pins it — including the companion claim
  that the floor still speaks what was genuinely said, without which "it never voices an IM" is
  satisfied by a floor that has gone silent altogether.

- **Overheard is a third category, and it is not a hole in the ambient/reactive split.** The
  split asks _who started it_, and both its answers assume the line is aimed at the user: an
  ambient one interrupts them, a reactive one answers them. Isometric slice 22 ships the first
  line in this office aimed at **somebody else** — a colleague stops at the printer and the
  person whose desk is beside it replies, while the user happens to be stood near enough to
  catch it. It is timer-adjacent (a wander trip starts it) and so cannot be reactive, yet it is
  not what the ambient budget was written to restrain either, because nothing is asked of the
  user and nothing can be answered.

  Two clauses keep it honest, and dropping either turns it into the failure this doctrine
  exists to prevent:

  - **Canned, always.** Reactive spend is licensed by the fact that a bank cannot fake a reply
    to a sentence somebody typed. Nobody typed anything here, and this office's two existing
    overheard performances (coffee scenes, cubicle battles) are already carved out as canned
    theatre — an overheard exchange is a third one, staged in the room rather than on a card.
  - **Nothing exists unless the user is in earshot.** This is the load-bearing half. The
    isometric floor's rule is that ambient movement never speaks (slice 11: "a wanderer with
    something to say is a walk-by"), and `CLAUDE.md` states the durable form — do not give
    ambience a second reason to talk. Making the _user's position_ the trigger is what keeps
    that intact: the room never chatters to itself in a corner nobody is in, so the voice is
    still spent on where the user is rather than on a clock. An overheard line that fired
    regardless of where they were standing would be exactly the timer-driven chatter this
    program spent eight slices unwinding, wearing a two-hander's hat.

  Practical consequence for anything that comes next: **an overheard line may never ask for
  anything.** No question the user could answer, no Do-it, no thread, no unread count — the
  moment it acquires one it is addressed to them, which makes it a walk-by, and walk-bys belong
  in the moment store (ADR-0011 rule 1). Pinned in `apps/web/test/officeFloorContracts.test.js`.

  **Slice 23 tested that clause and did not break it, which is worth recording because it looks
  like it should have.** Standing in the ring now offers _Join in_, and an offer is plainly
  something the user can act on — so why is that not the exchange asking for something? Because
  **joining is a walk, not a reply**. The offer carries two seat ids and a prop kind and none of
  the exchange's text; pressing it runs the ordinary talk verb, the same one a double-click has
  run since slice 8; and the composer opens **empty**, so nothing is said on the user's behalf
  and nothing they overheard is answered. The line still asks for nothing — the _room_ points at
  a door. The distinction is the reusable part: a surface may offer a way to start something of
  the user's own without the ambient thing it sits next to becoming addressed to them.

  Its budget follows the split above rather than an exception to it. Joining costs **nothing of
  its own**; the conversation it opens is the existing reactive ladder, paid for the moment the
  user types — which is self-limiting exactly as § 11's reactive class is supposed to be.

- **Their own work.** Each character carries a slowly-evolving _fictional_ workload they
  reference and can discuss when asked — conversational color (and, later, desk-peeking
  visuals on the floor), never a real pipeline.

12. ~~**Locale bundles**~~ — ✅ shipped: the full office copy bank (colleague titles, canned
    emails/IMs/walk-bys/coffee scenes/battle scenes, meeting copy, chrome strings, quick replies,
    `{label}` slot fallbacks) localizes to en-AU / zh-CN / zh-TW via `office.*.js` bundles merged
    in `getUiLocaleBundle.js` and applied through `setActiveOfficeBundle`. Template ids stay
    aligned across locales so the seen-template memory survives locale switches. Server-side (LLM)
    moments now follow the same locale — see item 16.
13. ~~**Cubicle battles**~~ — ✅ shipped (see §4 "Cubicle battles"). Future escalations: best-of-three
    rematches with a running score, stakeholders wading in as tag-team partners, an LLM battle mode
    that argues about the user's actual diagram, and betting XP on the outcome before the first line
    lands.
14. ~~**Walk-by / meeting narration (Web Speech)**~~ — ✅ shipped: per-cast pitch/rate profiles in
    `officeNarration.js`; emails stay silent; Admin menu **Headphones** posture (macro over
    narration / soundscape / captions).
15. ~~**Google Cloud WaveNet TTS + overheard battles/coffee**~~ — ✅ shipped: `POST /api/office/speak`,
    `officeTts.js` cast map, client prefers cloud MP3 with Web Speech fallback; cubicle battles and
    coffee scenes are spoken (emails/IMs stay silent). Default tier is **Chirp3-HD** where Google
    publishes it (en-\* and zh-CN / `cmn-CN`); **zh-TW stays WaveNet** — Chirp3-HD has no `cmn-TW`
    voices (`CHIRP_LANG_CODE` deliberately omits `zh-TW`). Each `/speak` walks a runtime **fallback
    ladder** — Chirp3-HD → Neural2 → WaveNet → the client's Web Speech "system voice" — so any
    single tier's outage degrades silently. `OFFICE_TTS_VOICE_TIER` pins the top (`chirp3` default,
    `neural2`, or `wavenet`). Chirp roster is one voice per speaker (`CHIRP3_VOICE_ROSTER`), with
    optional English accent overrides (`CHIRP3_ACCENT_LANG`, e.g. Dinesh → `en-IN`); Chirp carries
    rate but not pitch. Polish + caching ladder:
    [`office-narration-roadmap.md`](office-narration-roadmap.md).
16. ~~**LLM moments speak the UI locale**~~ — ✅ shipped: the client sends `uiLocale`
    (`officeDialogueLocale()`) on `/api/office/moment`, `/meeting`, and `/meeting/interject`;
    `buildOfficeLanguageRule` adds the directive to the system prompt and
    `buildOfficeLanguageReminder` restates it as the **last line of the user prompt**. Both
    placements are needed: with the rule only in the system prompt, short IM moments still came back
    in English because the persona voice blocks quote English catchphrases ("sorry if this is a dumb
    question") and the model copied them through. This is deliberately _not_ `promptLanguage.ts` —
    that infers language from the diagram's own script, which would keep the office English whenever
    the diagram is English. Cast language and TTS voice now agree, so `cmn-CN-Wavenet-*` reads
    Chinese text instead of pronouncing English phonetically.
17. ~~**Meetings you can look away from**~~ — ✅ shipped: `MeetingOverlay` has a **docked** mode
    (`🗕 Look at my screen`, persisted via `readOfficeMeetingDocked`) that shrinks the room to a
    corner card, drops `aria-modal`, and sets `pointer-events: none` on the backdrop so clicks reach
    the canvas — a real meeting doesn't confiscate your screen. Escape docks rather than leaves, so a
    stray keypress can't kill an in-flight meeting. On phones the docked room becomes a bottom sheet.
18. ~~**Slop Chat™ messenger**~~ — ✅ shipped: `imHistory` in `officeMomentStore.js` keeps every IM
    (capped at `IM_HISTORY_MAX`) independently of the TTL-expiring toast stack, so a ping missed in
    its nine seconds is still readable. `OfficeMessenger.jsx` renders per-colleague threads with
    unread counts, quick replies, and a composer that routes through the desk's existing
    `imSomeone` verb — replies come back through the same LLM/canned ladder as any other IM. Also
    non-modal. History now **persists across reloads** (`readOfficeImHistory` /
    `writeOfficeImHistory`, capped at `IM_HISTORY_MAX`, unread counts recomputed on hydrate);
    `channel: 'talk'` lines are excluded, because speech at your desk is not scrollback. The
    id counter resumes past whatever came back, or a restored thread collides with the first
    new message of the session. Threads also carry a **live per-colleague status**
    (`officeStatusOf` in `officePresence.js` — in a meeting / at your screen / mid-argument /
    getting coffee / at your desk / available), which is what the titlebar's "Now with 40% more
    presence indicators" had been promising since launch. Follow-up: per-thread "poke"
    targeting a specific colleague.
19. ~~**Coherent window management**~~ — ✅ shipped (taskbar removed): every floating office surface
    shares one window model. The shell is `FloatingWindow` (drag by the titlebar via
    `FloatingWindowDragHandle`, click-to-focus with a focus ring, viewport-clamped placement that
    reserves the mobile bottom chrome + safe areas, centered open defaults, and per-window position
    memory in `sessionStorage`). Stacking uses a **global focus z** in `overlayStack.js` (above the
    legacy group bands) so opening a desk menu / ArchiSlop level panel covers office windows, and
    focusing a floating window brings it back to the front — like a real windowing UI. Desk menus
    and the level panel portal to `document.body` so they escape the low `.bottom-chrome` /
    `.top-shell` stacking contexts. There is no separate Windows/Tidy-up bar; users drag and focus
    windows themselves. Follow-ups: minimise, remembering positions across reloads (currently
    per-session), and snapping a stranded window to the nearest foldable segment on unfold.
