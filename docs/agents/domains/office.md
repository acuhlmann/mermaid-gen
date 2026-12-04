# Office layer gotchas

**Scope.** The parody-OS desk frame, the isometric floor, the cast, office moments and set pieces,
narration and TTS, and the office locale bundles — `apps/web/src/components/OfficeFloor*`,
`officeFloor/`, `OfficeLayer*`, `DeskOs*`, `personaFaces/`, `apps/web/src/state/office*`,
`apps/web/src/utils/office*`, `apps/web/src/i18n/locales/office.*`, and the server's
`apps/server/src/agents/office*` / `_lib/office*`.

**Who loads this, and how.** One file, four readers — deliberately agent-agnostic:

| Agent           | Route in                                                                           |
| --------------- | ---------------------------------------------------------------------------------- |
| Claude Code     | `apps/web/src/components/officeFloor/CLAUDE.md` and `apps/web/src/state/CLAUDE.md` |
| Cursor          | `.cursor/rules/office.mdc` (glob-scoped, `alwaysApply: false`)                     |
| qwen and others | the index table in [`AGENTS.md`](../../../AGENTS.md)                               |
| any of them     | [`docs/office-parody.md`](../../office-parody.md) and the docs it links            |

**Why it is not in the root files any more.** 48 KB in `CLAUDE.md` and 27 KB in `AGENTS.md`, both
read in full at the start of every session in this repo. Nothing here got less important; it is
scoped to the code it describes. Add findings here, once — the rule requiring both root files is
retired for domain content (`docs/routines/README.md` rule 8).

**The one thing to internalise before editing anything here.** The office is built out of
_moments_, and almost every rule below is a consequence of two of them:

- **Ambient vs reactive** (§ 11). A timer interrupted you → stay canned-heavy. You started it or
  answered it → lean LLM, because a canned reply to a sentence you typed is the clearest possible
  tell that nobody is home.
- **Record, never trigger** (ADR-0010 consequence #4). The log, working memory and the errand all
  _record_. The moment any of them schedules or fires something, it has become auto-fix-on-idle in
  a new hat.

**Two globals every floor test that mounts inherits, and never names:** the wall clock and
`Math.random`. Pin both — `vi.setSystemTime(new Date(2026, 7, 11, 12, 0, 0))` and
`vi.spyOn(Math, 'random').mockReturnValue(0.75)` — or the suite passes in isolation and fails in
file order, or passes for 16 hours a day and fails for the other 8.

---

## Short form

The same findings, condensed — one entry each, naming the file it lives in. This is the operator
form that used to live in `AGENTS.md`; the long form below is the one that used to live in
`CLAUDE.md`. **They cover the same set**, and each has something the other lacks: the short form
carries the file and component names, the long form carries the measurement and the reasoning that
made each rule a rule.

Read the short form to find the entry you need, then its long-form counterpart before changing what
it names. Merging the two into a single pass is worth doing and is not urgent — it is a good
`improve` slice, not something to attempt while fixing a bug.

- **First paint is the prompt studio, not the floor.** `useOfficeBoot`
  (`apps/web/src/features/desk/useOfficeBoot.js`) starts `studioActive` unless the person
  last picked Office (`archislop:view-mode` = `office`, written by the switch) **and** finished
  orientation (`archislop:office-directory-seen`); `officeBootPending` starts false.
  `SimpleStudioSlot` (`apps/web/src/features/shell/SimpleStudioSlot.jsx`) is that intro.
  The shared `ViewModeSwitch` (`Simple | Office`, same top-bar spot on both screens) calls
  `enterOfficeLife`, which is what mounts `FloorArrival`; the desk's half calls
  `enterSimpleStudio` in the same hook, so the switch is two-way and state survives it.
  The reception card (locale endonyms, name badge, Check in) is unchanged once they opt in.
  Simple is the default even after orientation (2026-10-18). The studio canvas is editable:
  `StudioCanvasEditing` mounts the desk's radial menu and graph-edit chrome, filtered by
  `studioRadialActions` to rename/connect/link/delete/explain — no personas, and the
  persona hotkeys are off while `studioActive`. While a studio run is in flight,
  `StudioThinkingPeek` shows the last plan beats (`studioThinkingPeekLines`) over the empty
  canvas — a peek, never the pane, and it takes no clicks.
- **A soft errand is defined by the timer it does not have.** `errand` in
  `apps/web/src/state/officeMomentStore.js` (slice 26): Linda's email grows a **Go and find
  Chad** CTA, pressing it stands you up carrying one, and speaking to Chad on _either_ renderer
  settles it for 5 XP plus a log line. Three things look like oversights and are not. **No TTL,
  reminder or re-offer** — ADR-0010 consequence #4, since a quest that nags is the quietest way
  to break it. The email marker **raises nothing on arrival**; only the press does. And it is
  **not** in `hasActiveOfficeSurface`, which gates the ambient director — counting something
  with no expiry there would hold the office silent until you ran it. Its card is the **last**
  rung in `FloorCardSlot` and its narration replaces only the **at-rest** line: it is the first
  durable entry in two orderings built for momentary ones, so ranking it higher suppresses
  every transient offer and stops the live region reporting movement.
- **A refusal is a fact, and the asker is the only one entitled to hold it.** _Not today_ on an
  errand card called `dismissOfficeErrand` and that was the whole of it: Linda asked you to have a
  word with Chad, you declined, and nothing in the office held the fact that she had asked — so the
  one colleague with a reason to mention you had no fact to mention. Every other refusal in the room
  already had content (a declined break plays out in the kitchen without you, a declined battle
  too, walking into somebody's errand writes a beat they still have five minutes later), which made
  this the odd one out rather than the honest default. The beat is written on **`fromId` and nobody
  else**: Chad was never told, and a colleague who remembers a conversation that never reached them
  is the fabrication the situation rule below was measured on, arriving through memory instead of
  through a prompt. Three mechanics worth not re-deriving. `dismissOfficeErrand` **returns the
  errand it dropped**, for `settleOfficeErrand`'s reason — `fromId` is gone from the store a line
  later — and still writes nothing itself, because memory has one writer per edge.
  `apps/web/src/utils/officeErrandMemory.js` is that writer, a function rather than two lines in the
  floor's handler, so a desk-side drop costs no second derivation (ADR-0011 rule 1) — the press is
  on the floor today but what a refusal costs is renderer-agnostic. And it still owns **no timer**:
  the beat changes the next exchange with the asker if you start one, and cannot start one itself
  (ADR-0010 consequence #4), which is why a dropped errand is droppable in one press with no
  confirmation and no second ask. **The sweep is the number to re-measure, not the beat**: of the
  five player-side refusals the room has, **all five** now leave something behind — the meeting
  invite closed the list on 2026-10-27 at the same shape and a different surface
  (`apps/web/src/utils/officeInviteMemory.js`, the beat on the **organizer**, because a calendar
  decline is the one thing on this list that reaches exactly one person).
  **Amended 2026-11-29: the errand's own _yes_ was the last one missing, and this file's sentence
  "every refusal has content except this one" is how it stayed missing.** Running the errand —
  saying anything to the person you were sent to, in either renderer — wrote nothing on the asker,
  so Linda remembered the version of you who let it go and was a stranger to the version who went.
  `settleOfficeErrandWithMemory` (same module) writes `errandRun` on `fromId`, and the sweep to
  re-measure is now two numbers rather than one: of the **five** answerable offers on this floor,
  refusals recorded **5 of 5** (unchanged) and acceptances **4 of 5 → 5 of 5**. The long-form
  counterpart carries why the line says they went and never what they said.
- **The only refusal whose acceptance was already recorded was the one still writing nothing.** The
  walk-by bubble carries **Do it** and ✕ side by side, in both renderers, and
  `handleAdopt` in `OfficeLayer.jsx` has written `pitchTaken` on whoever's idea you used since
  working memory existed — while the ✕ beside it wrote nothing at all. A room that keeps its hits
  and forgets its misses is keeping score of itself, not remembering you.
  `apps/web/src/utils/officeWalkByMemory.js` is the writer (`pitchDeclined`), and three things in it
  decide the shape. **The gate is `actionPrompt`**, which is also exactly what renders the **Do it**
  button: with a prompt the bubble is a question and ✕ is an answer, without one it is somebody
  saying a thing and closing it means you read it — a beat there would invent a suggestion to have
  refused. **A clock is not a refusal**: `pushOfficeWalkBy` schedules its own 24 s expiry through
  the store's own mutator, so the writer sits in a module the **press handler** calls, and the
  timer cannot reach it by construction rather than by a check. And **two booleans, not an enum** —
  unlike `sceneDeclined`, `pitchTaken` and `pitchDeclined` can both be true of one colleague, and
  that reading is correct: you turned one idea down in the morning and used the next one, which is a
  relationship rather than a contradiction.
- **Reading somebody's screen is an aimed act, so it leaves a mark too.** Desk peeking was the last
  verb aimed at one named person that wrote nothing: you cross the floor, stand at their desk, read
  their monitor, they say a line about it — and two tiles later you were a stranger again.
  `apps/web/src/components/officeFloor/useFloorPeekMemory.js` writes one boolean beat (`peeked`) on
  the person whose screen you read, on **arrival** (`phase === 'looking'`, never the abandonable
  walk) and **once per peek** (latched on the colleague id, cleared when the peek ends — two visits
  are two beats, one long look is one). Three consequences follow with no further wiring, which is
  the argument for writing a _fact_ rather than a feature: `hasWorkingMemoryFact` turns true, so a
  later dwell spends the generous reserve (3) instead of the stranger one (2);
  `workingMemoryPromptLines` gains a line, so the next thing they say has something to say it from;
  and `listWorkingMemoryColleagueIds` holds them, so the ambient director's own weighted draw is
  likelier to pick the person you were reading — measured through the real `ambientSpeakerFrom` at
  **13.8% → 23.9%** (walk-by), **20.5% → 32.6%** (email), **24.6% → 38.8%** (IM) over 2 000 seeded
  draws each. The line says you looked and **never what was on the screen**: that is `deskWorkFor`'s
  answer and it already rides the same request on its own block, so naming it here would be one fact
  in two places and a claim about what you saw that the prompt cannot check. It is also the one beat
  writer that deliberately does **not** quote the line it heard — a peek's sentence is the single
  fixed string that colleague owns, and `deskWorkPromptLines` already refuses to send it for exactly
  that reason. `FloorPeek.jsx`'s header used to claim _"nothing about a peek reaches a store"_; it is
  corrected in the same change, because the sign-off rule it was defending forbids the cast producing
  **work**, and a memory of being looked at is not work.
- **A dismissal is not an answer, so the store must not guess which one it was.** The invite half of
  the rule above is where this becomes visible: `dismissOfficeMeetingInvite` has **four** callers
  and only one of them is a refusal — accepting clears the toast on the way into the glass room, and
  calling or picking your own meeting clears it to get it out of the way. A store function that
  wrote the beat itself would have told the next `/moment` you skipped a meeting you were walking
  into. So the store returns the dismissed invite and writes nothing, and the one caller that knows
  the press was a no owns the write; the negative case (accepting leaves no mark) is pinned beside
  the positive one, because it is the half a wiring mistake silently inverts. The same reading
  decides the **copy**: the toast has two refusals, the decline button and the propose-new-time gag
  where the organizer turns your counter-offer down 2.6 s later, and they differ in whose no it was.
  One line covers both by stating only what the office can see — the meeting was on your calendar
  and you did not go to it. A line that named which refusal it was would need a field the beat does
  not carry, which is `INTERRUPTION_PROMPT_LINES`' stated failure mode. It names **no meeting
  title**, for the lesson the whiteboard's hearsay note learned: an invite `title` is free text, a
  prompt line is capped at 200 characters on both sides, and a fixed sentence cannot spend somebody
  else's budget.
- **Declining a set piece leaves it running, and how it then _ends_ differs per scene.** Slice
  28 did this for the coffee break, slice 30 for the cubicle battle, and the second one is where
  the reusable rule is. A declined scene stays in the store, so it counts toward
  `hasActiveOfficeSurface` — and if it never reaches an ending the ambient director stays silent
  for the rest of the session. Pacing it (`useOfficeLayerPerformances` runs on
  `accepted || declined`) is **sufficient for the break and not for the battle**: `battlePace`'s
  `onDone` only raises `battleLinesDone`, and what actually clears the store is a click on the
  verdict panel, which is gated on `accepted`. So an unattended battle takes a second exit —
  `onBattleUnsettled` dismisses it, unsettled, paying no XP. Before adding a third joinable
  scene, ask **what clears it when nobody is watching**, not merely whether it is paced. Joining
  is per-scene for the same reason: a break has nothing pending so joining ends it, a battle has
  a question so joining hands you the casting vote (`accepted` raises the panel the battle
  already had). Copy is **one block per kind** (`sceneJoin`, `sceneJoinBattle`) — never a
  `{kind}` branch into a shared one, or a translator softening one reword the other. Note the
  kitchen and the cubicles are **2-4 tiles apart** against an earshot of 3, so the two offers'
  catchments genuinely overlap; the fix is the fixed scan order in `sceneJoinOfferFor`, never a
  second radius.
- **The office log records; it never triggers.** `apps/web/src/state/officeLogStore.js` is what
  lets the cast say "since this morning's thing". Writers hook funnels that already exist —
  `onOfficeEvent` in `useRunCeremony.js`, the moment-store push mutators, the adopt handler in
  `OfficeLayerSlot.jsx` — so **don't add an observer to feed it**. Making it schedule or trigger
  anything would be `auto-fix-on-idle` in a new hat, which ADR-0010 consequence #4 rules out. Two
  rules its tests pin: DM bodies never enter the digest (email subjects do), and the log is
  **day-stamped** while Slop Chat scrollback is not. It ships as `officeLog` on every office LLM
  surface via `apps/server/src/agents/_lib/officeLogPrompt.js`; pass `purpose: 'work'` for the
  advisor, whose 80-char envelope cannot afford the dialogue rule.
- **The log is read twice; the second read is a projection, not a store.**
  `buildOfficeRelationship(entries, colleagueId)` in `apps/web/src/utils/officeLogDigest.js`
  (bound as `getOfficeRelationshipWith`) answers "what have you and I been to each other today"
  — which the shared digest structurally cannot, being capped at 12 lines / 700 chars and
  dropping from the front, so a colleague's own history scrolls off by mid-afternoon. Ships as
  `officeRelationship` on `/moment` **only** (the one single-speaker surface) and covers only
  the four kinds carrying a `colleagueId`: `email`, `chat`, `walkby`, `pitch`. `battle` is
  excluded deliberately — its id sits in `detail` and means _winner_.
- **Office continuity (working memory + runWalk) shipped in v1.** Colleagues feel
  real because the same person remembers you, not because they talk more. Spec:
  [`docs/office-continuity.md`](../../office-continuity.md) and
  [ADR-0013](../../decisions/0013-office-continuity.md). Working memory records and never
  triggers. The only new initiation is a completed run (`runWalk` on the floor, IM at the desk,
  existing run-reaction budget). Adding a situation is still a four-place contract: enum,
  predicate, rule block, reminder — never reuse `run` or `walkover` for this beat.
- **In a prompt rule, prohibitions crowd out a hedged permission — lead with the register.**
  Measured: the relationship block's first draft put three "do NOT"s against one soft "let this
  colour how you sound" and auditioned **inert**, indistinguishable from its control arm. The
  worst offender is a blanket escape hatch ("say nothing if nothing here earns it") — the model
  takes that branch every time, and the block is only built when there _is_ something to use.
  Put the wanted behaviour first, in the imperative, and keep a single guard.
  **It replicated, unprompted, on a second block.** The desk-work block (2026-09-10) was drafted
  with two prohibitions against one hedge and auditioned inert the same way — 0 of 12 either
  side; re-led with the register and cut to one guard it went 0 of 12 → 6 of 12, at shorter mean
  length. Treat this as a property of these prompts, not a one-fixture artefact, and audition
  every new block against a control before believing it does anything.
- **A canned provoked reply is not dead copy — it is fed back into the next prompt.** A fallback line
  is written into working memory (`recordWorkingMemoryIfAsked(..., { theirs: body })`) and
  `workingMemoryPromptLines(colleagueId)` returns it as `they wrote back: …` inside the _next_ `/moment`
  request for that speaker. So flat fallback copy does not merely read flat once: it teaches the model
  to be flat for the rest of the visit, in the one channel where the user typed something personally.
  Sharpening the banks is prompt work, not cosmetics. Pins for it: `officeCannedBanks.test.js`
  (mechanical only — casting, slot names, retired strings, refusal shape; never a tone regex, see the
  entry below on why). **Which bank costs how many places** is the other half of this: only
  `OFFICE_WALKBY_FALLBACKS` and the ambient `OFFICE_IM_TEMPLATES` are mirrored into the three locale
  bundles, so a walk-by or ambient email line is a **four-place** change, while the four _provoked_
  banks (`OFFICE_IM_REPLY_TEMPLATES`, `OFFICE_TALK_REPLY_FALLBACKS`, `OFFICE_DWELL_FALLBACKS`,
  `OFFICE_EMAIL_REPLY_TEMPLATES`) have no bundle wiring at all and cost **one** place — which also
  means a zh-CN user is answered in English when they talk to somebody. Not fixed here; it is an i18n
  gap, not a register one.
- **A blanket cap on tone flattens the cast — cap the _target_ of the bite, never its presence.**
  `OFFICE_COLLEAGUES` (`apps/server/src/agents/officePersonas.js`) is pinned by
  `officePersonas.test.js` against bans like "never sarcastic" / "never mean" / "never cynical", while
  a guard scoped to the person ("never mean **to the user**") stays legal — the two are told apart by
  a negative lookahead, so the pin cannot be satisfied by re-wording the ban. Owner steer
  2026-10-24: the register is sarcastic, HBO _Silicon Valley_. Put an _interest_ in the individual
  card (the ceremony is the job; he is uninformed, not dumb) and do **not** add a clause to the shared
  tone tail — measured, the tail moved the two carded characters by ~nothing and moved `helpdesk`'s
  aim _down_. Numbers, method, and the premise the control arm refuted are in the long form below.
- **A new `/moment` context field is a two-place contract, and the scripted visit cannot see it.**
  `officeDeskWork` (`deskWorkPromptLines` → `officeMomentDelivery.js` → the route's zod restate →
  `buildOfficeDeskWorkBlock`) — no shared enum, so unlike a `situation` it is not four places. But
  it rides **only** on `/moment`, and the fixed visit has made **zero** `/moment` calls on every
  run since 2026-09-06 (`askedTheModel: 0`, twelve runs), so the acceptance instrument is
  structurally blind to any of them. Measure a context field with a two-arm audition and use the
  visit as the regression check, not the evidence.
- **A meeting's roster and its speakers are two different lists.** `POST /api/office/meeting` takes
  `attendees` (scripted, bounded by `MEETING_MAX_ATTENDEES`) and an optional `audience` (present,
  silent — the all-hands crowd). Do **not** raise `MEETING_MAX_ATTENDEES` to seat a crowd: it lets
  _every_ meeting seat one, and asks the model for more lines than `MEETING_MAX_BEATS` allows. The
  audience is listed by speakerId and forbidden one in the same breath — `normalizeMeetingScript`
  drops beats from speakers outside `attendees`, so an audience member who "speaks" costs a beat
  and can push the script under `MEETING_MIN_BEATS`, which renders as a _cancelled_ meeting.
- **The escalation rung is a wire contract duplicated verbatim (§10.10).** `MEETING_VENUES =
['workingGroup','steering','cab']` exists in BOTH `officePersonas.js` and `officeCast.js`; the
  server zod-defaults an omitted `venue` to `workingGroup` and 400s an unknown rung. Keep the two
  copies in lockstep or one side books a room the other can't script. Escalation is a scripted beat,
  never a picker: `escalationRosterFor` picks the roster, `nextMeetingVenue` picks the destination
  (a senior+facilitator room jumps straight to the CAB). A completed CAB hearing fires `cabApproved`
  (NOT `meetingSurvived`) — +40 XP and its own one-shot achievement.
- **`MOMENT_WEIGHTS` in `apps/web/src/utils/officeCadence.js` is a cumulative roll, so adding a kind
  moves every lane boundary.** Tests pinning a lane with a magic `random` value
  (`useOfficeAmbience.test.jsx`) will assert on the wrong surface — re-derive against the new total
  rather than hunting for a logic break.
- **The stand-up/sit-down transition is one fact in two places: the JS exit timer and the CSS exit
  fade.** `useFloorViewPhase` (`apps/web/src/components/officeFloor/viewTransition.js`) keeps the
  floor mounted for the sit-down beat after the store flips; `OfficeFloor.css` owns the camera
  choreography on `data-view-phase`. `officeFloorViewTransition.test.js` pins the two durations to
  the same number — change one, change both. Never animate `main.app-shell` or the OS chrome to
  sell the transition: a transform/filter there re-anchors the fixed-position floor and every
  portaled window. The desk side is `.office-view-desk-veil` (backdrop-filter, one z-layer below
  the floor), which is also why multi-line comma-terminated values in `OfficeFloor.css` are a trap
  — the sheet's reduced-motion scanner mis-parses them as selectors
  (`officeFloorStyles.test.js`). See [`docs/office-isometric-mode.md`](../../office-isometric-mode.md)
  § 1a.
- **A second live `FormsRenderer` breaks the `forms` slot unless you opt out of two things.**
  Linda's training window (`OfficeTrainingWindow.jsx`) is the first non-slot forms surface, and it
  is the template for any future one. Pass `exportable={false}` — the PNG exporter registry in
  `apps/web/src/utils/viewportPngExport.js` is a `Map` keyed by content type and unregistering is
  identity-matched, so a second instance overwrites the slot's entry and then fails to restore it,
  leaving Export-PNG broken until the real renderer remounts. Do **not** pass `preview` — that is
  the read-only thinking-pane mirror and it early-returns out of the action handler, so the form
  renders perfectly and silently refuses to submit. The training document also never reaches the
  `forms` slot (ADR-0010); `officeTraining.test.jsx` pins that by asserting no import path exists.
- **`@archislop/shared` resolves to `dist`, so a new shared file is invisible until you build it.**
  Adding a new module under `packages/shared/src/` and importing it from `apps/web` yields
  `undefined` at runtime, not a module error — the symptom is a test asserting on a constant that
  silently became `"undefined"`. Run `npm run build -w packages/shared` after adding or changing a
  shared export.
- **Set-piece markers on office email templates are fields, not text — mirror them per locale.**
  `training: <module>` and `phishing: true` (`officeCast.js` + all three `office.*.js` bundles) are
  what grow the CTA on an email. The slot-fill parity test only inspects strings, so a missing
  marker makes the whole set piece unreachable in that locale with nothing rendered to notice;
  `officeLocale.test.js` now pins the markers explicitly.
- **Omission is an English fall-through; a written value is the dead feature.** The active office
  bundle is `deepMergeLocale(english, override)` (`UiLocaleProvider` → `setActiveOfficeBundle`), so a
  key a translator never wrote renders **in English**, and every assertion that reads
  `getUiLocaleBundle(locale)` is blind to it by construction — `keeps chrome copy structurally
complete` can only report an _extra_ key. What kills a feature is a **written** value, because an
  override wins where it exists and arrays replace wholesale (`details: []` really does hide **Look
  closer**). So: omission is swept on the **raw** override, for the translated locales only
  (`writes every chrome-copy key in its own bundle`, 538/538 for `zh-CN` and `zh-TW`; `en-AU` writes
  362 and falls through on purpose), and values stay with the per-feature cases. Do **not** add a
  ninth hand-written key-presence case.
- **A surface-exclusive spoken line is legal when it rides presentation state that already exists.**
  The ✕ on a walk-by now says one bank line on the way home: it rides the **departing copy**
  `useFloorWalker` already keeps (`apps/web/src/components/officeFloor/useFloorWalker.js`), so there
  is no floor-only event type or moment kind for ADR-0011 rule 1 to refuse, and `onDeparted` clears
  it for free. `useFloorWalker` is also the **only** place on the floor that can tell a press from
  the 24 s TTL — `dismissOfficeWalkBy` is the same mutation either way — which is why both the line
  and the `pitchDeclined` beat hang off the press handler and share one gate (`isRefusableWalkBy`).
  And if a bubble does not appear, check what the text hook dedupes on: `useFloorSpokenText` keyed
  the narration on `walkBy.id` alone and swallowed a changed body on the same id.
- **The office's LLM appetite is one table in `apps/web/src/utils/officeCadence.js`.**
  `useDeskActions.js` and `useOfficeRunReactions.js` re-export from it rather than declaring their
  own caps, and `officeCadence.test.js` pins that identity — tune there, not at the use site. The
  governing split is `docs/office-parody.md` §11's: **ambient** (a timer interrupted you) stays
  canned-heavy; **reactive** (you started it or answered it) leans LLM.
- **The same file owns the office's wall clock.** `officeDayPhaseAt` + `OFFICE_DAY_PHASES` are
  the office day (mugs early, the remote stand-up, trait rows midday, papers at wind-down, and
  window light cool→warm→dark). The dial is in the cadence and **not** on the floor — an office
  day is ambient content on a timer — and the floor owns only the look: `PHASE_ART` in
  `apps/web/src/utils/officeFloorActivity.js` and `[data-day-phase]` in `OfficeFloor.css`. The
  hour is **rung 5** of `floorActivityFor` (above the trait row, below everything live), so
  anybody a moment is drawing gets no phase. Trap: `headwear: null` cannot remove a headset —
  `PersonaFace` resolves `accessoryOverride ?? traits.accessory`, and only `'none'` strips a
  baked face trait.
- **The light is a token palette on `[data-day-phase]`, one rule per phase.**
  `--office-window-tint` / `--office-wall-ne` / `--office-wall-nw` / `--office-floor-plate` /
  `--office-surround-veil` default on `.office-floor` to the literals `FloorRoom` shipped with,
  so an unphased mount is unchanged. `officeFloorStyles.test.js` pins
  `dayRules.length === OFFICE_DAY_PHASES.length`, so a **new token goes into the five existing
  phase rules, never a rule of its own**. Zone plates need no token (alpha washes re-grade with
  the plate). The surround veil is a **background layer, not an overlay element** — a background
  paints behind the element's children, so it grades the backdrop without tinting the cast or
  the chrome. Nothing here is transitioned, which keeps it out of the reduced-motion contract;
  and `afterHours` dims rather than blacks out, because the 7 %-alpha grid and the
  dark-glyph/white-halo zone labels both need the light.
- **A floor test that _mounts_ is time-dependent; one that calls `floorActivityFor` is not.**
  The hour is rung 5, above the trait row, so a render test asserting a character's baked row is
  silently wrong whenever `PHASE_ART` has an entry — `officeFloorActivity.test.jsx` was red for
  ~7.5 h a day and survived only because CI kept landing in `midday`/`afterHours`. Pin with
  `vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })` to a midday instant, faking
  `Date` **only**, or the poll timer and React's scheduling stop and nothing renders.
- **The cadence carries two wall clocks; pick by what the fact changes.** `OFFICE_DAY_PHASES`
  is what the room _looks_ like (mugs, papers, light); `WANDER_BIAS_WINDOWS` / `wanderBiasAt` is
  where people _go_ (slice 24's afternoon slump), and `OFFICE_PROP_NEWS_WINDOW_MS` is **how long
  the room stays interested in what you did** (the prop-news slice). Do not add a sixth day phase to express an
  hour-shaped fact about movement — 3 pm looks like 11 am, so a phase would change the light and
  owe `officeFloorStyles.test.js` a sixth rule for nothing. Both dials live in `officeCadence.js`;
  the floor still owns only the art. And a **weighted pick must consume the same number of
  `Math.random()` calls as the uniform one** — repeat list entries and roll once, never roll again
  to decide whether the bias applies, or you re-seed every unpinned floor suite (see below).
- **A wander destination has three dials now, and they combine with `Math.max`, never a product.**
  `wanderTripWeight` (`officeFloorWander.js`) folds the hour (`wanderBiasAt`, ×3 on the kitchen
  from 14:00), the colleague's own habit (`wanderHabitFor`, ×3 on their prop) and **the prop you
  were last at** (`wanderNewsFrom`, ×3 for `OFFICE_PROP_NEWS_WINDOW_MS` = 2 min after a `prop`
  office-log entry) into one weighted list and **one** roll. Multiplying would put a mug-carrier 9×
  on the machine in the slump, which is the rota `WANDER_BIAS_WINDOWS` says it is not; the largest
  of the three reads as the room does — the slump pulls anybody with no habit, and cannot pull
  somebody harder than their own habit already does. **All three weigh the same on purpose**: under
  a `Math.max` "bigger" is not "stronger", it is "strictly dominant", so a news weight of 4 would
  erase every colleague's habit the moment you touched a prop. At equal weight the news moves the
  half of the roster with no habit and merely ties for the rest — measured over 19 of the 22
  seat×prop combinations the floor can produce, the 3 unmoved ones being exactly the seats that
  already own that prop. **The news thumb is also the one input on this floor that is about
  _you_,** and it is what makes an ambient destination an answer to "did anything happen because of
  me": the errand clock is untouched, nothing is written and nothing is scheduled (ADR-0010's
  record-not-trigger line), only where the trip ends. `wanderNewsFrom` is pure and the office log
  is **sampled at fire time** (`getOfficeLogSnapshot()` inside `departure()`), never subscribed — a
  store subscription in a floor component repaints sixteen animated figures on every recorded
  fact. A habit is **derived, not declared**: `deskDoingFor(id).hold` × `propHandsFor(kind)`,
  so the prop that refills what they are already holding (`papers` → printer; a desk `mug` → the
  machine that hands out `coffee`, which `FLOOR_PROP_USES` documents as the same object at two
  stages). No table gained a row, the whiteboard belongs to nobody because it hands nothing over,
  and six of the eleven have no habit at all. **Read `deskDoingFor`, never `baseDoingFor`** — the
  phased art puts a mug in every hand at nine and papers in every hand at five, so the phased read
  would hand the whole roster one habit twice a day and make this a fourth face of the clock.
- **The wall clock (slice 25) is a third _face_ of the same clock, not a third clock.**
  `FloorWallClock` reads `officeWallClockAt` (cadence), the same instant the phase dial reads, so
  the hands and the light can never disagree about the hour. A clock that read its own `Date`, or
  a one-second second-hand poll, would repaint the floor continuously against the
  "re-render only on change" budget — `OFFICE_WALL_CLOCK_POLL_MS` is a heartbeat and the poll
  bails on a same-value set. Placement is `FLOOR_WALL_CLOCK` in `officeFloorPlan.js`, drawn via
  the plan module's `wallPoint` (the windows share it); the face is self-lit (reads on all five
  phase walls) and unanimated (owes the reduced-motion block nothing).
- **A mounting floor test inherits `Math.random` too, and that one is shared across the file.**
  `useFloorWander` sends somebody out on an unstubbed roll, so an unpinned suite depends on the
  PRNG stream — and any change anywhere that consumes a different number of randoms re-seeds who
  is wandering and where. Slice 23 consumes one fewer and turned `officeFloorDwell.test.jsx` red
  on a test that **passed in isolation and failed in file order**, which is the signature of this
  class. Pin with `vi.spyOn(Math, 'random').mockReturnValue(0.75)` (the floor suites' seed: Chad
  to the whiteboard) unless the suite is genuinely about the roll.
- **Since slice 24 the seed alone is not enough — pin the hour as well, or "0.75 puts Chad at
  the whiteboard" is only true 21.5 hours a day.** The two globals above stopped being
  independent when `wanderBiasAt` gave the clock a say in _where_ a seeded wanderer goes (3× the
  coffee machine from 14:00 to 16:30), and it shipped that way: slice 23's join tests and two
  `officeFloorWander.test.jsx` describes were red on `main` every afternoon and green the rest of
  the day. The signature is brutal — the coverage assertions still pass (he _is_ Chad, he _is_
  settled, just at the wrong prop), so the failure reads as a broken card rather than a clock,
  and nothing in it mentions the time. Any floor suite that mounts and asserts on geometry needs
  **both** `vi.setSystemTime(new Date(2026, 7, 11, 12, 0, 0))` and the 0.75 seed.
- **Why a colleague is speaking is a wire field.** `situation` on `POST /api/office/moment`
  (`OFFICE_MOMENT_SITUATIONS` in `packages/shared`: `dwell` | `run`) selects one rule block in
  `buildMomentSystemPrompt` plus a terse restatement at the end of the user prompt. It is an
  **enum, never free text**, because it shapes a system prompt; **absent is the default** and
  keeps the cold-open framing ambient moments want; **a reply beats a situation**. Without it a
  line the user crossed the room to trigger is written as a cold open and reads as a
  non-sequitur. **But a situation may only state the circumstance, never a delta the prompt does
  not carry**: `run` used to end with "React to what changed" while the prompt ships only the
  current diagram, and the first audition measured the model inventing that change in **8 of 12**
  samples against a fixed diagram (**0 of 12** with no situation — the field caused it). See
  `docs/office-parody.md` §11.
- **Prompt changes are auditionable now, and a fixed fixture + a control arm is the whole
  method.** `api.deepseek.com` is reachable from the session proxy and `DEEPSEEK_API_KEY` is
  live, so an office prompt can be driven for real rather than reasoned about: replicate the
  route handler in a throwaway script (`buildMoment*Prompt` → `createOfficeChatModel` →
  `parseMomentReply`), hold the diagram **constant**, vary one field, sample ~4× per arm, read
  the arms side by side. The control arm is load-bearing — a failure rate means nothing without
  it. Check reachability first (`curl -sS -o /dev/null -w "%{http_code}"
https://api.deepseek.com/` — 401 is reachable, 000 is blocked); never route around a block.
- **Office sound is one posture, not four checkboxes.** Menu bar **Admin** carries 🎧 **Headphones**
  (how the office reaches you) and 🔕 **Focus** (whether it does), plus the Approved vendors strip.
  The composer band holds Mail / Chat / Meeting as direct icons (`DeskActionsDock`), not a helmet
  menu. `setOfficeHeadphones` in `apps/web/src/state/officeMomentStore.js` is a **macro** that
  writes `narration`/`soundscape`/`captions` — read those three, never `headphones`, from a
  consumer. Boot runs `reconcileOfficeHeadphonesPosture()` so a stale pre-macro Voice key cannot
  desync the menu from speech. Focus is also the advisor roundtable's mute; don't reintroduce a
  second one. See [`docs/office-parody.md`](../../office-parody.md) § Desk verbs.
- **Office windows have three placements and one minimize; both live outside the window.**
  `FloatingWindow` resolves a `presentation` from the viewport (`useWindowPresentation`):
  free-dragging ≥1025px, docked panel 640–1024px, bottom sheet ≤639px. A sheet has **no
  `left`/`top` at all** — don't "fix" phone clipping by tuning `minVisiblePx` in
  `useDraggablePosition`; that hook is disabled at that breakpoint and `useSheetSnap` owns the
  gesture instead. **Minimize is `overlayStack` state, not a local `useState`** — a minimized
  window renders nothing and the `DeskOsTray` pill restores it. Three traps: the placement CSS
  must remain the **last block in `App.css`** (every window sets its own size at (0,1,0), so the
  (0,2,0) placement rules win by order too); a sheet reserves **only** `--desk-taskbar-h`,
  because the taskbar is where minimize sends things; and `minimizeOtherOverlays` (the phone's
  one-window-at-a-time rule) spares anything with `manageable: false`, which is the only thing
  stopping it from swallowing IM pings. Never re-add `touch-action` to `.floating-window` — the
  drag handlers are on the handle, and on the root it vetoes touch scrolling for every
  descendant. See [`docs/office-window-manager.md`](../../office-window-manager.md).
- **The taskbar's leading cluster is the office; the composer band is two lanes.** Mail / Slop
  Chat / Meeting live in `DeskOsTaskbar` beside Stand up and the presence strip, arriving by
  **portal** through `deskSlotStore` — the bar still owns no office state, and the anchor
  `#office-desk-bottom-slot` must exist exactly once (a second one silently steals the portal).
  The band's lanes each carry their own tool: notebook inside `.desk-work-order-group`, roster
  inside `.desk-talk-group`. Three traps, all invisible to jsdom and all found by driving a
  browser: **`.desk-actions` is a corner dock** (`position: fixed; top: 124px`) so any new
  placement needs a reset at `(0,2,0)` or the corner rules' `:not(.desk-actions--bottom)` wins
  `top` and drops it off-screen; **`.desk-work-order-group` is `flex-direction: column`**, so a
  second child stacks unless the lane is forced to `row`; and the flat-tool-row
  `.desk-chrome-tool { order: 1 }` **reverses a nested lane**, so lane order must be declared on
  every child. Below 640px the bar sheds Concentration + the HR chip (both have a second home),
  never the office half. See [`docs/office-window-manager.md`](../../office-window-manager.md) §11.
- **The parody-OS frame is height-budgeted by one token.** `--desk-taskbar-h` (`App.css` `:root`)
  is what `.bottom-chrome` stacks on at _every_ breakpoint, and `.desk-os-taskbar` uses a fixed
  `height` + `box-sizing: border-box` so a tall child clips instead of silently shoving the
  composer band under the bar. Adding a resident to the taskbar means checking the token, not
  just the flexbox. `test/deskOsFrameStyles.test.js` pins both facts; jsdom has no layout engine,
  so real geometry needs a headless browser (the scoped verify skill under
  `apps/web/.claude/skills/verify/` has the recipe).
- **Taskbar width is a priority ladder, and `min-width: 0` is the wrong reflex on a cluster.**
  The bar is over-subscribed by 320px, so every resident must declare what it yields. Inside a
  resident, `min-width: 0` is right — it is what lets a label ellipsize. On the flex _cluster_ that
  holds residents it is wrong: it defeats the automatic minimum size, so the cluster shrinks past
  the floors its children declared and their content spills sideways into the neighbouring
  resident. The bar's own `overflow: hidden` cannot catch that, because the overflow is into a
  sibling rather than out of the bar. Measured symptom: `.desk-os-taskbar-lead` collapsed to 19px
  and the presence faces painted over the window pills. Give the cluster its content-based
  minimum, floor each resident at what it must never lose, and `overflow: hidden` the resident
  itself. Below 360px the **XP chip yields before the presence strip** — who's around is the
  office-life signal; HR progression still opens from Admin. Related trap: a narrow-viewport
  override for a taskbar selector must sit **after** the base rule in `App.css` — same
  specificity, so the 360px block further up the file loses the cascade and silently does
  nothing. Both pinned by `test/deskOsFrameStyles.test.js`.
- **Which verb goes where is frequency, not category.** Most-runs verbs stay on the bottom
  composer band; few-times-a-session verbs go to the menu bar (`DeskOsMenuBar`), persistent status
  goes to the taskbar tray (`DeskOsTaskbar`). Don't add a sixth command surface. See
  [`docs/office-isometric-mode.md`](../../office-isometric-mode.md) §4b.
- **A huddle is a moment, so it lives in the store.** `officeMomentStore.huddle` is
  presentation-agnostic on purpose (ADR-0011 rule 1) — the desk overlay is renderer #1 and the
  isometric floor version is a follow-up slice. Don't move huddle state into `HuddleOverlay`.
- **A pair is a conversation, and appending to it re-speaks history.** `useScenePacing` keys its
  loop on the line count, so `huddle.beats` holds only the current turn and the pacing scene id
  carries `turnIndex` (`useHuddleRingControls`). `beginOfficeHuddleTurn` replaces the queue;
  `upsertOfficeHuddleBeat` can never append a pair turn because it replaces by `speakerId`, and in
  a pair every beat has the same speaker.
- **Both huddle modes point, through one gate.** A mob's beats carry `focusId`/`alsoFocusId` too
  (`HUDDLE_POINT_RULE` in `officePersonas.js`, named only when `visibleIds` is non-empty), and
  `useHuddleRingControls` points while each teammate speaks or a pinned head repeats, never while
  `watching`. A pair's Do-it runs the agent like a mob's (the Work Order handover is gone), and
  `resumeOfficeHuddleSpeaking` sends a pair back to `listening`, never `speaking`, which would replay
  a line already said.
- **A pointed-at node id is validated, never trusted.** `beat.focusId` (and the optional second
  point, `beat.alsoFocusId`) survives only if the client
  sent it in `visibleIds` (`normalizeHuddleBeat` in `officePersonas.js`); mermaid only, because
  every other label extractor returns labels as ids. `DiagramCanvas.jsx` sits at its ratchet
  budget, so the ring and the off-screen-only camera live in `useDiagramPointFocus`, a hook the
  canvas calls — new canvas behaviour arrives that way, not by growing the file.
- **A pair speaks unprompted through the same one-beat turn, never a second channel.**
  `usePairInitiative` (called inside `useHuddlePlayback`) asks `askPartner` for `cue: 'edit'` after
  you change the canvas and `cue: 'lull'` after a quiet stretch; both reuse the reply turn's
  `awaitingReply` gate and generation guard, so an unprompted line and your typed one can never race.
  Diff boxes by **label** (`describePairEdit`), never by rendered id — Mermaid numbers ids by
  position. The schema role `edit` and the `cue` field are on the wire (`OfficePairTurnSchema`,
  `PairCueSchema` in `routes/office.js`); a missing `cue` is inferred from the last turn, so older
  clients still get `reply`. Route tests for new huddle cases go in `officeHuddleCue.test.js`:
  `officeRoute.test.js` already spends 57 of the router's 60-a-minute per-IP LLM budget, and one
  more request there turns an unrelated later test into a 429.
- **Wordless reactions are a store gesture, never a request.** A pair's nod at a small edit and
  glance at the node you pick up are `huddle.gesture` (`setOfficeHuddleGesture`, `seq` bumps per
  gesture); `usePairGesture` expires it after `PAIR_GESTURE_MS` for the 👍/👀 beside the box and the
  face's nod. Interrupting a pair is `interruptOfficeHuddle`, which also drops the unsaid lines from
  `turns`. A cancelled line used to end `useScenePacing`'s loop outright, and
  nothing restarts it — so pinning a face mid-stand-up froze the ring on that line for good. The
  loop now waits `CANCEL_SETTLE_MS` after a cancel and only bails if the scene itself was stopped
  in that window; otherwise the cut was a pause and the line counts as said. A raised hand still
  lets the speaker finish their sentence rather than cancelling, because that is what people do.
  Seat geometry (gaze, the pair's dock, a mob face yielding) is measured on an interval in
  `useHuddleStaging`, because every input is layout that moves under a pan without React hearing;
  jsdom has no layout, so test the pure rules in `officeHuddleGaze.js` and check the rest in a
  browser.
- **Anything portaled to `<body>` disappears in fullscreen.** Native fullscreen paints only the
  fullscreen element's subtree. Desk office overlays that must survive it (the huddle ring, the
  pair's hands) portal into `useFullscreenElement()` instead; the radial menu does the same through
  `DiagramFullscreenOverlay`. A new canvas-adjacent overlay needs one of the two, or it is invisible
  exactly when someone is working full-screen.
- **Presence strip is not always Stand up.** `presenceFollowOf` routes by kind (`standUp` |
  `messenger` | `stay`). Opening Slop Chat from the strip goes through
  `officeMessengerUiStore` — do not prop-drill through the menu bar or fold that signal into
  `officeMomentStore`.
- **Office TTS cast / accent lives in `officeTts.js`.** Change `CHIRP3_VOICE_ROSTER` /
  `CHIRP3_ACCENT_LANG` / WaveNet tables there; ear-audition with throwaway `scripts/*-audition*.mjs`
  (never wire Cloud TTS or ElevenLabs into CI, routes, or deploy). Kill switch `OFFICE_TTS=0`.
  **zh-TW has no Chirp rung** — missing `CHIRP_LANG_CODE['zh-TW']` is intentional; verify with
  `listVoices` before re-adding. See [`docs/office-narration-roadmap.md`](../../office-narration-roadmap.md).
- **Office `diagramSource` is truncated, not rejected.** Cap is `OFFICE_DIAGRAM_SOURCE_MAX_CHARS`
  (shared). Tightening Zod to 400 oversized anything/forms slots turns meetings into Pam CANCELLED
  emails.
- **Persona faces vary jaws, never skulls.** All four `faceShape`s in `personaFaces/index.jsx`
  share one cranium (crown y9.6, temples x11.8/28.2) so every hair path fits every head — a new
  hair style must span x11–29 to cover the `round` jaw's cheeks, or the scalp peeks out. Two
  more art traps, both found by screenshotting the throwaway vite-harness recipe from
  `apps/web/.claude/skills/verify/`: a hair part is a thin skin sliver hugging the hairline's
  lower edge (a blob floating on the scalp reads as a bald spot), and garment shading is
  `color-mix` in `style` over a plain `fill`/`stroke` attribute fallback. The harness must define
  `--accent` itself or `var(--accent)` accents (Gilfoyle, you) paint wrong.
- **What somebody is doing on the floor is derived once, in `officeFloorActivity.js`.** Held
  item, headwear and idle rhythm come from `floorActivityFor(id, ctx)` with a fixed precedence
  — a call ▸ your Headphones posture ▸ a coffee ▸ the character's `officeDeskWork.doing` row —
  and `FloorFigure` is handed the answer. Do **not** compose it at a use site: the four inputs
  are four different kinds of state (trait row, live meeting, moment-store preference, running
  set piece) and six components draw a figure, so a second composition is a room where five
  surfaces agree about the headset. Read `headphones` from the moment store, never
  `narration`/`soundscape` — one macro, three outputs, and only the first means "wearing a
  pair". Two art traps: a held item is a **third layer over the head** (a seated figure's desk
  hides everything below figure-y 36 and the face disc owns y 0-34, so the torso has ~6 usable
  pixels — `office-isometric-mode.md` § 6 rule 31), and it must stay absolutely positioned with
  `pointer-events: none` or it re-inflates the hit box § 6 rule 23 shrank. **You** are drawn
  from `PLAYER_FACE_TRAITS`, which lives beside `PERSONA_FACE_TRAITS` because that object's
  keys are pinned to `CAST_TIERS`.
- **A live tell may overrule the trait row's rendering of the _same_ fact, and nothing else.**
  Rung 1 of `floorActivityFor` (a remote sync) owns the pose, the headwear **and** — since
  2026-11-19 — the hand, but only as far as a hold that belongs to a `call` pose. Russ's row is
  `phone`, so for two years he sat through every remote sync wearing a headset with a handset at
  his ear: one fact drawn twice on a 34 px figure, which `DOING_ART`'s own comment already named
  (_"on a headset" and "holding a phone" are the same fiction wearing different art_). The set of
  call tells is **derived** from the art (`CALL_HOLDS`, every hold on a `call`-pose row), never
  listed. **Do not generalise it to "a call owns the hand"**: 7 of the 17 hold something that is
  not a claim about a call, and taking Ulrich's mug off a sync he is sitting on makes the room
  emptier, not more honest. `PHASE_ART.standUp` is the precedent — the whole-office remote
  stand-up has always emptied the hand it put a headset above.
- **A physical meeting derives separately, and the hour crosses into the glass room only as far
  as the hand.** `MeetingActor` takes `meetingActivityFor`, **not** `floorActivityFor` — the
  glass room shares almost no rungs with a desk, so it is a second ladder in the same module
  rather than a branch of the first (same module on purpose: that is what stops the room and
  the meeting disagreeing about a headset). Two rules it encodes, both counter-intuitive. The
  **desk trait row never survives being summoned**: seven of the sixteen `officeDeskWork` rows
  say `typing` and two say `phone`, so handing `MeetingActor` a plain `floorActivityFor` seats
  a table of people typing through the meeting they walked to, with Russ taking another call in
  it. And **only the phase's `hold` crosses, never its `headwear`** — at the `standUp` hour
  `PHASE_ART`'s whole-office tell is a headset, which means "on a call from your desk", so
  drawing it on somebody sitting in the room paints the **remote** modality on top of the
  **physical** one, the single distinction `FloorMeeting` exists to make. The rule is: whoever
  called it holds the agenda, everybody else holds the hour, the rest are listening.
- **The office has a scripted visit now, and it reads the store as well as the room.**
  `apps/web/test/officeVisitTrace.mjs` (not a `*.test.js` — it needs a browser, a server and
  ~45 s) drives one fixed visit and prints one JSON object. Four things it had to learn, and
  each of them is a way an office measurement lies. **`/api/office/speak` answers `200` with
  `audio: null` when TTS is off**, by design, so counting office calls generically reports
  `llmConfigured` on a room that asked no model anything — the LLM tell is `/moment` and its
  siblings, never `/speak`. **Figure positions must be stage-relative** (`rect` minus the
  `.office-floor-stage` rect, over its width): the stage is CSS-scaled to fit, so the fit-scale
  settling once after mount moves every viewport rect in one tick and "who moved first" reports
  a reflow instead of a person. **A drawn bubble is not the record** — voice leads and text is
  the fallback, so `onUsage` (tokens actually spent) and the store's own `imHistory` are what
  distinguish "nobody spoke" from "somebody spoke and the room never showed it". And
  **`chromium.launch()` with no `executablePath` fails here**: the preinstalled browsers are
  revision 1194, a fresh `playwright-core` looks for its own, and the error names a
  `chromium_headless_shell-<n>` path nobody chose. Resolve the binary off `PLAYWRIGHT_BROWSERS_PATH`.
  **Prop cards are read surfaces, not speech.** `FloorProps` puts copy on
  `.office-floor-card-blurb` inside `[data-testid="office-floor-prop-card"]`, and the visit
  harvester's selector deliberately excludes that class — so printer/whiteboard copy belongs in
  `read.cards` on the trace (version 3), never in `speech.byChannel`.
- **`channel: 'talk'` is what makes speech physical — every spoken path must set it.**
  `isSpokenLine` is exactly `msg.channel === 'talk'`, `latestTalkLine` returns nothing else, and
  both pushers (`pushOfficeImPing`, `pushOfficeImReply`) drop the field entirely when the channel
  is `'im'` (their default). #552: `handleTalkReply` — the floor's own composer — filed both
  halves of a conversation you had standing in front of somebody as ordinary Slop Chat IMs, so
  the model answered and no surface drew a thing. Now fixed on both sides:
  `pushOfficeImReply({ colleagueId, body, channel: 'talk' })` for the user's spoken line, and
  `desk.imSomeone(colleagueId, ctx, 'talk')` — a medium passthrough onto the same
  `deliverImReply` ladder Slop Chat uses — for the colleague's answer. `useDeskActions.test.jsx`
  pins the pair. Two invariants to keep when adding any new talk path — `FloorTalk`'s header says
  physical speech stays out of Slop Chat, and § 11 says a line you provoked must be responsive —
  so an untagged spoken line is the suspect when a bubble never lifts.
- **Provoked floor speech spends the talk budget, not the desk one.** Until 2026-10-23,
  `imSomeone(..., 'talk')` debited `deskLlmCountRef` (`OFFICE_DESK_LLM_CAP` = 4) even though
  `talkOutLoud` debits `talkLlmCountRef` (`OFFICE_TALK_LLM_CAP` = 12) for the same reactive tier;
  a visit that had already burned four ambient desk pings made the composer step canned-only.
  Provoked `channel: 'talk'` + `userMessage` now shares the talk counter — pinned in
  `useDeskActions.test.jsx`. **The tier is the budget and it is not the geometry**: the same line
  also passed `situation: 'turnedTo'` until 2026-12-01, which was the wrong body to answer from
  (see the full finding below). It passes `walkedUp`.
- **A working-memory beat is validated twice, and a field taught to only one side is a fact that
  dies at the next reload.** `rememberWorkingMemoryBeat`
  (`apps/web/src/state/officeWorkingMemoryStore.js`) and `sanitizeWorkingMemoryBeat`
  (`apps/web/src/utils/officeAmbienceStorage.js`) each build a fresh object field by field and each
  drop a beat that ends up with nothing they recognise — so a new field added to the writer alone
  works perfectly until F5. Both now call one exported `normalizeWorkingMemoryBeat`, which makes
  agreeing structural rather than a promise; beat values that reach a prompt are **enums, never
  free text** (`OFFICE_WORKING_MEMORY_INTERRUPTIONS`), for the reason `officeScript.ts`'s
  situations are.
- **`hasWorkingMemoryFact` is the dwell gate, so who writes a beat decides who the office can be
  bothered to think about.** `useDeskActions.remarkTo` passes `cap: 0` when a colleague has no fact
  about you, which deals from the canned deck; the writers are `officeMomentDelivery.js` (a
  delivered moment) and, since the interrupt slice, `useFloorInterruptMemory.js`. Measured on the
  scripted visit, three runs: the colleague you loiter beside answers from the bank with **zero**
  `/api/office/moment` calls, because nobody in the room had a fact about you yet. Before adding a
  "the office feels canned here" finding, check which side of the gate it is on — a missing call is
  usually a missing **fact**, not a missing cap.
- **The option that asks for a beat is passed per verb, so a verb that forgets it is silent and
  green.** `recordWorkingMemoryIfAsked` in `apps/web/src/utils/officeMomentDelivery.js` writes
  nothing unless its caller set `recordWorkingMemory: true` — correct, because the ambient director
  must never write there (ADR-0010) — but the flag then lives at each call site, and
  `useDeskActions.emailSomeone` was missing it on **both** rungs of its ladder for the whole life
  of the feature. The email arrived, the office log carried the subject, every suite stayed green,
  and the only symptom was that composing three paragraphs to a named colleague left them a
  stranger to `hasWorkingMemoryFact`. **Enumerate the verbs, not the writers**: the rule is that
  every verb handing one named colleague a sentence the user typed records, and the way to check it
  is to grep the call sites for the flag rather than to read the delivery module, which looks
  complete from the inside. A beat's quoting also depends on the channel — `medium: 'email'`
  (`OFFICE_WORKING_MEMORY_MEDIUMS`) swaps `you said:` for `you emailed them:`, because the office
  voices no email anywhere else and a memory that says otherwise invents a conversation.
- **Office speech nests, so any DOM scrape of it must keep the innermost match.** A spoken surface
  (`office-floor-dwell-line` and its siblings) wraps a `.office-floor-bubble-name` and a
  `.office-floor-bubble-body`, so its own `textContent` welds the two into a sentence nobody said
  ("Gary · Facilities & Fridge Czar**M**otion lights on 3 are haunted…"). A selector matching both
  the surface and the body therefore reports every line twice, and a text-keyed dedupe cannot see
  it because the two strings differ. Drop any node that contains another match — channel and
  speaker resolve identically from either, so nothing else about the row changes. Measured in
  `apps/web/test/officeVisitTrace.mjs`: `speech.count` was inflated by exactly the number of dwell
  lines for two nights, and the inflated figure reached a ledger baseline.
- **The wander-interrupt gate is the tile they are _walking to_, never the one under their feet.**
  `useFloorWander`'s `inYourWay` is `sameTile(wanderer.to, yourOrigin)`, and `to` is the prop's
  mark — so for the whole walk out the figure's live position is the wrong square, and claiming it
  takes the chair they have just left. That is also why an interruption has two reactions at all
  (`gaveUp` mid-stride, `gotIt` once they are stood at the machine): only in the second is their
  rect their destination. `officeFloorWander.test.jsx` gets this right by clicking
  `propTileFor('whiteboard')`; the scripted visit clicked the moving figure and reported its
  interrupt step `ok` for three nights with no beat anywhere. In a browser the honest wait is
  `[data-testid="office-floor-wanderer"][data-settled="true"]`, and the tell that it worked is
  `data-said`, which exists only when `goHome({ byYou })` fired.
- **A prop has one resident, and shop talk prefers silence to the next seat along.**
  `shopTalkPartnerFor` (`apps/web/src/utils/officeFloorShopTalk.js`) resolves the single nearest
  seat to the mark — you and the glassed-in `senior` tier are skipped as structural
  non-neighbours — and returns `null` when that person is the wanderer or is out of their chair,
  instead of advancing to a second candidate. That is what makes `floor.shopTalk`'s per-prop key
  a per-**replier** key: `dinesh` and `jared` are both one tile from the whiteboard, so before
  this the engineer's bank was Jared's whenever Dinesh had walked over (1 of 33 wanderer×prop
  combinations; the printer was already silent in the same situation, by accident of having one
  seat in range). Pin any change over the whole wander roster — `officeFloorShopTalk.test.jsx`,
  "answers a prop in the same voice, whoever walked over" — because what breaks it is a
  **layout** change, not a logic one.
- **Using a prop leaves two marks, and neither is an artifact.** `useFloorPropUse` returns
  `carrying` (what `propHandsFor` says the prop handed over, set only on a delivered use and
  deliberately **not** cleared by the walk-away reset that clears `phase`) and records a `prop`
  entry in the office log for a prop with **no `verb`** — a verb logs its own consequence, so the
  coffee machine stays silent here while the break logs `coffee` through the event funnel.
  `carrying` is the first non-wanderer user of `floorActivityFor`'s rung 4, which is what that
  rung's own comment was written down for. The digest's sentences live in `PROP_SENTENCES`
  (`officeLogDigest.js`), swept against `usablePropKinds()` in `officeFloorPropsTable.test.js`
  because the way this breaks is a **geometry** change: giving the water cooler a mark makes it
  reachable with no prop table edited.
- **Which props can show you your own work is derived, never listed.** A usable prop with no
  `verb` is one whose whole use is _looking at it_, and that is the set that may carry slice 16's
  `lineYours` / `detailsYours` (`FloorPropCard` branches on `lineYours` merely existing) — the
  same derivation `PROP_SENTENCES` is swept against, because it is the same class for the same
  reason. The coffee machine is the negative case by construction: its use is a verb, so what it
  has to say is about the coffee. Both sensors used to name the **whiteboard** instead, and the
  card case went further and asserted the printer keeps its empty state with a board up — a
  missing opt-in pinned as a feature, green for five slices. Add a prop's copy in **all four**
  bundles — omitted it falls through to English (not a dead feature; see § _Omission is an English
  fall-through_), written short or empty it hides the card's **Look closer** entirely. The sweeps
  are in `officeLocale.test.js` and `officeFloorProps.test.jsx`.
- **The office log's duplicate collapse keys on `detail`, not just kind + colleague.** It has to:
  two `prop` entries carry no `colleagueId` at all, so printer-then-whiteboard six seconds apart
  read as a repeat and the digest reported only the second. The burst the collapse exists for
  (`chat`, `walkby`) carries no detail and is untouched. **Before adding a log kind, ask what
  makes two of its entries different** — a kind whose identity lives in `detail` is invisible to
  any key that ignores it.
- **A reply to something you typed sits on its own rung of the block ladder.** `blockedReasonFor`
  (`apps/web/src/hooks/useDeskActions.js`) takes a `gate`: `'deliverable'` (pause + meeting +
  surface), `'ambient'` (meeting + surface), `'answering'` (**meeting only**). `imSomeone` and
  `emailSomeone` (when subject/body are non-empty) use `'answering'`, because their callers hand
  them a sentence the user has just typed at a named colleague — Slop Chat™ / the floor talk card
  for `imSomeone`, the compose form for `emailSomeone`. On the ambient rung an `im` desk-arrival
  toast, 9 s of it (`DESK_ARRIVAL_TTL_MS`), made `runVerb` return **before the delivery ladder
  ran**: no model call and no bank line either. `talkOutLoud` and `remarkTo` already carried this
  rule in their own comments and bought it by sidestepping `runVerb` entirely; `imSomeone` and
  `emailSomeone` could not, because they still want the mutex and the cadence-memory write in
  `runVerb`'s `finally`.
- **How full the room is, is a reading of the five day phases — never a sixth one.**
  `roomOccupancyAt` (`apps/web/src/utils/officeCadence.js`) folds `officeDayPhaseAt` through
  `PHASE_OCCUPANCY` and adds `OCCUPANCY_PER_PERSON_UP` per colleague out of their chair
  (`peopleOutOfChairs`, capped at 3), clamped to 0–1. **1 means "the room the tables were tuned
  against", not "at capacity"** — every consumer multiplies by it, so midday with nobody up has to
  reach exactly 1 or the dial becomes a global volume cut. Both audio directors call the pure
  function rather than reading the value back off the bed the way they do the **zone**: a zone has
  one knower (the floor), occupancy is a pure function of the clock and the store, and two callers
  of one function cannot drift. In `officeSoundscape.js` everything but `AMBIENT_MACHINE_CUES`
  (`fridge`, `serverRack` — the two that run whether or not anybody is there) scales by it, and
  the gap stretches; in `officeRoomTone.js` it multiplies the view gain down to
  `ROOM_TONE_OCCUPANCY_FLOOR`, never to silence.
- **The dwell LLM budget is a reserve, not a gate — and the gate it replaced is the shape to look
  for after any slice that adds context to a prompt.** `remarkTo` (`useDeskActions.js`) passes one
  counter against two ceilings: `OFFICE_DWELL_LLM_CAP` (3) for somebody `hasWorkingMemoryFact` is
  true of, `OFFICE_DWELL_STRANGER_LLM_CAP` (2) for everybody else, so three strangers you walked
  past cannot leave the one colleague who remembers you dealing from the deck. It used to be
  `? cap : 0` — no memory, no call, ever — which was right when working memory was the only thing
  in the request and wrong the moment `officeDeskWork` and `officeLog` started riding every
  `/moment` (#624, #654). **`hasWorkingMemoryFact` returning false no longer means silence from the
  model**; it means standing further back in the same queue. Both numbers live in
  `officeCadence.js`, never at the use site.
- **A dwell remark that falls back to canned must not use a cold-open IM ping.** `deliverCannedMoment`
  (`officeMomentDelivery.js`) checks `situation === 'dwell'` before the `im` branch's ambient bank
  and deals from `officeDwellFallbacks.js` instead; `deliverImReply` forwards `situation` on the
  canned rung only (the LLM rung already had it).
- **A provoked talk answer that falls back to canned must not use the typed-IM reply bank.** When
  `channel === 'talk'`, `provokedReplyBank` in `officeMomentDelivery.js` reads
  `officeTalkReplyFallbacks.js` instead of `officeImReplyFallbacks.js` — same `{snippet}` /
  `{label}` slots, no `re:` / `got ur` cadence. Slop Chat™ keeps the IM bank.
- **"Did a colleague speak from a bank or from a model" is answered by the response body, not by a
  clock and not by the DOM.** `/api/office/moment` returns `{ moment: { body, subject?,
actionPrompt? }, usage?, model? }` and `body` is the model's words verbatim
  (`parseMomentReply`, `apps/server/src/agents/officePersonas.js`), so anything asking that question
  — a harness, a probe, a bug report — compares rendered text against the delivered body. The two
  neighbouring signals each answer a different question and neither answers this one: `usage`
  says a turn produced tokens but not what it said, and a bubble says something was drawn but not
  by whom — `shouldShowSpokenText` hides it while TTS speaks, so a generated line can leave no
  mark on the page at all. **Proximity in time is not evidence**: the office makes bank lines
  constantly (narration ticks on its own clock), so anything nearby will eventually sit next to a
  call.

- **After presence / TTS / desk-frame edits**, prefer `apps/web/test/officePresence.test.js`,
  `deskOsPresenceStrip.test.jsx`, `deskOsFrameStyles.test.js`, `apps/server/test/officeTts.test.js`,
  `officeRoute.test.js` (or `npm run test:affected`). **After isometric-floor edits**, `npm run
test:floor`; the floor test map is [`docs/agents/isometric-floor-tests.md`](../../agents/isometric-floor-tests.md).

---

- **A prop you can only look at belongs to one of two camps, and says which in its copy.**
  `FloorPropCard` (`apps/web/src/components/officeFloor/FloorProps.jsx`) branches on a key, never
  on a prop name: `lineYours` means _this prop reflects your work_ (the printer, which really does
  hand you a page), `notes` means _this prop carries the room's own record_ (the whiteboard, § 6a).
  The whiteboard's mirror copy is **deleted**, not kept beside the new bank — a surface that can
  pick either is a surface that will pick the wrong one. `officeLocale.test.js` sweeps the derived
  set (usable, no `verb`) and asserts exactly **one** camp per prop in all four bundles, so a third
  reflective prop cannot ship undeclared. `officeFloorProps.test.jsx:467` ("never puts your work on
  a colleague's screen", ADR-0010) is untouched by any of this and must stay that way.
- **The whiteboard derives, lags, and is never sorted by "now".** `officeFloorNotes.js` reads the
  office log and a per-locale bank; nothing is written, so there is no second renderer to owe
  (ADR-0011 rule 1). A live board is a dashboard — the log only decides _whose_ handwriting is at
  the front, never whether a standing item exists. `FloorProps.jsx` samples
  `getOfficeLogSnapshot()` and does **not** subscribe; both surfaces that read the board call the
  one pure composer, which is the `floorActivityFor` habit (many callers, one composer).
- **A board fact reaches a prompt through a second bank, never a second derivation.** Note text is
  localized UI copy in four bundles; `officeLogDigest.js`'s header says the prompt side is
  **always English** ("localizing the digest would translate the input twice"). So
  `officeFloorNotes.js` keeps `BOARD_NOTE_PROMPT_COPY` beside the locale bank and runs it through
  the **same** `boardNotesFor` — the split `officeDeskWork.js`'s `LOOK_PROMPT_LINES` already uses.
  Two faces, one derivation, so the model can only quote what is on the panel, in the order it is
  up there. The drift this invites (a note added to the bundles and not to the prompt bank is a
  mark no colleague can ever mention) is swept in `officeFloorProps.test.jsx`, and the lines name
  **cast ids, not display names**, because those are what every server prompt builder speaks.
- **`officeBoard` is the one `/moment` field keyed on nobody, and its hit rate is the thing to
  watch.** Every other context block is a memory somebody carries; the board is an object on a
  wall, so the same lines go to every speaker and the block's instruction leans on "everybody has
  walked past it". Measured 2026-10-26 (deepseek-v4-flash, 4 samples/arm, control arm, one fixed
  diagram): **11 of 12** board-bearing samples point at it in half a clause, **0 of 12** recite it
  or claim a diagram delta — against **0 of 8** in the two control arms, which cannot. Both halves
  matter: the block works, and it fires more often than the office log's ("most of the time it is
  not"). The lever that would lower it is the log block's `ONLY if a reference lands naturally`
  clause, and adding it here would be a **second prohibition** — the shape measured inert in the
  desk-work block and now pinned at one guard in `officePersonas.test.js`. So if the board starts
  eating a visit, cut the notes, not the register.
- **The page in your hand is gated on the hand, never on the hold** (§ 6b, 2026-10-28).
  `printoutFrom` (`officeFloorBoard.js`) keys the printout on `propUse.carrying` — what a prop put
  there, and the printer is the only prop that hands over `papers`. Keying it on
  `floorActivityFor`'s `hold` instead looks identical in a floor suite and is wrong in the room:
  `PHASE_ART.windDown` puts `papers` in **every** hand at the wind-down hour, so your diagram
  would print itself into sixteen fists at five o'clock — the mirror § 6a took off the whiteboard,
  back in somebody else's grip. The ADR-0010 drop lives in `FloorFigure` (`isYou ? sheet : null`)
  rather than at its one caller, because eight components draw a figure and a ninth must not be
  able to get round it.
- **An unpinned clock made that bug invisible to a browser probe, and the probe said the feature
  was dead.** The first capture waited for `dataset.hold === 'papers'` and measured the generic
  sheet in all five slots — a perfectly clean "your change does nothing" reading. At 18:30 UTC the
  hour had already filled the hand, so the wait passed before the walk to the printer had even
  started. Two fixes, both needed: `page.clock.setFixedTime` to the same midday the floor suites
  pin (`OFFICE_FLOOR_TEST_MIDDAY`), and waiting on
  `[data-testid="office-floor-prop-card"]` — **arrival**, which is the edge `useFloorPropUse`
  fires its pickup on — before reading anything off the hand. The floor's wall-clock rule is
  already in this file for suites that mount; it binds a Playwright probe exactly as hard, and
  there the failure wears "the feature does not work" instead of a red assertion.
- **A prop click has to be dispatched, not clicked.** `.office-floor-roam` covers the props and
  intercepts pointer events, so Playwright's `click()` retries for 30 s against
  `[data-prop="printer"]` and times out with a log that reads like a broken button.
  `page.evaluate(() => document.querySelector('[data-prop="printer"]').click())` lands it.
- **What a 7 px page can carry is three facts, and the fourth is a lie.** The `papers` sheet is
  9.6 × 10.4 local units with your own hand over its foot, leaving ~6 units of band — so the
  printout reports how many rules of ink there are, how long they run, and whether anything on it
  was joined up (one accent tick), and never a label: a 62 px panel cannot hold a layout and a
  7 px page cannot hold a word. The honest cost of the `PRINTOUT_MAX_ROWS = 4` cap is that a
  four-node diagram and a sixteen-node one print **identically** (measured, both 4 rules /
  21.24 units of ink). That is the cap working, not a gap to close by cramming a fifth hairline in.

- **The ambient director owns _when_ and _which kind_, never _who_ — and the fix is tickets, not a
  share.** `useOfficeAmbience` / `pickNextMoment` decide cadence; the speaker used to be a uniform
  draw (`llmColleagueFor`) or whatever template the roll landed on (the canned walk-by branch), so
  the office's own memory was not consulted at all in the one decision it is most obviously about.
  `ambientSpeakerFrom` (`apps/web/src/utils/officeAmbientSpeaker.js`) enters anybody in
  `listWorkingMemoryColleagueIds()` an extra `OFFICE_AMBIENT_FAMILIAR_TICKETS` times in the draw
  everybody keeps their entry in. A share or a probability can dominate; extra tickets cannot, nobody
  reaches zero, and the bias **fades to uniform on its own** once the whole cast is familiar — no
  window, no decay table, no clock. Measured over 1320 deterministic rolls: a familiar colleague is
  exactly 2× a stranger on the uniform LLM cast (330 vs 165), and 2× still with three familiar
  (264 vs 132) while each familiar head falls 330 → 264. `0` is the old draw, so the rollback is the
  constant.
- **The reactive picker had the one-person show that entry declined to build — because its
  preference fed its own input.** `pickRunReactionColleague`
  (`apps/web/src/utils/officeRunReactionPicker.js`) preferred
  `listWorkingMemoryColleagueIds()` **absolutely** (`prefer[0]`), and `useOfficeRunReactions.js`
  calls every rung of the delivery ladder with `recordWorkingMemory: true` — so a reaction writes a
  beat on whoever gave it, the list sorts most-recent-beat-first, and the same person is back at the
  head for the rest of the day. Measured through the real store over a session's five reactions:
  **1 distinct reactor of the 3 eligible, in every arm** (cold / cold+walk / a day already
  underway), and day-scoped `localStorage` carries the head into the next visit, so it is not even
  per-session. The fix is `reactedIds` — session state in the hook, never a store (ADR-0010) — and
  it is a **four-tier ladder, not a gate**: unheard-and-familiar, unheard, familiar, roster. 1 → 3
  distinct in all three arms, reaction #1 unchanged in every arm, and an empty `reactedIds`
  reproduces the old ordering exactly. **Retracted in the sibling's header**: "reactive can afford
  to be absolute because you just finished a run and there is one obvious thing to react to" is
  right about the _subject_ of the first reaction and says nothing about the _speaker_ of the next
  four.
- **When a draw already runs over templates, pass the per-template id list — de-duplicating re-casts
  the bank.** The walk-by bank holds two lines for four colleagues and one for three, so
  `pickUnseenTemplate` already makes a two-line colleague twice as likely (measured 240 vs 120 of
  1320). Drawing the speaker over unique ids first would have silently flattened that, which is a
  casting change wearing a bias change's clothes.
- **A preference that narrows a bank must narrow to the _unseen_ entries, or it eats
  anti-repetition.** Narrowing to a speaker's lines and then calling `pickUnseenTemplate` on them
  lets a familiar colleague repeat a line the session already heard; narrowing to their _unseen_
  lines and falling through to the whole bank keeps both properties. The pinned case is a familiar
  `hr` winning the speaker draw 1320 times and never speaking once her only line is spent.
- **A sample count that does not divide the pool makes a uniform draw look biased.** A deterministic
  `i/N` sweep over an 8-entry pool with `N = 660` returns 165/166 and reads as a thumb that is not
  there. Pick `N` divisible by every pool an exact-count assertion runs against (1320 here: 3, 4, 5,
  8, 11, 12), and on the pools that do not divide it assert `>` and `> 0` rather than a count —
  1320/14 is why `scrumMaster` 192 sits beside `helpdesk` 188 in one arm of a measurement where
  nothing distinguishes them.
- **The ambient layer is switched off on the floor, so the scripted visit can never see it.**
  `shouldHoldFire()` in `useOfficeAmbience.js` returns on `floorActive`. That is the feature (the
  office does not cold-open at you while you stand in the room it would come from), so it is the
  visit's _subject_ rather than its report, and no field reaches it. Measure anything ambient with a
  sweep of the pure modules and keep the traces as the regression check.
- **The office log is shared memory, but it is always read out _to_ somebody.**
  `OFFICE_LOG_PRIVATE_KINDS` (`apps/web/src/utils/officeLogDigest.js`) holds the kinds whose
  _existence_ is private — `chat`, and only `chat` — and `buildOfficeLogDigest(entries, { audience })`
  withholds them from anyone not in them. `/moment` passes `audience: [colleagueId]`
  (`officeMomentDelivery.js`); omitting `audience` is the unscoped digest the ensemble senders still
  use, so the default is the wide one. The same set gates the whiteboard's hearsay author
  (`officeFloorNotes.js`: `witnesses` for who may be named on a public board, `recent` for whose
  handwriting you recognise). Scoping runs **before** the caps, so a withheld line gives its budget
  back.
- **Saying something to the room did not know who you were talking to.** `talkOutLoud`
  (`useDeskActions.js`) drew its answerer with a flat `pickRandomFrom` over the pool, so an answer to
  the colleague who had just spoken to you reached them **one time in sixteen** — and on the desk the
  undirected composer is the only reply affordance there is. `openTalkPartnersFrom` /
  `talkAnswererFrom` (`apps/web/src/utils/officeTalkAnswerer.js`) give anybody mid-conversation with
  you extra tickets in the same draw: dials `OFFICE_TALK_OPEN_WINDOW_MS` (90 s) and
  `OFFICE_TALK_OPEN_TICKETS` (3) in `officeCadence.js`. Three gates decide who counts as open —
  **spoken only** (`isSpokenLine`; a restored session's `imHistory` is _entirely_ typed), **inbound
  only** (your own line is stored under whoever the roll picked, including on the `ignored` shape, so
  counting it would let a coin flip that ignored you become your partner) and **the window** (the
  window is the decay, so the thumb needs no second table). A **thumb, not a gate**: the composer has
  two acts in one field and the target chip is the certain one.
- **An errand you ruined was forgotten by the only table that could act on it.** The floor has
  modelled the whole beat since slice 18 — somebody's trip, your elbow, an empty hand, a line about
  it and a working-memory mark — and then drew their next destination as though none of it had
  happened. `unfinishedErrandFrom` (`officeFloorWander.js`) is the fourth thumb on
  `wanderTripWeight`, reading the newest beat that **names an errand** off that colleague's own row:
  `gaveUp` is a debt, `gotIt` cancels it, a beat that is not about an errand (an ordinary exchange)
  leaves it standing. Two new facts travel with it — `interruptSpeech` returns the trip's `kind`
  (one derivation for the hand, the sentence _and_ the memory) and the beat carries
  `interruptedProp`, the one working-memory field `workingMemoryPromptLines` deliberately never
  reads (naming the machine in a sentence is a delta the prompt cannot check). The dial is
  `OFFICE_UNFINISHED_ERRAND_WINDOW_MS` (5 min, `officeCadence.js`), and **it is not the news
  window**: `departure` draws the walker uniformly, so a window sized to catch _any_ errand catches
  _one named person's_ errand a quarter to a half of the time. **Storage bounds the shape, the
  consumer refuses the value** — a prop-kind list beside the sanitizer would drift from
  `usablePropKinds()`.
- **A fingerprint is for comparing, and it was being recited.** `boardFingerprintOf`
  (`officeWorkingMemoryStore.js`) builds `type:labels:len` as an **identity** so two sightings of a
  board can be told apart; its only consumer pushed the string itself into `/moment` as
  `last board they noticed: mermaid::50` — the one line in that block that is not a sentence, and a
  character count inside a block whose closing instruction is _"do not recite them and never count
  them"_. `officeBoardRecall.js` is the comparison instead: three closed lines
  (`unknown` / `same` / `changed`), no label, no number, no separator. **Compare, never parse** —
  `boardFingerprintOf` joins the user's own node labels on `|` unescaped, which is harmless for
  equality and fatal for a parser. **`changed` names a time, never a difference**: nothing anywhere
  carries the board they saw, so "your diagram changed" is the measured 8-of-12 fabrication, and the
  identity is byte-sensitive anyway (one keystroke flips it). `boardNow` is a parameter defaulted at
  the call site, like `memoryIds` and the office log.
- **The scripted visit's steps went seven → eight, and an append is affordable only because the old
  totals ship as a cut.** `officeVisitTrace.mjs`'s rule was "never add, reorder or retime a step",
  which was doing two jobs; the ban on reordering/retiming/rewriting is absolute and stays, the ban
  on **appending** broke the night a slice (`peeked`) was invisible because **no step read a
  screen** — and no observation recovers a verb the visit never performs. Version 5 appends
  `read-their-screen` after step 7 and reports `speech.throughStep7`, the same three totals cut at
  the eighth step's `atMs`: measured **12 / narration 9, interrupt 1, dwell 1, talk 1 / model 2,
  bank 10 in 3 of 3**, i.e. the version-4 figure exactly, so eight nights of baselines survive the
  append instead of being discarded. **Append only in a run that wants nothing from the number**,
  with the spec in the ledger first. `roomDelta.cards.after` is the other one-time move
  (`talk-card` → `peek-card`): a peek ends with you at their desk, and walking you home to make the
  delta look familiar would be editing the visit to protect a number.
- **A surface the script cannot reach does not even report itself as unmapped.**
  `office-floor-peek-line` was absent from `channelOf`'s table for eight weeks and had never once
  surfaced as `other`, because nothing in a seven-step visit could draw it — so the "an unmapped
  surface names itself so the next run can map it" protocol is only a sensor for surfaces some step
  actually provokes. And a new step reaches channels nobody aimed it at: the eighth step produced the
  harness's **first ever `shopTalk` line in 3 of 3** (`Half of this is in a different handwriting.`),
  a channel 2026-09-09 recorded as never-fired because "the fixed visit never stands in the
  overhearing ring while a wanderer dwells" — leaving a conversation and crossing to another desk
  does exactly that, so the channel was unvisited rather than unreachable.
- **An observation that reads a speech surface must read `.office-floor-bubble-body`, not the
  surface.** `[data-testid="office-floor-peek-line"]`'s own `textContent` welds the speaker's name
  and title onto the sentence — the same defect `harvest()`'s innermost-match filter exists to drop —
  and a new field pays that cost again because it does not go through `harvest()`. It cost one run's
  first trace a `drawn` string no bank holds.
- **The peek line is now measured recited rather than argued recited.** `peek.isTheBankLine` is
  **true in 3 of 3** against `deskWorkFor(id).line`, and across the same runs `/api/office/moment`
  stays at **2** while `/api/office/speak` goes 3 → 5 — the peek draws one fixed sentence and asks no
  model, which is `peek-line-is-still-recited`'s premise with a number under it. Report
  `isTheBankLine` **beside** `source`, never instead of it: `bySource` attributes against what a 2xx
  office response delivered, so a canned line and a line nobody asked for both read `bank`.
- **The sentence the user typed is a different fact from the thread behind it, and nesting the two
  dropped the first thing anybody ever says.** `buildMomentUserPrompt`
  (`apps/server/src/agents/officePersonas.js`) printed `THE USER JUST SENT: "…"` **inside** the
  `threadTranscript` branch, so a provoked moment with no earlier turns reached the model with the
  user's own words missing — while `EMAIL REPLY MODE` above it went on promising _"subject and/or
  body below"_ over nothing. `emailSomeone` (`useDeskActions.js`) is the live caller: an email has
  no IM history, so it passes `threadTranscript: []` by construction, and **every first email you
  write gets a reply to nothing.** Measured on the real builders, 16 samples per arm, judged at 0.1:
  the colleague answered the question **2/16 → 16/16**, opened an unrelated topic **12/16 → 0/16**,
  and engaged the user's own subject line **1/16 → 16/16** — the old arm invented `Re: the funnel`
  where the user had written `Funnel review`, which is the user-visible tell. The two chat surfaces
  escape it only by accident of ordering: `handleMessengerSend` and `handleTalkReply`
  (`OfficeLayer.jsx`) both `pushOfficeImReply` **before** reading `imHistory` back, so their
  transcript is never empty. The rule, for any provoked surface added later: **gate the said-line on
  the message, the transcript heading on the transcript** — a surface that does not pre-push to
  `imHistory` inherits the bug otherwise. `officePersonas.test.js` pins both halves plus two
  controls (nothing said → no said-line; thread present → history first, then the line, exactly
  once).
- **The working-memory block's bullets and its frame use "you" for opposite people.** Every bullet
  the client writes is from the **user's** side — `'they came over with a suggestion; you did not
take it'`, `'you walked over and read what was on their screen'`
  (`apps/web/src/state/officeWorkingMemoryStore.js`), `'they have already looked at your board
today'` (`officeBoardRecall.js`), `'you said:'` / `'they said:'` for the quotes — while
  `buildOfficeWorkingMemoryBlock` around them addresses the **colleague**: _"What you already share
  with this user today"_, _"You have already spoken with this person today, or you already looked at
  their board."_ The frame's second clause and the board-recall bullet state **one fact with the
  pronouns swapped, three lines apart.** `buildOfficeRelationship` is the same convention but names
  the colleague by id (`'you and gilfoyle have crossed paths 3 times today'`), so there the model has
  something to disambiguate against; the working-memory bullets name nobody.
  **Fixed 2026-11-10 (#916), and the convention it settled is the thing to carry:
  every line the client writes into an office prompt is in the speaker's second person — `you` is
  the colleague, the user is always `the user`, never `they`.** The fix is _naming_, not flipping,
  and that was measured rather than preferred: both reach 0 reversals, but a named party is
  _referenced_ more often (6/16 vs 2/16 on the stance probe) and cannot be re-broken by a later
  rewording of the frame, which is what broke it the first time. Before the fix the block got
  **23 of 24 attributions backwards** with the no-block control at 0 of 24, so the reversal was the
  block's and not the model's; `the user` never once leaked into a spoken line (0 of 24). The
  convention is written at length above `INTERRUPTION_PROMPT_LINES` in
  `officeWorkingMemoryStore.js`, and `officeWorkingMemoryStore.test.js` sweeps **every** line the
  store can emit for a second- or third-person reach at the other party, so a twelfth bank written
  in the user's voice fails without anybody having to think of it. The quote prefixes read
  **inverted against the field names on purpose** — `yours`/`theirs` is about whose words a beat
  holds, the prefix is about who is being addressed, so `theirs: 'you said:'` is correct.
  **The other two projections were finished 2026-11-27 — and the clause above about
  `buildOfficeRelationship` is retracted.** All fifteen `sentenceOf` sentences and every
  relationship line in `officeLogDigest.js` were still written from the user's side, so #916 fixed
  one of three client projections on an office request and the note above read the second one's
  defect as a mitigation. Naming the colleague by id is not "something to disambiguate against" when
  the colleague is the reader: `'you and gilfoyle have crossed paths 3 times today'`, handed to
  gilfoyle, says they crossed paths with themselves. Re-measured on the same method at **12 of 40
  attributions reversed → 0 of 40**, control arm 0 of 40 and leakage 0 of 8, with the reversals
  landing exactly where a sentence carries two human parties (`interrupt` **6 of 8**, `walkby`
  **4 of 8**). **The two projections take opposite rules about the cast id and that is not a
  drift**: the digest is shared and has no addressee, so it names everybody; the relationship block
  is handed to one speaker, so it names nobody but the user. Both are swept in
  `officeLogDigest.test.js`. Full section below.
- **A surface the ambient director owns cannot be waited for during a visit — a step has to push
  it.** `useOfficeAmbience`'s `shouldHoldFire()` returns on `floorActive`, so for the whole length
  of a floor visit the ambient layer (kind, cadence, caps **and** the speaker draw) never fires.
  Four slices landed on the walk-by surface measured by sweeps and auditions because of it. The
  ninth step of `apps/web/test/officeVisitTrace.mjs` (2026-11-11) pushes `pushOfficeWalkBy` through
  the dev server's module graph and then presses **✕ in the DOM**, never the store: the subject is
  the wire from the bubble to `dismissOfficeWalkByWithMemory`, and `dismissOfficeWalkBy` — what the
  24 s TTL calls — deliberately writes nothing, so a step that called the store would report the
  beat missing on a healthy night. Two probes confirm the axis senses the product rather than the
  button: with the writer removed the step still reports `ok` and `walkby.beatWritten` goes
  **true → false**; with it writing `pitchTaken` instead, `wroteTheTwinInstead` goes **true** and the
  room thanks you for the idea you waved away. The rule the step also pays: **a dismissed walk-by
  does not vanish** — `useFloorWalker` keeps a departing copy mounted until the walk home ends, so
  wait for the detach or `office-floor-walker` lands in the end-of-visit room shot intermittently,
  which is a flapping baseline and worse than a changed one.

- **The working-memory block is conditional, not inert — and the probe shape, not the closing rule,
  is what decides whether you can see it.** `buildOfficeWorkingMemoryBlock`
  (`apps/server/src/agents/_lib/officeLogPrompt.js`) closes with _"Keep these beats UNDER the line:
  do not recite them and never count them"_, which reads like a gag order and is not one. Measured
  2026-11-12, 16 samples per arm per probe with a **no-block control**: on a relationship-shaped
  line ("are we good, after earlier?") the shipped block shows in **9/16** against the control's
  **3/16**; on a work-shaped line ("what do you make of this funnel?") it is **0/16 in every arm,
  control included** — the `SUBJECT_RULE` and "reference at least one visible label" above it are
  what the model is answering, and no rewrite of the closing rule reaches past them. A candidate
  that asked for one beat to be _the angle, never the subject_ bought **+5/16 on the probe that
  already worked and doubled `recited` (2 → 4 of 16)**, so it was declined. Two rules out of it:
  **do not spend a night loosening that closing rule**, and **a flat result across arms _including
  the control_ is a statement about the probe, not about the block** — arms flat with the control
  equal means the probe cannot see the subject; arms flat with the control lower means the change is
  inert inside a block that does work.

- **There is no OS chrome on the floor, so every desk comms verb is unreachable from a page that
  does not mount the taskbar.** `DeskOsTaskbar.jsx` returns null while you are standing ("the floor
  is the physical world"), and it is also the component that registers the element
  `OfficeLayer` portals the comms cluster into (`deskSlotStore.js`, via `useDeskSlotRef`). So mail,
  Slop Chat and _call a meeting_ are **desk-world verbs twice over**: once by the floor rule, once
  by where the anchor lives. The consequence that cost a night to notice: a harness or test that
  mounts `OfficeLayer` alone has **no DOM path to the inbox at all** — not an unvisited surface, an
  unreachable one — and it fails by rendering nothing rather than by throwing. `OfficeLayer` also
  needs `deskActionsAnchorReady` before it portals, so an anchor on its own is not enough. The
  tenth step of `apps/web/test/officeVisitTrace.mjs` (2026-11-16) is the worked answer: a
  `DeskChromeAnchor` that registers through the product's own hook **and mirrors the floor rule
  rather than simplifying it**, because an anchor that stayed mounted would put a mail icon on the
  floor, where the product offers none — a stand-in that presses a control nobody can press is a
  fiction, not an instrument.
- **An email is never voiced and the inbox is not a floor surface, so nothing mail produces reaches
  `speech`.** `harvest()` selects `.office-floor-bubble-body`, `[data-testid$="-line"]` and the
  narration node; a reply lands in `officeMomentStore`'s `emails`. Read it off the store or it is
  invisible — and read it by **id**, not by count or position: the visit arrives at the desk with
  the welcome email already in the tray, so "the newest message from that colleague" is only the
  reply once the ids that were already there are excluded. That is also what makes this step free:
  `speech.count`, `byChannel`, `bySource` and `throughStep7` are **unchanged in 3 of 3** by a step
  that sends mail and gets an answer, so no baseline was retired to add it.
- **Every refusal in this room writes a fact; until 2026-11-17 only one acceptance did, and a set
  piece inverted the walk-by's asymmetry in the worse direction.** The walk-by kept its hits and
  forgot its misses; a coffee break and a cubicle battle kept every no and forgot that you turned
  up — and because `declineOfficeCoffee` leaves the scene running and `sceneJoinOfferFor` keeps
  offering the way back in, "no, then yes" is a path the floor actively **invites**. Walk it and the
  asker carried _"they stayed at their desk and you went anyway"_ into the next thing they said to
  you, which is not an absent fact but a stated circumstance the room contradicted — the
  fabrication the situation rule was measured on at 8 of 12, arriving through memory instead of
  through a prompt. `apps/web/src/utils/officeSceneJoinMemory.js` is the writer (`sceneJoined`, the
  eighth aimed edge), on the **first participant** and nobody else, with **one sentence per scene
  that names the scene and never the door** — an accept on the invite and the floor's _Join in_ are
  the same answer, and when it was the second door the decline beat sits directly above it in the
  same ordered list, so the history reads itself. The field is an enum over
  `OFFICE_WORKING_MEMORY_SCENE_JOINS`, which **is** `OFFICE_WORKING_MEMORY_SCENE_DECLINES` (the same
  frozen array, aliased not copied: a third joinable set piece must not be refusable and not
  joinable). And it is **independent** of `sceneDeclined` rather than a third value on it, for
  `pitchTaken`/`pitchDeclined`'s reason — both true of one colleague is a history, not a
  contradiction.
- **`acceptOfficeCoffee` is `dismissOfficeMeetingInvite` at a different door: two callers, one
  answer.** `handleAcceptCoffee` is a press on an invite somebody sent you; `useDeskActions.getCoffee`
  is you walking to the machine on your own (_"no invite pill, you're already standing there"_),
  which pushes a scripted break and accepts it in the same breath. A beat written inside the store
  would tell that scene's cast they had invited you somewhere they never invited you to. So the
  store returns the accepted scene and writes nothing, the caller that knows it was an answer owns
  the write, and the negative case is pinned beside the positive one — **measured**: moving the write
  into the mutator turns `writes nothing when the bare store call accepts it` red, which is exactly
  where a wiring mistake would put it.
- **A flag that reads `A && B` at the use site is two gates wearing one name, and the loser is
  whichever consequence only `A` should own.** `OfficeFloor.jsx` handed `useFloorShopTalk` one
  `active = standingFree && !hasOtherSpeech`: the first half means _you have a reason to be
  somewhere_, which must end slice 23's offer to join; the second means _something else is
  talking_, which must only silence the exchange. Folded together, any other voice cleared `armed`
  and took the invitation with it. The hook now takes `active` (yours) and `muted` (the room's),
  clears on the first and marks `done: true` on the second — `done` being the state the exchange's
  own ending already uses, so the offer survives a mute exactly as it survives the last line.
  **Measured**: 237 of 307 listening positions have a third colleague inside
  `NAME_CHIP_RANGE_TILES`, `DWELL_MS` is 5 s and the exchange runs 6.8 s, so the bystander always
  landed mid-conversation — the common case, not a corner.
- **"Not a refusal" is not "not an answer", and a module header that conflated the two kept a gap
  with a green test in front of it.** `apps/web/src/utils/officeInviteMemory.js` said _"only the two
  refusals go through here"_ and listed **Accept** among the callers that write nothing, so the
  office remembered every no to a calendar invite and forgot every yes — the asymmetry
  `officeSceneJoinMemory.js` closed for the coffee break and the battle, on the card that slice did
  not reach. `acceptOfficeMeetingInviteWithMemory` writes `inviteAccepted` on the organizer;
  `dismissOfficeMeetingInvite` still writes nothing, because two of its four callers clear the toast
  without answering it (a probe moving the write into the store turns **8** cases red, both decline
  cases among them). Two booleans and not an enum, for `pitchTaken` / `pitchDeclined`'s reason: you
  ducked the 10:00 and went to the 15:00, and the pair in order is a relationship. The old
  end-to-end case `accepting it leaves no mark` is **rewritten to its own claim** — the accept writes
  the accepted line and never the refused one — because a comment arguing one property under a
  matcher asserting an absence is how a gap acquires a test defending it.

- **Two memories hold a collision, and for two slices only one of them did.** Walking into
  somebody's errand wrote a beat on the victim (`useFloorInterruptMemory.js`, queue 2) and nothing
  at all in `officeLogStore.js` — so the one event on this floor with the most witnesses, a person
  turning round and saying something out loud in the middle of an open-plan room, was the only one
  a third colleague could not mention, while the log was already carrying **email subjects** on the
  argument that a subject line is what the office gossips about. The same hook now records both,
  behind the same `seatId:leg` latch, because one collision is one fact however many memories hold
  it. **Which half goes where is the whole design**: the reaction (`gotIt` / `gaveUp`) is public and
  already reaches a mouth through `INTERRUPTION_PROMPT_LINES`, the prop is named on neither side
  (`interruptedProp` is "a fact for the floor, not a fact for a mouth"), and the line itself never
  leaves the beat — it was said to you. `interrupt` is deliberately **out** of
  `RELATIONSHIP_KINDS`: the person it names already carries the richer version, and both blocks ride
  on the same `/moment` request. **Measured**: the visit's `afterwards.logDigest` 8 → **9** in 3 of
  3, and a 2 × 5 audition found the new line referenced **0 of 5** by a third party against the
  digest as a whole being quoted ~1 of 5 in **both** arms — availability is what this buys, not
  frequency, and the block's own rule ("only if a reference lands naturally… most of the time it is
  not") is why.

- **The office's longest conversation was the only one nobody remembered.** A pair huddle
  (`mode: 'pair'` in `officeMomentStore.js`) is one named colleague, a `turns` transcript up to
  `PAIR_TURNS_MAX` that the server reads back so each answer replies to the one before it, a
  `listening` phase that advances on nothing but you typing, and an interrupt verb for cutting them
  off mid-sentence — and twelve turns of that left `hasWorkingMemoryFact(partner)` **false**, so the
  next time you stood next to them `useFloorDwell` dealt from the canned deck. That is the hole
  queue 2 closed for somebody you merely walked into. `officeHuddleMemory.js`'s `rememberPairHuddle`
  now writes **one** beat on the partner as the pair is torn down, and it needs **no new field**:
  `yours` / `theirs` and the spoken prefixes already exist and are already capped, so a pair is a
  talk with more turns. Four rules decide the shape — the beat is the last `partner` line plus the
  last `you` line **before** it (`workingMemoryPromptLines` renders `yours` first, so pairing it
  with a later answer hands the model a reply to something it had not heard); an `edit` turn is a
  canvas change and not speech, so it is never quoted as one; a **mob writes nothing**, because this
  store's rule is about the aimed _edge_ and a mob is aimed at the team (roster-at-a-time is the
  ledger's parked `meeting-attendees-hold-nothing`); and **one conversation is one beat**, because
  the cap is six per colleague and a beat per turn would evict the peek, the collision and the
  suggestion you took. **Measured**: a sweep of all 364 transcript shapes up to length five records
  exactly one beat in 301 and is silent in 63 — exactly the 63 with no `partner` line — with **0**
  `edit` turns quoted and **0** beats whose halves are out of order. **Found while reading it and
  closed the next night** (below): a pair is never `huddled`, so the room filed nothing about it.

- **The room's half of that conversation, and one retraction.** `rememberPairHuddle` now writes
  **two** records behind its one `beat.theirs` guard — the partner's beat, and a
  `recordOfficeLogEntry('huddle', { colleagueId: partner })` for the room — which is the shape
  `useFloorInterruptMemory.js` already uses for the other event two memories hold. The split is the
  same: the **body** is the partner's (only they are handed their own beat) and the bare **fact** is
  the room's, because a chair pulled up to your desk is drawn by both renderers and has witnesses,
  so a pair huddle is the `walkby` case and not the `chat` one (it is **not** in
  `OFFICE_LOG_PRIVATE_KINDS`). `sentenceOf` grew the branch the write was waiting for — `who ? "you
and {who} talked something through at your desk" : "the team crowded around your screen"` — and
  `huddle` stays **out** of `RELATIONSHIP_KINDS` for `interrupt`'s reason at its strongest: the
  partner's beat holds the exchange verbatim on the same `/moment` request, so "1 chat at your desk"
  there is a worse telling of the conversation than the conversation. The entry is written at the
  edge rather than through `onOfficeEvent('huddled')` because `useRunCeremony.js` drops everything
  but `now` for this kind, which is also the precedent (`interrupt`, `prop`, `pitch`, `email`,
  `walkby` all record at their own edge); the mob keeps that path untouched.
  **Retracted: "a pair pays no XP."** `huddled` is absent from `OFFICE_XP_AWARDS` and
  `applyOfficeEvent` bails on a falsy award, so **no** huddle has ever paid XP, mob included — the
  event's only effect is one log write. A pair was not underpaid, it was unrecorded.
  **Measured** (500 synthetic days × 16 cast ids = 8,000 speaker renders per arm, the real
  `buildOfficeLogDigest` the only variable): over the 12-line cap the digest still renders
  **12.00** lines a speaker before and after while the desk conversation reaches **100%** of them
  (0% before); under the cap it is **7.32 → 8.32**, exactly additive. The line costs the budget
  nothing it was not already dropping from the front.
- **"Nobody had anything to say" and "nobody was ever asked" are two endings, and a huddle gives
  them the same one.** `POST /api/office/huddle` answers 503 with no backend and **nothing deals
  from a bank** — the only provoked channel without one (dwell, talk reply, walk-by, IM reply and
  email reply all have a module). Worse than silence: `applyHuddleResponse`
  (`hooks/useHuddlePlayback.js`) calls `endOfficeHuddle` on the empty script, while
  `handleStartHuddle` seats the ring **before** the call so the chair arriving is the click's
  feedback — so a refusal clears the chair inside **46 ms**, `[data-testid="office-huddle"]` never
  paints, and with no key the Pair chip reads as a **dead button** rather than degrading in fiction.
  **Diagnosed, implemented and measured on 2026-11-26 and not landed**: the fix is one
  `payload == null` test plus a sixth provoked bank, and the two files it needs are outside the
  `office-life` automation's `allowedPaths`, so it is filed for `resolve` instead (#966). The reasoning,
  the before/after numbers and the four design facts are in **§ The sixth provoked bank** below —
  read it before touching this path, because the distinction it turns on is easy to collapse again.
  One consequence that outlives the fix: never read "pressing Pair did nothing" as an unwired
  control without checking the huddle call's status.

- **`pairReplyAbout`'s topic context is appended before the beat cap, so working memory can quote an
  unclosed parenthetical.** `officePairPointing.js` turns your reply into `${text} (about your point:
"${point.slice(0, 160)}")` whenever the partner made two or more points, and
  `normalizeWorkingMemoryBeat`'s `quote()` then caps the whole thing at **200** characters.
  Measured in a real visit: a 71-character question plus a 106-character point came to exactly 201,
  so the closing `)` was cut and the next `/moment` read `the user said: … (about your point: "…"`
  with the parenthesis open. Cosmetic — it is not a fabrication and nothing downstream parses it —
  but it is the shape to watch whenever a builder appends context _before_ a store caps a quote: the
  cap belongs to the field and the suffix belongs to the caller, and neither knows about the other.

- **The Night Shift board reads the fleet's ledgers, so a ledger's shape is now a product input.**
  `apps/web/src/utils/nightShiftLedger.js` parses `docs/routines/ledger/*.md` and
  `docs/automations/ledger/*.md` **at build time** (`vite.config.js` bakes the result as
  `__ARCHISLOP_NIGHT_SHIFT__`; every merge deploys, so the board is as fresh as the last ledger row
  that landed). The wall kanban (`officeFloor/FloorNightShiftBoard.jsx`), the morning invite
  (`FloorNightShiftInvite.jsx`) and the standup window (`features/nightShift/`) all read one
  derivation, `nightShiftBoard.js`, so the standup can never name a card the board does not show.
  Three things are load-bearing. **Run rows are told from decision rows by width alone** (2 cells
  = decision, 3+ = run): the ledgers have blank lines between rows, a run log split by a `###
trace` section with its own table, and repeated separators, and a parser that tracked "the
  current table" read office-life as one night and resolve as empty. `nightShiftLedger.test.js`
  parses the real files as a sensor, so a renamed ledger or a reshaped run log goes red instead of
  quietly blanking the board. **The board is wall art, not a `FLOOR_PROPS` row** — a prop row is an
  obstacle, a sight-line blocker and a standable-tile veto, and adding one re-derives every peek
  mark; its hit button sits at `z-index: 2`, above the roam surface (1) and below every prop and
  person (depth ≥ 20), and clicks went to the roam surface until it did. **Record, never trigger**:
  the invite is offered by a render comparing the newest shift to `archislop:night-shift-seen`, and
  join, skip or reading the wall board all move that marker forward — no timer, no re-offer. Copy is
  feature-local English (`nightShiftCopy.js`, the `godAltarCopy.js` posture) because office bundles
  swap wholesale.

- **A second floor is its own plan and its own stage, never a parameter on `officeFloorPlan.js`.**
  The building (`apps/web/src/features/building/`) adds an elevator in reception
  (`FLOOR_ELEVATOR` / `ELEVATOR_TILE`, wall art like the kanban) and floor B1, the Machine Room
  (`machineRoomPlan.js`, `officeFloor/MachineRoom.jsx`): one rack per `NIGHT_SHIFT_CREW` member, lit
  from the same `nightShiftCards` columns the kanban draws, so the two cannot disagree. Threading a
  "which floor" argument through the open plan's constants was the alternative and was rejected:
  every consumer of `FLOOR_SEATS` / `FLOOR_PROPS` (peeks, commutes, the camera, bubbles, wander) is
  about the cast, and the cast never leaves the open plan. Four things are load-bearing. **The open
  plan's stage stays mounted while you are downstairs** (hidden by
  `[data-building-floor='basement']`), so walks, commutes and moments upstairs carry on without you
  rather than remounting on your return — a walk-by that arrives meanwhile simply happens unseen.
  **The call is answered by the floor you are on, with that floor's own walk**: `callElevator` is
  the only press, `useFloorBuilding` answers it upstairs with free roam's `walkTo`, and
  `MachineRoom` answers it downstairs with its own BFS walk, so clicking elsewhere on the way cancels
  the call the same way it cancels a walk to the printer. **Upstairs wins**: a glass-room meeting, a
  huddle or an accepted set piece returns you with no ride (`isSummoned`); and off the open plan,
  arrow keys are disabled and Escape goes home _via_ the open plan, because both would otherwise
  move the hidden you. **Nothing outlives the floor**: the building store resets on unmount, so
  standing up always puts you at your desk. The leadership button is `locked` below Lvl 10 and
  `fitOut` at it — a floor with no plan module is honestly unbuilt, which is also the joke. The
  readout for what you walked up to sits in the **card slot**, not a `FloorPanel` over the rack:
  the back row stands against the far wall, and a lifted panel ran off the top of the stage.

- **The office-event funnel is keyed on the event kind, so an ending with its own kind is an ending
  the log never hears.** `useRunCeremony.js`'s `handleOfficeEvent` maps `meetingSurvived` →
  `{kind: 'meeting', detail: 'survived'}` and `meetingLeftEarly` → `detail: 'left'`, and a completed
  room at the **CAB** venue fires neither: `OfficeLayer.jsx` pays it out as `cabApproved`, because
  §10.10's hearing has its own achievement and the largest meeting award in `OFFICE_XP_AWARDS`. So
  the top of the escalation ladder left **nothing** in the room's public memory while walking out of
  the same hearing early was filed like any other room, since `meetingLeftEarly` does not branch on
  venue — the room kept every CAB you walked out of and forgot every CAB that approved your change.
  Measured over all six endings a meeting can have (3 venues × completed / left early): remembered
  **5 of 6 → 6 of 6**, distinct sentences **2 → 3**, every cell's entry count exactly **1** either
  way and every cell's event name unchanged, so XP and the achievement are untouched. The write
  lives in `officeMeetingMemory.js` beside the thing that happened, the shape
  `rememberPairHuddle` already uses for the same reason, and **only** that one ending is written
  there — recording the other two would say one thing twice. The transferable tell: **when one
  branch of an event fires a different kind for a reason that is about pay-out, check every
  consumer keyed on the kind**, because the reason it was given its own kind is never the reason the
  log should miss it.
- **The one `/moment` field whose line length the room does not choose was the one nothing clamped.**
  `workingMemoryPromptLines` (`apps/web/src/state/officeWorkingMemoryStore.js`) renders a beat as
  `<attribution> <quote>`. Storage caps the quote at 200 characters (`normalizeWorkingMemoryBeat`)
  and the four attributions add 10–22 more, so a full-length quote left the client at **210–222**
  characters against the 200-character line cap the server states — and states as a both-sides rule
  (`OfficeWorkingMemoryField`, `apps/server/src/routes/office.js`). Every other builder on that
  request already clamps: the digest with an ellipsis, `officeFloorNotes.js` with a slice,
  `officeDeskWork.js` by construction. **It is reachable with no model at all** — 2 of 8 canned email
  replies, 2 of 24 ambient IM lines and 1 of 7 dwell fallbacks are longer than their own prefix's
  budget, the composers take 300 and 800 typed characters, and the server permits a 600-character
  moment body — and the cost is paid one exchange **later**: the beat is written after the reply, so
  the 400 lands on the _next_ `/moment` with that colleague, `deliverLlmMoment` returns false and
  `useDeskActions` answers from the canned bank. Beats are day-scoped in `localStorage` and the projection
  sends the last six lines of at most four beats, so the poisoned line keeps rejecting every later
  moment with that colleague until **three** further exchanges push it out (two lines each against a
  six-line tail, and a beat cap of four) — each of them answered from the bank, because `onLlmSpent` never fires on a rejected request and the cap is
  therefore never spent. The person you have actually been talking to is the one who recites. The clamp
  belongs in the projection (`clampPromptLine`), not in a shorter stored quote: the attribution is
  the part that must survive, because `you said:` over the user's own sentence is the one error in
  this block that is not a nuance. **Transferable rule: assert a cap where the value is free text,
  not where it is a constant** — the suite already asserted `≤ 200` three times, each time on a fixed
  sentence that cannot grow, and never once on the two lines that can.
- **The presence strip's press was derived from the obligation and never from the renderer, and the
  errand is the only obligation that exists in both.** `presenceFollowOf`
  (`apps/web/src/utils/officePresence.js`) answers `standUp` for an errand, which is right at a desk
  and a **provable no-op on the floor** — `standUp()` is `setMode('floor')` and
  `officeViewModeStore.js` returns at `if (mode === next) return`. Every other floor-aware follow got
  there by being a floor-**only** kind (`shopJoin`, `sceneJoin` do not exist at a desk), so the kind
  alone named the renderer and the one kind in both worlds fell through the gap. Measured over the
  real strip in jsdom, all twelve (obligation × renderer) pairs it can show: presses that changed
  nothing at all **1 of 12 → 0 of 12**, the dead one being the errand row on the floor — and the
  same row pressed from a chair is **the control**, at 0 of 5 either way. It is also the row with no second way in: the errand card is the
  **last** rung in `FloorCardSlot`, so any transient offer hides it. The follow takes
  `{ viewMode }` now and answers `floorWalkUp`, carried by `requestFloorWalkUp`
  (`apps/web/src/state/officeFloorActionStore.js`) — the **markless** twin of
  `requestFloorShopJoin`, because a join offer is published with the tile the room already chose
  while the taskbar knows only who you owe a word to. `OfficeFloor.jsx` answers it with
  `handleActivate`, which is why an unreachable target degrades to their **person card** rather than
  to the silence a stale mark from the taskbar would produce. **Two transferable tells.** A
  follow/handler keyed on _what_ without _where_ is correct exactly as long as every value of
  _what_ lives in one place — the next shared kind breaks it the same way. And when the probe
  reports more dead presses than you expected, suspect the probe: the `meeting` row read dead in
  both renderers until the stub for the invite toast (`OfficeLayer`'s, not the strip's) was added
  and focus was cleared between arms.

## Full findings

- **Office sound is one posture, not four checkboxes.** Menu bar **Admin** carries 🎧 **Headphones**
  (how the office reaches you) and 🔕 **Focus** (whether it does), plus the Approved vendors strip.
  The composer band holds Mail / Chat / Meeting as direct icons (`DeskActionsDock`), not a helmet
  menu. `setOfficeHeadphones` in `apps/web/src/state/officeMomentStore.js` is a **macro** that
  writes `narration`/`soundscape`/`captions` — read those three, never `headphones`, from a
  consumer. Boot runs `reconcileOfficeHeadphonesPosture()` so a stale pre-macro Voice key cannot
  desync the menu from speech. Focus is also the advisor roundtable's mute; don't reintroduce a
  second one. See [`docs/office-parody.md`](../../office-parody.md) § Desk verbs.
- **The parody-OS frame is height-budgeted by one token.** `--desk-taskbar-h` (`App.css` `:root`)
  is what `.bottom-chrome` stacks on at _every_ breakpoint, and `.desk-os-taskbar` uses a fixed
  `height` + `box-sizing: border-box` so a tall child clips instead of silently shoving the
  composer band under the bar. Adding a resident to the taskbar means checking the token, not
  just the flexbox. `test/deskOsFrameStyles.test.js` pins both facts; jsdom has no layout engine,
  so real geometry needs a headless browser (the scoped verify skill under
  `apps/web/.claude/skills/verify/` has the recipe).
- **Taskbar width is a priority ladder, and `min-width: 0` is the wrong reflex on a cluster.**
  The bar is over-subscribed by 320px, so every resident must declare what it yields. Inside a
  resident, `min-width: 0` is right — it is what lets a label ellipsize. On the flex _cluster_ that
  holds residents it is wrong: it defeats the automatic minimum size, so the cluster shrinks past
  the floors its children declared and their content spills sideways into the neighbouring
  resident. The bar's own `overflow: hidden` cannot catch that, because the overflow is into a
  sibling rather than out of the bar. Measured symptom: `.desk-os-taskbar-lead` collapsed to 19px
  and the presence faces painted over the window pills. Give the cluster its content-based
  minimum, floor each resident at what it must never lose, and `overflow: hidden` the resident
  itself. Below 360px the **XP chip yields before the presence strip** — who's around is the
  office-life signal; HR progression still opens from Admin. Related trap: a narrow-viewport
  override for a taskbar selector must sit **after** the base rule in `App.css` — same
  specificity, so the 360px block further up the file loses the cascade and silently does
  nothing. Both pinned by `test/deskOsFrameStyles.test.js`.
- **Office windows have three placements and one minimize; both live outside the window.**
  `FloatingWindow` resolves a `presentation` from the viewport (`useWindowPresentation`):
  free-dragging ≥1025px, docked panel 640–1024px, bottom sheet ≤639px. A sheet has **no
  `left`/`top` at all** — don't "fix" phone clipping by tuning `minVisiblePx` in
  `useDraggablePosition`; that hook is disabled at that breakpoint and `useSheetSnap` owns the
  gesture instead. **Minimize is `overlayStack` state, not a local `useState`** — a minimized
  window renders nothing and the `DeskOsTray` pill restores it. Three traps: the placement CSS
  must remain the **last block in `App.css`** (every window sets its own size at (0,1,0), so
  the (0,2,0) placement rules win by order too); a sheet reserves **only** `--desk-taskbar-h`,
  because the taskbar is where minimize sends things; and `minimizeOtherOverlays` (the phone's
  one-window-at-a-time rule) spares anything with `manageable: false`, which is the only thing
  stopping it from swallowing IM pings. Never re-add `touch-action` to `.floating-window` — the
  drag handlers are on the handle, and on the root it vetoes touch scrolling for every
  descendant. See [`docs/office-window-manager.md`](../../office-window-manager.md).
- **The taskbar's leading cluster is the office; the composer band is two lanes.** Mail / Slop
  Chat / Meeting live in `DeskOsTaskbar` beside Stand up and the presence strip, arriving by
  **portal** through `deskSlotStore` — so the bar still owns no office state, and the anchor
  `#office-desk-bottom-slot` must exist exactly once (a second one silently steals the portal).
  The composer band's lanes each carry their own tool: notebook inside `.desk-work-order-group`,
  roster inside `.desk-talk-group`. Three traps, all invisible to jsdom and all found by driving
  a browser: **`.desk-actions` is a corner dock** (`position: fixed; top: 124px`) so any new
  placement needs a reset at `(0,2,0)` or the corner rules' `:not(.desk-actions--bottom)` wins
  `top` and drops it off-screen; **`.desk-work-order-group` is `flex-direction: column`**, so a
  second child stacks unless the lane is forced to `row`; and the flat-tool-row
  `.desk-chrome-tool { order: 1 }` **reverses a nested lane**, so lane order must be declared on
  every child. Below 640px the bar sheds Concentration + the HR chip (both have a second home),
  never the office half. See [`docs/office-window-manager.md`](../../office-window-manager.md) §11.
- **Which verb goes where is frequency, not category.** Most-runs verbs stay on the bottom
  composer band; few-times-a-session verbs go to the menu bar (`DeskOsMenuBar`), persistent status
  goes to the taskbar tray (`DeskOsTaskbar`). Don't add a sixth command surface. See
  [`docs/office-isometric-mode.md`](../../office-isometric-mode.md) §4b.
- **A huddle is a moment, so it lives in the store.** `officeMomentStore.huddle` is
  presentation-agnostic on purpose (ADR-0011 rule 1) — the desk overlay is renderer #1 and the
  isometric floor version is a follow-up slice. Don't move huddle state into `HuddleOverlay`.
- **Presence strip is not always Stand up.** `presenceFollowOf` routes by kind (`standUp` |
  `messenger` | `stay`). Opening Slop Chat from the strip goes through
  `officeMessengerUiStore` — do not prop-drill through the menu bar or fold that signal into
  `officeMomentStore`.
- **Office TTS cast / accent lives in `officeTts.js`.** Change `CHIRP3_VOICE_ROSTER` /
  `CHIRP3_ACCENT_LANG` / WaveNet tables there; ear-audition with throwaway `scripts/*-audition*.mjs`
  (never wire Cloud TTS or ElevenLabs into CI, routes, or deploy). Kill switch `OFFICE_TTS=0`.
  **zh-TW has no Chirp rung** — missing `CHIRP_LANG_CODE['zh-TW']` is intentional; verify with
  `listVoices` before re-adding. See [`docs/office-narration-roadmap.md`](../../office-narration-roadmap.md).
- **A soft errand is defined by the timer it does not have.** `officeMomentStore.errand`
  (slice 26) is the office's one standing request — Linda's email grows a **Go and find Chad**
  CTA, pressing it stands you up carrying one, speaking to Chad on _either_ renderer settles it.
  Three things are load-bearing and each looks like an oversight. It has **no TTL, reminder or
  re-offer** — ADR-0010 consequence #4, and a quest that nags is the quietest way to break it.
  The email marker **raises nothing on arrival**; only the press does, so an errand you never
  read cannot exist. And it is deliberately **absent from `hasActiveOfficeSurface`**: that
  predicate gates the ambient director, and something with no expiry counted there would hold
  the whole office silent until you ran it. Its card is the **last** rung in `FloorCardSlot`
  and its line replaces only the **at-rest** narration, both for the same reason — it is the
  first durable entry in two orderings built for momentary ones, so ranking it higher
  suppresses every transient offer (and, in the live region, stops reporting that you are
  walking). `settleOfficeErrand` returns the errand rather than a boolean because the log needs
  `fromId`; it still awards nothing, so XP and the log keep one `onOfficeEvent` funnel.
- **Declining a set piece no longer cancels it, and pacing is what keeps that safe.** Slice 28:
  `declineOfficeCoffee` marks the break `declined` instead of nulling it, so the cast still
  walks to the machine and talks and the floor can offer a way in (`sceneJoinOfferFor` →
  `FloorSceneJoinCard`). The trap is `hasActiveOfficeSurface`, which counts `coffee`: a scene
  that survives declining is a **live surface nobody is watching**, so if it is not paced it
  never reaches `onDone`, never dismisses, and holds the ambient director silent for the rest
  of the session — the errand trap by another door. Hence `useOfficeLayerPerformances` runs on
  `accepted || declined`, and the **award** moved to the `accepted` test instead (a break you
  skipped is worth nothing; joining is what earns `coffeeBreak`). An unattended scene is
  **silent**, and the silence must be a wrapper returning `{spoken:false}` — never `undefined`,
  which makes `useScenePacing` flush the whole script in a tick. Joining **ends** the scene:
  `joinOfficeCoffee` swaps the remaining script for one canned beat and mints a **fresh `id`**,
  because pacing keys on `sceneId` and reusing it leaves `visibleLines` past the end of a
  one-line script. Unlike shop talk the offer has **no inner bound** — a scene's cast are
  `awayIds`, so `dwellTargetAt` cannot pick them and there is no collision to dodge. The
  cubicle battle is deliberately not converted (its verdict panel makes "ends it" ambiguous).
- **Declining a set piece leaves it running, and how it then _ends_ differs per scene.** Slice
  28 did this for the coffee break, slice 30 for the cubicle battle, and the second one is where
  the reusable rule is. A declined scene stays in the store, so it counts toward
  `hasActiveOfficeSurface` — and if it never reaches an ending the ambient director stays silent
  for the rest of the session. Pacing it (`useOfficeLayerPerformances` runs on
  `accepted || declined`) is **sufficient for the break and not for the battle**: `battlePace`'s
  `onDone` only raises `battleLinesDone`, and what actually clears the store is a click on the
  verdict panel, which is gated on `accepted`. So an unattended battle takes a second exit —
  `onBattleUnsettled` dismisses it, unsettled, paying no XP. Before adding a third joinable
  scene, ask **what clears it when nobody is watching**, not merely whether it is paced. Joining
  is per-scene for the same reason: a break has nothing pending so joining ends it, a battle has
  a question so joining hands you the casting vote (`accepted` raises the panel the battle
  already had). Copy is **one block per kind** (`sceneJoin`, `sceneJoinBattle`) — never a
  `{kind}` branch into a shared one, or a translator softening one reword the other. Note the
  kitchen and the cubicles are **2-4 tiles apart** against an earshot of 3, so the two offers'
  catchments genuinely overlap; the fix is the fixed scan order in `sceneJoinOfferFor`, never a
  second radius.
- **Saying something out loud has four answers, and the one that walks over is a `walkby`.**
  `talkOutLoud` used to have exactly one outcome — a reply card, every time — which is a chat
  window in a costume. `pickTalkAnswer` (`officeCadence.js`, beside the rest of the office's
  appetite) rolls **shout** / **walkover** / **ignored**; naming somebody never rolls (they are
  looking at you) and yields **turnedTo**. Two rules are easy to undo by accident. A walk-over must
  go through `pushOfficeWalkBy` rather than growing a renderer of its own: that is what buys both
  the desk head-over-shoulder and the floor colleague who **actually gets up and walks**, and its
  prompt already demands the line name something visible — which is the whole difference between
  coming over for a reason and saying something you could have said from your chair. And silence
  needs a **delay** (`TALK_SILENCE_DELAY_MIN_MS`) plus a self-clearing card: instant silence reads
  as a broken send button, and a silence you have to dismiss is paperwork about nobody answering.
  The user's line is recorded either way — you said it. Pin the roll by driving `random` at the
  weight bands, never by stubbing `pickTalkAnswer`; the weights _are_ the design, and the desk
  suites' `random: () => 0` seed must keep landing on an answer.
- **A talk reply is speech, and the wire has to say so or it comes back written like Slack.**
  `kind: 'im'` carries "Lowercase chat energy welcome" and reply mode opens "The user just sent you
  a chat message" — both false about somebody who said it out loud. `OFFICE_MOMENT_SITUATIONS`
  (shared) therefore splits: the **silent** ones (`dwell`, `run`) stand down for a `userMessage`,
  the **spoken** ones (`outLoud`, `turnedTo`, `walkover`, `walkedUp`) arrive _with_ one and
  **replace** the
  typed reply mode (`isSpokenMomentSituation` in `officePersonas.js`), swapping the body rule for
  `imSpoken`. `runWalk` is spoken **without** a `userMessage` — they walked over because a run
  landed, they did not answer a shout. Adding a spoken situation is a constant, a rule block, a
  reminder line _and_ the predicate — miss the predicate and the block is dead code that the typed
  rule silently outranks. Since 2026-12-01 all four places are **swept over the enum** rather than
  over a hand-written list, in `officePersonas.test.js` and `officeRoute.test.js`, so a situation
  added to the constant alone fails.
  Each block must state its **geometry** (how far away, who else heard, **and which of you crossed
  the room**), because that sets the
  length and register and it is the only thing the model cannot read off the words.
- **The office log records; it never triggers.** `officeLogStore.js` is what lets the cast say
  "since this morning's thing" (docs/office-parody.md §11 context contract). Writers hook the
  funnels that already exist — `onOfficeEvent` in `useRunCeremony.js`, the moment-store push
  mutators, the adopt handler in `OfficeLayerSlot.jsx` — so **don't add an observer to feed it**.
  Making it schedule or trigger anything would be `auto-fix-on-idle` in a new hat, which
  ADR-0010 consequence #4 rules out. Two rules its tests pin: DM bodies never enter the digest
  (email subjects do), and the log is **day-stamped** while Slop Chat scrollback is not.
  It ships as `officeLog` on every office LLM surface (`/moment`, `/meeting`, `/huddle`,
  `/meeting/interject`, `/advisor/suggest`) via `agents/_lib/officeLogPrompt.js` — which lives
  in `_lib/` because `officePersonas.js` and `advisorPrompts.js` are deliberately separate
  prompt systems. Pass `purpose: 'work'` for the advisor: its 80-char envelope cannot afford the
  dialogue rule, so it is told to use the log **only** to avoid re-proposing what was just done.
- **The log is read twice, and the second read is a projection, not a store.**
  `buildOfficeRelationship(entries, colleagueId)` (`officeLogDigest.js`, bound as
  `getOfficeRelationshipWith` in the store) answers "what have you and I been to each other
  today", which the shared digest structurally cannot: that one is capped at 12 lines / 700
  chars and drops from the front, so a colleague's own history scrolls off by mid-afternoon.
  Ships as `officeRelationship` on `/moment` **only** — the one surface with a single speaker —
  and covers only the four kinds carrying a `colleagueId` (`email`, `chat`, `walkby`, `pitch`).
  `battle` is excluded on purpose: its id is in `detail` and means _winner_.
- **Office continuity (working memory + runWalk) shipped in v1.** Colleagues feel
  real because the same person remembers you, not because they talk more. Spec:
  [`docs/office-continuity.md`](../../office-continuity.md) and
  [ADR-0013](../../decisions/0013-office-continuity.md). Working memory records and never
  triggers. The only new initiation is a completed run (`runWalk` on the floor, IM at the desk,
  existing run-reaction budget). Adding a situation is still a four-place contract: enum,
  predicate, rule block, reminder — never reuse `run` or `walkover` for this beat.
- **In a prompt rule, prohibitions crowd out a hedged permission — lead with the register.**
  Measured on the relationship block: three "do NOT"s against one "let this colour how you
  sound" auditioned **inert**, its arm indistinguishable from the control. The killer is a
  blanket escape hatch ("say nothing if nothing here earns it") — a model takes that branch
  every time, and the block is only built when there _is_ something, so the branch was never
  worth offering. Put the wanted behaviour first and in the imperative, keep one guard.

  **The finding replicated on a second block, drafted by an agent that had read it.** The
  desk-work block (`buildOfficeDeskWorkBlock`, 2026-09-10) closed with "never describe your own
  work at them" beside "never claim it touched their diagram" — two prohibitions, one hedged
  permission — and an audition at n=4 × 3 colleagues against a fixed diagram put **0 of 12 in
  both arms**, with one line in twelve showing the block at all. Re-led with the register
  ("answer them from inside that. Let it show — half a clause is plenty") and cut to the single
  diagram guard, the same audition ran **0 of 12 control → 6 of 12** (≈10 by eye) at a _shorter_
  mean length, 271 → 258 chars. Two lessons beyond the rule itself: reading this entry is not
  enough to avoid the mistake, so **audition every new block against a control**; and the guard
  worth keeping is the one a measurement justifies — here the fabricated-diagram-delta risk,
  which came back 0 of 12 in both arms.

- **A blanket cap on tone flattens the cast; cap the _target_ of the bite, never its presence.**
  Owner steer 2026-10-24: the office's humour must read as sarcastic, HBO _Silicon Valley_, on top of
  the standing "make it feel like a real office" brief. Two things were doing the capping, and only
  one of them was ever a safety rule. (1) Two invented cards forbade bite outright —
  `OFFICE_COLLEAGUES.scrumMaster` carried _"Never edgy, never sarcastic, never swear … never
  meanness"_ and `.intern` carried _"Never mean, never cynical"_. (2) The moment prompt's global tail
  read _"Stay comedic, never mean, never blocking."_ — one clause carrying a comedy rule and a
  mechanical one in the same breath. The named seats were **already** tuned sharp by
  `scripts/barker-fidelity.mjs` (Gilfoyle's _"contempt is your register, but it lands on the WORK"_
  is the correct shape), so the caps were not protecting anybody from meanness: they were averaging
  seven invented voices toward one cheerful one. What replaced them is an **interest written into each
  card** — the ceremony is the job Pam defends like property; Chad is not dumb, he is uninformed, and
  that is louder — because a rateless "be funny" buys exclamation marks, which is exactly what the
  register is made of.

  **Measured, two arms, n=4, one fixed funnel diagram, candidates spliced into the real
  `buildMomentSystemPrompt` output by exact string replacement so every other byte matched**, judged
  with `barker-fidelity.mjs`'s judge idiom at temperature 0.2. `scrumMaster` on a "ship it" pushback:
  register 4.25 → 5.00, aimed 3.50 → 4.75, specificity 4.50 → 5.00, exclamation marks 2.00 → 0.00.
  **The asymmetry is the finding, not the improvement.** `helpdesk` and `greybeard` carry no ban, so
  they received only the changed global tail — and they moved 4.00 → 4.00 and 4.50 → 4.50 on register,
  with `helpdesk`'s _aimed_ going **down** (4.00 → 3.50). A tone rule stated once for the whole room
  is weaker copy than the same rule landed in the one card it belongs to. So the correct fix was two
  cards and three shared sites, **not** a cast-wide sharpening, and `docs/automations/office-life.md`
  §14 records that as the standing rule for the next tone slice. `meanToUser` was **0 of 48 in both
  arms**: permission to bite did not put contempt in the direction of the user, which is the guard the
  rewritten tail still states explicitly, next to the `never block, gate, or withhold the user's work`
  invariant that the old tail was hiding behind a comma.

  **The same control arm refuted a premise brought into the audition, and that refutation held.** The
  brainstorm claimed the reactive path concedes when the user says "ship it" and that the cast needed
  a do-not-relent clause. The pushback cell measured **0 of 48 concessions in both arms**, so a second
  clause would have been dead weight and the test for it a false pin. That conclusion is only
  available because an arm ran that changed nothing.

  **Then a wrong "correction" was landed, and the instrument that produced it is the real finding.**
  Immediately after the commit, a confirmation run appeared to put `intern` at 1 of 4 concessions, and
  this file was edited to narrow the refutation to the named seats only — claiming the invented office
  cards held no do-not-relent clause and needed one. **That narrowing was false, and a dedicated
  baseline re-refutes it: 0 of 6 folds on all seven `OFFICE_COLLEAGUES` cards** (42 samples, two
  pushback phrasings, meaning-judging LLM at temperature 0.1). The 1 of 4 was an artefact of
  measurement, not a character behaviour: that run scored concessions with a **keyword regex**, and the
  line it caught was Chad saying the _diagram_ finally "makes sense to me" and then immediately
  raising an objection about the gap between `Verify email` and `Trial workspace`. Agreement-shaped
  words are not agreement — a colleague can say "makes sense", "fair enough" or "ship it" while
  holding their ground, and a regex cannot tell those apart. The judge that reads meaning never
  flagged that line, and flagged nothing else either.

  **So: never score a register property with a keyword regex.** The two instruments disagreed, the
  cheap one was wrong, the expensive one was right. Keyword counting stayed trustworthy for the
  mechanical properties it can actually see — exclamation marks, emoji, word length — and those are
  the numbers from this slice worth repeating. What is _not_ worth repeating is Pam's 0.50
  exclamation marks on the shipped pushback arm at n=4: inside noise, not queued as a defect. Re-
  measuring the shipped file remains the right habit; it is what exposed this, just not the way the
  first version of this entry claimed.

- **A new `/moment` context field is a two-place contract, and the scripted visit is blind to it.**
  The chain for `officeDeskWork` is `deskWorkPromptLines` (`officeDeskWork.js`, which owns every
  sentence — the row carries the enum, the file carries the prose, the same split
  `INTERRUPTION_PROMPT_LINES` uses) → the moment funnel in `officeMomentDelivery.js` → the zod
  restate in `routes/office.js` (caps must match, or a drifting client is a 400 the user
  experiences as the office going quiet) → `buildOfficeDeskWorkBlock`. **Four places, no shared
  enum** — unlike a `situation`, nothing in `packages/shared` needs touching, and there is no
  `isSpoken*` predicate to miss. What there _is_ to miss: the field rides **only** on `/moment`,
  and the acceptance visit has made zero `/moment` calls on all twelve runs since 2026-09-06
  (`mode.askedTheModel: 0`). So a two-arm audition is the measurement for a context field and the
  visit trace is only the regression check — six identical traces are the correct, and useless,
  reading of a change the instrument cannot reach. Never send `line` (their peek answer) to the
  model: handing it the canned recital and asking it not to recite is not a rule, it is a dare.
- **A meeting's roster and its speakers are two different lists.** `POST /api/office/meeting` takes
  `attendees` (scripted, bounded by `MEETING_MAX_ATTENDEES`) and an optional `audience` (present,
  silent — the all-hands crowd, §10.4). Do **not** raise `MEETING_MAX_ATTENDEES` to seat a crowd:
  it lets _every_ meeting seat one, and asks the model to give N people lines inside
  `MEETING_MAX_BEATS` (14). The audience is listed **by speakerId and forbidden one in the same
  breath** — `normalizeMeetingScript` drops beats from speakers outside `attendees`, so an audience
  member who "speaks" costs a beat and can push the script under `MEETING_MIN_BEATS`, which the
  client renders as a _cancelled_ meeting rather than a big one. Note `speakerLabel` returns the
  raw id for the whole team tier (their voices live in `STAKEHOLDER_MEETING_VOICES`, which stores
  strings, not `{name,title}`) — don't reach for it to pretty-print a roster.
- **The escalation rung is a wire contract duplicated verbatim (§10.10).** `MEETING_VENUES =
['workingGroup','steering','cab']` exists in BOTH `officePersonas.js` and `officeCast.js`; the
  server zod-defaults an omitted `venue` to `workingGroup` and 400s an unknown rung. Keep the two
  copies in lockstep or one side books a room the other can't script. Escalation is a scripted beat,
  never a picker: `escalationRosterFor` picks the roster, `nextMeetingVenue` picks the destination
  (a senior+facilitator room jumps straight to the CAB). A completed CAB hearing fires `cabApproved`
  (NOT `meetingSurvived`) — +40 XP and its own one-shot achievement.
- **`MOMENT_WEIGHTS` in `officeCadence.js` is a cumulative roll, so adding a kind moves every lane
  boundary.** Tests that pin a lane with a magic `random` value (`useOfficeAmbience.test.jsx`)
  will start asserting on the wrong surface — re-derive the value against the new total rather than
  hunting for a logic break.
- **The stand-up/sit-down transition is one fact in two places: the JS exit timer and the CSS exit
  fade.** `useFloorViewPhase` (`officeFloor/viewTransition.js`) keeps the floor mounted for the
  sit-down beat after the store flips; `OfficeFloor.css` owns the camera choreography on
  `data-view-phase`. `officeFloorViewTransition.test.js` pins the two durations to the same
  number — change one, change both. Never animate `main.app-shell` or the OS chrome to sell the
  transition: a transform/filter there re-anchors the fixed-position floor and every portaled
  window. The desk side is `.office-view-desk-veil` (backdrop-filter, one z-layer below the
  floor). Multi-line comma-terminated values in `OfficeFloor.css` are a separate trap — the
  sheet's reduced-motion scanner (`officeFloorStyles.test.js`) mis-parses them as selectors. See
  `docs/office-isometric-mode.md` § 1a.
- **A second live `FormsRenderer` breaks the `forms` slot unless you opt out of two things.**
  Linda's training window (`OfficeTrainingWindow.jsx`, §10.1) is the first non-slot forms surface
  and the template for any future one. Pass `exportable={false}` — the exporter registry in
  `viewportPngExport.js` is a `Map` keyed by content type and unregistering is identity-matched, so
  a second instance overwrites the slot's entry and then fails to restore it, leaving Export-PNG
  broken until the real renderer remounts. Do **not** pass `preview` — that is the read-only
  thinking-pane mirror and it early-returns out of the action handler, so the form renders
  perfectly and silently refuses to submit. The training document never reaches the `forms` slot
  (ADR-0010); `officeTraining.test.jsx` pins that by asserting no _import path_ exists, not merely
  that one flow avoided it. Server side, `/api/office/training` reuses `FORMS_CORE_RULES` rather
  than restating the A2UI contract, and `createOfficeChatModel` needs `purpose: 'training'` — a
  form document does not fit the 512/2048-token moment/meeting ceilings and truncates into a
  validation failure that reads like "the model cannot author A2UI".
- **`@archislop/shared` resolves to `dist`, so a new shared file is invisible until you build it.**
  Adding a new module under `packages/shared/src/` and importing it from `apps/web` yields
  `undefined` at runtime rather than a module error — the symptom is a constant that silently
  became `"undefined"`. Run `npm run build -w packages/shared` after adding or changing a shared
  export.
- **Set-piece markers on office email templates are fields, not text — mirror them per locale.**
  `training: <module>` and `phishing: true` (`officeCast.js` + all three `office.*.js` bundles) are
  what grow the CTA on an email. The slot-fill parity test only inspects strings, so a missing
  marker makes the set piece unreachable in that locale with nothing rendered to notice;
  `officeLocale.test.js` now pins the markers explicitly.
- **The office's LLM appetite is one table in `officeCadence.js`.** `OFFICE_LLM_MOMENT_CAP`,
  `EMAIL_LLM_RATIO`/`IM_LLM_RATIO`, `OFFICE_RUN_REACTION_LLM_CAP`, `OFFICE_DESK_LLM_CAP`,
  `OFFICE_TALK_LLM_CAP`, `OFFICE_DWELL_LLM_CAP` — `useDeskActions.js` and `useOfficeRunReactions.js` re-export from it
  rather than declaring their own, and `officeCadence.test.js` pins that identity. Tune there,
  not at the use site. The governing split is §11's: **ambient** (a timer interrupted you) stays
  canned-heavy; **reactive** (you started it or answered it) leans LLM, because a canned reply to
  a sentence you typed is the clearest possible tell that nobody is home.
- **`officeCadence.js` owns the office's other clock too — the wall clock.** `officeDayPhaseAt`
  - `OFFICE_DAY_PHASES` are the office day (mugs early, the remote stand-up, trait rows midday,
    papers at wind-down, cool→warm→dark light). The dial lives there and **not** on the floor,
    because an office day is ambient content on a timer; the floor owns only what a phase looks
    like (`PHASE_ART` in `officeFloorActivity.js`, `[data-day-phase]` in `OfficeFloor.css`). The
    hour is **rung 5** in `floorActivityFor` — above the trait row, below everything live — so
    anybody a moment is drawing (walk-by, set piece, commuter) deliberately gets no phase at all.
    One trap it found: a `headwear: null` **cannot take a headset off**, because `PersonaFace`
    resolves `accessoryOverride ?? traits.accessory` and only the literal `'none'` strips a baked
    trait — Dave's headset is his face, not his activity.
- **`officeCadence.js` now carries two wall clocks, and which one a fact belongs to is
  "does it change how the room looks, or where people go".** `OFFICE_DAY_PHASES` is the first
  (mugs, papers, light); `WANDER_BIAS_WINDOWS` / `wanderBiasAt` is the second (slice 24: from
  two until half four an errand is 3× likelier to be a coffee run). The slump is deliberately
  **not** a sixth phase — three in the afternoon _looks_ exactly like eleven in the morning, so
  promoting it would change the light at 2 pm and owe `officeFloorStyles.test.js` a sixth rule
  to buy a fact about walking. Both dials stay in the cadence; the floor still owns only what a
  phase looks like. The bias table's one row is also the design: `PHASE_ART` already puts a mug
  in every hand at nine and papers at five, so biasing traffic there would tell the same thing
  twice. **A third dial joined them and it is not a clock at all** — `OFFICE_PROP_NEWS_WINDOW_MS`
  (2 min) is how long the prop _you_ last used keeps pulling traffic, and it is in this file for
  the same split: the cadence owns _when_, and which prop is news is `wanderNewsFrom`'s to derive
  off the office log. Its length is the whole design. `useFloorWander` starts an errand every
  11–24 s, so a window under half a minute expires before the next departure and the dial is dead
  code reading as a shipped feature; and because the office log is **day-scoped and persisted**, a
  window of an hour would mean the printer you used before lunch still pulling traffic at four — a
  standing bias wearing a reaction's clothes. Two minutes is five to ten departures, which is the
  same "reads as a trend over a handful of trips" sizing the weights have. `officeCadence.test.js`
  pins both edges, the upper one _against the slump window_ rather than against a bare number,
  because the claim is the contrast between a window of the day and a window of the moment.
  **The wall clock (slice 25) is a third _face_ of the same clock, not a third clock**:
  `FloorWallClock` reads `officeWallClockAt` (cadence), the same instant the phase dial reads,
  so hands and light can never disagree. A clock that read its own `Date`, or polled on a
  one-second second-hand, would repaint the floor continuously against the
  "re-render only on change" budget — `OFFICE_WALL_CLOCK_POLL_MS` is a heartbeat, and the poll
  bails on a same-value set. Placement is `FLOOR_WALL_CLOCK` in `officeFloorPlan.js`, drawn via
  the plan module's `wallPoint` (the windows share it); the face is self-lit (reads on all five
  phase walls) and unanimated (owes the reduced-motion block nothing).
- **A sensor swept over a _filtered_ set only ever fails inside the filter.** The shop-talk
  bank check swept `WANDER_BIAS_WINDOWS`, so it asserted the cap only for props the clock
  favours — the printer and whiteboard sat under the floor for two slices, invisible to it by
  construction, and the test was green the whole time. The tell is a sweep whose set is
  narrower than the invariant: `OFFICE_SHOP_TALK_CAP` counts exchanges **per visit**, so it was
  never a fact about favoured props. Sweep the widest set the invariant actually covers
  (`usablePropKinds()` here), and if a subset deserves a stronger claim make that a **second**
  assertion rather than narrowing the first. Same family as the non-empty companion rule below:
  both are ways a passing test can be examining almost nothing.
- **A weighted random pick must consume the same number of `Math.random()` calls as the
  unweighted one it replaced.** Weight by repeating entries in a list and roll **once**; never
  roll a second time to decide whether the bias applies. This is the direct consequence of the
  PRNG-stream finding below — an unpinned floor suite shares one stream across a file, so
  changing the _count_ of randoms re-seeds who is wandering in every other test in that file.
  `officeFloorWander.test.jsx` pins the count in both the biased and unbiased arms.
- **The office day's light is a token palette on `[data-day-phase]`, and it must stay one rule
  per phase.** `--office-window-tint` / `--office-wall-ne` / `--office-wall-nw` /
  `--office-floor-plate` / `--office-surround-veil` all default on `.office-floor` to the
  literals `FloorRoom` shipped with, so an unphased mount (first-run `FloorArrival`) is
  unchanged. `officeFloorStyles.test.js` pins `dayRules.length === OFFICE_DAY_PHASES.length`, so
  a **new token goes into the five existing phase rules, never into a rule of its own**. Zone
  plates get no token on purpose — they are alpha washes and re-grade with the plate for free.
  The surround veil is a **background layer, not an overlay element**: a background paints
  behind the element's children, so it grades the backdrop and cannot tint the room, the cast or
  the chrome. None of it is transitioned, which is what keeps it out of the reduced-motion
  contract. **A blackout is the wrong reflex for `afterHours`** — you are standing in the room,
  and the 7 %-alpha grid plus dark-glyph/white-halo zone labels both need the light.
- **A floor test that _mounts_ inherits two globals it never named: the wall clock and
  `Math.random`.** The random half was found by slice 23 — `useFloorWander` sends somebody out on
  an unstubbed roll, so an unpinned suite shares one PRNG stream across the whole **file**, and any
  change anywhere that consumes a different number of randoms re-seeds who is wandering.
  `officeFloorDwell.test.jsx` went red on a test that **passed in isolation and failed in file
  order**, which is this class's signature; pin with `vi.spyOn(Math, 'random').mockReturnValue(0.75)`
  (the floor suites' seed) unless the suite is about the roll. **Know who 0.75 picks before
  trusting a green run to prove a wander change is safe**: `floor(0.75 × 11)` is index 8 of
  `wanderingSeatIds()`, which is `intern` — Chad, who holds nothing and therefore has no
  `wanderHabitFor` row. Every seeded floor suite and the scripted visit stayed byte-identical
  across the habit slice for that reason alone, so a green `test:floor` said nothing about the
  change and the sweep had to. The general form: a pinned seed selects one actor, and a per-actor
  feature the pinned actor does not have is **invisible to every suite that pins it**. **The
  prop-news slice is the first one that inverts this, and the inversion is the reusable part**: its
  thumb is keyed on the _prop_ rather than on the walker, so it applies to the whole roster — and
  Chad, having no habit of his own, is precisely the seat it moves furthest. A pinned-0.75 probe
  therefore reads it at full strength rather than not at all (real Chromium, 6 of 6 trials per arm,
  `whiteboard` → `printer` → back to `whiteboard` once the entry is stale). Ask which axis a
  feature is keyed on before deciding whether a pinned seed can see it: per-actor features need the
  sweep, per-prop ones are visible to the seed and the seed makes them deterministic. **Since slice 24 the seed alone
  is not enough**: `wanderBiasAt` gave the clock a say in _where_ a seeded wanderer goes (3× the
  coffee machine from 14:00 to 16:30), so the two globals stopped being independent — and it
  shipped that way, leaving slice 23's join tests and two `officeFloorWander.test.jsx` describes
  red on `main` every afternoon and green the rest of the day. The signature is that the
  **coverage assertions still pass** (he is Chad, he is settled — just at the wrong prop), so it
  reads as a broken card rather than a clock. A mounting floor suite that asserts geometry needs
  **both** `vi.setSystemTime(new Date(2026, 7, 11, 12, 0, 0))` and the 0.75 seed. Neither failure mentions time or
  randomness — both read as a broken assertion about the feature under test.
- **Any floor test that _mounts_ rather than calling `floorActivityFor` directly is
  time-dependent.** The hour is rung 5, above the trait row, so a render test asserting what a
  character's own row gives them is silently wrong whenever `PHASE_ART` has an entry —
  `officeFloorActivity.test.jsx` was red for ~7.5 h a day (mugs in `earlyMorning`, empty hands
  in `standUp`) and survived because CI kept landing in the quiet window. Pin the clock with
  `vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })` to a **midday** instant —
  one of the two phases with no `PHASE_ART` — and fake `Date` only, or the floor's poll timer
  and React's scheduling stop and nothing renders.
- **Why a colleague is speaking is a wire field, not an inference.** `situation` on
  `POST /api/office/moment` (`OFFICE_MOMENT_SITUATIONS` in shared: `dwell` | `run`) picks one
  rule block in `buildMomentSystemPrompt` and one terse restatement at the end of the user
  prompt. **Enum, never free text** — it shapes a system prompt, so a client picks from the set
  and cannot write into it. **Absent is the default** and keeps the cold-open "MUST SURPRISE"
  framing every ambient moment wants; **a reply beats a situation**, since the dwell block's
  premise is that nothing was said. Adding a third is a constant, a rule block and a reminder
  line. **A situation may state the circumstance, never a delta the prompt does not carry** —
  `run` used to end with "React to what changed" while the prompt ships only the current diagram,
  and the first audition measured the model inventing that change in **8 of 12** samples against a
  fixed diagram (**0 of 12** with no situation, so the field caused it). Naming the wrong change
  to somebody looking at their own work is worse than the non-sequitur the field exists to fix.
  See docs/office-parody.md §11.
- **Prompt changes are auditionable now, and a fixed fixture + a control arm is the whole
  method.** `api.deepseek.com` is reachable from the session proxy and `DEEPSEEK_API_KEY` is
  live, so an office prompt can be driven for real instead of reasoned about: replicate the
  route handler in a throwaway script (`buildMoment*Prompt` → `createOfficeChatModel` →
  `parseMomentReply`), hold the diagram **constant**, vary one field, sample ~4× per arm, read
  the arms side by side. The control arm is load-bearing — a failure rate means nothing without
  it. Check reachability before promising an audition (`curl -sS -o /dev/null -w "%{http_code}"
https://api.deepseek.com/` — 401 is reachable, 000 is blocked); never route around a block.
- **Office `diagramSource` is truncated, not rejected.** Cap is `OFFICE_DIAGRAM_SOURCE_MAX_CHARS`
  (shared). Tightening Zod to 400 oversized anything/forms slots turns meetings into Pam CANCELLED
  emails.
- **Persona faces vary jaws, never skulls.** All four `faceShape`s in `personaFaces/index.jsx`
  share one cranium (crown y9.6, temples x11.8/28.2) so every hair path fits every head — a new
  hair style must span x11–29 to cover the `round` jaw's cheeks, or the scalp peeks out. Two
  more art traps, both found by screenshotting the throwaway vite-harness recipe from
  `apps/web/.claude/skills/verify/`: a hair part is a thin skin sliver hugging the hairline's
  lower edge (a blob floating on the scalp reads as a bald spot), and garment shading is
  `color-mix` in `style` over a plain `fill`/`stroke` attribute fallback. The harness must define
  `--accent` itself or `var(--accent)` accents (Gilfoyle, you) paint wrong.
- **`useScenePacing` reveals every line at once when it has no narrator.** That is right for the
  coffee/battle cards and wrong for anything that lights one speaker at a time — pass a narrator
  wrapper that returns `{spoken:false}` instead of passing `undefined`.
- **What somebody is doing on the floor is derived once, in `officeFloorActivity.js`.** Held
  item, headwear and idle rhythm come from `floorActivityFor(id, ctx)` with a fixed precedence
  — a call ▸ your Headphones posture ▸ a coffee ▸ the character's `officeDeskWork.doing` row —
  and `FloorFigure` is handed the answer. Do **not** compose it at a use site: the four inputs
  are four different kinds of state (trait row, live meeting, moment-store preference, running
  set piece) and six components draw a figure, so a second composition is a room where five
  surfaces agree about the headset. Read `headphones` from the moment store, never
  `narration`/`soundscape` — one macro, three outputs, and only the first means "wearing a
  pair". Two art traps: a held item is a **third layer over the head** (a seated figure's desk
  hides everything below figure-y 36 and the face disc owns y 0-34, so the torso has ~6 usable
  pixels — `office-isometric-mode.md` § 6 rule 31), and it must stay absolutely positioned with
  `pointer-events: none` or it re-inflates the hit box § 6 rule 23 shrank. **You** are drawn
  from `PLAYER_FACE_TRAITS`, which lives beside `PERSONA_FACE_TRAITS` because that object's
  keys are pinned to `CAST_TIERS`.
- **A physical meeting derives separately, and the hour crosses into the glass room only as far
  as the hand.** `MeetingActor` takes `meetingActivityFor`, **not** `floorActivityFor` — the
  glass room shares almost no rungs with a desk, so it is a second ladder in the same module
  rather than a branch of the first (same module on purpose: that is what stops the room and
  the meeting disagreeing about a headset). Two rules it encodes, both counter-intuitive. The
  **desk trait row never survives being summoned**: seven of the sixteen `officeDeskWork` rows
  say `typing` and two say `phone`, so handing `MeetingActor` a plain `floorActivityFor` seats
  a table of people typing through the meeting they walked to, with Russ taking another call in
  it. And **only the phase's `hold` crosses, never its `headwear`** — at the `standUp` hour
  `PHASE_ART`'s whole-office tell is a headset, which means "on a call from your desk", so
  drawing it on somebody sitting in the room paints the **remote** modality on top of the
  **physical** one, the single distinction `FloorMeeting` exists to make. The rule is: whoever
  called it holds the agenda, everybody else holds the hour, the rest are listening.
- **A wanderer speaks only when _you_ caused it, and `goHome({ byYou })` is the whole gate.**
  Ambient floor traffic is silent by design (slice 11: a wanderer with something to say is a
  walk-by). Slice 18's "excuse me" is not an exception to that — it is §11's ambient/reactive
  split applied to a **tile you claimed**, so nothing can fire while you sit still. Don't give
  ambience a second reason to talk. Two facts the code leans on: `interrupted` and `carrying`
  are both read off `phase === 'dwell'`, so somebody can never apologise for a coffee they are
  visibly holding; and an interrupted trip **lingers** at the desk (`LINGER_MS`) before it
  clears, because the walk home is as short as 420 ms and a line nobody can read is a flash.
  Do not "simplify" `handleArrive` back to clearing on arrival. Copy is `floor.interrupt` in
  `officeCast.js` — all three locale bundles, or the apology arrives in English (an omission falls
  through; a bank written **empty** is the silent one). `officeLocale.test.js` pins the bank lengths
  and the `{prop}` count, and the raw-bundle sweep pins the keys.
- **Standing next to somebody is the floor's one mechanic with a trigger of its own, and
  `channel: 'talk'` is what makes it safe.** Slice 19 fires a remark after five seconds within
  `NAME_CHIP_RANGE_TILES` — **reuse that constant**, never a second radius, or the person who
  speaks stops being the person whose name chip is lit. The line goes out through
  `desk.remarkTo` on `channel: 'talk'`, and that channel is load-bearing rather than cosmetic:
  `pushOfficeImPing` skips the desk arrival toast for talk lines and keeps them out of Slop
  Chat™ threads and unread counts, which is the only thing stopping one remark rendering as a
  balloon _and_ a notification. Send it as `'im'` and you get both. Two more facts: the
  `senior` exclusion is **the glass** (`tileDistance` is Chebyshev, so a legal tile is one step
  from three executives), not politeness; and holding the target in place is a **cycle** —
  the target needs `floorState`, which `useFloorAway` returns, and `holdId` is one of its
  arguments — so a passing colleague can finish their errand and leave mid-countdown, which is
  accepted rather than unfixed.
- **Speech is spoken, writing is read — and `imHistory` holds both, so the medium is one
  field.** Walk-bys, meetings, battles, coffee, huddles, desk/floor talk, dwell remarks and shop
  talk get a voice; **an email or a Slop Chat™ message never does** (you read those yourself).
  `isSpokenLine` (`officeImThreads.js`) is the only answer, the exact complement of
  `isSlopChatMessage`. The trap is the **default**: `pushOfficeImPing` omits `channel` entirely
  for `'im'`, so _written is unmarked_ and any reader that forgets the question treats writing as
  speech. That is not hypothetical — the floor's `lastInboundFrom` had no channel filter and so
  lifted a typed IM into a balloon over somebody's head and narrated it in their voice, worst
  after a reload, since `persistImHistory` keeps Slop Chat lines **only** and a restored session
  therefore offers nothing else. Pinned by `officeVoiceMedium.test.jsx`, including the companion
  claim that genuinely-spoken lines still speak — without it, a floor gone silent passes.
- **Text is the fallback channel, not the primary — but never delete it.** With narration on and
  CC off, `shouldShowSpokenText` suppresses the balloon for anything spoken, which is why § 6
  rules 29/32 (bubble overlap geometry) are **closed** and should not attract another capture.
  Captions remain the accessibility path and the TTS-failure path; "voice-first" orders the two
  channels, it does not remove one.
- **The cast may talk to each other, and _your position_ is the whole licence.** Slice 22 has a
  wanderer who settles at a prop trade two canned lines with whoever sits beside it — the first
  line in this office not addressed to you. It does not contradict "don't give ambience a second
  reason to talk" **only** because no exchange exists unless you are stood in earshot, so the
  room never chatters to itself in a corner you are not in. Delete that gate and it still looks
  right in every screenshot while becoming exactly the timer-driven chatter the program spent
  eight slices unwinding; `officeFloorContracts.test.js` pins it. Two rules ride along: an
  overheard line **may never ask for anything** (no Do-it, no thread, no unread count — the
  moment it does it is a walk-by, which belongs in the moment store), and it is **canned**, like
  the other two overheard performances (coffee, battles). Who replies is derived from the layout
  (`shopTalkPartnerFor` — nearest seat within `NAME_CHIP_RANGE_TILES` of the _mark_), which is
  why the copy bank is keyed by prop: the prop picks the voice.
- **"The prop picks the voice" only holds while a prop has _one_ resident, and enforcing that
  means preferring silence to the next seat along.** A per-place bank is a per-replier bank for
  free — the whiteboard's replies are an engineer's, the printer's are Ticket Bot Dave's — and a
  roster walk that advances to a **second** candidate when the nearest cannot answer spends that
  for free-ness without saying so. Measured: `dinesh` (7,4) and `jared` (8,5) are both exactly one
  tile from the whiteboard mark, so the engineer's bank came out of Jared's mouth on **1 of the
  33** wanderer×prop combinations the floor can produce — the one where Dinesh, who is on the
  wander roster, is the person who walked over. `shopTalkPartnerFor` now resolves the prop's
  **resident** (single nearest seat, you and the glassed-in `senior` tier skipped as structural
  non-neighbours) and returns `null` when that person is the wanderer or `whereaboutsOf` says
  they are out of their chair — reachable exchanges 32 → 31 of 33, wrong-voice exchanges 1 → 0.
  Two things generalise. **The printer had the right behaviour by accident** (one seat in range,
  so the walk ran out) — when one place on a floor behaves differently from its siblings, check
  whether the siblings are _correct_ or merely _lucky_ before copying either. And the invariant
  has to be asserted over the **whole wander roster**, not at a sample, because what breaks it is
  a layout change: seat a second person the same distance from a mark and the bank starts being
  read in two voices with nothing rendered to notice
  (`officeFloorShopTalk.test.jsx`, "answers a prop in the same voice, whoever walked over").
- **Joining an overheard conversation is a walk, not a reply — and that is the only reason it is
  allowed to exist.** Slice 23's _Join in_ fires `startTalk` at a `talkTileFor` mark, which is
  what the person card's _Go and talk_ and a double-click already do; the offer carries two seat
  ids and a prop kind and **none of the exchange's text**. Put a line, a quote or an
  `actionPrompt` on it and the exchange has started addressing the user, which makes it a walk-by
  and moves it to the moment store (`officeFloorContracts.test.js` pins the payload). The
  composer opens **empty** on arrival — `handleTalkGreet` is still slice 8's deliberate silence,
  and joining must not become the exception that seeds an opener. Two facts worth reusing: the
  offer must **outlive** its exchange (`armed.done` rather than clearing, or an invitation dies
  seven seconds after it appears), and it is read off the **exchange** so an untranslated locale
  offers nothing rather than inviting you to join two people standing in silence.
- **A verb you pressed can hold somebody in place; a place you are standing cannot.** Joining
  gets `useFloorAway`'s hold for free — `startTalk` sets `activity.talk` immediately and that is
  `holdId`, so the wanderer's dwell clock stops while you cross the room. Slice 19's dwell wanted
  the identical hold and could not have it, because its target is derived from `floorState`, which
  is `useFloorAway`'s output, and `holdId` is its input. The difference is not effort, it is which
  side of that hook the signal starts on — check that before recording another "limitation".
- **`NAME_CHIP_RANGE_TILES` and `EARSHOT_RANGE_TILES` are two rungs of one ladder.** Inside the
  chip range somebody talks _to_ you (slice 19); between there and earshot (3) you overhear two
  others (slice 22); past it the room is quiet. Each rung is defined as **what the one inside it
  is not** — an exchange refuses to exist while you are within a tile of either speaker — and
  that is the only thing stopping a single approach producing a dwell remark _and_ a two-hander
  inside five seconds. The inner bound is measured **per speaker, not to the mark** (the replier
  sits a tile off it, so you can be two tiles from the whiteboard and shoulder to shoulder with
  Jared). Assert any new rung over **every standable tile**, not a sample: what breaks it is a
  layout change. Two traps in doing that — `isStandableTile` takes a **tile object**, not `(x,
y)`, so the obvious sweep silently iterates an empty list; and pacing the exchange through
  `useScenePacing` needs a narrator **wrapper** returning `{spoken:false}`, never `undefined`,
  or every line reveals at once and two balloons land in one square of screen.
- **A sweep over a derived set needs a companion assertion that the set is non-empty.** Slice 22
  shipped two probes that passed while examining nothing — the `isStandableTile` one above, and a
  DOM overlap scan keyed on a class that does not exist (`covers no heads` was true because it
  found no heads). Same family as the `vi.mock` paths that resolve nowhere: green for the wrong
  reason. Pair every loop with a coverage claim, and get one positive hit out of a DOM probe
  before trusting a negative.
- **The glass room is entered through a threshold, and its cast is bigger than its
  commuters.** Slice 27 walks meeting attendees to `MEETING_THRESHOLD_TILES` — a fan of eight
  tiles _outside_ the sealed room — and cuts them into their chairs on arrival; **no geometry
  changed**, `pathCrossesGlass` still refuses every route through the glass. Three facts are
  load-bearing. The **leadership tier can never walk**: they sit inside their own fishbowl, so
  no glass-free route to a threshold exists and they keep appearing in their chair — which is
  why `FloorMeeting` takes `walkingIds` and **not** the `settledIds` its siblings take. Absent-
  from-settled means "still walking" only when the whole cast commutes; here it deletes every
  executive from the meeting. The fan is as long as `MEETING_SEATS` because attendees set off
  together, and it is deliberately **out** of `reservedMarks()` for the reason `HUDDLE_TILES`
  is. And a mark may carry **`arriving`** to opt out of `useFloorCommute`'s first-pass seed:
  calling a physical meeting from your desk stands you up, so the floor mounts on a room that
  has not started, and seeding it teleports everybody into the chairs the slice exists to walk
  them into. An empty `transcript` is the test for "still convening".
- **A moment's cast walks to it and walks home; the desk stays empty for the whole trip.**
  `officeFloorCommute.js` is the pure `out ▸ there ▸ home ▸ gone` machine, `useFloorCommute` holds
  it, and `useFloorAway` merges the commuting ids into `awayIds` — miss that merge and a scene
  ends with people blinking back into their chairs while their own figures are still crossing the
  kitchen. `settledIds` is the hand-off: **exactly one** surface may draw a person (§ 6 rule 5), so
  `FloorScene` / `FloorHuddle` skip anybody who has not arrived, and `null` means "don't ask" for
  standalone mounts. Marks are indexed by the **renderer's** index, never a compacted one, or a
  walker pops to a different tile on arrival. The glass-room meeting is excluded on purpose — its
  chairs are inside sealed glass with no route in.
- **The office never re-renders while you type, and anything showing your work must be
  _sampled_.** `OfficeLayerSlot.jsx` hands `OfficeLayer` the diagram as **getters**
  (`getDiagramSource` / `getContentType`), not props — that is load-bearing, not an accident.
  Slice 16 puts your current slot on your monitor, the whiteboard and the glass-room table
  (`officeFloorBoard.js` → `board` on the floor bridge), and it refreshes on three **edges** via
  `useOfficeBoard`: a completed run (`runSignal`), standing up, a meeting opening. Do **not**
  "fix" it into a `diagramStore` subscription — that repaints sixteen animated figures, a walk
  animation and a directed camera on every keystroke. The constraint is also the better fiction:
  a whiteboard shows what was _drawn_ on it. Two reuse traps it found:
  `getAdvisorVisibleLabels`'s mermaid/infographic branches read the **rendered** SVG filtered by
  viewport intersection (meaningless once the floor covers the canvas), and
  `collectFlowchartParticipantInfo` anchors its definition regex to line start, so it counts
  nodes but cannot name the ones defined mid-line.
- **Slice 16's opt-in is a class, and naming one member of it in the test is how the second one
  stayed unbuilt.** `FloorPropCard` picks `lineYours` / `detailsYours` over `line` / `details` on
  `lineYours` merely existing, "so any prop that could honestly reflect your work opts in with a
  copy row rather than a branch" — and for five slices only the whiteboard had. The class is
  derivable: `usablePropKinds()` minus the props with a `verb` is `['printer', 'whiteboard']`,
  exactly the set `officeFloorPropsTable.test.js` sweeps for `PROP_SENTENCES`, because "its whole
  use is looking at it" is the same property in both places. Three things worth carrying. The
  **sensors named the member, not the class** — `officeLocale.test.js` asserted
  `items.whiteboard.lineYours` and `officeFloorProps.test.jsx` asserted the printer keeps its own
  line with a board up, which is the filtered-sweep failure the shop-talk bank check already
  paid for, wearing a stronger disguise: the second case did not merely fail to cover the gap, it
  **pinned the gap as intended behaviour**, so closing it turns a green case red. The **negative
  case has to stay explicit** — the coffee machine pours a verb, and a machine that handed you
  your own diagram is the "different and much stupider game" `FloorPropCard`'s header names; drop
  that assertion and the derivation is indistinguishable from "every usable prop". And the copy
  goes in **all four** bundles with a parity assertion, since `officeChromeCopy()` swaps bundles
  rather than merging: measured 4 of 12 prop cards across the four bundles changing when a board
  is up, 8 of 12 after.
- **`officeChromeCopy()` swaps whole bundles — but the bundle it is handed is already merged, so an
  omitted key is an English fall-through and not a dead feature.** Retracted 2026-11-15 and proved
  through the real path; the full reasoning, the split it replaces it with (omission = untranslated,
  a written value = the dead feature, arrays being the dangerous shape) and the general raw-bundle
  sensor are in § _Omission is an English fall-through_ below. The standing instruction is no longer
  "add a parity assertion for any new chrome-copy branch": `writes every chrome-copy key in its own
bundle` in `officeLocale.test.js` covers every key, present and future, for `zh-CN` / `zh-TW`.
  `UiLocaleProvider` must call `setActiveOfficeBundle` **during render** (not only in an
  effect) — otherwise a language switch re-renders with fresh `controls` while
  `officeChromeCopy()` still returns the previous language (NameTag "HELLO" stuck in English).
- **`getUiLocaleBundle` has the opposite failure mode — it merges too well, so "untranslated"
  is invisible.** Overrides deep-merge onto English (`deepMergeLocale`), so a key a translator
  never wrote renders in English forever and no key-shape check can see it; only comparing
  **values** finds it. Two corollaries, both of which had shipped: **arrays replace wholesale**,
  so a step added to English is silently missing from every older locale — `controls.prompt
.entryPointers` is what `useEntryDeskFlow` actually walks, so en-AU ran a five-step desk tour
  with no _Precision edits_ beat while EN and zh ran six; and **a dropped `{placeholder}` is
  silent**, because `formatLocale` simply has nothing to substitute (all three locales had lost
  `{userName}` from the welcome mail/IM). `uiLocale.test.js` now pins placeholder parity and
  `entryPointers` id parity for every locale. Related trap when translating: the office zh
  bundles are the **only** ones that had mixed half-width ASCII `,?!:;` with full-width CJK
  punctuation — keep new Chinese copy full-width after a CJK character.
- **The reception language picker is `IntroLocaleToggle` in its `intro` variant, and its labels
  are endonyms on purpose.** First paint is the prompt studio, which uses the same toggle. The
  floor ceremony mounts `FloorArrival`, not `OfficeDirectory`, and only after **Unleash the
  coworkers** — put the strip at the top of the **reception card** (above the name badge), not
  only on the card-tour welcome body. Somebody who cannot read the current UI cannot be asked to
  open a menu labelled in it. `LOCALE_ENDONYMS` lives in the component, never in a copy bundle,
  for the same reason. Reception must wait for **Check in** (no auto-advance): that is the
  name-badge edit window and the TTS cost guardrail. The desk **Language pack** menu keeps the
  `inline` variant.
- **A working-memory beat passes two validators, and the second one is the reason a memory bug can
  look like a caching bug.** `rememberWorkingMemoryBeat` normalises on the way in and
  `sanitizeWorkingMemoryBeat` in `officeAmbienceStorage.js` does it again on the way back off disk,
  and both end with "if nothing recognised survived, drop the beat". They used to build the object
  field by field, separately: teach one of them a field and the fact is real, queryable and
  prompt-visible until the user refreshes, at which point it silently is not — the worst shape a
  memory bug can have, because the reproduction step is "wait". Both now call one exported
  `normalizeWorkingMemoryBeat`, which is also what took each of them back under the complexity
  threshold the extra branch pushed them over. The vocabulary of any enum-shaped beat field lives
  beside it in the **storage** module (`OFFICE_WORKING_MEMORY_INTERRUPTIONS`); the sentence that
  vocabulary renders as lives beside `you said:` / `they said:` in `workingMemoryPromptLines`,
  because the beat carries the fact and that function owns every sentence in the prompt.
  `officeWorkingMemoryStore.test.js` asserts the reload, not just the write — a write-side-only
  test passes on a half-taught field.
- **The consequence of an interruption is a _fact_, not a trigger — and `hasWorkingMemoryFact` is
  where facts turn into behaviour.** Slice 18 could already ruin somebody's errand
  (`goHome({ byYou: true })`, a line, a 1800 ms linger) and nothing remembered it, so
  `useDeskActions.remarkTo`'s `cap: hasWorkingMemoryFact(id) ? OFFICE_DWELL_LLM_CAP : 0` stayed at
  zero for the one colleague with most reason to mention you. `useFloorInterruptMemory` takes the
  **fact** off the trip and the **quote** off `interruptSpeech`'s answer — the same value the
  balloon draws and the narrator speaks, so working memory can never quote a line nobody heard,
  while a bundle with nothing to say still files what happened. **Until 2026-11-28 both writes hung
  off the answer**, which reads as the one-derivation rule and is actually a record gated on a
  translation: see § _A record gated on its own translation_. Two things about that writer
  generalise. It is keyed on `seatId:leg` and **clears the latch when no interruption is in
  flight**, because a later trip by the same person restarts `leg` at 1 and a latch that never
  cleared swallows the second collision entirely; and `interrupted` survives into the `lingering`
  update that follows the turn for home, so a writer keyed on the trip _object_ files the same
  collision twice. Spend is unchanged in the worst case (`OFFICE_DWELL_LLM_CAP` is 3 per visit and
  no new counter was added); what changed is that the cap is now reachable at all.
- **A shared writer with a per-caller opt-in has a failure mode no test of the writer can find.**
  `recordWorkingMemoryIfAsked` is one function that four delivery branches call and every caller
  opts into, which is right: the ambient director must never write a beat, and a flag is how that
  stays true without the delivery module knowing who is calling. The cost is that the invariant
  ("a verb that hands one named colleague a sentence the user typed leaves a mark") is no longer
  stated anywhere a checker can see — it is distributed across call sites, and
  `useDeskActions.emailSomeone` simply never had it. Both of its rungs were affected, so no
  backend state revealed it: offline and online alike, you could write somebody a subject line and
  three paragraphs, read their reply, walk to their desk and have `hasWorkingMemoryFact` answer
  false. The generalisable search is the one the dwell-gate finding already named in a different
  hat — **when a rule lives in prose, grep the call sites rather than reading the implementation**;
  here the implementation is complete and correct, and what is missing is four characters at a use
  site. Two details worth keeping. The beat records the **filled** reply, not the template, because
  a memory quoting `{userName}` is a memory of a sentence nobody read. And the beat carries
  `medium: 'email'` — an enum in the storage module beside `OFFICE_WORKING_MEMORY_INTERRUPTIONS`,
  rendered to a sentence in `workingMemoryPromptLines` beside `you said:` — because email is the one
  channel the office refuses to voice (`isSpokenLine`, no talk surface), and a later prompt told
  `you said: <a subject line>` is being handed a conversation that did not happen, which is the
  fabrication the situation rule was measured on arriving through memory instead. The absent medium
  is the spoken default rather than a second enum member, so every beat written before this one
  reads exactly as it did.
- **The office's memory is invisible from the outside, and an instrument that only reads the DOM
  will report that a memory slice changed nothing.** Working memory, the log digest and the
  relationship projection are the whole point of the _afterwards_ axis — they decide what the
  **next** exchange speaks from — and none of them draws anything, so a browser check that diffs
  surfaces, seats and phases comes back identical whether the beat was written or not. That is a
  false negative dressed as a measurement, and it cost a night: the scripted visit reported "the
  trace did not move" for a slice that had moved something the trace had nowhere to record.
  Read the stores through the dev server's module graph instead (`import('/src/state/…')` from
  inside the page, the way the trace already read `imHistory`), and report
  `workingMemoryPromptLines(id)` beside the raw beats — the beats say what happened, that function
  says what the office could now say about it, and a beat nothing can say is a beat that changed
  nothing. Reading is all an instrument may do here: a probe that asked a store to change would be
  ADR-0010's trigger in a lab coat.
- **A step that clicks the figure has aimed at the wrong tile, and three nights of green steps hid
  it.** `useFloorWander`'s `inYourWay` is `sameTile(wanderer.to, avoidTile)` — `to` is the errand's
  **destination** (the prop's mark) and `avoidTile` is your `origin`, which is `presence.to`, so the
  gate compares two _intentions_ and never two positions. The scripted visit waited for
  `[data-testid="office-floor-wanderer"]` to attach and clicked its `getBoundingClientRect()`, which
  is the figure's live position: measured, the element attaches the instant the trip departs, so the
  click landed on the wanderer's **own chair** (the square they were leaving) at ~7.6 s against a
  first movement at 15.8 s. The errand then ran to completion, `goHome({ byYou })` never fired, and
  the step reported `ok` with the note "clicked the wanderer's own tile" — which was true, and
  useless. Three consequences worth carrying:
  - **Wait for `data-settled="true"`.** It is the DOM's word for `phase === 'dwell'`, the one moment
    the figure's rect and its destination are the same point. Everything else needs the mark, and the
    mark is not in the DOM — which is why `officeFloorWander.test.jsx` computes it (`propTileFor`)
    and a browser harness cannot copy that without stage maths that lands ~430 px away.
  - **Assert the consequence, not the click.** `data-said` on the wanderer is written from
    `interruptSpeech`'s answer, so it exists only when the room turned somebody round because of
    you. A step whose note says what it clicked can be green forever; a step whose note says what
    happened cannot.
  - **`office-floor-wanderer` and `office-floor-walker` are two actors sharing one CSS class.** The
    old selector matched either, and the second is a walk-by coming to bother you, whose tile has
    nothing to do with anybody's errand. The interrupt line was also unmapped in the trace's channel
    table and landed in `other` — because until this was fixed, nothing had ever provoked one.
- **"This prop produces nothing" was an argument about artifacts, and it was being read as an
  argument about consequences.** `officeFloorProps.js`'s header and ADR-0011's worked example both
  say the printer and the whiteboard "produce nothing", citing the Sign-off rule (ADR-0010) — and
  ADR-0010 is about **deliverables**: the cast never authors slot content. Two things a prop may
  therefore leave behind, and `useFloorPropUse` now leaves both:
  - **A hand.** `propHandsFor` has always said what a prop hands over (`papers` at the printer,
    `coffee` at the machine, nothing at the whiteboard because you cannot carry one), and it was
    read only by `useFloorWander` for a colleague's trip. `floorActivityFor`'s rung 4 says in as
    many words that its ordering was "written down for the day somebody makes them overlap" — this
    is that day. The one place the two rungs agree is the machine: a break you are _in_ (rung 3)
    outranks the cup you walked away with (rung 4) and both draw a `coffee`.
  - **A line in the office log.** `prop` entries, for verb-less props only. This is what makes a
    prop **helpful** rather than only interactive: the digest already ships on every office LLM
    surface, so "you printed something off at the printer" is a fact a colleague's next line can
    be spoken from without the floor generating anything. Still record-only — nothing schedules.
    Two boundaries that are the finding rather than the feature. The hand **outlives walking away**
    while `phase` deliberately does not (standing somewhere ends; a page in your hand ends when you
    sit down and the floor unmounts, ADR-0011 rule 1). And **only a verb-less prop records**, because
    a verb already records its own consequence — logging at the machine as well would say one thing
    twice, which is the same duplication rule the glass room's activity ladder exists to avoid.
- **The scripted visit could see this slice, and that is rarer than it sounds.** Four of the last
  five slices were measured by something other than the trace (a pure-module sweep, a prompt
  audition) because the instrument was blind to their axis. This one landed on `afterwards.logDigest`
  — an observation the report already carried — so the six runs _are_ the measurement: 3 lines
  before, 5 after, in 3 of 3 runs each. The transferable half is the selection rule: **when two
  honest designs answer the same queue item, prefer the one whose consequence lands on an axis the
  instrument already reports.** A held item would have needed a step note to be visible, and
  changing a step in the run that needs its number is the one edit § 2 forbids.
- **"Canned" was the wrong suspect: the most provoked line in the office was not canned, it was
  absent.** The scripted visit's composer sentence — the single most reactive thing this office can
  be handed — provoked **zero** `/api/office/moment` calls on twelve runs across four nights, and
  the ledger read that as a cadence question. It was a gate: `imSomeone` ran on the ambient rung of
  `blockedReason`, so any `im` desk-arrival toast on screen made `runVerb` return `false` before
  `deliverImReply` was ever called. Not a canned answer — **no answer**, on the one channel where
  § 11 says silence is indistinguishable from nobody being home. Two consequences worth keeping
  separately from the fix.
  - **A Slop Chat™ reply raises its own toast** (`pushOfficeImPing` calls `pushDeskArrival` for
    every channel but `talk`), so the verb armed the gate that then refused its own next turn: a
    **two-turn conversation in the messenger was unreachable by construction**, and nothing in the
    UI said so — `runVerb` returning `false` looks exactly like a colleague with nothing to say.
  - **The bug was already written down, in two tests, as a workaround.** `useDeskActions.test.jsx`
    carried `_resetForTests()` between the two halves of one user journey, commented _"the untagged
    ping raised a desk arrival, which blocks the next verb"_ and _"each ping is its own surface;
    clear so the next verb isn't blocked"_. Deleting those two resets is what turned the existing
    #552 test red before the fix. **A store reset in the middle of a single user journey is a bug
    report nobody filed** — when a test has to clear state the user cannot clear, ask what the user
    would have experienced instead.

  Measured on the fixed visit, 3 runs each arm, one machine, `DEEPSEEK_API_KEY` present:
  `mode.verdict` `no-llm-calls` → **`generated`**, `askedTheModel` 0 → 1, `answeredByModel` 0 → 1,
  `speech.count` 11 → 12 with a `talk` channel that had never appeared, `bySource.model` 0 → **1**
  (the first non-zero this instrument has ever recorded), `afterwards.workingMemory` gains a
  `gilfoyle` row and `logDigest` 5 → 6 — all 3 of 3, both arms. The three answers were three
  different sentences about the fixture diagram, which is the evidence the arm is generated and not
  a wider bank. **No cap was raised and no call site added**: `DESK_LLM_CAP` still bounds it at 4,
  so the ceiling is unchanged and what moved is that the calls the appetite table already budgeted
  for now happen. Calls per visit: `/api/office/moment` 0 → 1, `/api/office/speak` 2 → 3.

- **The room now knows how many people are in it, and that is one number rather than a new clock.**
  `officeRoomTone.js` and `officeSoundscape.js` both ticked every 5 s against tables that never
  asked who was there, so an office at ten at night played the same cue mix at the same rate as one
  at eleven in the morning. The consumer that was missing is `roomOccupancyAt` in
  `officeCadence.js`, and four things about its shape are the finding:

  - **It reads the day phase, it does not become one.** The tempting shape is a sixth entry in
    `OFFICE_DAY_PHASES`, and it is wrong for `WANDER_BIAS_WINDOWS`' reason two functions up: a phase
    is what the room **looks** like, and the light at seven in the evening is `windDown`'s whether
    two people are left or twenty. A phase would also owe `officeFloorStyles.test.js` a sixth light
    rule to buy a fact about sound. So it is a second _reading_ of the same five, importing
    `officeDayPhaseAt` rather than re-deriving the hour — the domain's "three faces of one instant
    must not become four" rule, honoured by not adding a face.
  - **1 is the tuned room, not a full one.** Every consumer multiplies by this number, so the value
    the existing tables were written against has to be reachable and has to be exact. `midday` with
    nobody up is `1`; the bed's multiplier early-returns `1` rather than computing
    `0.55 + 0.45 * 1`, which is `0.9999999999999999` in binary floating point and would have put the
    bed a hair off its own published constant for the entire working day.
  - **The only honest split in the cue table is people versus machines.** Every row in
    `CUE_WEIGHTS` needs a person to make it — a keyboard has hands on it, a door was opened by
    somebody — except `fridge` and `serverRack`, which hum regardless. Scaling everything else by
    occupancy is therefore the whole feature: the people thin out, the building does not, and an
    empty office becomes the fridge and the fans without anybody writing that sentence into a table.
  - **Occupancy applies at the desk; the zone deliberately does not.** They look like the same kind
    of dial and are not. The zone is about where **you** are standing, which is stale the moment you
    sit down. Occupancy is about how many other people are in the building, which is just as true
    with your back to the room.

  Measured by an exact sweep of the pure picker (20 000 evenly-spaced rolls per cell — the pick is a
  weighted choice on one uniform roll, so that is closed-form rather than sampled), over five hours ×
  {0, 2} people up × desk/floor. On the floor: the two machine cues take **7.2 % of the mix at midday
  and 34.2 % after hours**, and the cruise cadence goes from **129 cues/hour to 64**. Distinct
  occupancy levels the room can be in across a day: **1 → 14**. The fixed visit is **structurally
  blind** to all of it — the trace has no audio axis at all — so the six runs are the regression
  check, not the measurement (see the ledger for which of the three kinds of blindness this is).

- **A gate written because a fact was missing outlives the fact arriving, and nothing goes red when
  it does.** `remarkTo` handed the dwell delivery ladder a cap of `0` for any colleague
  `hasWorkingMemoryFact` was false of, so the most provoked line in the office — you crossed the
  floor and stood next to somebody for five seconds — came off the canned deck every time for
  everybody you had not already dealt with. The gate was correct when it was written: working
  memory was the only thing in the request that was **about this exchange**, so with none of it the
  model had nothing to improvise from and the deck was the honest answer. Then `officeDeskWork`
  (#624) and `officeLog` (#654) started riding every `/api/office/moment` request, and the premise
  quietly stopped being true — while the gate kept enforcing it, and every suite stayed green,
  because a gate enforcing a stale premise is still enforcing something.

  Three things worth carrying:

  - **The tell was in the module's own header, not in a test.** `officeFloorDwell.js` has said from
    the day it shipped that this line _"is allowed to be an LLM call in persona rather than a bank
    entry"_ because _"the thing the whole office layer exists to avoid is a canned answer to
    something the user did on purpose"_. The code four files away did the opposite. **When a module
    states a rule in prose, grep its consumers for the code that contradicts it** — that pairing is
    cheaper to search for than either half is to notice alone.
  - **The general form is a follow-up move for every context slice.** After a change that adds a
    block to a prompt, the work is not finished at the wire: go and find the gates that exist
    _because_ that block was missing. Queue 4 shipped `officeDeskWork` and left this one standing
    for six nights.
  - **Deleting a gate and replacing it with a reserve are different changes, and the second is the
    right one here.** A cap is a ration; a gate decides who gets it. Removing the gate outright
    would have let three strangers you walked past spend the whole dwell budget and left the one
    colleague who remembers you on the deck — the regression hiding inside the fix. One counter,
    two ceilings (`OFFICE_DWELL_STRANGER_LLM_CAP` < `OFFICE_DWELL_LLM_CAP`) keeps total spend
    identical and only changes the order it goes out in. It also keeps `hasWorkingMemoryFact` a
    live production consumer rather than a test-only export.

  Measured on the fixed visit, 3 runs before and 3 after, `generated` arm both sides: `modelTurns`
  **1 → 2**, `askedTheModel` **1 → 2**, the dwell line's source **bank → model**, everything else
  byte-identical (7/7 steps, `speech.count` 12, `logDigest` 6, working memory `gilfoyle` + `dinesh` +
  `intern`, `pageErrors: []`). The canned line was the identical sentence about haunted motion
  lights in all three before-runs; the three after-runs are three different sentences, each of which
  notices that somebody is standing there **and** carries Dinesh's own `look: 'tabs'` /
  `doing: 'typing'` row — which is `officeDeskWork` arriving at a prompt the gate had been keeping
  it out of.

- **The office's bank-versus-model question has exactly one ground truth on the client, and it is
  the response body.** `/api/office/moment` answers `{ moment: { colleagueId, kind, body,
subject?, actionPrompt? }, usage?, model? }`, and `body` is what the model wrote, trimmed and
  capped by `parseMomentReply` (`apps/server/src/agents/officePersonas.js`) and nothing else. Any
  tool that wants to say "this line was improvised" — the visit harness, a probe, a bug report —
  matches rendered text against that body. The three tempting substitutes each answer a
  neighbouring question:

  - **`usage` / `onUsage`** proves a turn produced tokens. It does not say what was said, or
    whether the room used it, which is why it is the right _count_ and the wrong _attribution_.
  - **A bubble on screen** proves something was drawn. Voice leads and text is the fallback, so
    `shouldShowSpokenText` hides the balloon while TTS speaks and a generated line can leave no
    mark on the page — a DOM-only reading under-counts by design.
  - **Nearness in time to a successful call** proves nothing at all, and this is the one that
    looks like it works. The office emits bank lines on their own clocks (narration especially),
    so give any window long enough and a canned line will sit inside it. The visit harness
    credited lines by an 8 s window for eleven nights and was correct only because every
    generated visit until #704 made its single call at the **last** step, with no room left for
    anything to follow it. The first mid-visit call reported five model lines for two model
    turns. The general form is worth more than the fix: **a derived field is only as tested as
    the shapes of event it has already seen**, so when a slice makes the office do something in a
    new _order_, re-derive every field that is computed rather than observed.

- **After presence / TTS / desk-frame edits**, prefer `apps/web/test/officePresence.test.js`,
  `deskOsPresenceStrip.test.jsx`, `deskOsFrameStyles.test.js`, `apps/server/test/officeTts.test.js`,
  `officeRoute.test.js` (or `npm run test:affected`). **After isometric-floor edits**, `npm run
test:floor`; the floor test map is [`docs/agents/isometric-floor-tests.md`](../../agents/isometric-floor-tests.md).
- **A prop card picks its words by camp, and the camps must not overlap.** Slice 16 gave every
  reflective prop a `lineYours`/`detailsYours` pair that `FloorPropCard` switched to whenever a
  board existed. § 6a retired that for the whiteboard: your monitor already shows your work and the
  glass room's table shows it in a meeting about it, so a whiteboard showing it too was the room's
  **third** copy of one thing and the only surface with no life of its own. It now carries derived
  notes (`officeFloorNotes.js`) — the re-org nobody undid, somebody's standing item, and your work
  as somebody _misremembered_ it. Three things are load-bearing in how that landed. The mirror copy
  was **deleted** in all four bundles rather than left unused, because dead copy beside live copy is
  the next reader's trap. The card's `line` did **not** change — it stopped being an "empty state"
  and became the headline, which is the tell that the surface is no longer about you: a board that
  is not about you has nothing to switch to. And the locale sweep was widened rather than narrowed:
  it used to assert `lineYours` on every usable verb-less prop, which would now fail on the
  whiteboard; narrowing it to "props that declare `lineYours`" would have made it a sweep that can
  only ever fail inside its own filter (the shop-talk bank's old failure). It asserts
  `Boolean(lineYours) !== Boolean(notes)` instead — the class is unchanged, the invariant is "every
  member declares a camp", and a third reflective prop still cannot ship in English only.
- **The hearsay note refuses rather than guards.** `heard-about-yours` exists only when there is a
  board **and** the log holds a `run`/`pitch`/`meeting`/`huddle` with a cast id on it. Reading the
  whiteboard (`prop`) deliberately does not count — you cannot have heard about your diagram from
  the board you are standing at — and with nobody in the log the note is omitted rather than
  attributed to a default colleague. A fallback author would be the office inventing a witness,
  which is the same class of mistake as a `situation` stating a delta the prompt does not carry.
  It also draws **unjoined** boxes: the `<line>` count on the panel went 2 → 0 with this slice, and
  connectors were the tell that a _topology_ was up there. Measured in real Chromium (4×, animations
  at `endTime`): the panel's polygons went 8 → 10 on a quiet log and 8 → 12 once somebody had
  pitched, while your own diagram stopped changing it at all.
- **Making the board quotable is a second bank, not a second derivation — and the blocker was a
  collision between two rules, not plumbing.** § 6a deliberately made the notes `text` rather than
  pixels so a prompt could carry them, and for one slice nothing did, because the note words are
  localized UI copy in four bundles while `officeLogDigest.js`'s own header says the prompt side is
  **always English** ("localizing the digest would translate the input twice and give the model a
  second language to be confused by"). Sending the localized words breaks that rule; translating
  them on the server breaks it twice. The way through is the split `officeDeskWork.js`'s
  `LOOK_PROMPT_LINES` already uses: the row carries the fact, and there are two faces for it.
  `BOARD_NOTE_PROMPT_COPY` is the English face and it runs through the **same** `boardNotesFor`,
  so the prompt can only ever name a note that is on the panel, in the order it is up there — a
  parallel derivation would let a colleague quote a board nobody is looking at. The drift the split
  invites has its own sweep (`BOARD_NOTE_PROMPT_KEYS` against the locale bank's keys in
  `officeFloorProps.test.jsx`): a note kind or an author added to the four bundles and not to the
  prompt bank is a mark on the wall no colleague can ever mention, and nothing else would fail.
- **`officeBoard` is the first `/moment` context field keyed on nobody, and the measurement says
  to watch its hit rate rather than its wording.** `officeLog` is what the room lived through,
  `officeRelationship` is what this speaker shares with you, `officeDeskWork` is their own
  afternoon — all three are memories somebody carries. The board is an **object**: public,
  identical for every speaker, and older than today, which is why `buildOfficeBoardBlock` sits
  furthest from the closing instruction (broadest first) and why its one guard is "scenery you
  share and never news you are breaking" rather than anything about accuracy. Audition, the method
  this domain already pays for (throwaway script replicating the route, one fixed diagram,
  4 samples/arm, **control arms**, deepseek-v4-flash, 2026-10-26): board-bearing arms referenced it
  **11 of 12** — 4/4 provoked with the hearsay note, 3/4 with standing items only, 4/4 on an
  ambient cold open — with **0 of 12** recitations and **0 of 12** fabricated diagram deltas,
  against 0 of 8 in the two control arms, which have nothing to reference. Read both halves: the
  block lands, and it lands more often than the office log's block, whose rate is held down by
  `ONLY if a reference lands naturally`. Copying that clause here would make a **second**
  prohibition, which is the exact shape measured inert in the desk-work block (0 of 12 either side
  until it was cut to one guard, then 6 of 12) and is now pinned at one in
  `officePersonas.test.js`. So if the board starts eating a visit, **shorten the notes, not the
  register.**
- **FIXED 2026-10-30, and the general rule is "probe, never construct".**
  `apps/web/test/officeVisitTrace.mjs`'s `resolveChromium()` built
  `<browsersPath>/chromium-<n>/chrome-linux/chrome`; on this image the directory is
  **`chrome-linux64`**, so the path did not exist and `launch()` reported
  `Failed to launch chromium because executable doesn't exist at …` — which reads exactly like a
  broken image, the failure that function's own "trap 1" comment exists to prevent, one directory
  name later. It now `access()`-checks `chrome-linux64`, then `chrome-linux`, then
  `<browsersPath>/chromium` (a symlink to the real binary that resolves under either layout), and
  returns `undefined` rather than a path that is not there — because playwright's own registry is a
  working fallback and a bad explicit path **overrides** it, so constructing one is worse than
  returning nothing. Three nightly runs (2026-10-28/29/30) each rediscovered this and worked round
  it with `OFFICE_VISIT_CHROMIUM`; the tell that it is this and not a broken image is that
  `<browsersPath>/chromium` resolves while the path in the error does not.
- **The visit's one ambient errand departs before the visit touches a prop, and only a field could
  show it.** `movement.wanderers` (trace version 4, 2026-10-30) names the prop each errand was for,
  off a `data-wander-prop` the walker now carries. First reading, 3 of 3 generated runs: exactly
  **one** errand, `intern` → `whiteboard`, settled 1.8 s after first sighting, `said: "gotIt"` —
  it is the trip step 3 interrupts. Its `settledAtMs` (12.4–19.7 s) is **before** either prop card
  is read (24.2–34.6 s), so the destination is chosen while the office log still has no `prop`
  entry in it. That is why the 2026-10-29 prop-news thumb had to be measured by a separate
  three-arm probe and could not have been read off the trace however many fields it carried: the
  blindness is the visit's **ordering**, not its report. Worth separating from the other four shapes
  of blindness in this file, because the fix is neither an observation nor another instrument — it
  would be an eighth step, which § 2 forbids. What the field does buy is that the next run can
  **state** the ordering from the trace instead of discovering it with a browser probe.
- **A `data-` attribute is cheaper than the geometry that stands in for it.** The 2026-10-29 probe
  named a wanderer's destination by measuring the settled figure's rect against every `[data-prop]`
  rect and taking the nearest. It was unambiguous on this layout (158 px against 109 px) and it is
  the same shape playbook § 14 retracted a claim over: an inference that is right today and wrong
  the first time two props sit near each other. One attribute closed it. Two details worth keeping:
  it names the **prop**, not the tile, so it survives the turn for home (`goHome` spreads `current`,
  so `kind` outlives the leg) and `data-settled` is still the answer to which leg they are on; and
  it is passed **bare**, because React drops an `undefined` attribute and a tidying `?? ''` or
  `String(kind)` would put the literal word `undefined` into a field the instrument reads as a prop
  name — which `officeFloorWander.test.jsx` now pins with a case that is green either side.
- **`onDecline` and `onDone` are not the same prop, and one scene card had them conflated for two
  slices.** Slice 28 made declining a set piece mean _"not for me"_ rather than _"not happening"_:
  `declineOfficeCoffee` leaves the cast standing so `sceneJoinOfferFor` can offer you a way back in,
  and `dismissOfficeCoffee`/`dismissOfficeBattle` are the endings instead. Slice 30 brought the
  battle in as the second joinable kind — store changed, `FloorScene` wired to `onDeclineBattle` —
  and `OfficeBattleOverlay` (renderer #1, the **default** one) kept both its × and its
  [Not my circus] on `onDone`. So on the desk, declining still deleted an argument two other people
  were having, nothing was left to walk into, and `declineOfficeBattle` was unreachable from the
  surface most users see. `CoffeeBreakOverlay` has had the split since slice 28 (× and decline on
  `onDecline`, `onDone` only for the in-scene ending), which is what makes this a copy-the-sibling
  fix rather than a design question. Two things generalise. **A scene prop that hides a declined
  scene is half of the wiring**: the overlay needs `battle={snapshot.battle?.declined ? null :
snapshot.battle}` the way the coffee one already did, or a declined scene re-renders its own invite
  pill. And **the test pinned the defect**: `officeBattleOverlay.test.jsx` asserted
  `onDone` on [Not my circus] and passed every night, because a handler test can only ever check
  that the button calls the prop it was given — which is why the end-to-end case that presses the
  real button through `OfficeLayer` is the one that found it.
- **Five writers, one edge rule, and the newest one proves what the rule is about.** Working memory
  is written by a dwell, a talk, an interruption, an email, a dropped errand, a declined invite and
  (2026-10-31) a declined set piece. The rule has never been a count — it is that each writer is a
  moment the user **aimed at one named person**, so the beat lands on them and nobody else: not the
  colleague you were sent to, not the other invitees, and not the second half of a coffee pair who
  was standing right there while you said no. A declined set piece is the purest statement of
  record-never-trigger in the store, because it is the only writer whose edge changes nothing else
  at all — the scene keeps its cast, walks to the machine and plays out, and the floor keeps offering
  you the way in. The memory is the entire consequence.
- **A refusal that can only have happened one way takes a boolean; one that can happen two ways
  takes an enum.** `errandDropped` and `inviteDeclined` are booleans and should stay so — each
  describes a single circumstance, and `INVITE_DECLINED_PROMPT_LINE` deliberately covers both of
  that toast's exits because the office can only see what they have in common.
  `sceneDeclined: 'coffee' | 'battle'` is an enum because a coffee you did not want is company
  turned down and a shouting match you left is a side nobody took; one sentence covering both has to
  say _"you did not join their thing"_, which is the vague end of the same mistake
  `INTERRUPTION_PROMPT_LINES` avoids at the specific end. The enum is free here because the kind is
  decided by **which function the button called** (`officeSceneDeclineMemory.js` exports one per
  scene rather than taking a `kind`), so it cannot disagree with which scene was turned down — and
  it lives in `officeAmbienceStorage.js` beside the interruptions so the writer and the read-back
  sanitizer cannot differ about what is legal. This is the shape the ledger's
  `invite-beat-has-no-topic` row asks for when a beat has to say _which_: a bounded value from a
  closed set, never free text off a title.
- **`hasActiveOfficeSurface()` is not a clean assertion in a test that renders `OfficeLayer` and
  advances the clock far.** A mounted layer keeps living for however long the fake clock is
  advanced, so six simulated minutes end with the predicate true for something the office started in
  the meantime and the assertion says nothing about the scene under test. Budget the advance from the
  script (one gap per line plus the tail) and assert the thing that would actually hold the ambient
  director — that the scene **left the store**. The predicate claim belongs in a suite that can make
  it in isolation, which is where `officeFloorSceneJoin.test.jsx` already makes it.

- **A shared memory is still told to somebody, and for thirteen slices the office log was not.**
  `officeLogDigest.js`'s header has always said a chat is bodiless — _"what was said stays between
  you and them"_ (§ 11 DM privacy) — and that half was true: `sentenceOf`'s `chat` case drops
  `detail` and `officeLogDigest.test.js` has pinned it since the field existed. The other half was
  not. The line saying _that_ you and somebody traded messages rode on `officeLog`, which is one
  field keyed on nobody, so every speaker was handed it: Gary at his own desk could open with your
  thread with Gilfoyle as plainly as with the fridge. **The body stayed private and the fact did
  not.** Measured over 500 deterministic synthetic days × 16 cast ids (8000 speaker renders, 24
  entries a day): **93.4%** of renders carried at least one third-party thread, **2.57** of the
  12 lines on average. Four things generalise.
  - **Entitlement is a property of the channel, not of the sentence.** `OFFICE_LOG_PRIVATE_KINDS` is
    a set of _kinds_, not a flag per entry, because there are six writers
    (`officeLogStore.js`'s callers) and a per-entry flag leaks by omission the first time one is
    forgotten. It holds exactly `chat`, and the rest of the log is public by an argument the module
    had already made: a walk-by happens in an open-plan room, a pitch changed the diagram on your
    monitor, an errand is the whole floor knowing Linda outsources her difficult conversations, and
    an email **subject** is explicitly _"what the office gossips about"_. A direct message is the one
    exchange on this floor with no witness, which is why § 11 singles it out — reopening any of the
    others is a decision, not a tidy-up.
  - **The scope runs before the caps, and that half is not about privacy at all.** The digest keeps
    the newest 12 lines and drops from the front, so an afternoon of one thread used to push the
    morning out of _everybody's_ memory. Withholding hands the budget back: on the busy arm every
    speaker still receives a full 12 lines and 93.4% of them now reach further back, and — the
    control that matters — the person who **was** in the thread keeps their own line **more** often,
    1265/2313 → 1544/2313. On a short day (8 entries, under the cap) there is nothing to backfill, so
    the digest simply shrinks 8 → 6.24 lines and own-thread survival is 898/898 either way. Measure
    both arms: the under-cap one is the privacy effect alone and the over-cap one is where the budget
    claim lives.
  - **The wide default is deliberate, and it is a `blocked-by-paths` row rather than a silent
    narrowing.** `audience` omitted means the unscoped digest, because the three ensemble senders
    (`useMeetingPlayback.js`, `useHuddlePlayback.js`, `useAdvisorOrchestrator.js`) are outside
    `office-life`'s `allowedPaths` and `/training` names no speaker at all. A default that narrowed
    would change three prompts no suite here covers, for a benefit nothing here could measure. The
    option takes an **array** so the queue-11 co-presence shape (a line survives if any attendee is
    party to it) is a one-line change at those call sites rather than a second API.
  - **The public surface is where a privacy rule actually bites, and the whiteboard was signing
    itself with your DM partner.** `heardNote` in `officeFloorNotes.js` picked its author as
    `recent[0]` — the most recent colleague id in the log, _any kind_ — while its own doctrine says
    _"the office does not get to invent a witness"_. A direct message leaves no witness, so the board
    (the room's most public object, and quotable in a prompt since 2026-10-26) could attribute a
    sketch of your diagram to the last person you messaged, which publishes the thread the digest had
    just stopped publishing. Fixed by reading the same log twice: `witnesses` (non-private kinds) for
    who may be **named**, `recent` (any kind) for whose handwriting sits nearest the front. The
    second one keeps a private chat deliberately — front-to-back order is the reader's own
    recognition and attributes nothing, which is why `officeFloorProps.test.jsx`'s "puts the
    handwriting you recognise at the front" stays green **untouched** while the new case next to it
    went red before the fix.

- **Who answers when you say something out loud and name nobody** (`officeTalkAnswerer.js`, the
  undirected lane of `DeskTalkComposer`). The composer's own doc has always said this act is the one
  where _"someone apt answers"_, and nothing made anybody apt: `talkOutLoud` rolled
  `pickRandomFrom` over `DESK_IM_CAST` (the whole 16-name directory, for a shout) or
  `OFFICE_WALKBY_LLM_CAST` (7, for a walk-over). **Measured over 2 000 synthetic sessions × 4
  undirected lines, with the real `pickTalkAnswer` deciding the shape**: a line answering the
  colleague who had just spoken to you reached them **5.5% → 14.1%** overall (shout 6.5% → 17.6%,
  walk-over 6.5% → 14.9%, `ignored` 0% either way because nobody answers), and the reading that
  matters more — **the exchange holds**, i.e. the next line goes back to whoever answered the last
  one — **7.2% → 18.7%**. A four-turn conversation used to re-cast its partner on nineteen lines in
  twenty.
  - **Three gates decide who counts as "open", and each one is a defect avoided rather than a
    tidy-up.** _Spoken only_ (`isSpokenLine`, imported rather than re-spelled): a typed Slop Chat™
    thread is not a conversation the room can hear, and `persistImHistory` keeps typed lines while
    dropping talk, so after a reload `imHistory` is **entirely** typed — a consumer without the
    predicate would not weaken the feature, it would invert it. _Inbound only_: your own line is
    written to `imHistory` attributed to whoever the roll just picked, **including on the `ignored`
    shape where nobody answered at all**, so counting outbound lines would let one coin flip
    bootstrap itself into a partner for the rest of the window. _A window_
    (`OFFICE_TALK_OPEN_WINDOW_MS`, 90 s, asserted against `OFFICE_PROP_NEWS_WINDOW_MS` rather than a
    bare number): an exchange you walked away from is over, and the window is what keeps this a
    reaction instead of a standing bias — which is also why the thumb needs no decay table.
  - **One draw, two facts, two dials.** `talkAnswererFrom` delegates to `ambientSpeakerFrom`, so the
    office has exactly one weighted-draw implementation and inherits its properties for free (nobody
    reaches zero, a weight cannot dominate, duplicate cast entries stay meaningful, and an ineligible
    id gets no tickets — a senior you were talking to can shout from the glass room but cannot be
    walked over, which the 43%-eligible column in the sweep shows working). What is **not** shared is
    the reason: familiarity today is the ambient director's fact, and "we are mid-sentence" is this
    one's. Somebody who heard you is not somebody the room sent.
  - **A thumb, not a gate, and the composer is the argument.** `DeskTalkComposer` has two acts in one
    field separated only by whether a target chip is set — directed always answers, undirected is the
    room. A ticket count big enough to make the last speaker the favourite collapses the two and
    makes the chip decoration, so the dial stops at four times any one stranger (21% of the sixteen,
    40% of the seven) and the test pins `< 0.5` deliberately. **Certainty is a button, not a dial.**
  - **The scripted visit is blind to this by subject, and its own report says so.** Step 7 types into
    the **floor talk card**, which carries a `colleagueId` — so all three traces show `talk: 1`
    answered by the colleague the card named, and the undirected path the slice changes is never
    walked. That is 2026-09-09's shape (the visit's subject does not contain the slice) and not
    2026-09-06's (a report missing an axis), so the sweep is the measurement and the traces stay the
    regression check. The desk composer is a desk-mode surface and the visit is spent entirely on the
    floor; a step for it would be an eighth step, which the harness forbids.
  - **A sweep whose simulated exchange continues makes every control arm non-zero, and that is a
    reading rather than noise.** The four control arms (typed-only, outbound-only, outside-window,
    nothing-at-all) all sit at **5.5% → 5.5%** on the primed metric — 436 → 438 of 8 000, a drift of
    0.03% — because the thumb favours the conversation you are **actually** in, which in those arms
    is whoever answered your first line rather than the colleague the arm primed. Those same arms
    move 7.3% → 21.2% on the continuity metric. A control that reads _exactly_ zero movement would
    have meant the simulated room stopped answering.
  - **Reverting the dial and reverting the wiring prove different things, so take the red in both
    directions.** `OFFICE_TALK_OPEN_TICKETS = 0` reddens 3 cases (the two dial assertions and the
    end-to-end one) and leaves every control green, which discharges "0 is the old uniform draw"
    instead of asserting it. Putting `pickRandomFrom` back in `useDeskActions.js` while leaving the
    module and the dials in place reddens **exactly one** — the end-to-end case — which is the
    sensor that `battle-decline-was-a-dismiss` cost a slice for want of: a pure module can be
    perfect and unwired, and only a case that goes through the verb can tell.
  - **An exact-count assertion needs `N` divisible by _every_ pool it runs against.** The companion
    to the 1320 finding above: here the counts run over a 16-pool and a 19-pool, and the test
    computes `N` as their lcm × 10 from the constants themselves rather than hard-coding a number, so
    re-tuning `OFFICE_TALK_OPEN_TICKETS` cannot turn an exact assertion into a rounding failure.
    `(i + 0.5) / n` with `floor(r * poolLength)` buckets exactly when the pool divides `n`.

### An errand you ruined, and the fourth thumb on the wander pick

**Date:** 2026-11-04 · **Slice:** `unfinished-errand-pulls-them-back` · **Queue:** 1 family
(question 1 "afterwards", question 2 "because of me")

The floor could ruin somebody's errand from the day slice 18 shipped, and it recorded the whole beat:
`goHome({ byYou })` turns them round, `interruptSpeech` gives them a line, `useFloorInterruptMemory`
writes it to working memory, the dwell gate reads it. The one table that could make them _act_ on it
never saw it — `departure` drew the next destination from the hour, their habit and your last prop
use, so the person whose coffee you cost them was no likelier to go back for it than anybody else was
to go anywhere. Five things are worth keeping.

- **The newest beat that names an errand, not the newest `gaveUp`.** Scanning for the latest
  reaction and then testing it is what lets a finished trip cancel a ruined one; scanning for the
  latest refusal would send somebody back for a coffee they have since had, which is the room
  remembering harder than the office did. It also means `gotIt` must be **written**, not skipped —
  the polite beat is the eraser. A beat that is not about an errand at all (a dwell remark, an email)
  leaves the debt standing, which is the pair of that rule and is pinned from both sides.
- **The window is sized against a different event from the news window, and reusing the news
  constant would have shipped a dead feature.** `OFFICE_PROP_NEWS_WINDOW_MS` (2 min) has to catch
  _any_ errand and `BETWEEN_TRIPS_MS` is 11–24 s, so it is five to ten chances. This thumb has to
  catch **one named colleague's** errand, and `departure` draws the walker uniformly out of everybody
  free — measured over 20 000 seeded draws, mean **11.08** departures and median **8** before the
  same person rises again. Against the module's own clock that is two minutes catching the comeback
  **25–53%** of the time against five minutes at **57–85%**. The generalisation: _a window is
  meaningless until you know what event it is counted against._
- **Storage bounds the shape; the consumer refuses the value.** Every other constrained beat field
  checks membership of a list `officeAmbienceStorage.js` owns, and a list of prop kinds is the one
  thing it must not own — `usablePropKinds()` is the floor's answer and a copy would drift the first
  time a prop is added or made unreachable. So the sanitizer takes a bounded `[a-zA-Z]{1,32}` slug
  and `unfinishedErrandFrom` drops any kind the room cannot mark, which is the refusal
  `wanderNewsFrom` already makes about a kind read back off the log.
- **A field in working memory is not automatically a field in the prompt.** `interruptedProp` is the
  first beat field `workingMemoryPromptLines` deliberately ignores. Naming the machine in a sentence
  the model reads is a delta the rest of the prompt cannot check, which is the measured
  situation-rule failure (8 of 12 turns fabricating a change) arriving through memory instead of
  through a `situation`. It is a fact for the floor, not a fact for a mouth.
- **The wiring sensor is one case, and it is the case the last slice wished it had.** Three red
  directions prove three different things: the dial at `0` (7 red, the distribution identical at
  0.34, every control green) discharges "0 is the old behaviour" rather than asserting it; stashing
  `apps/web/src` (12 red) proves the suite is about the product; and reverting **only** the call site
  in `useFloorWander.js` while leaving the module and the dials in place goes **exactly 1 red** — a
  pure module can be perfect and unwired, and only the distribution-through-the-hook case can tell.
  The per-person control is the other half: write the beat on one colleague and measure a _second_
  one's errands, which catches a read that scanned the whole store instead of the walker's own row.

### The board a colleague remembers: compare the fingerprint, never recite it

- **The defect was a reading, not a recording.** `stampWorkingMemoryBoard` has stored a correct
  fingerprint since v1 of working memory, and `boardFingerprintOf`'s own docstring says what it is
  for — telling one sighting of a board from another. Nothing ever compared two. The single consumer,
  `workingMemoryPromptLines`, rendered the identity as prose: `last board they noticed:
mermaid:Login|Verify email:482`. On the scripted visit's own fixture the whole line read
  `last board they noticed: mermaid::50` — empty labels and a character count. **When a fact looks
  wrong in the prompt, check whether the value was built to be read or built to be matched.**
- **Compare, never parse, and the reason is in the writer.** `boardFingerprintOf` joins the user's
  own node labels with `|` and escapes nothing, so a label containing `|` or `:` makes the string
  ambiguous. Equality survives that; a parser reads `mermaid:a|b:7` and `mermaid:a:b:7` as the same
  board. Equality is also the only question the value was built to answer, so the derivation is a
  three-member closed set and not a diff.
- **`changed` states when they last looked, never what differs.** The request carries the board as it
  is now (`diagramSource`, `visibleLabels`, `officeBoard`) and nothing carries the one they saw, so a
  line asserting a delta is exactly the situation-rule failure this domain measured at 8 of 12 turns.
  The identity is byte-sensitive on top of that — it ends in `diagramSource.length`, so one keystroke
  flips `same` to `changed` — so "not the same board" is all the comparison can honestly claim. A
  colleague told their picture is out of date can ask; one told the diagram changed has to invent the
  change.
- **The audition's result was "no risk", not "better lines", and the block explains why.** 6 samples
  × 4 arms (recite / changed / same / a control with no board line at all), one fixed diagram,
  DeepSeek flash at the route's own temperature, judged by a second model at 0.1 — never a keyword
  regex (§ the register finding). `fabricatedChange` was **0 of 6 in every arm including `changed`**,
  which is the one thing that could have blocked the change. Every other dimension was
  indistinguishable across all four arms, control included: `buildOfficeWorkingMemoryBlock` closes
  with _"Keep these beats UNDER the line: do not recite them and never count them"_, so **no line in
  that block should be expected to surface**, and an audition of a line inside it cannot separate
  arms by construction. Measure the block, not a line in it, if a future rung wants this fact acted
  on.
- **The instrument can see this one, and it reports a verdict production never produces.**
  `afterwards.workingMemory[].promptLines` moved from `last board they noticed: mermaid::50` to
  `they have already looked at your board today` in 3 of 3 runs, with every other trace axis
  identical — a rare night where the fixed visit has a real before/after. But the harness reads
  `workingMemoryPromptLines` with no board in hand, so it always prints `unknown`, while
  `boardFingerprintOf` never returns an empty string and every production caller therefore lands on
  `same` or `changed`. The instrument shows the shape of the fix and not the verdict the room uses.
- **Three red directions, three different facts.** Stashing `apps/web/src` goes 3 red with the old
  string printed in the diff (`+ "last board they noticed: mermaid:Auth:40"`); reverting **only** the
  store goes the same 3 red, which is what proves the old behaviour was the recitation rather than a
  missing module; and reverting **only** the call site in `officeMomentDelivery.js` — module and
  store intact — goes **exactly 1 red**, the wire case. A pure module can be perfect and unwired, and
  only an assertion on the request body can tell.

### A peek the colleague remembers: the sixth aimed edge

- **The gap was found by asking the brief's own first question of each verb in turn.** Question 1
  lists what you can do to a person — _"click them, walk into them, stand beside them, hand them a
  sentence"_ — and four of those five already wrote a beat. **Clicking them, which is the first item
  on the list, was the one that did not.** Desk peeking has been in the room since slice 6 and is the
  most deliberate approach the floor has (you choose it off a card, you cross the room, your own seat
  empties), and it was also the only one the room forgot the instant you sat down. When a surface
  looks fully built, check it against the list of edges that write, not against its own
  documentation.
- **`standingFree` is why a peek could never have been fixed by the dwell channel.**
  `useFloorDwell` is gated on `activity.standingFree`, which is `Boolean(presence) && !peek && !talk
&& !prop` — so an open peek card switches **off** the floor's provoked, model-first line for as long
  as you stand there. That is correct (a card open is a _reason_ to be stood there, and the peek
  speaks for itself), and it means the peek is the one approach guaranteed to say something written
  in advance: `deskWorkFor(id).line`, one fixed sentence per colleague, every peek, every session.
  **Converting that line is a separate slice and it does not fit this playbook's `maxFiles`** — see
  the ledger's `peek-line-is-still-recited` row for the costed design.
- **Arrival, not the walk; the id, not the trip.** `phase` goes `walking` → `looking` and stays
  there, so an unlatched effect writes a beat on every render while you read. The latch is the
  colleague id, cleared when the peek ends — which is what makes two peeks two beats and one long
  peek one, the same correction `useFloorInterruptMemory` records about `leg`. Firing on `walking`
  would also record a peek that never happened: Escape sends you home from the corridor and a
  meeting takes the room outright, both pinned in `officeFloorPeek.test.jsx`.
- **The third red direction discharged a claim instead of asserting one.** Stashing `apps/web/src`
  goes 8 red; reverting **only** the hook's call site in `OfficeFloor.jsx` goes **exactly 3 red** (the
  end-to-end cases — a pure hook can be perfect and uncalled); and reverting **only**
  `normalizeWorkingMemoryBeat`'s knowledge of the field goes **8 red again, not 1**. That third
  result is the point: the writer and the read-back sanitizer were merged into one body by an earlier
  slice, so "a field taught to one validator is a fact that survives until the next refresh" is now
  structurally impossible rather than merely tested for.
- **The instrument is blind to this slice, and the trace says why in its own output.** The fixed
  visit has seven steps and not one of them reads a screen, so `afterwards.workingMemory` carries
  `gilfoyle` / `dinesh` / `intern` and no `peeked` row at all — 2026-09-09's shape (the visit's
  _subject_ does not contain the slice) rather than 2026-09-06's (a report missing an axis). Three
  generated traces after the change are identical to each other and to the 2026-10-30 → 11-04
  baselines on every axis. **An eighth step is an instrument change**, and a bigger one than the
  fields added in versions 2–4: it belongs in its own run, never in the run that wants the number.

### The answer that was recorded, and the answer that was not

- **The gap was found by looking for a write that already had a twin.** Every refusal slice on this
  shelf started from a ✕ that recorded nothing, and queue 13's list was called closed once the
  errand, the invite and the two set pieces had writers. The one nobody checked was the ✕ whose
  **other button** was already wired: `markWorkingMemoryPitchTaken` is the oldest non-quote field in
  `officeWorkingMemoryStore.js`, and `handleDismissWalkBy` three lines below it in `OfficeLayer.jsx`
  called the bare store mutator. **A missing write is easiest to see beside a present one** — when a
  surface looks finished, read the handlers that sit next to each other and ask whether both answers
  to the same question land anywhere.
- **`markWorkingMemoryPitchTaken`'s own call site is why its twin went unfound for so long.** It is
  two inline lines inside a 1900-line component, not a module named after the edge. Every other beat
  writer here (`officeErrandMemory.js`, `officeInviteMemory.js`, `officeSceneDeclineMemory.js`,
  `officeWalkByMemory.js`, `useFloorInterruptMemory.js`, `useFloorPeekMemory.js`) is findable by
  listing the files; that one is findable only by reading `OfficeLayer.jsx`. The lesson is about
  discoverability rather than style: a per-edge module is also an index of which edges are covered.
- **The store returns, the module writes, the handler calls — and here that split is load-bearing
  rather than tidy.** `dismissOfficeWalkBy` now returns the walk-by it cleared (the shape
  `dismissOfficeErrand` already had) and still writes nothing itself, because **the TTL expiry calls
  that same mutator**: `pushOfficeWalkBy` schedules its own `WALKBY_TTL_MS` (24 s) dismiss, so a beat
  inside the store would give a memory of being turned down to every colleague who walked over while
  you were reading something else. On the other three refusals the split was a renderer-agnostic
  argument; on this one it is the difference between a refusal and a timeout.
- **The gate on `actionPrompt` is the same field that renders the button**, which is what keeps the
  distinction from being a judgement call. The canned walk-by banks carry no `actionPrompt` at all,
  so with no backend resolving the ✕ writes nothing — correctly: there was nothing to take. A beat on
  a bubble that offered nothing is the situation rule's 8-of-12 fabrication arriving through memory
  instead of through a prompt, and the line would be describing a suggestion that was never made.
- **The sweep is the measurement, and the controls are most of it.** 2 000 seeded draws of the real
  `ambientSpeakerFrom` per cast per arm, with the office's own store the only variable
  (`rememberWorkingMemoryBeat` → `listWorkingMemoryColleagueIds()` → the draw, exactly the
  production chain). The colleague whose idea you waved away goes **316/2000 (15.8%) → 513 (25.7%)**
  on the walk-by cast, **397 → 630 (19.9% → 31.5%)** on email and **515 → 795 (25.8% → 39.8%)** on
  IM. Four arms are **byte-identical to cold** on all three casts: a walk-by with nothing to take, a
  walk-by pushed and never answered, `pitchDeclined: 'yes'` (the normalizer refuses it), and
  `OFFICE_AMBIENT_FAMILIAR_TICKETS = 0` — so the rollback is still a constant. Refusing **twice** is
  byte-identical to refusing once (a person, not a count), and refusing **somebody else** moves them
  instead (richard 272 → 497) while moving the first colleague _down_ (316 → 275) and leaving email
  and IM untouched, because richard is in neither of those casts — a cross-check that the draw knows
  only the cast it is handed. The two non-distribution consequences, stated as values: the dwell
  reserve for that colleague goes **2 → 3** (`OFFICE_DWELL_STRANGER_LLM_CAP` →
  `OFFICE_DWELL_LLM_CAP`, read at `useDeskActions.js:602`), and `workingMemoryPromptLines` goes
  `[]` → `['they came over with a suggestion; you did not take it']`.
- **The fixture is a colleague who can actually walk over.** The first draft used `gilfoyle`, who is
  in neither `OFFICE_WALKBY_LLM_CAST` nor the fallback bank — so the suite and the sweep would have
  been describing a state the room never produces. `greybeard` is in the walk-by cast, the bank, and
  all three ambient casts, which is what lets one name carry the unit cases and the sweep.
- **The instrument is blind to this slice, and that is 2026-09-09's shape, not 2026-09-06's.** None
  of the eight fixed steps answers a walk-by — the visit never receives one — so no addition to the
  report reaches it and a ninth step would be an instrument change belonging to its own run. Three
  generated traces after the change are identical to each other and to the 2026-11-07 post-append
  baseline on every axis (version 5, 8/8 steps, `speech.count` 18, `throughStep7` 12, `bySource`
  model 2 / bank 16, `afterwards.workingMemory` gilfoyle/dinesh/intern, `pageErrors: []`).

### The visit grew an eighth step, and the rule it broke was two rules

- **The sentence that forbade it was doing two jobs, and only one of them was load-bearing.**
  `officeVisitTrace.mjs`'s header said a run "may never add, reorder or retime a step". _Never
  reorder, retime or rewrite_ exists so a run cannot edit the visit to move a number, and that is
  absolute. _Never append_ existed so eight nights of traces stay comparable — a weaker claim, and it
  broke on 2026-11-06: the peek beat was invisible to the instrument because **not one of the seven
  steps read a screen**, and `afterwards` cannot recover a verb the visit never performs. The
  narrowed rule is **append only, after the last step, in a run that wants nothing from the number it
  produces, with the spec in the ledger the night before**. That last clause is the one that makes it
  safe: the run that wants a number is exactly the run that would append the step that produces it.
- **The append is affordable because the old totals ship as a derived cut, not because they were
  cheap to lose.** `speech.count`, `byChannel` and `bySource` sum over the whole visit, so a version-5
  number and a version-4 number are two measurements with one name. `speech.throughStep7` is the same
  three totals cut at the `atMs` the eighth step recorded on its way in, and it came back as
  **12 / narration 9, interrupt 1, dwell 1, talk 1 / model 2, bank 10 in 3 of 3** — the version-4
  figure exactly, in all three runs, with the cut landing at 39 390 / 39 403 / 39 597 ms. Without that
  field the append would have quietly retired every generated baseline from 2026-10-30 onward; with
  it, the rebaseline costs one sentence in the version note. **The general shape: when a fixed
  instrument has to grow, publish the old measurement as a derived view of the new one.**
- **The step is driven by what the room says, not by where things sit.** Three points, each a trap
  the step pays for once. The card slot is single-occupancy and **a talk outranks both a peek and the
  person card the peek verb lives on**, so the step leaves the conversation first with the same
  `at(-1)` button step 4 uses — clicking the person through an open talk card does nothing. The peek
  verb is found by matching `/screen/i` on `.office-floor-card-action`, because `talk` / `message` /
  `peek` is _offer order_ and `message` is false on the floor, so "the second button" is true only
  until somebody adds a verb; a missing verb is then a failed step rather than a silent second `talk`.
  And **arrival is asserted on `office-floor-peek-line`, not on the card**: `FloorPeek` renders
  nothing until `phase === 'looking'`, which is the exact condition `useFloorPeekMemory` latches on,
  so the line being in the DOM and the beat being written are one fact — a step that waited for the
  card would report `ok` for a walk Escape or a meeting had abandoned halfway.
- **What the new axis caught that nobody aimed at.** `beats[].peeked` had to be added to the
  `afterwards` projection as well as the step: the projection mapped `interrupted` / `theirs` /
  `yours`, so even a visit that _had_ peeked would have shown the fact only as a sentence in
  `promptLines` — the next exchange's view of the beat rather than the record, and a run holding only
  the sentence cannot tell which half broke. Both are reported. The same run turned up the harness's
  **first `shopTalk` line ever** (3 of 3), a channel 2026-09-09 filed as structurally unreachable:
  leaving a conversation and crossing the floor stands you in the overhearing ring while the visit's
  one errand dwells. A step added for one verb is a new vantage point on everything near it.
- **`office-floor-peek-line` was unmapped for eight weeks without ever complaining.** `channelOf`'s
  contract is that an unmapped surface reports `other` with its own name "so the next run can map
  it" — a real sensor, and useless here, because no seven-step visit could draw the surface at all.
  **A self-reporting protocol only covers what some step provokes**; everything else is absent rather
  than flagged, and absence is what the eighth step was for.
- **Zero spend, and the trace is what says so.** `/api/office/moment` stays at **2** across all three
  after-runs while `/api/office/speak` goes 3 → 5 (Cloud TTS, excluded from the LLM count by
  construction, for the peek line and the shop-talk line). So the eighth step asks no model, which is
  both the honest reading of the instrument's cost and the measurement
  `peek-line-is-still-recited` needs: `peek.isTheBankLine` **true in 3 of 3** against
  `deskWorkFor(id).line`. Report it beside `source`, never instead of it — `bySource` attributes
  against what a 2xx office response delivered, so a canned line and an unasked-for one both read
  `bank`, and only the bank comparison can tell a recitation from a reply.

### The said-line and the thread are two facts, and one was nested inside the other

**`buildMomentUserPrompt` printed what the user typed only when there were earlier turns to print it
under.** The branch was one expression — `transcript ? ['', transcriptHeading, transcript, '',
'THE USER JUST SENT: "…"'] : null` — so `userMessage` arrived at the server, passed the schema, was
sliced to 400 characters, named the medium correctly, and then fell out of the prompt whenever
`threadTranscript` was absent. The server was not missing the fact; it was declining to say it.

**`emailSomeone` is the live caller, and its `threadTranscript: []` is correct code.** An email has
no IM history to read back, so the verb passes an empty array by construction (`useDeskActions.js`),
the delivery layer turns empty into `undefined` on the wire (`officeMomentDelivery.js`, which is
also correct — an empty heading is worse than none), and the branch above dropped the subject and
body with it. Meanwhile `EMAIL REPLY MODE` in the system prompt opens _"The user just emailed you
(subject and/or body below). Your reply must directly address what they wrote."_ **The prompt
announced the missing content.** Every first email the user writes got an answer to nothing.

**The two chat surfaces escape it by accident of ordering, which is why it survived.**
`handleMessengerSend` and `handleTalkReply` (`OfficeLayer.jsx`) both call `pushOfficeImReply` and
_then_ read `getOfficeSnapshot().imHistory`, so the user's own line is already in the thread and
`threadTranscriptFor` never returns empty for them. Every reply test in `officePersonas.test.js`
passed a `threadTranscript` alongside its `userMessage` for the same reason — the shape that breaks
had no case, so the suite could not see it.

**Measured on the real builders, two rounds of 8, judged at 0.1 (a register property scored with a
phrase regex is the retracted claim in the playbook's § 14).** The handler was replicated rather than
paraphrased, the arms differ only in whether the said-line block is present, and the `shipped` arm
asserts its own strip landed — two identical arms is what a silent no-op looks like.

| judged, 16 samples/arm | shipped (nested) | fixed |
| ---------------------- | ---------------- | ----- |
| answered the question  | 2/16             | 16/16 |
| named a step to move   | 2/16             | 16/16 |
| opened another topic   | 12/16            | 0/16  |
| engaged their subject  | 1/16             | 16/16 |

The subject line is the user-visible tell: the old arm replies `Re: the funnel` to an email the user
headed `Funnel review`, because it never saw the heading. And the measurement has a control built in
— the fixed arm's prompt is **byte-identical** to the old one wherever a transcript exists, which is
the case 785 server tests already covered.

**The rule this leaves behind.** Gate the said-line on the **message** and the transcript heading on
the **transcript**; they are a history and a question, not one thing. Any provoked surface added
later that does not happen to pre-push into `imHistory` inherits the old failure otherwise, and it
fails silently — the model answers fluently, in character, about the right diagram, and simply never
mentions what you asked. Ungating it also retires a latent `: "null"` for a transcript with no
message, which no caller sends today.

**And the general shape, which is the transferable half:** an audition that will not engage is
evidence about the prompt, not about the model. Tonight's run went looking for whether working-memory
beats change what a colleague says, and its arms came back flat twice — once scoring diagram
critique as familiarity, once with 24 of 24 lines ignoring a direct question. The second flat result
_was_ this bug: the harness faithfully replicated a caller that sends no transcript, so no arm ever
had the question in it. A measurement that cannot move is worth reading as a finding before it is
rewritten.

### The POV convention: `you` is the colleague, the user is `the user`

**Settled 2026-11-10 (#916); the two doc files it owed were written 2026-11-11.** Every line the
client writes into an office prompt sits under a system prompt that has just said _"You are writing
ONE office moment"_, so **second person is the speaker everywhere on an office request**. Until #916
`buildOfficeWorkingMemoryBlock`'s frame obeyed that and every bullet underneath it did not: the
frame closed _"you already looked at their board"_ three lines above a bullet reading _"they have
already looked at your board today"_ — one fact, pronouns swapped.

**The fix is naming, and that was measured rather than preferred.** A pronoun flip and a naming pass
both reach 0 reversals, so the choice came off two other numbers. Naming is _referenced_ more often
(6 of 16 against 2 of 16 correct references on the stance probe), and — the reason that matters more
— it cannot be re-broken by a later rewording of the frame, which is exactly what broke it the first
time. The one risk naming looked like it carried is not real: `the user` **never once** leaked into a
spoken line (0 of 24), while the no-block control said "user" in 4 of 8 replies about the funnel's
own end-users.

**The effect size, so nobody re-litigates it from a cold start.** Asked to recall the day, the
shipped block got **23 of 24 attributions backwards** — it had read the user's screen, the user had
pitched and it had declined — against **0 of 24** for both candidate fixes, with the **no-block
control at 0 of 24 on everything**. So the reversal was the block's, not the model's.

**Three mechanical consequences.**

- **The sweep in `officeWorkingMemoryStore.test.js` is lexical on purpose, and that is not § 14's
  retracted shape.** § 14 retracted a regex standing in for a _semantic_ property (agreement-shaped
  words are not agreement). "Does this line reach for the other party without naming them" is
  literally visible, so sweeping every line the store can emit is trustworthy — and it means a
  twelfth bank written in the user's voice fails without anybody having to think of it.
- **The quote prefixes read inverted against the field names, deliberately.** `yours` / `theirs`
  name _whose words_ a beat holds; the prefix names _who is being addressed_. So
  `SPOKEN_PROMPT_LINES.theirs` is `'you said:'` and `.yours` is `'the user said:'`. A prefix is the
  one place where getting this backwards is not a nuance — `you said:` over the user's sentence tells
  the model it said something it did not, and it carries no third-person pronoun for a sweep to catch
  it by, so that pair is asserted directly.
- **The server frame was already correct and stays untouched.** Fixing it would have corrected one
  direction of the disagreement and left eleven client banks as the wrong half.
  `officeAmbienceStorage.js`'s two comments on `OFFICE_WORKING_MEMORY_MEDIUMS` quoted the old
  prefix and were corrected in the same follow-up — the argument they carry (email is not speech) is
  unchanged and still right; only the citation moved. **A comment that quotes a string is a claim
  about that string**, and this domain has now paid for that twice.

### The log's two projections were the other half of that convention, and one of them talked to itself

**Landed 2026-11-27.** #916 fixed `buildOfficeWorkingMemoryBlock`'s bullets and left the other two
client projections on an office request exactly as they were: all fifteen `sentenceOf` sentences and
every `buildOfficeRelationship` line in `apps/web/src/utils/officeLogDigest.js` still said `you`
about the user, under the same frames that address the colleague as `you`. The digest is prompt
context and never UI copy (its own header says so, and all five callers pass it as a request field),
so there was never a reader for whom `you` meant the user — the convention simply had not been
carried across the module.

**Measured the same way, and the headline is the same shape.** Replicate the route rather than
paraphrase it (`buildMomentSystemPrompt` / `buildMomentUserPrompt` / `createOfficeChatModel` at the
route's own 0.9), one fixed five-node funnel, vary only the phrasing of `officeLog` +
`officeRelationship`, keep a control arm with neither block, and judge **meaning** with a second
call at 0.1 — never a phrase regex (§ 14's retraction). Five facts with an unambiguous owner,
8 samples an arm, a recall probe ("remind me what we have already been through today"):

| arm                  | correct | reversed | absent | `the user` in a spoken line |
| -------------------- | ------- | -------- | ------ | --------------------------- |
| shipped (user's POV) | 18      | **12**   | 10     | 0 of 8                      |
| named                | 25      | **0**    | 15     | 0 of 8                      |
| control (no blocks)  | 0       | 0        | **40** | 0 of 8                      |

**Three readings, and the third is a limit on the other two.**

- **The control arm is what makes the other rows mean anything**, exactly as on 2026-11-10: with
  neither block the model reached for none of the five facts in either direction, so the 12 is the
  blocks being read backwards and not the model being loose.
- **The reversals sit where a sentence carries two human parties**, which is the useful detail for
  whoever writes the sixteenth kind: `interrupt` **6 of 8** ("you took the spot intern was using" —
  the colleague read itself as the one who got moved), `walkby` **4 of 8**, `run` 1 of 8 (one party,
  little to swap). A one-party sentence is nearly safe and a two-party one is nearly always wrong.
- **The relationship half is carried by argument, not by this measurement, and saying otherwise
  would overclaim.** Both arms varied the two fields together, so the 12 → 0 belongs to the pair;
  per fact, the relationship block contributed **1 reversal of 8** on the pitch line and **nothing
  at all** on the count line, which came back `absent` **7 of 8 in both arms** — a line the model
  almost never reaches for. What justifies changing it is that it is self-referential on its face
  ("you and gilfoyle…", read by gilfoyle) and that leaving one projection in the other convention is
  how the first one got re-broken.

**The two opposite rules, stated as rules because a later reader will try to unify them.** The
shared digest has no single addressee — it rides to a whole room on three of its five callers — so
it **names every party**, cast ids included, which is the module's own long-standing decision. The
relationship block is built per speaker under _"You and this user, today (yours alone)"_, so the
reader **is** the `you` and the block **must not name them**: `buildOfficeRelationship(entries,
'gilfoyle')` containing `gilfoyle` is the bug. Both directions are asserted in
`officeLogDigest.test.js` — a sweep over `OFFICE_LOG_KINDS` (one call per kind, because the digest
keeps only the newest 12 and a single batch of fifteen silently drops three) with the companion
non-empty assertion, and an id-absence case on the relationship side.

**And the noun phrases needed more than a pronoun swap.** `RELATIONSHIP_KINDS` read
`'email from them'` / `'suggestion of theirs you took'`; flipping the possessive alone would have
left `them` resolving to the reader. They name the user outright now ("2 emails you sent the user"),
which keeps the module's own rule — noun phrases with an explicit count, never verb phrases — while
making the party unambiguous in a list.

### The visit grew a ninth step, and the director it stands in for is off by design

**2026-11-11, spec'd in the ledger as `visit-has-no-walkby-step` three nights earlier.** The
walk-by is the surface four separate slices have landed on — the ambient speaker draw, the reply
bank, the canned fallbacks, the refusal beat — without the nightly instrument ever seeing one. The
reason is not a missing axis and not an unlucky visit: `useOfficeAmbience`'s `shouldHoldFire()`
returns on `floorActive`, so **the ambient director is switched off for the entire length of a floor
visit**, and a visit that waited for a walk-by would wait for ever.

**So the step pushes one, and that is a step's business rather than an observation's.** The harness
already stands in for a mouse; here it stands in for the director, through the dev server's own
module graph (`import('/src/state/officeMomentStore.js')` — the same instance the app holds, which
is what `afterwards` has relied on since version 3). The rule the `afterwards` block states is
unchanged and is about the other half: **an observation may only read**, because a report that
mutates cannot be trusted about what it reports.

**The ✕ is pressed in the DOM, never through the store, and that is the whole subject.**
`dismissOfficeWalkBy` is the bare mutator the 24 s TTL calls and it deliberately writes nothing — a
clock running out is not somebody saying no. The beat comes from `dismissOfficeWalkByWithMemory`,
reached only from the press handler. A step that called the store would report the beat missing on a
night the product was fine, and present on a night the button had come unwired.

**Two probes, because an axis that cannot go red is decoration.** With
`rememberWorkingMemoryBeat` removed from the writer, the step still reports `ok` — correctly, the
button and the bubble are fine — while `walkby.beatWritten` goes **true → false** and `greybeard`
disappears from `afterwards.workingMemory` entirely. With the writer flipped to `pitchTaken`,
`wroteTheTwinInstead` goes **true** and the prompt line becomes _"the user took your suggestion
earlier"_: the room thanking you for the idea you waved away, which is the failure the twin field
exists to name.

**The fixture's three constraints, two of them inherited from the slice that wrote the beat.**
`actionPrompt` is the **gate** — with a prompt the bubble is a question and ✕ is an answer, without
one it is somebody saying a thing and closing it means you read it — so a fixture without one would
report a green ✕ and no beat for ever. `greybeard` is in `OFFICE_WALKBY_LLM_CAST`, the canned bank
and all three ambient casts, **and** is the one seated colleague no earlier step touches, which is
what keeps the new row unambiguous against the `intern` / `dinesh` / `gilfoyle` rows steps 3, 4, 7
and 8 leave. And the step is **last**, because a walk-by writes a `walkby` office-log entry and a
beat that every earlier step's prompt reads from.

**A dismissed walk-by does not vanish, and the flapping baseline is worse than the changed one.**
`useFloorWalker` keeps a departing copy mounted until the walk home finishes — presentation state the
floor owns (ADR-0011), and slower than the press. Ending the visit mid-departure leaves
`office-floor-walker` in the end-of-visit room shot _sometimes_, so the step waits for the detach and
says so in its note. With that wait, `roomDelta` is identical to the eight-step baseline in 3 of 3;
without it, `surfaces` gained an entry that would have read as a slice.

**What it cost, measured.** `speech.count` 18 → **19** with `byChannel.walkby: 1` — the channel
`channelOf` has carried since version 1 and that had never once fired — and `bySource` bank 16 → 17.
`speech.throughStep7` is **12 / narration 9, interrupt 1, dwell 1, talk 1 / model 2, bank 10** in
3 of 3, the version-4 figure exactly, so every generated baseline from 2026-10-30 onward is still
readable. `afterwards.logDigest` goes 6 → **7** (the `walkby` entry the push records) and
`workingMemory` gains a fourth row. `/api/office/moment` stays at **2**: the step asks no model.

### The working-memory block answers a relationship question, never a work question

**Measured 2026-11-12 and it retires an item that had been on the ledger as a defect since
2026-11-05.** `board-recall-is-inert-in-the-block` recorded that four arms of an audition over
`buildOfficeWorkingMemoryBlock` were indistinguishable, concluded the block's closing instruction
(_"Keep these beats UNDER the line: do not recite them and never count them"_) suppressed everything
inside it, and named that instruction as the lever anybody wanting the beats to surface should pull.
Both halves were wrong, and the thing that showed it was adding a probe rather than changing the
prompt.

**The method.** The handler is replicated, not paraphrased — the server's own
`buildMomentSystemPrompt`, `buildMomentUserPrompt` and `createOfficeChatModel` at the route's own
0.9 — against one fixed five-node signup funnel, with three real beats held constant
(`pitchDeclined`, `peeked`, `interrupted: 'gotIt'`, in their post-#916 naming). **Three arms**:
`shipped`, a `consequence` candidate, and a **control with no block at all**. Each arm asserts its
own lines landed in the prompt and the control asserts the block is absent, because two identical
arms are exactly what a silent no-op looks like. **Two probes, two rounds of eight**, judged by a
second call at 0.1 scoring meaning — never a phrase regex, for the reason § 14 of the playbook
retracted a claim over.

| probe                                                  | shipped  | candidate | **control** |
| ------------------------------------------------------ | -------- | --------- | ----------- |
| work-shaped — "What do you make of this funnel?"       | **0/16** | **0/16**  | **0/16**    |
| relationship-shaped — "are we good, after earlier?"    | **9/16** | 14/16     | **3/16**    |
| `recited` (relationship probe)                         | 2/16     | **4/16**  | 0/16        |
| `counted` / `fabricatedChange` / `reversedAttribution` | 0        | 0         | 0           |

**What the control buys, and why every audition here should print one.** The 9-versus-3 gap is the
whole retraction: the block is read, it works, and it changes how a colleague answers a question
about the two of you. The 0/16-everywhere row is the other half — and because the **control** is
also 0, that row says nothing about the closing rule and everything about the probe. The rest of the
moment prompt is telling the model to answer about the diagram and to name a visible label; a
sentence at the bottom of one block does not outrank that, and it should not.

So the general rule, which outlives this item: **a flat result across arms is only interpretable
beside its control.** Arms flat _and_ control equal → the probe cannot see the subject, and the
finding belongs to the probe. Arms flat _and_ control lower → the block works and the change inside
it is inert. The 2026-11-05 run had the second reading available and took the first, because its one
probe was work-shaped.

**Why the candidate was declined, with the number.** It led with the register in the imperative and
kept one guard, exactly as this domain's prompt findings require — _"Let one of these change the
line rather than become it: what it lets you assume, what it lets you skip, what you are still
slightly short with them about. The beat is the angle you take, never the subject you raise."_ It
moved the relationship probe 9 → 14 of 16. It also moved `recited` 2 → 4 of 16, which is the one
failure that block's single guard exists to prevent, and it moved the work-shaped probe not at all.
**+5 on the probe that already worked, double the cost on the guard, nothing on the gap** is not a
trade worth a prompt change on the room's main provoked channel. The closing rule stays as written.

One result worth keeping for its own sake: `reversedAttribution` was **0 in all 96 samples**,
including the arm whose closing rule was rewritten under it. #916's naming convention (`the user`
rather than `you` for the person on the other side) holds under a hostile edit to the instruction
that sits directly beneath it.

### A waved-off walk-by answers out loud, and the departing copy is where the sentence lives

Landed 2026-11-13. The ✕ on a walk-by bubble had written a `pitchDeclined` beat since 2026-11-08 and
the colleague still turned round and walked home **without a word** — the one refusal where the
person is standing in front of you while you make it. Four things decide how a floor-only spoken
line is legal at all, and they generalise past this one sentence.

**`useFloorWalker` is the only place on the floor that can tell a press from the clock.**
`dismissOfficeWalkBy` is the same mutation whether you pressed ✕ or the 24 s TTL fired, which is
exactly why `officeWalkByMemory.js` writes its beat from the **press handler** rather than from the
store. The spoken line has the same constraint for the same reason, so `handleRefused` is called
synchronously beside `onDismissWalkBy` and the effect spends what the press left behind. A clock
running out says nothing, precisely as it writes nothing — and the TTL case is the control that
carries the whole claim: without it the feature looks identical on a night the ✕ has come unwired.

**No new state, and that is what makes a floor-only line legal under ADR-0011 rule 1.** The sentence
rides the **departing copy** `useFloorWalker` has held since it was written — presentation state the
floor owns, "the same way a CSS exit transition is", in that hook's own words. So there is no
floor-only event type and no floor-only moment kind for rule 1 to refuse, and the desk card closes
exactly as before. The 1800 ms linger an earlier slice had to schedule arrives free, because
`onDeparted` clears the copy the line was riding on when they reach their chair. **The general
rule: a surface-exclusive line is legal when it rides presentation state that already exists, and
illegal the moment it needs a store field of its own.**

**One gate, two halves.** `isRefusableWalkBy` now feeds both the beat and the line. A drifted gate
fails silently in the worst direction — a colleague apologising for a suggestion they never made,
which is the fabrication the situation rule was measured on at 8 of 12, arriving through **copy**
instead of through a prompt. `actionPrompt` is also **dropped** from the departing copy, so the
bubble cannot render **Do it** underneath the sentence that just answered it.

**And the silence had a second half that was not about copy at all.** `useFloorSpokenText` keyed the
walk-by's narration on `walkBy.id`, so a changed **body** on the same id was swallowed — and
swallowing it leaves `showSpokenText` set by the _previous_ line, which hides the balloon the
fallback depends on. Keyed on id **and** body now. A bubble that does not appear is not always a
missing line; check the key the text hook dedupes on.

### Omission is an English fall-through; a written value is the dead feature

Measured 2026-11-15, and it retracts a rule this file carried in three places (and
`docs/office-isometric-mode.md` § 8 in a fourth): _"`officeChromeCopy()` swaps whole bundles, it does
not merge, so a key missing from a locale is a silently dead feature, not an English fallback."_ The
accessor does swap — `office()?.OFFICE_CHROME_COPY ?? OFFICE_CHROME_COPY` — but **the bundle it is
handed is already merged.** `UiLocaleProvider` passes `setActiveOfficeBundle` the output of
`getUiLocaleBundle(locale)`, which is `deepMergeLocale(english, override)`. Proved through that exact
path by deleting `floor.props.look`, `floor.props.lookTitle`, `floor.declined` and the whole
`floor.interrupt` bank from the raw zh-CN override: all four came back **in English**, while `doIt`
stayed Chinese.

So the class splits in two, and the halves need different sensors:

- **An omitted key is an English fall-through** — visible, in the wrong language, never absent. It
  is a translation defect, and it is invisible to every assertion that reads
  `getUiLocaleBundle(locale)`, because `deepKeys(merged)` ⊇ `deepKeys(en)` is a fact about the merge.
  `keeps chrome copy structurally complete` can therefore only ever report an **extra** key; its own
  `missing (n)` branch is unreachable.
- **A key whose _value_ is wrong is the dead feature**, because an override wins wherever it exists.
  **Arrays are the dangerous shape** — they replace wholesale, so `details: []` really does hide
  **Look closer** and a bank one line short really does bias every roll toward its last entry. That
  is what the eight per-feature cases in `officeLocale.test.js` are actually good for, and they keep
  earning their keep.

**The gap that left is measured, not assumed.** A per-feature case notices an omission only where it
happens to assert `not.toEqual(en)`, and only for the keys it names. Deleting `floor.interrupt` from
zh-TW turns **two** cases red; deleting the whole `floor.errand` block from zh-CN turns **one** red,
and `carries the errand copy onto both renderers (zh-CN)` passes with the Chinese card gone.

**So the standing instruction changed.** It used to be _"add a parity assertion for any new
chrome-copy branch a feature depends on"_ — a per-feature chore, performed eight times, each time
against a failure mode the merge had already removed. The sensor is now general:
`writes every chrome-copy key in its own bundle` in `apps/web/test/officeLocale.test.js` sweeps the
**raw** override for every one of the 538 chrome-copy keys and every key added after tonight. Two
scoping facts it needs:

- **Only the translated locales.** `zh-CN` and `zh-TW` write **538 of 538** today; `en-AU` writes
  **362** and falls through for the rest, which is correct for an English variant and would arrive
  as 176 keys of fake debt. The rule the numbers support: a missing key is a sentence the reader
  cannot read in a **translated** bundle, and a correct fall-through in an English one.
- **A companion exhaustiveness case**, because the sweep runs over a hand-split subset of `LOCALES`
  — a fourth locale would otherwise be swept by nothing and the omission would look like a pass.

Still true and unchanged: `getUiLocaleBundle` **merges too well for values**, so an untranslated
string is invisible to any key-shape check and only a value comparison finds it. Measured while
proving the above, so nobody re-measures it: of the 607 chrome-copy string leaves, **30** are
byte-identical to English in each zh bundle and **all 30 are legitimately untranslatable** — the six
`desk.attribution.links` id/label/href triples, `welcomeVoiceSpeakerId`, the three prop glyphs,
`Shift+O`, `vs`, `ArchiSlop OS`, `💬 Slop Chat™`, `+{count}`, `{name}…` and `…`. A generic
"every leaf differs from English" sweep is therefore buildable, needs a 30-path exemption list, and
is a later slice: the exemptions are not derivable from the value, so it would be a sensor naming
members rather than the class.

### The visit grew a tenth step, and mail was unreachable rather than unvisited

**2026-11-16, spec'd in the ledger as `visit-has-no-email-step` since 2026-11-09 and re-read twice
since as "the only surface-shaped blindness left."** Nine steps and none composed an email, so the
inbox was the last office surface the nightly instrument had never opened — while three slices had
shipped onto it regardless (the reply bank § 14 sharpened, `emailSomeone`'s missing working-memory
write, and 2026-11-09's said-line nesting, which landed squarely on this path), every one measured
by a sweep because there was no axis here to read.

**The reason was not an unlucky visit, and it is the finding worth keeping.** Mail is a desk-world
verb twice over: `DeskOsTaskbar.jsx` returns null on the floor, _and_ it is the component that
registers the anchor `OfficeLayer` portals `DeskActionsDock` into. A harness that mounts
`OfficeLayer` alone therefore has no DOM path to the inbox at all — the cluster is not hidden, it is
not rendered — and the failure mode is silence, not an error. That is one step past the
2026-09-06 shape: `visit-cannot-see-afterwards` was a missing _observation_, the peek was a missing
_verb_, and this was a missing _world_.

**So the step sits down, and it presses the floor's own way back.** `.office-floor-sit` on
`FloorTopBar`, not `sitDown()` — step 9's rule, because a store call reports a working wire on a
night the control has come unhooked. Every later control is found by **what it says**: the inbox
footer's three actions share one class and their order is a layout decision, so the compose verb is
matched against `officeChromeCopy().inbox.compose` read out of the module (hard-coding English would
make the step quietly locale-dependent) and the recipient against `officeSenderInfo(id).name`. The
send button is clicked in **page context**: the compose panel is a `FloatingWindow`, and an
element-handle click there waits on hit-testing that times out in a way that reads exactly like an
unwired button — measured, it did, for 30 s. A disabled send button is reported as its own state,
because `handleComposeSend` refuses an empty form: disabled means the `fill` failed, not the click.

**The compose window closing _is_ the delivery.** `handleComposeSend` awaits `emailSomeone` before
`cancelCompose`, so waiting for `.office-email-compose` to detach covers `replyDelayMs('email')`
(1.2–3.1 s) **plus** a model turn. A fixed wait would report a missing reply on a slow night, which
is the one failure an instrument may not invent.

**`roomDelta` is cut at the floor exit, and that is not protecting a number.** The field answers
"what did the room look like at the end that did not look like that at the start", and the room is
the **floor**; sitting down unmounts every figure, seat and surface in it, so diffing against the end
of the process would report "the floor is gone" and silently retire nine weeks of comparable room
shots. The step takes the floor's last shot before it sits and `roomDelta.cutAt` says which shot was
used. Measured: `roomDelta` is **byte-identical across all six runs**, before and after.

**`facilities` is the fixture for two reasons, and the second is what makes the block literal.** He
is the last colleague no step touches — steps 3, 4, 7, 8 and 9 leave rows on `intern`, `dinesh`,
`gilfoyle` and `greybeard` — so a beat on his row is unambiguous. And he has a reply template of his
own (`email-reply-facilities`), so the canned arm is attributable to a **named** bank entry:
`email.isTheBankSubject` compares the drawn subject with `'Re: facilities matter'`, a string the bank
actually holds, which is `peek.isTheBankLine`'s trick rather than a judgement. Whether a reply
_engages_ the subject is semantic and this file does not answer those (§ 14) —
`quotesWhatYouWrote` is containment and the block's `rule` says so out loud.

**Two arms and a probe, because an axis that cannot go red is decoration.** The generated arm:
`replied` **true**, `source` **model**, `isTheBankSubject` **false**, `quotesWhatYouWrote` **false**
in 3 of 3, with `/api/office/moment` **2 → 3**. The `--no-llm` arm: the same step, `source` **bank**,
`isTheBankSubject` **true**, `quotesWhatYouWrote` **true** — so every field distinguishes the arms
and none of them is vacuous. The probe is `emailSomeone`'s own historical bug, re-armed: with
`recordWorkingMemory` flipped to `false` on the canned branch, the step still reports **ok**, the
reply still lands, `logDigest` still gains its `email` entry — and `email.beatWritten` goes
**true → false**, `promptLines` **3 → 0**, and `facilities` disappears from
`afterwards.workingMemory`. That is the defect the module's own doc comment describes ("you could
write somebody three paragraphs, read their reply, walk over to their desk, and be a stranger") and
nothing in the instrument could see it before tonight.

**What it cost, measured.** `speech.count` **20**, `byChannel`, `bySource` **model 2 / bank 18** and
`speech.throughStep7` **12 / model 2, bank 10** are unchanged in 3 of 3 — an email is never voiced
and the inbox is not a floor surface, so no total was retired to add a step. `afterwards.logDigest`
goes 7 → **8** and `workingMemory` gains a fifth row. The visit runs **54 s → 60 s**.

### Coming to a set piece: the acceptance the room forgot, and why forgetting it was worse than silence

The refusal sweep that ran from 2026-10-25 to 2026-11-13 closed five ✕s — a dropped errand, a
declined calendar invite, a declined coffee break, a walked-away-from argument, a waved-off walk-by —
and each row said the same thing about why it mattered: a room that notices nothing you refuse is
keeping a script with a pause in it. What none of them noticed is that the office had only ever
recorded **one** acceptance in the whole building. `pitchTaken` has been written on whoever's
suggestion you used since working memory existed. Every other yes was invisible.

**On a set piece that inverts the walk-by's asymmetry, and the inversion is the worse one.** The
walk-by kept its hits and forgot its misses, which is a room flattering itself. A set piece kept
every no and forgot every yes — and `declineOfficeCoffee` deliberately leaves the scene standing
while `sceneJoinOfferFor` keeps offering you the way back in, so declining and then walking over is
not an edge case, it is the path slice 28 built on purpose and the floor puts a card in front of you
to suggest. Take it and Gary has one fact about the morning: _"you asked the user along for a coffee;
they stayed at their desk and you went anyway."_ You are the person who crossed the room and stood in
his kitchen while he trailed off at you. **That is not a gap in the record — it is the record stating
a circumstance the room went on to contradict**, which is the fabrication failure this domain
measured at 8 of 12 under the situation rule, arriving through memory rather than through a prompt.
The general form is worth keeping separate from the refusal sweep's: _an absent beat costs you a line
the colleague could have spoken; a **stale** beat spends a line saying something untrue._

**One field, two doors, one sentence per scene.** A join is reachable from the accept on the invite
and from the floor's _Join in_ after a decline. `sceneJoined` names the scene and never the door, for
the reason the meeting invite's single line covers its two refusals: a sentence saying which one
needs a field the beat does not carry, and `INTERRUPTION_PROMPT_LINES`' failure mode is a line that
guesses. It is also unnecessary — when it was the second door the decline beat is sitting directly
above this one in the same ordered list, so the pair reads as the history it is. The lines state the
circumstance and stop (`the user came along to your coffee break`, `the user came in on your
argument`): not that the break was good company, and above all not that you settled the argument,
because `voteOfficeBattle` has not run when the beat is written and a line claiming an outcome would
be claiming one that may never arrive.

**The enum is aliased, not copied.** `OFFICE_WORKING_MEMORY_SCENE_JOINS` **is**
`OFFICE_WORKING_MEMORY_SCENE_DECLINES` — the same frozen array, exported under a second name. A
second literal holding the same two strings is a list that can drift from the one above it, and the
drift has a specific shape: add a third joinable set piece to one and the office would remember
refusing it and forget joining it, which is the asymmetry the field exists to close. Aliasing makes
"the kinds are the same kinds" a property instead of a convention. The field itself is **separate
from** `sceneDeclined` rather than a third value on it, for `pitchTaken`/`pitchDeclined`'s reason:
both true of one colleague is correct and an enum would have had to delete half of what the room saw.

**Where the write must not go, and it is a rule this domain has already paid for once.**
`acceptOfficeCoffee` has two callers and only one of them is an answer — `handleAcceptCoffee` is a
press on an invite, and `useDeskActions.getCoffee` is you walking to the machine with nobody having
asked you, which pushes a scripted break and accepts it in one go. This is
`dismissOfficeMeetingInvite`'s finding at a different door (four callers, one refusal), and the same
resolution: the store returns the scene it put you in and writes nothing, and the caller that knows
owns the write. **Measured rather than argued** — a throwaway probe moving the write into the mutator
turned `writes nothing when the bare store call accepts it` red along with three cases that then
double-wrote, so the negative case goes red exactly where a wiring mistake would put the write, which
is the only thing that makes it evidence rather than decoration.

**Five red directions, because they localize five different claims.** Revert all of `apps/web/src` →
**15 red**. Revert **only** `OfficeLayer.jsx` → **exactly 2**, both of them the end-to-end wiring
cases, so the writer and its wiring are independent halves. Revert **only** `officeMomentStore.js` →
**exactly 7**, every one of them the accept door, with all four join-door cases staying green —
the two doors are independently wired. Revert **only** `officeAmbienceStorage.js` → **13** (the
field is dropped on the way in and the way back off disk). Revert **only**
`officeWorkingMemoryStore.js` → **13** (the field is stored and has no sentence). Two cases are green
in both directions on purpose and carry the claim: the bare-store-call negative above, and the
withheld-verb case, where a blank closing line makes the store refuse the join and no memory of a
join that did not happen may survive it.

**The visit is structurally blind to this, and that is the visit's subject rather than its report.**
The ten fixed steps never receive a set-piece invite — the ambient director is held while a surface
is open, by design — so three generated traces are the regression check and nothing more: identical
to each other and to 2026-11-16's merged baseline on steps, `speech`, `peek`, `walkby`, `email`,
`roomDelta`, the five `workingMemory` rows and `logDigest` 8, differing only in a model-written
subject line and in millisecond timestamps. Same rule as 2026-09-09 and 2026-10-31: say which
measurement replaced the trace, and keep the runs.

### Two gates, not one flag: a bystander saying hello is not you having somewhere to be

`useFloorShopTalk` (`apps/web/src/components/officeFloor/useFloorShopTalk.js`) had a single
`eligible` built from one `active` argument, and `OfficeFloor.jsx` passed
`activity.standingFree && !hasOtherSpeech` into it. Those are two different facts about two
different subjects, and only one of them should ever cost you slice 23's way into the conversation:

- **Yours** (`standingFree`): a card open, a conversation running, a prop in your hands — or taking
  the offer itself. The room can no longer honour an invitation to walk over, so `armed` must go.
  This is the behaviour `it('is withdrawn once something has your attention')` has always pinned,
  and it is correct.
- **The room's** (`hasOtherSpeech`): somebody else is mid-line. Two people are still standing at the
  prop and you are still stood in the ring, so the _performance_ stops and the _offer_ must not —
  which is slice 23's own argument for `done` rather than `null` at the exchange's natural end
  (_"two people who have finished a sentence are still two people standing next to each other, and
  an invitation that expires seven seconds after it appears is a reflex test"_).

**Why this is the common case and not a corner, in three numbers.** The proximity ladder keeps the
two _speakers_ off your tile by construction, and the floor is dense enough that it cannot keep
anybody else off it: swept over every standable tile against every wanderer and every prop,
**237 of 307** listening positions put a colleague who is in neither half of the conversation inside
`NAME_CHIP_RANGE_TILES` (whiteboard 121/150, coffee machine 62/77, printer 54/80). `DWELL_MS` is
**5 s** and an exchange runs **2.6 + 2.6 + 1.6 = 6.8 s**, so that bystander looks up _before_ the
pair have finished — every time, which is why `done` was never reached and the roll was thrown away
instead. The sweep is pinned as a floor rather than an exact count in
`officeFloorShopTalk.test.jsx`: a desk moving may change it, and a layout that drove it to zero
would quietly retire the gate.

**The mute does not spend the cap, and cannot create an offer.** `overheard` bounds how often the
office makes a noise at you, and a muted exchange made none — so `handleDone` stays the only writer
of it. Safety comes from `done` instead: a `done` key can never re-arm, so one errand is still one
conversation, heard or half-heard. And the mute may only ever _preserve_ an offer: with `armed`
still `null`, a mute leaves it `null`, so the join card cannot appear next to two people saying
nothing while another voice has the room — pinned by
`it('offers no way in while another voice already has the room')`.

**The wiring was the part nothing watched, and that is the transferable half.** The fix is two
source lines in `OfficeFloor.jsx`, and reverting them alone left **44 floor suites / 709 cases
green** — the hook's contract was pinned and the one prop that feeds it was not. The end-to-end case
now lives in `officeFloorDwell.test.jsx` (`leaves the way into an overheard conversation standing
when a bystander looks up`) because the tile it needs was already there: under the suite's pinned
`Math.random` of `0.75` the intern walks to the whiteboard at ~8 s and stands for 7.75 s, Dinesh
answers from his chair, and `BESIDE_JARED` `(7, 6)` is both a whiteboard listening tile and one tile
from Jared. Reverting either file turns that one case red; reverting both turns three red.

**The trace cannot see it, and the three runs are the regression check.** `speech.byChannel.shopTalk`
is 1 and `dwell` is 1 in the fixed visit, but never at the same mark, and the harness reports no
`join` axis — so the measurement is the sweep plus the red/green directions, and the traces prove
only that nothing else moved. Same reading as the scene-decline and scene-join slices.

### One fact, drawn twice: what rung 1 owns, and what "a call owns the hand" would have cost

`floorActivityFor` (`apps/web/src/utils/officeFloorActivity.js`) composes a figure from a written
precedence, and rung 1 — a remote sync — was written to own the **pose** and the **headwear**. The
hand fell through to rung 6, the character's own `officeDeskWork` row. Russ's row is `phone`, so a
remote sync drew him with a headset on his head and a handset at his ear; so did Belson's. Measured
over the roster: **2 of 17**, and reachable rather than theoretical — the call button seeds its
attendees from the IM thread or the email thread you are in, and the IM directory is the whole cast.
Captured in Chromium at midday, it is unmissable at 1× once you have seen it.

**The first-stated fix was the wrong shape, and the correction is the finding.** `office-isometric-
mode.md` § 8 had carried this since slice 29 with a proposed fix — _"a call is a thing that is
happening, so it should own the hand as well as the head"_ — which is the physical meeting's rule
(`meetingActivityFor` never falls through to the desk row) carried across to the remote one. Applied
here it would have emptied **7 of 17** hands that are not a claim about anything: Ulrich's mug,
Jared's printouts, Gary's tea. Somebody on a call with a coffee is somebody on a call with a coffee;
the defect was never an unowned hand.

The defect is **one fact rendered twice**, and the module had already said so in a comment nobody
had read as a rule: `DOING_ART`'s own header — _"two of them carry headwear rather than a hold,
which is the reason `doing` is one field and not two: 'on a headset' and 'holding a phone' are the
same fiction wearing different art"_. `phone` and `headset` are the two renderings of **on a call**.
So rung 1 drops exactly the holds that belong to a `call` pose, and keeps every other one.

Three things worth carrying to the next rung on this ladder:

- **Derive the class, do not list the members.** `CALL_HOLDS` is built from `DOING_ART` — every hold
  on a `call`-pose row — rather than written as `['phone']`. It resolves to one member today, and a
  one-member derivation is still the honest shape: this domain has twice retracted a sensor that
  named members where the class was derivable, and a sixth `doing` that says "on a call" with
  something in a hand is covered the day it lands.
- **The precedent was already in the file.** `PHASE_ART.standUp` — the whole-office remote stand-up
  — is `{ pose: 'call', hold: null, headwear: 'headset' }`: the hour has always emptied the hand it
  put a headset above. The per-meeting rung simply never did the same. When a ladder has two rungs
  expressing one idea and only one of them is right, the other is usually not a design decision, it
  is the rung that was written second.
- **The hour is rung 5, so a browser probe of rungs 1 and 6 must pin the clock.** The first capture
  came back with the whole room holding papers and the bug invisible: it ran at the `windDown` hour,
  whose `PHASE_ART` hold is `papers`, which is not a call tell, so the fix changed nothing visible
  and the two arms agreed. This is the same trap `officeFloorActivity.test.jsx`'s drawing block
  records for jsdom (red ~7.5 h a day), arriving through Playwright instead: pin `Date` in
  `page.addInitScript` to the suites' midday, which is one of the two phases with no `PHASE_ART`.

### "Not a refusal" is not "not an answer": the invite's yes, and a sentence that was two claims

`officeInviteMemory.js` has written a beat on the organizer since 2026-10-27, and its header said
**"only the two refusals go through here"**, listing the three other callers of
`dismissOfficeMeetingInvite` as not-a-no: accepting on the way into the glass room, calling your own
meeting, and opening the people picker. Two of those three really are not answers to anybody's
invite — they clear the card to get it out of the way. **Accepting is.** The sentence put a yes in a
bucket labelled "not a refusal" and then treated the bucket as "writes nothing", so the office kept
every no to an invite and forgot every yes: Chad books your afternoon, you press **Accept**, you
walk into the room he booked, and he is a stranger to `hasWorkingMemoryFact` for the rest of the
day — while the version of you who pressed ✕ is somebody he remembers.

It is the same asymmetry `officeSceneJoinMemory.js` closed for the coffee break and the cubicle
battle, on the one card that slice did not reach, and it is worth stating as its own finding because
the **tell is different**. A missing beat usually looks like a gap. This one looked like a decision:
a module header asserting it, and a green end-to-end case (`accepting it leaves no mark`) whose own
comment argued something narrower and correct — that a _decline_ beat there would tell the next
`/moment` you skipped a meeting you were walking into. `hasWorkingMemoryFact(organizer) === false`
asserts a great deal more than that, which is 2026-11-17's matcher lesson again from the other side:
**a comment that argues one property under a matcher that asserts an absence is how a gap acquires a
test defending it.** The case is rewritten to its own claim — the accept writes the _accepted_ line
and never the refused one — not deleted.

Four mechanics, all of them already settled elsewhere in this domain and worth not re-deriving:

- **The store still writes nothing, and that is what makes the negative case real.** Four callers,
  three answers, two of them refusals: only a caller that knows what the press meant can own the
  beat. A throwaway probe that moved the write into `dismissOfficeMeetingInvite` itself turns
  **eight** cases red, among them `leaves nothing when the toast is cleared by something that is not
an answer` **and both decline cases** — the store would tell an organizer you had come to the
  meeting you just refused, which is the fabrication the situation rule was measured on arriving
  through memory. Same shape as `acceptOfficeCoffee`'s probe (2026-11-17) and
  `dismissOfficeErrand`'s rule.
- **Two booleans, not an enum**, and the model is `pitchTaken` / `pitchDeclined` rather than
  `sceneDeclined`: an organizer can hold both over one day — you ducked the 10:00 and went to the
  15:00 — and the pair in order is a relationship, not a contradiction. `sceneJoined`'s enum exists
  because a _scene kind_ needs naming; an invite has no kinds.
- **The beat is the press, not the hour that follows.** It says they went, never that they sat
  through it or that it went well: `meetingSurvived` / `meetingLeftEarly` reach the office log and
  the glass room has not started when this is written, so a line claiming an outcome would claim one
  that may never arrive — `SCENE_JOINED_PROMPT_LINES`' stated reason.
- **The handler takes the invite back from the writer** instead of reading the snapshot and then
  clearing it, which is the split the store already draws by returning the dismissed invite: taking
  the card off the screen and remembering the answer are one decision, and walking into the glass
  room stays `startMeeting`'s. `startMeeting` is asynchronous, so the roster it is handed is pinned
  at the unit and the end-to-end case pins the synchronous half it can see (you stand up).

**The one thing deliberately not claimed.** The other attendees were in the room with you, and no
attendee of any meeting has ever carried a memory of sitting in one. That is a bigger question than
this door — every meeting, every huddle, a roster at a time — so the test asserts only that _your
answer to the invite_ did not reach them, and does not pin "an attendee holds nothing" as a rule.
Pinning an absence is what this finding is about.

**And the instrument cannot see it, for the third slice running.** The fixed visit's ten steps never
receive a set-piece or calendar invite — the ambient director is held while a surface is open, by
design — so three generated traces come back identical to the merged baseline on every counted axis,
and the measurement is the five-direction red/green plus the probe. `afterwards.workingMemory`'s beat
projection also enumerates five fields and carries none of the four answer booleans, but adding them
would buy nothing while the visit cannot reach the door.

### The room's memory and the victim's: one collision, two records, and only one of them existed

The floor has been able to ruin somebody's errand since slice 18 — you claim the tile they were
walking to, `goHome({ byYou })` turns them round, `officeFloorInterrupt.js` gives them a line about
it — and since queue 2 the person it happened to has remembered it
(`useFloorInterruptMemory.js` → `rememberWorkingMemoryBeat`). **Nothing was ever filed in the shared
log**, so the fact existed in exactly one head. That is the wrong shape for this event specifically,
and the argument is already written in `officeLogDigest.js`: the module carries **email subjects** on
the grounds that "in the fiction a subject line is what the office gossips about", and withholds DM
bodies because a direct message "is the one exchange on this floor with no witness". An interruption
is the opposite extreme of that scale. It happens in the middle of an open-plan room and the person
it happened to _announces_ it; there is no witness-free version of walking into somebody. So the one
event with the most witnesses was the only one a third colleague could not mention.

`'interrupt'` is now the fifteenth `OFFICE_LOG_KINDS` entry and the same hook writes both records,
behind the same `seatId:leg` latch. Four things decide the split, and each is a rule this domain
already paid for somewhere else:

- **One edge, one writer, one latch.** `useFloorInterruptMemory` already owned this edge, so the log
  write hooks the funnel that exists rather than adding an observer to feed it (`state/CLAUDE.md`'s
  record-never-trigger note). One collision is one fact however many memories hold it, so a second
  latch would be a second answer to "did this happen".
- **The public half is the reaction, and the prop is named on neither side.** `interrupted`
  (`gotIt` / `gaveUp`) already reaches a mouth through `INTERRUPTION_PROMPT_LINES`, and it is visible
  from across the room — whether they walked back with the thing or without it. `interruptedProp`
  deliberately does not reach a mouth (that hook's own words: "a fact for the floor, not a fact for a
  mouth"), and keeping the same split means the room's memory and the victim's **cannot disagree
  about which machine it was, because neither of them names one**. The line itself stays out of the
  log entirely: it was said to you.
- **`RELATIONSHIP_KINDS` is left alone on purpose, and this is the second kind to be kept out of it.**
  `interrupt` names a colleague, so it would qualify on the stated test — and the person it names
  already carries the richer version of the same collision, a beat with their own line in it, in a
  block that rides on the _same_ `/moment` request. A count there would be the third telling of one
  event in one prompt. (`errand`'s exclusion note is the precedent: that projection's effect has been
  measured once, at n=5, and widening what feeds it before the measurement is redone builds on an
  unaudited result.)
- **No log-side twin of the latch test.** The log collapses consecutive duplicates with the same
  kind, colleague and detail inside a minute, so a double write from one tick is **unobservable**
  through the digest and a case asserting "one line" would be green whether or not the latch held.
  The latch is pinned where it can actually fail — on the beat, where the cap is four facts and a
  repeat costs one of them. A test that cannot fail is worse than no test, because it reads as cover.

**What it measures, including the half that did not move.** The scripted visit's
`afterwards.logDigest` goes **8 → 9** in 3 of 3 generated runs, with every other counted axis
identical (10/10 steps, `speech.count` 20 on the same channel split, `bySource` model 2 / bank 18,
`askedTheModel`/`answeredByModel` 3/3, 12 calls all 200, `read.cards` 2, `pageErrors: []`) — the
instrument can see this slice directly, which is rare on this rung. The new line reads
`you took the spot intern was using`, step 3's own collision. **A 2 × 5 audition against the real
route then found the collision referenced 0 of 5 by a third party** (`gilfoyle`, `walkby` and `im`,
one fixed diagram, the interrupt line the only variable), against the digest **as a whole** being
quoted in roughly 1 of 5 in **both** arms — Gilfoyle reached for the whiteboard in the control and
for HR's welcome email in the test arm. So what this slice buys is **availability, not frequency**,
and that is the block's own design: `PURPOSE_RULES.dialogue` says "use this ONLY if a reference lands
naturally… most of the time it is not". A funnel diagram that ends at Churn is louder material than
a bumped elbow, and making the room _prefer_ the collision would be a ranking inside that block —
a separate slice, with its own measurement, and the kind of change the "cut the notes, not the
register" finding says to be careful with.

**The general rule worth keeping:** when a floor event is public, ask what the log already carries
on the loudest and quietest ends of its own scale before deciding. The scale in
`officeLogDigest.js`'s header — email subjects in, DM bodies out, by witness count — answers "does
this belong in the room's memory" without anybody having to re-reason about privacy, and it also
answers which _part_ belongs, which is the half that is easy to get wrong.

### A pair is a conversation, and it was the one conversation the room did not remember

Every aimed edge on this floor has written a fact for weeks: a dwell, a desk talk, an email, a
collision, a dropped errand, a declined invite, an accepted one, a refused set piece, a joined one,
a peek, a waved-off suggestion. **The pair huddle wrote nothing**, and it is the richest of them
all. `startOfficeHuddle([id], { mode: 'pair' })` seats exactly one named colleague; `turns` keeps up
to `PAIR_TURNS_MAX` lines and rides back to the server so each answer replies to the one before it;
`setOfficeHuddleListening` parks the scene on nothing but you typing; `interruptOfficeHuddle` exists
because you can cut them off mid-sentence. Twelve turns of that and `hasWorkingMemoryFact(partner)`
was still **false** — so the next time you stood beside them `useFloorDwell` dealt from the canned
deck, which is precisely the hole queue 2 closed for somebody you had merely walked into. A single
desk visit was remembered three ways; the one real conversation was remembered none.

**The fix needed no new vocabulary, and that is the argument for it being overdue rather than new.**
`yours` / `theirs` already exist on the beat, `normalizeWorkingMemoryBeat` already trims and caps
them at 200 characters, and `SPOKEN_PROMPT_LINES` already prefixes them `the user said:` /
`you said:`. So `officeHuddleMemory.js` adds a writer and nothing else: no field, no prompt line, no
enum member, no wire field, no schema restate, no cap, no locale key, no LLM call. A pair is a talk
with more turns.

Four things decide the shape, and each is a rule this domain already paid for elsewhere:

- **The beat is the last real exchange, in the order it happened.** Their last line, plus the last
  thing you said _before_ it. `workingMemoryPromptLines` pushes `yours` ahead of `theirs` — the same
  ordering rule its interruption comment states — so taking your _latest_ line and pairing it with
  an answer that came earlier would hand the next prompt a reply to something it had not heard yet.
  A trailing line of yours with nothing under it is therefore dropped rather than paired, which also
  makes the record independent of whether you closed the chair before or after their answer landed:
  `awaitingReply` is a live state, and a beat that changed meaning with it would be a different
  fact depending on your timing.
- **An `edit` turn is not speech.** The transcript's third role is a canvas change the partner
  reacted to. Quoting one as `the user said: added Retry queue` is the fabrication the situation
  rule warns about, arriving through memory instead of through a prompt — the same failure shape as
  a `situation` that states a delta the prompt does not carry.
- **A mob writes nothing, and that is not an oversight.** A mob seats `CAST_TIERS.team`. This
  store's own header says the writer set is a rule about the _edge_ — "each writer is a moment the
  user aimed at one named person" — and a mob is aimed at the team, so a beat on each of five
  attendees is the omniscience that rule exists to refuse. Roster-at-a-time is the ledger's parked
  `meeting-attendees-hold-nothing`, and it needs a rule for what a shared room is entitled to know
  (queue 11's territory) before it is code. A pair is the one huddle you aim, by naming them.
- **One conversation is one beat.** `OFFICE_WORKING_MEMORY_BEAT_CAP` is six per colleague, so a beat
  per turn would let one chat evict everything else that happened between you two today — the peek,
  the collision, the suggestion you took. Written once, as the huddle is torn down, from the
  snapshot the caller already holds (the `rememberSceneJoin` / `boardNow` discipline: the module
  reads nothing, so the beat and the thing being closed cannot be two different conversations).

**A pair is never `huddled`, and the beat deliberately does not ride that gate.** `handleHardStop`
pays `onOfficeEvent('huddled')` only from `speaking` or `watching` — and `useHuddleRingControls`'
`onDone` is `pairing ? handleTurnDone : onHardStop`, so a mob ends from `speaking` while a pair is
sent to `listening` and waits there for you. The only ways a pair is closed from a paying phase are
cutting it off mid-line or closing it during a Do-it. So a pair filed **no** `officeLogStore.js`
entry at all, which is why this beat was the whole record of it. Left for its own slice rather than
folded in, because the sentence had to move with it: `sentenceOf`'s single `huddle` line was _"the
team crowded around your screen"_, which is a false fact about one colleague. **Closed the next
night — see the last section in this file, which also retracts the XP half of this paragraph.**

**What it measures, including the half that cannot move.** Three generated visit traces before and
three after are identical on every counted axis, and that is the expected reading: the fixed visit's
ten steps never seat a huddle of either mode, so the harness reports no pair axis at all and is
structurally blind to this slice (ledger row `visit-cannot-see-a-pair-huddle`). The measurements that
_can_ see it are two. A **three-direction red/green** on `officeHuddleMemory.test.jsx`: revert only
the module and 6 of 9 cases go red; revert only `OfficeLayer.jsx` and **exactly one** does, the
end-to-end case through the overlay's own button, with all eight unit cases green. That asymmetry is
the point of having both — a slice where the unit passes and `OfficeLayer` still tears the huddle
down silently looks exactly like a slice that works. And a **whole-input sweep** over every
transcript shape a pair can end in: all 364 sequences of `{partner, you, edit}` up to length five,
of which **301 record exactly one beat and 63 are silent — and the 63 are exactly the shapes with no
`partner` line in them**, which is the input space rather than a sample. Across the 301, `edit` turns
quoted: **0**; beats whose `yours` came after its `theirs`: **0**; beats written more than once:
**0**; both halves present in 172 and `theirs` alone in 129.

**There is nothing here to audition, and that is a property of the slice rather than a corner cut.**
This domain's rule is that a prompt change is auditioned with ~4 samples an arm and a control, and
what it measures is a **sentence**. This slice writes no sentence: it reuses `SPOKEN_PROMPT_LINES`,
whose read-back the 2026-11-10 POV slice already measured at **23 of 24 facts correctly attributed**
once the parties were named. Auditioning it again would re-measure a known result on somebody else's
copy. **A slice that adds a writer and not a line is measured by the red/green and the sweep; a
slice that adds a line is measured by the judge.**

**The general rule worth keeping:** before writing a new beat field, check whether the beat already
says the thing. Four of this store's eleven fields are booleans minted for one surface, and three
more are enums — so the reflex when a new edge appears is to mint a twelfth. The pair needed none,
because what happened there was two people saying things to each other, which is the one fact this
store was built around. **Ask what kind of fact the edge produces before asking what to call it.**

### A pair huddle's other half — the room's record, and a retraction

**The gap the beat left behind, and the retraction that changes what it was.** `handleHardStop`
fires `onOfficeEvent('huddled')` from `speaking` or `watching` only, `useHuddleRingControls`'
`onDone` sends a pair to `listening`, and so the longest conversation this office supports filed
nothing anywhere the room could read. The night before had recorded that as "no XP, and no
`officeLogStore.js` entry at all". **The XP half is retracted**: `huddled` does not appear in
`OFFICE_XP_AWARDS` (`runGamificationStore.js`) and `applyOfficeEvent` returns the state untouched on
a falsy award, so _no_ huddle has ever paid XP, a mob included — the event's entire effect is one
`recordOfficeLogEntry('huddle', { now })` in `useRunCeremony.js`. A pair was never underpaid relative
to a mob; it was **unrecorded**, which is the half worth fixing. **Check what an event actually does
before calling it unequal pay:** the same five lines yielded a true sentence about the gate and a
false one about the money, and the false one is what would have sent a later run to edit a
gamification table two rungs outside this automation's paths.

**The write goes at the edge, which is the precedent rather than an exception.**
`rememberPairHuddle` (`officeHuddleMemory.js`) now writes the room's line beside the partner's beat,
both behind its single `beat.theirs` test — exactly the shape `useFloorInterruptMemory.js` arrived at
for the other event two memories hold: one conversation is one fact however many memories hold it, so
the two cannot disagree about whether it happened. Routing it through `onOfficeEvent` instead is not
available to this rung (`useRunCeremony.js` is `review`/`resolve`/`deps`-reachable only) and would be
wrong if it were — that funnel drops everything but `now` for this kind, so a pair would file the
mob's sentence about one person, which is the false fact getting worse before it got better. Six
other kinds (`interrupt`, `prop`, `pitch`, `email`, `walkby`, and one of the two `chat` writers)
already record at the edge that holds the fact. The mob's path is untouched.

**Which half goes where is the interruption's split, reached independently.** The **body** stays on
the partner's beat, where only they are handed it; the **bare fact** is the room's. Public, because a
chair pulled up to your desk is drawn by both renderers (`HuddleOverlay.jsx` at the desk,
`FloorHuddle.jsx` ringing the desk in place) and therefore has witnesses — so a pair huddle is the
`walkby` case and not the `chat` one, and it is deliberately **not** in `OFFICE_LOG_PRIVATE_KINDS`.
`sentenceOf` grew the branch the write was waiting for: `who ? "you and {who} talked something
through at your desk" : "the team crowded around your screen"`. And `huddle` stays **out** of
`RELATIONSHIP_KINDS` — `interrupt`'s stated reason at its strongest, since the partner's beat holds
the exchange _verbatim_ and rides on the same `/moment` request, so "1 chat at your desk" there would
be a worse telling of the conversation than the conversation. A mob entry carries no `colleagueId`
and cannot reach that projection either way.

**What it measures.** A 500-day deterministic sweep × 16 cast ids = **8,000 speaker renders per
arm**, the real `buildOfficeLogDigest` the only variable, the before arm being the same day with the
pair entry absent — which is what the room actually held. Over the 12-line cap: **12.00** lines per
speaker before and after, with the desk conversation carried by **100%** of renders against **0%**
before, and the partner's own copy surviving **500/500** (965/965 with two pairs in the day). So the
new line costs the budget nothing the digest was not already dropping from the front. Under the cap:
**7.32 → 8.32**, exactly additive. **Red in three directions** across
`officeHuddleMemory.test.jsx` and `officeLogDigest.test.js`: revert only the writer and **6** cases
go red (five of the twelve new ones plus the extended end-to-end case); revert only the sentence and
a different **6** do; revert both and **9**, exactly the union. The two sets overlap by three, which
is what proves these are two edits and not one — the branch without the write is a sentence nothing
reaches, and the write without the branch calls one colleague the team. **Four** of the 12 are green
in both directions on purpose: a chair nobody spoke from, a mob, and the relationship-block
exclusion asserted from each side pin what must **not** change.

**The instrument still cannot see any of it, and that is now two unseen facts rather than one.** The
fixed visit's ten steps never seat a huddle of either mode, so neither the beat nor the room's line
reaches a trace (ledger rows `visit-cannot-see-a-pair-huddle` and
`visit-blindness-now-costs-two-facts`). Three generated traces came back identical to the merged
baseline on every counted axis, which is the regression reading and not a measurement of the slice.
**There is nothing to audition here either**, for the previous section's reason: this slice writes no
prompt sentence a model has to interpret — it reuses the digest's own past-tense register, whose
read-back is already measured — and a slice that adds a writer is measured by the red/green and the
sweep.

### The visit grew an eleventh step, and the pair turned out to be the one verb that cannot degrade

Two consecutive slices landed on the pair huddle — a beat on the partner, then a line in the room's
log — and both were measured by sweeps and red/green alone, because **not one of the visit's ten
steps seated a huddle of either mode** (the previous two sections end on exactly that admission).
The eleventh step closes it: press the desk's Pair verb for one named colleague, type one sentence
into the reply strip, send them away. It is the fourth application of the append rule in
`apps/web/test/officeVisitTrace.mjs`'s header — spec'd in the ledger first
(`visit-cannot-see-a-pair-huddle`, re-priced as `visit-blindness-now-costs-two-facts`), appended
after the tenth so no earlier step moves, taken in a run that wanted nothing from the number.

**It costs no total, and that is a property of the surface rather than luck.** A huddle line is
drawn in `.office-huddle-line`, which `harvest()` does not select, so `speech.count`, `byChannel`,
`bySource` and `throughStep7` are **identical** to a version-7 run (20 / narration 13 · interrupt 1
· dwell 1 · talk 1 · shopTalk 1 · peek 1 · walkby 2 / model 2 · bank 18 / 12, measured 3 before and
3 after). The same split the `email` block exists for: a surface that is not floor speech gets its
own block instead of being welded into the harvest. What **does** move is spend —
`mode.askedTheModel`, `mode.answeredByModel` and `speech.modelTurns` are each **+2** (3 → 5), being
the opening script and the one reply — plus `afterwards.workingMemory` gaining the partner's row
(5 → 6) and `afterwards.logDigest` one line (9 → 10). Those four are the only fields a reader has to
re-base across version 7 → 8.

**Three mechanics the step had to get right, and the third is the useful one.**

- **The Pair verb lives in shell chrome, so it was unreachable rather than unvisited** — the same
  shape as the inbox before the tenth step. `DeskBottomActionsSlot.jsx` hangs `withPair(variant)` on
  each colleague's mascot row, and the harness mounts `OfficeLayer` alone. So the harness's desk
  anchor grew a chip inside the **same desk-only branch** as the taskbar stand-in, carrying
  `officeChromeCopy().desk.pairAction` as its label and raising the product's own signal through
  `useOfficeCollaborationHandlers`' `onPair` — never a direct `startOfficeHuddle` call, which is the
  one thing the eighth, ninth and tenth steps all refuse to do.
- **The step has to type, because nothing else advances the scene.** A pair reaches `listening` when
  the opening script lands and leaves it when you reply or when `usePairInitiative`'s `lull` fires
  after `PAIR_LULL_BASE_MS` (45 s) — so a step that only waited would have measured the opening
  script and called it a conversation, and the step finishing in ~21 s is also why the spend is
  exactly two calls and not three.
- **A refused huddle and an unwired chip look identical, and separating them found the finding.**
  The first canned run reported `pressing Pair seated nobody` after a full 20 s wait, which reads
  like a broken control; it is `applyHuddleResponse` ending a huddle with no script, 46 ms after the
  ring was seated. The wait now resolves on **either** the overlay painting **or** a huddle call that
  came back non-2xx, and zero huddle calls is still a hard failure — so the canned arm goes 10/11 in
  20 s to **11/11 in 52 ms** with the cause in the note. See the Short-form entry above: the lesson
  is about the office, not the instrument.

**What the new `pair` block reports**, all literal, derived parts labelled: the transcript copied out
of the live scene _before_ `endOfficeHuddle` clears it (so a reader sees who spoke last and in what
order), the beat read off the record rather than off `promptLines`
(`visit-trace-reads-promptlines-not-the-record`), and the office log's **difference across the step**
rather than a match against `sentenceOf`'s English written into the harness — the tenth step's
`inboxBeforeIds` trick applied to the digest. Three generated runs: `turnsByRole` `{partner: 5, you:
1}`, `theyAnsweredLast` true, `beatWritten` true, `quotesYou` true, `roomKnows` true, one added line
(`you and jared talked something through at your desk`), in **3 of 3**. Whether the answer is any
good is not asked — score a register property with a judge, never a phrase regex.

**`jared` is the fixture for the ninth and tenth steps' reason**: he is the last colleague no step
touches (steps 2, 3, 7, 8, 9 and 10 leave rows on `dinesh`, `intern`, `gilfoyle`, `greybeard` and
`facilities`), so a mark on the wrong person cannot hide inside a row that was already there — and he
is on the desk's own Pair roster, so the state the step drives is one a user reaches by pressing what
the product draws.

### The sixth provoked bank: two endings a huddle shares, and why the fix is not in `main`

The visit's eleventh step found it on its first night (2026-11-24) and could not fix it in the same
run: a huddle is the **one office verb with no canned bank**, and on a backendless build pressing
Pair looks like pressing a control nobody wired. On 2026-11-26 the fix was written, held to a
three-direction red/green and driven through eight real browser runs — and then **withdrawn**,
because `routine:guard --postflight` refused `hooks/useHuddlePlayback.js` and its suite: neither is
in the `office-life` automation's `allowedPaths`, budgets belong to `improve`, and a run that edits
its own front-matter has failed rather than succeeded. It is filed as a `ready-for-agent` defect for
`resolve`, whose paths do reach the hook, with the implementation in the issue body — **#966**.

So read everything below as a **specification with its numbers already taken**, not as a
description of shipped code. The part worth keeping either way is the distinction, not the copy.

**`fetchHuddleScript` has always returned `null` for two unlike things, and `applyHuddleResponse`
gave them one ending.** A **landed** `{ script: { beats: [] } }` is the model having been asked and
having written nothing — the ring dissolving is honest, "everyone wandered off", the same doctrine
as a cancelled meeting. A **`null` payload** is the ask never landing at all: 503 with no backend,
a 5xx, or the 20 s `HUDDLE_FETCH_TIMEOUT_MS` budget expiring. Nobody was asked, nobody declined, and
the chair was already up — `handleStartHuddle` seats the ring _before_ the call precisely so the
arrival is the feedback that the click registered. Taking it back inside **46 ms** is what made the
chip read dead. So the fix is one `payload == null` test, and the pre-existing case that pins the
other ending is kept **green and untouched** in `useHuddlePlayback.test.jsx`: if a later slice makes
an empty landed script deal from the bank too, the office will be putting canned words in a mouth
the model chose to keep shut.

**Measured on the visit's canned arm, three runs on `main` and three with the fix in the tree, each
arm internally identical.** `pair.beatWritten` and `pair.roomKnows` **false → true**; `turnsByRole` `{}` →
`{partner: 1}`; `huddle.phase` absent → `listening`; `pair.logLinesAdded` 0 → **1**;
`afterwards.workingMemory` **5 → 6** rows (`jared` first) and `afterwards.logDigest` **9 → 10**;
`/api/office/huddle` **1 → 2** calls (the second is the reply turn, reachable only because the chair
stayed) and `/api/office/speak` **9 → 10**. `speech` does **not** move — count 20, the same seven
channels, `bySource` bank 20, `throughStep7` 12 — because a huddle line is drawn in
`.office-huddle-line`, which the harness does not harvest. The generated arm is byte-identical to
the merged baseline on every counted axis, which is the point: the live path is untouched and the
bank is unreachable while a backend answers.

**Four design facts that are load-bearing.**

1. **The bank is reached only from the opening.** A mid-scene re-script passes `mergeFromIndex` and
   no `canned`, and still leaves a live ring alone on failure. Overwriting a line the user is in the
   middle of hearing with canned copy is the one way this bank could make the room worse than
   silence, and `useHuddlePlayback.test.jsx` pins it.
2. **The inputs are passed, not the lines** (`canned: { attendees, label }`), so the happy path
   consults the bank for nothing. `label` is `ctx.visibleLabels[0]`, read where the canvas was read.
3. **There is no draw.** One line per `colleagueId` means no RNG to pin and no seen-template store —
   which the shop-talk slice declined as "the slice's first piece of state" for the same reason. The
   uncast house line is spent **once per ring**: two strangers reciting it to each other is worse
   than one of them staying quiet, and a ring with nothing left to say dissolves as it always did.
4. **Its cast is the one the other five banks never reach** — `CAST_TIERS.team` plus `barker`, the
   ids a Pair chip rides on (`DeskBottomActionsSlot.jsx`), and `CAST_TIERS.team` again for a mob,
   whose script shape (one remark per teammate, no beat grammar, no follow-up) the bank matches
   exactly. `officeCannedBanks.test.js` should carry it as its sixth bank, so a `colleagueId` typo
   is caught as a line delivered by nobody — and note that **no diff currently selects that
   sensor**: `scripts/test-affected-lib.mjs` has no map entry for `utils/office*Fallbacks.js` and
   there is no `officeCannedBanks.js` for the basename mirror to match, so an edit to any of the
   five existing banks runs `check:affected` green without it.

**English-only, like the four provoked banks before it**, and for the recorded reason: only the
walk-by and ambient banks are mirrored into `i18n/locales/office.*`, so a zh-CN user pressing Pair
on a backendless build would get an English opening where they currently get a dead button. That is
the known i18n gap moving one surface wider, not a new one — and it is why the readable words are in
a bank rather than in `OFFICE_CHROME_COPY`, whose keys do not fall back.

**The argument that does not transfer.** `officeFloorShopTalk.js`' closed case — a model asked to
improvise two colleagues talking about nothing writes a _scene_, and scenes are `FloorScene`'s job —
is about **overheard** chatter. A conversation aimed at you is the opposite case, and
`docs/office-parody.md` § 11 is explicit that a provoked line should be generated; these lines are
only ever dealt when nobody was asked, which is the same contract the other five banks have.

### A record gated on its own translation, and the route to it that survived a retraction

Landed 2026-11-28. `useFloorInterruptMemory` filed **both** of its records — the victim's
working-memory beat and the room's office-log entry — off `interruptSpeech`'s return value, and that
reads like the one-derivation-many-consumers rule being obeyed. It is not. That function's job is to
produce a **sentence**, so it returns `null` whenever the bundle cannot produce one, and
`officeFloorInterrupt.test.js` pins that silence as deliberate. Silence was the right answer for the
balloon and the wrong one for the memory: the collision happened, they turned round, their hand is
empty, and the room forgot all of it because nobody had written the line in that language.

**The fact and the quote now come from two places.** The fact — `speakerId`, the reaction, the
errand's prop, the leg — is read off `wanderer.interrupted`, which is where `interruptSpeech` reads
it from to build the balloon, so nothing is derived twice and the figure, the narrator and the
memory still cannot disagree. The quote is `said.text` **or it is absent**: there is no fallback
phrasing, and the sentence the model reads about the circumstance was always
`INTERRUPTION_PROMPT_LINES` in `officeWorkingMemoryStore.js`, keyed on the reaction and owned by
that store rather than by the floor — which is exactly why a bank-less bundle still produces a
usable beat.

**The generalisation is the one worth carrying**: a writer that keys a _fact_ on a value whose
purpose is _copy_ has made the fact conditional on a translation. The tell is a module that returns
`null` for "nothing to say" being read by something that does not care whether anything was said.

**The reachable route is one of three, and the premise this was first written on was wrong.** The
finding as recorded in the ledger said "a bundle in which the bank is missing", which is the
pre-2026-11-15 rule that _§ Omission is an English fall-through_ already retracted. Measured through
the real `deepMergeLocale` path:

| route                                                     | silent combinations | why                                                                |
| --------------------------------------------------------- | ------------------- | ------------------------------------------------------------------ |
| override **omits** `floor.interrupt`                      | 0 of 6              | merged onto English; the bank falls through, intact                |
| override writes **`gotIt: []` / `gaveUp: []`**            | **6 of 6**          | arrays replace wholesale — the dangerous shape, and the live one   |
| override writes a `{prop}`-only bank and drops prop names | 0 of 6              | `props.items` is an object, so the English names survive the merge |

So the only way in is an **array**, which is the shape this file already names as the one that
replaces rather than merges. Across the four shipped bundles the defect is latent — **0 of 24**
(4 bundles × 2 reactions × 3 prop kinds) go silent today, every bank is 4 lines and only 1 of each 4
carries `{prop}` — so a short or empty override is the whole exposure, and it is one translator's
array away.

**Three-direction red/green, disjoint by design** (`officeFloorWander.test.jsx`, +6 cases, 82 → 88).
Revert the hook alone → the **4 new** copy-independence cases red, the whole-floor ones green.
Revert `OfficeFloor.jsx` alone → the **4 pre-existing** whole-floor cases red and all four new ones
green, which is the half a unit test cannot see: the new hook reads the trip, so a call site still
passing `{ said, leg }` silently stops recording while every direct-probe case passes. Revert both →
the same 4 as the hook alone. A one-direction proof here would have been green through a dead wire.

**The visit trace is blind to this and says so.** Three generated runs after the change are
byte-identical to the 2026-11-27 merged baseline on every counted axis (version 8, 11/11 steps,
`speech.count` 20, `bySource` model 2 / bank 18, `throughStep7` 12, `modelTurns` 5, 22 calls all
200, `logDigest` 10, `pageErrors: []`), and they must be: the harness runs the English bundle, where
the bank is never empty, so the live path is untouched by construction. What the trace does confirm
is the regression check — `intern` still ends the visit holding `interrupted: 'gotIt'` **with**
`theirs: 'Yep, go ahead.'` in 3 of 3, so splitting the two halves did not drop the quote on the path
that has one.

**And one instrument gap found while reading those traces.** The harness's `afterwards.workingMemory`
projection emits `interrupted` / `peeked` / `pitchDeclined` / `theirs` / `yours` and **not**
`interruptedProp`, so the trace cannot see the errand half of an interrupt beat at all — the field
`unfinishedErrandFrom` reads is pinned only in the suite. That is the instrument, not the product;
it is a ledger row rather than a fix, because an eleven-step visit with a `blocked-by-paths` harness
ask already open is not the place to grow a projection.

### The last yes on the floor, and a module header that argued itself into keeping it

`officeErrandMemory.js` has written a beat on the asker since 2026-10-25, and its header opened with
**"every refusal on this floor has content except this one"**. That sentence was true, load-bearing,
and the reason the module stopped where it did: it framed the module's subject as _refusals_, so the
other answer to the same question never came up. Running the errand — walking over and saying
anything to the person Linda sent you to, or typing at them in Slop Chat™, which `settleErrandWith`
treats identically (ADR-0011 rule 1) — cleared the errand, paid 5 XP, filed a public `errand` line in
the office log, and wrote **nothing** on the one person who had asked. So Linda remembered the version
of you who pressed _Not today_ and was a stranger to `hasWorkingMemoryFact` for the version who went.

**The number, and the shape of the sweep that produces it.** The floor has five _answerable offers_ —
a walk-by pitch (**Do it** / ✕), a coffee break, a cubicle battle, a calendar invite, and a soft
errand — and each one's two answers go through a memory module a press handler calls. Driving all ten
presses through the real modules and reading `workingMemoryPromptLines(asker)`: refusals recorded
**5 of 5** before and after, acceptances **4 of 5 → 5 of 5**, and the one missing was the errand's.
Read the two numbers separately; the single "all five refusals leave something behind" figure the
2026-10-25 slice left behind is the one that made this look finished.

**It is the fourth instance of one failure, and the tell has now been different every time**, which
is why it is worth stating again rather than folding into the invite's entry:

- 2026-11-17 (`sceneJoined`): the matcher was a superset of its own comment — `toEqual([LINE])` also
  pins "and nothing else".
- 2026-11-20 (`inviteAccepted`): a module header's bucket — "not a refusal" was read as "writes
  nothing", with a green case named `accepting it leaves no mark` defending it.
- 2026-11-28 (`interrupt`): the record was keyed on a sentence, so a short translation deleted a fact.
- **Here**: the header named the module's _subject_ rather than its rule, and the case defending the
  gap argued something narrower and correct. `it('is the opposite of settling it, which writes no
beat at all')` carried the comment _"settling and refusing must not look the same in memory"_ — which
  is right, and which the two distinct lines satisfy. `hasWorkingMemoryFact('hr') === false` asserts
  a great deal more. It is rewritten to its own claim (the run writes the run line and never the drop
  line), not deleted: a deleted case is indistinguishable from a lost invariant.

Four mechanics, three of them already settled one surface along and one of them new:

- **The beat lands on the asker, and the reason is the mirror of the drop's rather than the same
  sentence.** The person you were sent to holds the conversation itself —
  `recordWorkingMemoryIfAsked` writes `yours` / `theirs` on them as it would for any exchange — and
  the one thing they were never told is that somebody sent you. A beat about the _arrangement_ on
  their row would invent a party to it, which is the fabrication the situation rule was measured on
  arriving through memory.
- **The line says they went and never what they said.** `settleOfficeErrand` deliberately does not
  inspect the sentence ("Linda asked you to have a conversation, not to file a report"), so the
  office cannot tell whether you raised the subject — and neither can the beat without stating a
  delta the rest of the prompt cannot check. `you sent the user to have a word with somebody; they
went and had it` is the whole of it.
- **Two booleans, not one field with a value**, the `pitchTaken` / `pitchDeclined` model: an asker you
  put off in the morning and obliged after lunch holds both, in order, and that pair is a relationship
  rather than a contradiction. `sceneJoined`'s enum exists because a _scene kind_ needs naming; an
  errand has no kinds, and can only be run the one way.
- **A new boolean beat field is a four-place edit and one of the four is a test.** `errandRun` had to
  land in `WorkingMemoryBeat`'s typedef, in `workingMemoryPromptLines`' push, in
  `normalizeWorkingMemoryBeat` **and** its emptiness predicate (`officeAmbienceStorage.js`), and in
  `officeWorkingMemoryStore.test.js`'s `BOOLEAN_ARMS` — whose own comment says so, because the three
  enum-driven families sweep themselves from their enums and a boolean is enumerable nowhere. The
  two-validator rule is what makes the storage half load-bearing: miss it and the write side drops
  the field, so `hasWorkingMemoryFact` stays **false** and the beat is never stored at all. Reverting
  the storage half and reverting the prompt half each turn **8** cases red with different messages —
  `expected false to be true` for the first (no fact), `expected [] to deeply equal [...]` for the
  second (a fact with no sentence). Reverting only the call site in `OfficeLayer.jsx` turns **exactly
  one** red, the end-to-end Slop Chat™ case, which is the half a unit probe cannot see.

**And the instrument cannot see it, which was predictable rather than disappointing.** The fixed
visit's eleven steps never receive a soft errand: it exists only once you press the inbox CTA on an
email carrying an `errand` marker, and the visit's email step writes one rather than reading Linda's.
So three generated traces come back identical to the merged baseline on every counted axis and the
measurement is the sweep plus the three-direction red/green — 2026-11-20's reading for the third
answer-shaped slice running. `afterwards.workingMemory` enumerates beat fields and carries none of the
five answer booleans; adding them would still buy nothing while no step can reach any of the doors.

### An ending with its own event kind, and the funnel that is keyed on kinds

**Date:** 2026-11-30 · **Slice:** `cab-approval-leaves-no-mark` · **Queue:** 13's inverse (question 1
— "afterwards")

`handleOfficeEvent` in `apps/web/src/features/ceremony/useRunCeremony.js` is where office events
become office-log entries, and its own comment says why it is one place: _"Office-life events map to
log entries here rather than at each call site, because this callback is already the one place they
all pass through."_ That is true of the **gamification** events and it is a `switch` on the event
**kind**, which is the whole finding. It carries two meeting endings — `meetingSurvived` and
`meetingLeftEarly` — and a completed room at the CAB venue fires **neither**. `OfficeLayer.jsx`
pays that one out as `cabApproved`, for a reason that is entirely about money: §10.10's Change
Advisory Board hearing unlocks an achievement and is worth 40 XP against `meetingSurvived`'s 25.
The funnel has no case for it, so the end of the escalation ladder — the biggest thing that can
happen to a diagram in this fiction — was invisible to the room, while **walking out of** the same
hearing early was recorded exactly like any other room, because `meetingLeftEarly` does not branch
on venue at all.

Five things are load-bearing.

- **The number, and that it is two numbers.** Driving all six endings a meeting can have (3 venues
  × completed / left early) through the real `officeLogStore.js` and the real digest: remembered
  **5 of 6 → 6 of 6**, and distinct sentences **2 → 3**. The second number is the one that matters,
  because 6 of 6 is reachable by filing the approval under the existing `survived` detail and that
  would have the room telling you it "sat through a meeting" about a board sign-off. The control is
  in the same table: every cell's entry count is exactly **1** in both arms (no double-record), and
  every cell's **event name** is unchanged, so XP and the achievement are provably untouched by a
  slice that only adds memory.
- **A third `detail`, not a sixteenth kind.** `meeting` already branches on `detail`, so the
  vocabulary grows by a branch rather than by an entry in `OFFICE_LOG_KINDS` _and_ its privacy set —
  and the name (`MEETING_APPROVED_DETAIL`) lives in `officeLogDigest.js`, which its own header calls
  "the only consumer that has to render them". The other direction is a cycle: the writer reaches
  the store, and the store reaches the digest.
- **The write goes beside the thing that happened, and `rememberPairHuddle` is the precedent.** A
  pair huddle closes from a phase that never fires `huddled`, so its room line is written in
  `officeHuddleMemory.js` rather than inside the funnel that missed it; this is the same shape for
  the same reason. The log already has six writers outside the funnel
  (`officeMomentStore.js` × 3, `useFloorPropUse.js`, `useFloorInterruptMemory.js`,
  `OfficeLayerSlot.jsx`), so it is the house pattern and not a second composer — and the funnel file
  is outside this rung's `allowedPaths` anyway, which is a constraint and not the argument.
- **Only the one ending is written there**, which is the rule a later reader has to keep.
  `meetingSurvived` and `meetingLeftEarly` already reach the funnel, so recording them again is the
  derive-once failure `useFloorPropUse` states for the coffee machine. If the funnel ever grows a
  `cabApproved` case, this write is the one to delete rather than to keep beside it.
- **One fact, drawn twice — and one of the two copies had a dead arm.**
  `venue === MEETING_VENUE_CAB ? 'cabApproved' : 'meetingSurvived'` was written out at both
  endings in `OfficeLayer.jsx`, and at `handleEscalate` the CAB arm is **unreachable**:
  `nextMeetingVenue(cab)` is `null` and the handler returns early on it. The duplicate is what let
  a third ending exist in one place and not the other, which is the remote sync's headset finding
  in a different file. Both call sites now call one named function, and `OfficeLayer.jsx` is
  **1945 lines before and after** — the removed import and comment line pay for the new import.

**Two blind spots, stated rather than papered over.** The fixed visit cannot see this slice by
construction: none of its eleven steps books a meeting, let alone escalates one to a CAB, so the
three generated traces are the regression check and the sweep is the measurement — the fourth
answer-shaped slice running to read that way. And reverting **only** the call site turns nothing
red, which is 2026-11-28's lesson repeating: the unit suites pin the writer and the sentence, and
the wiring is the half a unit probe cannot see. What narrows it is structural rather than tested —
the two event-name literals no longer exist at the call site, so the remaining failure mode is
passing the wrong `venue`, which both sites already read from the same `current.venue`. The cheapest
route to pinning it was costed and left: a working group seating the facilitator **and** a senior
escalates straight to the CAB (`alreadySteering` in `nextMeetingVenue`), so **one** Escalate press
plus fake timers reaches the ending, rather than two.

### The walk was on the other foot: a situation that named the wrong body

**Date:** 2026-12-01 · **Slice:** `floor-talk-is-prompted-as-a-swivel` · **Queue:** 7 read as a
correctness bug (question 3 — "provoked, not recited", at the one place where the prewritten line is
not the defect: the prompt stating something false about the user)

`OFFICE_MOMENT_SITUATIONS` has a spoken half precisely so that a line said out loud does not reach
the model as "the user just sent you a chat message", and each spoken block "states its own
geometry … because that is what decides the length and the register of the answer". The **floor talk
card** — walk across the room, double-click somebody, type a sentence at them where they sit — sent
`situation: 'turnedTo'`, whose block opens _"They swivelled round in their chair and said this to
YOU, by name, from an arm's length away."_ Nobody swivelled. The user had got out of their own chair
and crossed the floor, and the one physical fact that was true, **you came to them**, never reached
the prompt at all — while `walkover`, the same event with the walk on the other foot, has had a
block of its own from the start with its own "you came over for a reason".

Five things worth keeping.

1. **The mapping is exact rather than a guess, and that is what made it a one-line change.**
   `channel: 'talk'` reaches `imSomeone` from exactly one place — `handleTalkReply` in
   `OfficeLayer.jsx`, wired only into `createOfficeFloorBridge` — so `provokedTalk && colleagueId`
   _is_ the floor talk card. `talkOutLoud` keeps `turnedTo` for the desk composer's target chip,
   where both of you really are sitting down. The split is honest: nothing was redefined, and
   `deskTalkChannel.test.jsx`'s `turnedTo` case stays green untouched.
2. **The tier is the budget and it is not the geometry.** The comment that held the old value said
   the floor card and `talkOutLoud` "are the same reactive tier: you typed at somebody out loud",
   which is true about which counter is debited (`OFFICE_TALK_LLM_CAP`, 2026-10-23) and says nothing
   about who crossed the room. A sentence that is right about one axis is the most durable way to
   keep a second axis wrong.
3. **The scripted visit measured it and the one-shot audition under-read it by a factor of five.**
   Three generated traces each side: every counted axis byte-identical (11/11 steps, `generated`,
   5/5, 22 calls, `speech.count` 20 with the same channel split, `bySource` model 2 / bank 18,
   `throughStep7` 12, the same six working-memory rows, `logDigest` 10, `pageErrors: []`) — and
   Gilfoyle's answer to step 7 acknowledges the trip in **3 of 3** runs ("Came all the way over to
   ask a flowchart if it makes sense", "You walked over here to ask…" ×2) against **0 of 3** before
   ("Sense is a low bar", "Sense isn't the problem", "Three boxes, no branches"). The bare audition
   — 3 arms × 12, one fixed diagram, one fixed sentence, `situation` the only variable, judged at
   0.1 — put the same axis at only **2/12** against `turnedTo`'s 0/12. **A one-shot audition is a
   floor on an effect the whole prompt makes larger**: the visit carries working memory, the board
   stamp and the log digest, so the block lands on a prompt that already knows who you are.
4. **The control arm is what makes a small number readable, and it is the same lesson as the
   `situation` audition that created this field.** The third arm sent no situation at all: it reads
   as typed chat **8/12** against **0/12** for either spoken value. So the instrument can see a
   register difference, and 2/12 is a small effect rather than a blind judge.
5. **An inert-looking guard was load-bearing for an axis it does not name — do not cut it on the
   number beside it.** The block's third bullet places the user's screen ("across the room now …
   you are not looking at it"). The failure it reads like a defence against — a colleague narrating
   a canvas they cannot see — measured **0/12 in every arm, control included**, so by the standing
   rule that prohibitions crowd out a hedged permission it looked like the bullet to delete. Two
   candidate blocks that dropped it, one leading with "let it show that they came to you" and one
   with "like somebody who noticed the trip", both scored **0/12** on the trip axis against 2/12
   twice for the block that keeps it: **4/24 with the sentence, 0/24 without**. It is the concrete
   half of the geometry, and the hedged permission that replaced it measures as nothing — the
   standing rule arrived at from the other direction. The first draft of the source comment claimed
   the narration failure was live; that claim is retracted in the comment itself rather than
   quietly dropped.

**And the four-place contract now has a sensor.** The playbook has warned since this field shipped
that a situation is a constant, a predicate, a rule block and a reminder, and that missing one is
silent. Both suites that enumerated situations did it from a hand-written list — `['outLoud',
'turnedTo', 'walkover']` in `officePersonas.test.js`, all six spelled out in `officeRoute.test.js` —
which is exactly the list a seventh member gets added without. They sweep `OFFICE_MOMENT_SITUATIONS`
now, each with the companion non-empty assertion a derived loop needs, plus a case that every member
reaches a rule block **and** a reminder. The three-direction red/green is the proof the places are
separable: reverting only the shared enum turns **3** red on the server (including the route's own
bounded-situation case) and **1** on the web; only `officePersonas.js`, **4** on the server and none
on the web; only `useDeskActions.js`, **0** on the server and **1** on the web — the half a server
probe cannot see.

### The run-reaction picker was a one-person show, and the loop ran through the memory write

**The defect.** `pickRunReactionColleague` (`apps/web/src/utils/officeRunReactionPicker.js`) is the
reactive half of "who does the room send" — the ambient half is `officeAmbientSpeaker.js`. It
prefers anybody in `listWorkingMemoryColleagueIds()` who can walk, and it does so **absolutely**:
`prefer[0]` for the IM rung, `prefer.find(canWalkTo)` for the walk. Nothing about that is wrong in
isolation. What makes it a defect is three facts holding at once:

1. the producer fires up to `RUN_REACTION_SESSION_CAP` (**5**) times a session;
2. every rung of `useOfficeRunReactions.js`'s delivery ladder — LLM walk-by, LLM IM, canned IM — is
   called with `recordWorkingMemory: true`, so the colleague who reacted gets a beat written on them
   (`officeMomentDelivery.js`, three separate `recordWorkingMemoryIfAsked` call sites);
3. `listWorkingMemoryColleagueIds()` sorts **most-recent-beat-first**.

So the output of a reaction is the input to the next pick, at the head of the list. Measured by
driving the real picker and the real `officeWorkingMemoryStore` through five reactions:
**1 distinct reactor of the 3 eligible (`intern`, `scrumMaster`, `greybeard`), in every arm** —
cold memory + IM, cold memory + walk, and a day already underway where `greybeard` was the freshest
row. Not even per-session: working memory is **day-scoped in `localStorage`**, so a second visit the
same day starts with the same head and the same person reacts again.

**Four things worth keeping.**

1. **The sibling module had already written the argument against this, and excused this file by
   name.** `officeAmbientSpeaker.js`'s header says a director that always picks the last person you
   dealt with "turns a sixteen-person office into a one-person show the instant you touch anybody",
   and then: "`pickRunReactionColleague` … can afford to be _absolute_ about it (it takes
   `prefer[0]`) because you just finished a run and there is one obvious thing to react to." That
   sentence is **true about the subject and silent about the speaker**, and about the first reaction
   rather than the next four — the same shape as the tier-is-not-the-geometry comment the floor-talk
   slice retracted. It is retracted in that header rather than quietly dropped.
2. **A ladder, not a gate, and the empty case is provably a no-op.** The pick is now the first
   non-empty of `[unheard(memoryEligible), unheard(eligible), memoryEligible, eligible]`. The last
   two rungs are the old two-list preference verbatim, so an empty `reactedIds` cannot change
   anything — which is what lets the five existing picker cases stand as the control rather than be
   rewritten. Exclusion would have been wrong for a different reason: with 5 reactions over 3
   eligible names, a gate goes **silent** on the fourth.
3. **Rotation state belongs to the caller, beside the caps, and not in a store.** `reactedRef` sits
   with `reactionCount` / `llmCount` in the hook: it records nothing about the user (ADR-0010), it
   dies with the visit exactly as the caps do, and the picker stays a pure function of the lists it
   is handed — the same contract `memoryIds` already has ("read at fire time by the caller, exactly
   like the hour and the office log").
4. **Measured 1 → 3 distinct in all three arms, with the first reactor as the control.** Reaction #1
   is byte-identical before and after in every arm (`intern`, `intern`, `greybeard`); reactions 4–5
   fall back to the memory head, which is the preference doing its job once everybody has spoken.
   The red/green separates the two halves: reverting **only** the picker turns **3** red (2 unit
   cases plus the end-to-end), reverting **only** the hook turns **exactly 1** red — the end-to-end
   — because a picker probe cannot see that the delivery is what records the reactor.

**The fixed visit cannot see this slice by construction, and the reason is worth stating:** none of
the harness's eleven steps completes an **agent run**, so `runSignal` never fires and this producer
never delivers. The three traces are the regression check. What the trace does carry is the
_input_ — `afterwards.workingMemory` ends `jared / facilities / greybeard / gilfoyle / dinesh /
intern`, i.e. `greybeard` ahead of `intern` among the eligible three, which is exactly the probe's
"day already underway" arm. A step that runs the agent would make this visible; it is not cheap
(the visit would have to drive a real generation), so it stays a ledger todo rather than a claim.

### A line the wire refused, in the one field the room does not write itself

Found 2026-12-03 by sweeping the five client builders of a `/moment` request against the caps the
route re-states for them. Four were fine. `officeWorkingMemory` was not, and the shape of the miss is
the finding rather than the overflow.

**What was wrong.** `normalizeWorkingMemoryBeat` caps `yours` / `theirs` at 200 characters, which is
exactly the server's per-line cap; `workingMemoryPromptLines` then prefixes the attribution. Measured
with the longest body the server itself allows (`OFFICE_MOMENT_BODY_MAX_CHARS` = 600):
`the user said: ` → **215**, `you said: ` → **210**, `the user emailed you: ` → **222**,
`you wrote back: ` → **216**. All four are over 200, so the whole request 400s — not the field, the
moment.

**Why it was reachable without a backend.** The banks that write a beat carry bodies longer than
their prefix's budget (200 minus the prefix): email replies **2 of 8** (max 196 against a budget of
184), ambient IM **2 of 24** (max 255 against 190), dwell fallbacks **1 of 7** (max 200 against 190).
Talk-reply and walk-by fallbacks clear it by a single character (189 and 185), which is luck, not
design. `yours` is the user's own sentence: `FloorTalk.jsx` and `OfficeMessenger.jsx` take 300
characters and the inbox composer 800, against budgets of 185 and 178.

**Why nobody saw it.** Three things hid it, and each is a class:

1. **The failure is one exchange late.** The beat is written _after_ the reply lands, so the request
   it breaks is the next one with that colleague. Nothing in the UI connects the two.
2. **The client swallows it.** `deliverLlmMoment` returns `false` on any non-`ok` response and
   `useDeskActions` falls through to `deliverCannedMoment`, so the symptom is a prewritten line from
   the one colleague you have been talking to — question 3's defect produced by a wire bug. Beats are
   day-scoped in `localStorage` and survive a reload, and `onLlmSpent` is only called on success, so
   the rejected call is re-made on every later exchange rather than degrading once. It clears only
   when later lines push the offending one out of the six-line tail (beats are capped at four), which
   is why a colleague you speak to once in the morning and come back to after lunch is the worst
   case rather than the mildest.
3. **The suite asserted the cap three times and never where it could fail.** Board-recall, errand and
   invite lines are all pinned at `≤ 200` — all three are constants. The two lines carrying free text
   were unpinned, and the route suite had no `officeWorkingMemory` case at all.

**The fix, and the two alternatives rejected.** `clampPromptLine` cuts the rendered line to 200 with
an ellipsis, the way `officeLogDigest.js`'s `clamp` cuts its own: the prefix (22 characters at worst)
always survives, which matters because which of you said it is this block's entire job. Shortening
the **stored** quote to 178 was rejected — storage's cap answers a different question, and it would
cost every spoken beat 22 characters of memory to pay for the email prefix. A shared constant across
the workspace boundary was rejected because the route's own comment is explicit that the caps are
**re-stated rather than trusted**; the completion of that rule is a test on each side, which is what
landed: the client's longest line is pinned in `officeWorkingMemoryStore.test.js` and the field's two
caps in `officeRoute.test.js`.

### A press that was right about what and silent about where

Found 2026-12-04 by asking which office module had never been a subject here, and reading
`officePresence.js` against the two renderers rather than against the moment store.

**What was wrong.** `presenceFollowOf(next)` is where the taskbar's presence strip decides what its
press does. Five of its six answers are renderer-independent (open Slop Chat, open the inbox, focus
the invite) or renderer-**specific by construction**: `shopJoin` and `sceneJoin` cannot occur at a
desk, so naming the kind named the renderer. The errand is the one obligation `officeNextOf` returns
in **both** worlds, and its answer differs in each: at the desk the whole payoff is standing up —
the inbox CTA says so out loud — and on the floor you are already standing, so `standUp()` hits
`if (mode === next) return` and the press does nothing whatsoever. Not "less", nothing: no store
moved, no focus moved, no request went out.

**Why it was reachable, and why it was the worst row for this to happen to.** The errand card is the
lowest rung in `FloorCardSlot` and `withholds itself without a handler`, so the strip is routinely
the only surface on the floor still pointing at the thing you agreed to do. The caption it shows
("Find Chad for Linda") is a sentence about walking across the room, and the press under it asked
you to stand up while you were standing.

**The measurement, and its own correction.** A throwaway probe rendered the real
`DeskOsPresenceStrip` in jsdom, pushed each obligation through the real moment store in each view
mode, clicked, and diffed a snapshot of every store the press can reach plus `document.activeElement`.
Of the twelve (obligation × renderer) pairs the strip can actually show — `walkby` is refused on the
floor, the two join offers at the desk — presses that changed nothing: **1 → 0**, and the desk arm
held at 5 of 5 throughout, which is what makes the single floor row a defect rather than a reading
of the probe. The first run of that probe reported **three** dead presses, and two were its own:
`invite` focuses `.office-meeting-invite .office-meeting-accept`, which `OfficeLayer` renders and
the probe did not mount, and focus from an earlier arm survived into the next because the stub
element was appended to `document.body` and never removed. **A sweep that reports a verb dead is
reporting on the harness until the harness has somewhere for that verb to land.**

**The fix, and the two shapes rejected.** The follow takes `{ viewMode }` and answers `floorWalkUp`
for an errand on the floor; `requestFloorWalkUp(colleagueId)` joins `requestFloorShopJoin` in
`officeFloorActionStore.js` and `OfficeFloor.jsx` answers it with `handleActivate`.

- **Publishing the errand's tile through `officeFloorNextStore` was rejected**, although it is the
  house pattern for the two join offers and would have told the strip whether the walk is available.
  It buys a reachability flag and pays with a mark that can be stale by the time the press lands,
  and the room's answer to a mark it will not accept is **silence** — the failure mode the floor's
  own card avoids by withholding itself. `handleActivate` already owns the honest version of that
  branch: over to their tile when the room allows it, their person card when it does not. So the new
  request is deliberately **markless**, and the asymmetry with its twin is the point rather than an
  oversight: an offer carries the tile the room chose, a walk-up carries only who.
- **Reusing `floorTalk` was rejected on copy, not on mechanism.** The verb is the same walk, and
  `requestFloorShopJoin` already emits `{ type: 'floorTalk' }`; what cannot be shared is the press
  copy, because "Walk over and join in" is a sentence about a conversation already happening. Two
  keys (`ariaFloorWalkUp` / `titleFloorWalkUp`) in the default bundle and both Chinese ones —
  `en-AU` is an English fall-through and excluded from the raw-bundle parity sweep on purpose.

**What the tests had to cover, and what they could not.** The pure half (which follow) and the floor
half (what the floor does with it) are two files, and a green unit test on either side still leaves
a button that does nothing — so the end-to-end case in `officeErrand.test.jsx` mounts the floor
**and** the strip, presses the real row and waits for the talk card, with no `onErrandTalk` wired so
that the floor's own errand card withholds itself and the strip is the only way in. Reverting
`OfficeFloor.jsx` alone reddens exactly that one case and nothing else. The fixed visit cannot see
any of this: no step presses the inbox CTA, so the harness has never carried an errand
(`visit-cannot-see-an-errand-answer`), and the three generated traces here are the regression check
rather than the measurement.
