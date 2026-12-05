---
name: office-life
tier: code-writing
schedule: '0 18 * * *'
maxFiles: 12
maxIssues: 1
prTitlePrefix:
  - 'office life:'
branchPrefix:
  - office-life/
  - claude/office-life
allowedPaths:
  - docs/automations/ledger/office-life.md
  - docs/agents/domains/office.md
  - docs/agents/isometric-floor-tests.md
  - docs/office-parody.md
  - docs/office-continuity.md
  - docs/office-isometric-mode.md
  - docs/office-narration-roadmap.md
  - docs/office-window-manager.md
  - apps/web/src/components/officeFloor/**
  - apps/web/src/components/OfficeFloor.jsx
  - apps/web/src/components/OfficeFloor.css
  - apps/web/src/components/Office*.jsx
  - apps/web/src/components/DeskOs*.jsx
  - apps/web/src/components/personaFaces/**
  - apps/web/src/features/shell/OfficeLayerSlot.jsx
  - apps/web/src/hooks/useOffice*.js
  - apps/web/src/hooks/useDesk*.js
  - apps/web/src/hooks/useScene*.js
  - apps/web/src/state/office*
  - apps/web/src/utils/office*
  - apps/web/src/i18n/locales/office.*
  - apps/web/test/office*
  - apps/web/test/deskOs*
  - apps/web/test/personaFaces*
  - apps/web/test/useFloor*
  - apps/web/test/useOffice*
  - apps/web/test/useDesk*
  - apps/web/test/uiLocale.test.js
  - apps/server/src/routes/office.js
  - apps/server/src/agents/office*
  - apps/server/src/agents/_lib/officeLogPrompt.js
  - apps/server/test/office*
  - packages/shared/src/officeScript.ts
  - packages/shared/test/office*
forbiddenPaths:
  - apps/web/src/assets/**
  - apps/server/src/mcp/apps/**
  - apps/server/bench-results/**
---

# Feature automation: `office-life`

**Read [`docs/automations/README.md`](README.md) first — it carries the rules this playbook assumes.**

Incrementally makes the **isometric office feel like a place rather than a player**: participants
that remember what you did to them, behave differently from each other, start things for a reason
they can show, and answer you in a line that was not written in advance. One slice per run, then
stop. Opens a PR and merges it when CI is green.

`0 18 * * *` UTC (**02:00 HKT**) is the second producing rung — see
[`docs/routines/review.md`](../routines/review.md) for the table. It follows `metaphor3d` (`0 15`) by
an hour past that job's 118-minute worst case: the ladder's gaps are sized from measured durations, not
a flat stagger. The PR still lands three and a half hours before `review` reads the night's work at
`30 21`.

> **Why this rung no longer opens the ladder.** It sat at `0 13` (21:00 HKT) from 2026-09-05 for one
> mechanical reason, stated in this file until 2026-09-14: a 16:00 UTC start landed inside
> `metaphor3d`'s run _and_ 30 minutes ahead of `deps`, which fired at `30 16`. Moving `deps` to
> `30 4,14` — it now fires _before_ the window opens rather than inside it — removed the second half of
> that constraint, and the whole ladder shifted two hours later to fit the owner's review habits. The
> reason is retired, not forgotten: if `deps` ever moves back into the night, this slot is contested
> again.

## The brief, as three questions

The founding ask was "make the app, and in particular the isometric office, feel more like a real
office you want to be in — interactive, fun, helpful, with very little canned lines, participants
that react to your actions and have a life of their own". Read as prose, that is a mood. Read as a
queue, it is three questions, and **a run takes the highest one it can answer with a change you can
demonstrate**:

1. **Afterwards.** If I do something to a person — click them, walk into them, stand beside them,
   hand them a sentence — do they behave differently _later_, and differently from each other?
2. **Because of me.** Did anything in the room happen because of something I did, rather than
   because a clock reached a number?
3. **Provoked, not recited.** Is there a line addressed _to me_ — a reply, a remark, a greeting —
   that arrived already written?

A slice is **done** when last night's scripted visit (§ 2) replays and records a different outcome,
**and** a test that went red before it went green, or a browser capture, proves the change is real.
A PR that only adds copy is not an answer to any of the three; it is a PR that makes the room bigger
without making it more alive.

### Where that leaves the canned banks, and why it is narrower than the ask

Two decisions in this domain are **closed by argument, and this automation does not reopen them
by reading the word "canned" as a defect**:

- **Overheard chatter stays canned.** [`apps/web/src/utils/officeFloorShopTalk.js`](../apps/web/src/utils/officeFloorShopTalk.js)
  says so in its own header, and it is a real argument: a model asked to improvise two colleagues
  talking about nothing writes a _scene_, and a scene is what `FloorScene` is for. Its 14 pairs
  (28 lines) are not debt.
- **A wanderer stays silent.** Slice 11's rule — _"a wanderer with something to say is a walk-by,
  and that lives in the moment store"_ — and one walker at a time, because a second needs collision
  rules that do not exist (queue 10 is where that changes, and it changes by an issue first).

What is fair game is exactly what the repo's own rule already names
([`docs/office-parody.md`](../office-parody.md) § 11): **a timer interrupted you → canned is
honest; you started it or answered it → a canned reply is the clearest possible tell that nobody is
home.** So the target of question 3 is the provoked channels — the dwell deck that fires when a
colleague has no memory of you, `pickTalkAnswer`'s `ignored`, `OFFICE_WALKBY_FALLBACKS`, the IM
reply bank — not the overheard ones. If you disagree with a closed decision, that goes in a ledger
row with a reason. It does not go in a rewrite at 21:00 on a Tuesday.

## 1. Preamble — run every night, before picking a slice

```bash
npm run test:floor                              # the floor's own 8 filter patterns
npx vitest run test/officeFloor test/officeErrand test/personaFaces \
  test/useFloor test/officeLayer --root apps/web   # the blast bundle's coverage (40 suites)
```

`npm run test:floor` and `ISOMETRIC_FLOOR_BLAST_TESTS` in `scripts/test-affected-lib.mjs` are **not
the same set** — the bundle adds `officeErrand`, `personaFaces`, `useFloorArrivalFocus` and
`useFloorAway`; `test:floor` adds `useOfficeDayPhase`. Run both. A green `test:floor` does not mean
the errand still settles.

**Neither of them runs the office's copy, cadence or voice rules**, which is most of what this brief
is about. `test:floor` is a geometry-and-behaviour set: it does not contain `officeLocale`,
`officeVoiceMedium`, `officeCadence`, `officeMomentStore`, `officeLogStore`, `officeImThreads`,
`officeWorkingMemoryStore`, `officeWireContract`, `deskOs*` or `uiLocale`. Run that ladder too:

```bash
npx vitest run test/officeLocale test/officeVoiceMedium test/officeCadence test/officeMoment \
  test/officeLog test/officeImThreads test/officeWorkingMemory test/officeWireContract \
  test/uiLocale test/deskOs test/officeComponents test/castTiers test/officeErrand \
  test/officeWalkByMemory test/officeSceneDeclineMemory test/officeInviteMemory \
  test/officeSceneJoinMemory test/officeHuddleMemory test/officeMeetingMemory \
  --root apps/web
```

Measured 2026-12-05: **25 files / 557 cases / 22.3 s** (was 19 / 482 / 16.8 s before the six
`*Memory` suites joined the ladder — those edges had CI coverage via `test:affected` but were
invisible to every preamble loop here). `test:floor` is a separate geometry set — run it too.
Three of the copy/cadence ladder files this playbook's rules actually depend on:
`officeLocale` catches a key added to English and missing from zh-CN — a feature that silently does
not exist in that language; `officeVoiceMedium` catches the floor reading a typed IM aloud;
`officeCadence` catches a cap declared at the use site instead of in the appetite table.

Then the two seams the trap checklist exists for:

```bash
npm run test -w packages/shared -- office       # the wire enums and the script schema
npm run test -w apps/server -- office           # routes: 400 on an invented enum, 503 with no backend
```

If the slice touches `packages/shared/src/officeScript.ts`, build it first —
`npm run build -w packages/shared`. The workspace resolves to `dist`, so an unbuilt change reads as
`undefined` at runtime and produces errors in `apps/server` that look like someone else's breakage.

Until queue item 0 lands, that is the whole preamble. After it lands, item 0's harness runs too, and
its trace is the first thing in the ledger row.

## 2. The instrument — how "is it improving?" gets answered instead of asserted

This shelf's productive rungs all have a number they re-measure nightly (`benchMetaphor.js`,
`benchAnything.js`). The office's number is a **scripted visit**, and it is item 0 because until it
exists the acceptance rule above is unmeetable.

One file under `apps/web/test/office*` (this playbook's `allowedPaths` does not reach `scripts/`,
and budgets/playbooks are `improve`'s to widen — see the ledger's `visit-harness-home` row), driven
by `playwright-core` against the preinstalled Chromium — the idiom already recorded in
`apps/web/.claude/skills/verify/SKILL.md`. That skill's floor section is
not optional reading; five of its traps make a working feature look broken or a broken one look
fine, and the harness will meet all five:

- import `components/OfficeFloor.css` yourself — `ArchiSlop.jsx` is its only importer, and the tell
  is **geometry, not blankness** (props measure at `y ≈ 2000` in an 844 px viewport);
- seek animations to their **end**, not 0 — `office-floor-cover` is `both`-filled from `opacity: 0`,
  so seeking to 0 renders the whole room invisible while every DOM measurement stays healthy;
- **never diff two frames across a remount** — `OfficeFloor` re-randomises walkers and idle phases
  each mount; a sit→stand A/B once reported 235/255 for a band worth 18/255;
- one store call per `page.evaluate` — `standUp()` then `sitDown()` in a single block never enters
  `sit-down` at all, because both land in one React tick;
- **always assert you actually moved**, reading the player's transform before and after — a walker is
  a zero-size anchor (so wait with `state: 'attached'`), a tile clicked by scaling a `transform`
  against the roam element's rect lands ~430 px away, and the room's response to an illegal tile is
  _silence_, which reads exactly like the feature failing to clear.

Pin `Math.random` to `0.75` in an init script so a capture and a test are talking about the same
trip, and shoot small art at `deviceScaleFactor: 4`.

It performs a fixed visit — enter the floor, walk to a named colleague, step into their
path, stand beside them for six seconds, use the printer, open the whiteboard, say one sentence in
the composer — and prints one JSON object:

- who spoke, on which channel (`talk` / `im` / `email` / `narration`), and whether the line came from
  a bank or from the model;
- how long each figure stayed where it was, and who moved first;
- what the room looked like at the end that did not look like that at the start;
- **the mode it ran in.**

That last field is the whole point of the instrument. With no LLM backend the office falls back to
its banks and looks exactly like a worse office — a `503` and a regression are identical from the
outside, which is the generation bench's `transport` trap wearing a different hat. So: report
`llmConfigured` on every row, and never compare a canned-fallback trace with a generated one.

**The JSON goes in the ledger row. The harness's scratch output, its harness HTML and any throwaway
page never reach the PR** — they count against `maxFiles` if they do, which is the intended stop.
The visit script is fixed. A run that edits the _visit_ to make the _numbers_ better has measured
nothing, and the diff will show it did.

## 3. Queue

Take **one** slice. Read the last three ledger rows first and do not take the same area twice
running — this automation's failure mode will not be idleness, it will be polishing the desk you
already like.

**Queue status, audited against the code on 2026-10-24 — read this before picking, because most of
the items below describe work that has since landed.** Each was checked by finding the consumer in
the source, not by trusting this file's prose. Four items are shipped and one is resolved by an
explicit design decision, so taking them tonight produces a duplicate, not a slice.

| item                                      | status                 | the thing that settles it                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2 interruption leaves a mark              | **SHIPPED**            | `officeFloor/useFloorInterruptMemory.js` writes `rememberWorkingMemoryBeat` on the beat the balloon already spoke, keyed `seatId:leg`                                                                                                                                                                                          |
| 3 whiteboard tie-break                    | **RESOLVED BY DESIGN** | `officeFloorShopTalk.js` header: residency is measured from the _mark_, ties break on `FLOOR_SEATS` order, and silence when the resident cannot answer is "the point rather than a gap"                                                                                                                                        |
| 4 colleagues never mention their own work | **SHIPPED**            | `officeMomentDelivery.js` sends `officeDeskWork: deskWorkPromptLines(colleagueId)`; `buildOfficeDeskWorkBlock` is in the prompt chain                                                                                                                                                                                          |
| 5 a habit per colleague                   | **MECHANISM SHIPPED**  | `wanderHabitFor(seatId)` exists in `officeFloorWander.js` and is consumed ×3 on their prop — but the _derivation may be inert_: `deskDoing.dinesh` has `look`/`doing`/`line` and **no `hold`**, so `hold × propHandsFor(kind)` cannot pair for him. Nobody has named a colleague where it does. Confirm before calling 5 done. |
| 6 the two props that do nothing           | **still open**         | `officeFloorProps.js` typedef is still `verb: 'coffee' \| null` — only the coffee machine acts                                                                                                                                                                                                                                 |
| 8 room tone that listens to the room      | **SHIPPED**            | `useOfficeRoomTone.js` calls `setRoomToneOccupancy()` off `getOfficeSnapshot()`; `occupancyGainMul()` is in the gain chain                                                                                                                                                                                                     |
| 12 a title the office invented            | **FALSE PREMISE**      | see its own heading — the office already wears the level title                                                                                                                                                                                                                                                                 |

**Item 0 is also SHIPPED, which matters most of all**, because its own text says "nothing else in
this file is verifiable until this exists": the harness is `apps/web/test/officeVisitTrace.mjs`,
whose header cites this queue item by number. A rung that read item 0 as open would spend its whole
budget re-building the instrument every other item depends on. Run it via the recipe in that file's
header (`npm ci`, `npm run build`, then `OFFICE_VISIT_PLAYWRIGHT=… node
apps/web/test/officeVisitTrace.mjs --out trace.json`) rather than writing a new one.

| 0 visit harness + baseline trace | **SHIPPED** | `apps/web/test/officeVisitTrace.mjs`; `mode.askedTheModel` is what its trace records, and the ledger rows already consume it |

**So the verified-open list is short: 6, 7, 11 and 13.**

- **6** — `officeFloorProps.js` still types `verb: 'coffee' | null`; the printer and the whiteboard
  remain read-and-go. The cheapest real gap on the board.
- **7** — **still open, but check the condition before calling it a defect.** `officeImReplyTemplates()`
  (`officeCast.js`) still serves a template for a message the user typed. If that path only fires when
  the model is unavailable, it is `degrade in-fiction` working as designed, not a tell that nobody is
  home — read the call site's trigger condition first.
- **11** — open, and it is a wire change (see its own note), not the cheap filter claimed at first.
- **13** — premise **half wrong**: a decline persists as `declined` in `officeMomentStore.js` and
  `isUnattendedScene()` reads that flag to keep offering you a way back in. The room does remember a
  refusal; only the spoken reaction is missing, which is copy at four places, not a missing memory.

Items 1, 9 and 10 were not re-audited, so treat their prose as _unverified_: 1 is a procedure rather
than a build, 9 needs the owner's yes because it spends money, and 10 is explicitly a design decision
that needs a collision model before it is code.

### 0. Build the visit harness, and record its baseline trace

Nothing else in this file is verifiable until this exists. Budget the whole run; the deliverable is
the harness plus one baseline row, and a change to no product file at all.

### 1. The backlog, first

```bash
gh issue list --state open --json number,title,labels
```

Anything naming the floor, the desk, the cast, an office route, or a `floor.*` locale key is this
automation's work tonight, ahead of everything below. In the cloud sandbox `gh` has no token — use
the GitHub MCP tool for listing issues (shelf rule 8).

**As stood up, that queue was empty**: no open issue named an office file (the last one, #529 on the
floor test map, merged 2026-09-04), and `docs/office-isometric-mode.md` § 8 carries a _debt list_ the
repo has already written down and priced. So read those two things in order — open office issues,
then the § 8 debts — and **file rarely**: this shelf is capped at one filing a run and the backlog is
what `resolve` sweeps at one a night. A gap that is already documented in § 8 does not need an issue
number to be worked; it needs a PR.

### 2. An interruption leaves a mark

`apps/web/src/utils/officeFloorInterrupt.js` lets you stand in somebody's way: they turn for home
with `goHome({ byYou })`, apologise with a line from `floor.interrupt`, and linger 1800 ms so you
can read it. Then **nothing records it.** `officeWorkingMemoryStore.js` holds no fact about it, so
`useFloorDwell.js` — which asks the model only when the colleague has memory of you, and otherwise
deals from the canned deck — almost never fires, and the person who just lost their coffee to your
elbow has forgotten you by the time you reach them. A colleague who forgets being run over has no
life; they have a script with a pause in it. This is the cheapest answer to question 1 in the file,
and it stays on the record side of _record, never trigger_ (ADR-0010): the mark changes how the next
exchange goes, it does not schedule one.

### 3. The whiteboard joke is told by whoever wins a tie-break

`officeFloorShopTalk.js` nominates an overheard partner by nearest eligible seat — and at the
whiteboard, `dinesh (7,4)` and `jared (8,5)` are **both exactly one tile from the mark**, so
`FLOOR_SEATS` order is the only reason Dinesh ever answers. The pair's reply is written in an
engineer's voice, and it becomes **Jared's** line whenever Dinesh is the one who walked over. Jared
is on the wander roster, so that is a reachable state, not a theoretical one: the room puts words in
a mouth that the words don't fit, and it does so on the channel where nobody is watching closely
enough to ask. This is a canned line mismatched to a person, which makes it question 3's cheapest
instance, and § 8 already names both honest fixes — key the bank on the **replier**, or exclude the
second-nearest seat. Do the one that keeps the pair's voice coherent; do not widen the radius.

The same file records two neighbours of this defect, so you can decide whether you are fixing one
thing or three: a **third participant is unreachable by construction** (only the nearest seat is
nominated, and slice 23 sharpened it — _you_ can now join and Jared still can't), and a bystander's
dwell remark **withdraws the join offer**, because every listening tile on this floor is within one
tile of somebody. The second one is explicitly parked until someone measures how often it happens;
the visit harness (§ 2) is what would measure it.

### 4. Colleagues have work, and never mention it

`apps/web/src/utils/officeDeskWork.js` is a row per cast member — a `look` and one of five `doing`
values (`typing`, `phone`, `headset`, `papers`, `mug`) — and it is shown when you peek at somebody's
screen. **It is fed to no prompt.** `docs/office-parody.md` § 11 states its own remaining hole in
plain words: _"Still open: deliverable context (last-run summary), and 'their own work'."_ That is
the biggest unfilled "life of their own" gap the doctrine already names, and it is the one that costs
nothing in new call sites: a colleague who is on the phone asks you something different than one
with a stack of papers, and a remark that carries their own fiction is the difference between an NPC
and a person with a job. Wire `doing` into the context the dwell and talk paths already send —
`/moment` already takes `officeWorkingMemory` and `officeRelationship` — and watch the field caps on
both sides (§ 4) while you do it.

**Not** by giving the cast a run to initiate. One producer, many commentators: the cast pitches, it
never proposes or runs (ADR-0010, `office-parody.md` § 11), and a validated _proposal_ stays
contractor-only.

### 5. A habit per colleague

`apps/web/src/utils/officeFloorWander.js` is 83 lines and reads one global
`WANDER_BIAS_WINDOWS` row — 14:00–16:30, coffeeMachine ×3, every persona alike. Give each colleague
their own bias so the printer belongs to somebody at 14:00 and the window seat is always the same
person's. It is a pure module with a seeded PRNG and an every-tile test already (`officeFloorPlan`,
`officeFloorWander.test.jsx`), so it is measurable without a browser — which is the right shape for
a night when Chromium is unavailable.

**Not** by adding a day phase. `docs/agents/domains/office.md` is emphatic that the three faces of
one instant (day phase, wander bias, wall clock) must not become four to express an hour-shaped fact
about movement.

### 6. The two props that do nothing when you use them

`apps/web/src/utils/officeFloorProps.js` gives all three props a `name`, `note`, `useLabel`, `line`,
`blocked` and four `details` — and `useFloorPropUse.js` grants a verb to exactly one of them, the
coffee machine, because ADR-0011 rule 3 makes that the honest case. The whiteboard already _reads_
your diagram (`officeFloorBoard.js` → `useOfficeBoard.js`) and gives nothing back; the printer is
pure scenery in a room whose whole parody is paperwork. Making one of them **helpful** — a note you
leave on the board that the next meeting inherits, a page that comes out of the printer carrying
something you actually made — is the one slice here that answers "interactive **and helpful**"
rather than only "interactive". It must compose through `floorActivityFor` (ADR-0011) and it must
not add a floor subscription to the diagram store (§ 4).

**The two shapes named above are not equally available — and the first verdict on this line was
wrong, so it is retracted here rather than quietly corrected.** Checked 2026-10-24:

- **Retracted: "the whiteboard half is blocked by an existing rule."** It is not, and the claim traced
  to a mis-numbered citation in `utils/officeFloorBoard.js` itself, which credited "the canvas keeps
  its conventional control" to ADR-0011 **rule 2**. Rule 2 is _"the floor is DOM/CSS + SVG."_ That
  sentence is **rule 3 — "diegesis duplicates, never replaces"** — and rule 3 _permits_ a diegetic
  object; it only requires the conventional control to survive. Notes on a whiteboard duplicate no
  control of the canvas, so the owner's 2026-10-24 direction (a whiteboard is the room's own thing,
  not a second monitor of your work) is allowed by the ADR as written. The header is fixed in the same
  change. **The lesson is the audit's, restated: check a rule's text before citing it as a blocker.**
- **The rule that does bite is ADR-0011 rule 1, and it decides the shape, not the permission.**
  _"Anything that would fork office state per mode (a 'floor-only' event type, a screen-only moment
  kind) is an architecture smell against rule 1; extend the store and render it in both worlds, or
  don't build it."_ So a whiteboard whose notes are **stored** must also render in the desk world, or
  it is a mode-exclusive surface and rule 1 refuses it. The way through is the trick this domain
  already uses for `officeDeskWork` and `wanderHabitFor`: **derive, never store.** Notes computed as a
  pure function of state that already exists — the office log, each colleague's `deskDoing`, the stale
  re-org fiction — are a projection, not a second truth, and need no second renderer to be legal.
  User-**pinned** notes are the other case: those are genuinely new state, and they owe a desk-world
  view plus the ADR-0010 line that the cast never writes into them. That is a later slice, not this one.
- **Why the flip is also funnier than the mirror.** The board's empty state already carries "the
  architecture from two re-orgs ago, which is exactly what a whiteboard has on it before you draw
  anything" — the repo already knows a whiteboard is a record of what the room wrote. Give it the
  room's _whole_ memory and it stops duplicating your monitor and starts saying things nobody has
  said aloud: Pam's parked item from a retro nobody attends, the migration Gilfoyle planned and
  nobody approved, Linda's training deadline, your churn problem sketched badly by somebody who
  only heard about it. A colleague can then quote the board, which is memory with an artifact behind
  it. And your work keeps appearing where it belongs — the player's monitor, and the glass room's
  table when a meeting is about it.
- **Cost, honestly stated.** `board` (the your-work derivation) fans out to ~8 call sites —
  `FloorProps.jsx:51`, `FloorSeat.jsx:33/126`, `FloorStage.jsx:166/187`, `FloorCardSlot.jsx:153`,
  `OfficeFloor.jsx:748/821`, `isoArt.jsx:479` — so split the derivation rather than renaming it:
  leave `boardFrom` feeding the monitor and the table, and add a second pure module for what the
  board itself carries. Only `isoArt.jsx`'s `whiteboard` case switches source. The card copy follows
  `lineYours` (`officeCast.js:2286/2321`), which is a 4-locale opt-in — the whiteboard's voice is
  already a copy decision, not a structural one — and any new board line costs those same four
  places. A test to keep whole: `officeFloorProps.test.jsx:467` "never puts your work on a
  colleague's screen (ADR-0010)" — the whiteboard is not a colleague's screen, so flipping its
  content does not weaken it, but the monitor and table must keep passing it.
- **And the infra-wall idea, deferred with a reason.** A shared screen showing the _real_ deployed
  estate would be the first prop whose content is true rather than fictional, which puts it on the
  ADR-0019 signals/God boundary and makes it a second renderer of operational truth that can disagree
  with `/god`. Keep it parked until the repo has a rule for what the office may say about real
  infrastructure; it is not a copy problem.

### 6a. The whiteboard is the room's own artifact, not a mirror of your canvas

**Owner steer 2026-10-24, and it supersedes the whiteboard half of § 6.** _"Why do we have a
whiteboard that shows my office screen? A whiteboard is something different. Office participants can
look at my office screen if they want to see what I draw, or in meetings when I share."_ The player's
monitor already shows your work and the glass room's table shows it during a meeting about it; the
whiteboard as a **third** copy is redundant, and it is the one surface that should have had a life of
its own all along. The stale-architecture empty state is the proof the repo already knew this.

So the target is a board the cast has **written on**: the re-org nobody undid, Pam's parked item from a
retro nobody attends, the migration Gilfoyle planned and nobody approved, Linda's training deadline, a
bad secondhand sketch of your churn problem drawn by somebody who only heard about it — and colleagues
able to quote it, because it is the one piece of office memory you can see from across the room.

**Two rules decide how it gets built, and neither forbids it.**

- **Rule 1 (`docs/decisions/0011-two-office-renderers.md`): derive, do not store.** Notes computed as a
  pure function of state the office already keeps — `officeLogStore.js`, each colleague's
  `deskDoingFor(id)`, the stale-fiction bank — are a projection, so they need no second renderer and
  fork no state. Notes the _user_ pins are genuinely new office state, and rule 1 then demands a
  desk-world view of the same notes: build that only once the derived version proves the board is
  worth reading at all. ADR-0010 still holds either way — the cast may write on the room's board, and
  never on your canvas.
- **The mirror does not simply vanish.** `officeFloorBoard.js` is currently _"the one derivation all
  three of those surfaces read"_. Splitting the whiteboard off narrows that contract to the monitor and
  the table, so its header, `lineYours` in `officeCast.js:2286/2321` (plus the three `office.*`
  bundles) and `isoArt.jsx:479`'s `whiteboard` case all move together. Keep
  `officeFloorProps.test.jsx:467` green — it guards that your work never lands on a _colleague's_
  screen, and the board is not a colleague's screen.

**Why this is also the cheapest path to queue 11.** A note on the board is public by definition —
anybody in the room can read it. Once the board holds derived facts, "who is entitled to know what"
has a physical answer: what is on the board the whole room knows, and what is not is not. Do the board
first and the scoping slice inherits a boundary instead of inventing one.

### 6b. The printer half of § 6 stands as written

The owner left the printout for the nightly run. Everything § 6 said about it still holds:
`hands: 'papers'` and the `papers` case in `HeldItem.jsx` already exist, and `board` already arrives
as a prop, so only content is missing.

**What it does cost, and why this is not a copy-sized slice:** the printout is a new visual surface,
so the shelf's standing rule applies — render it, and carry the evidence in the PR. `jsdom` cannot
adjudicate this one: its stubbed `getBBox` is the reason geometry is measured in a real browser
(`docs/agents/domains/office.md`), and a sheet of paper is exactly a geometry question. Use
`apps/web/test/officeVisitTrace.mjs`, or the browser recipe in `docs/office-isometric-mode.md` § 8.

### 7. A provoked line that arrived prewritten

Question 3, on the provoked channels only: the dwell fallback deck, `pickTalkAnswer`'s
`ignored: 'Nobody looks up.'`, `OFFICE_WALKBY_FALLBACKS` (11), `OFFICE_IM_REPLY_TEMPLATES` (13),
`OFFICE_EMAIL_REPLY_TEMPLATES` (8). About 124 id-bearing dialogue entries live in
`apps/web/src/utils/officeCast.js`, and `pickUnseenTemplate` depletes them per session. Where a
provoked channel is already LLM-first (`walkby` is always the model; desk talk carries
`OFFICE_TALK_LLM_CAP = 12`, the largest number in `officeCadence.js`), the fix is usually not
another call — it is noticing that the call was skipped because it had no fact to speak from, which
is queue 2 or queue 4 again.

### 8. Room tone that listens to the room

`officeRoomTone.js` and `officeSoundscape.js` tick every 5 s against gap tables and never ask who is
standing in the room. Six people at 10:30 and two at 19:00 sound the same. Occupancy is already
derived and already cheap to read; what is missing is a consumer.

### 9. Ambient that is generated, within a budget the owner signed

The office's appetite table (`apps/web/src/utils/officeCadence.js`) is deliberately canned-heavy for
ambient moments — `coffee` and `battle` are baked theatre, 19 and 11 scenes, zero model calls. The
brief asks for a room that feels alive even when you are not touching it, and the owner has allowed
**one** ambient exception: a generated exchange may be produced **ahead of time, once per visit,
and cached** — never per line, never per tick, never per frame.

The hard edges of that permission, all of them mechanical, none of them taste:

- Ride the existing caps and the existing kill switch. New spend goes in `officeCadence.js` beside
  `OFFICE_LLM_MOMENT_CAP` (5) and `OFFICE_SESSION_MOMENT_CAP` (10), not in a new counter nobody
  reads, and it must respect `hasActiveOfficeSurface()` / `shouldHoldAmbientOfficeMoments()` — the
  two predicates that already hold everything ambient while the user is typing or has a surface
  open. Ambient that ignores those is the auto-fix-on-idle failure in a new hat.
- **The PR body carries a calls-per-session number, before → after.** That number is the whole
  contract with the owner's wallet; a run that cannot produce it is not permitted to add a call.
- No new paid vendor, no new dependency, no ElevenLabs at runtime (it is build-time only, and never
  in a route, CI run or deploy script), and no regeneration of baked audio —
  `scripts/generate-office-audio.sh` with no asset name costs 900 credits and rewrites every
  committed `.mp3`, which is on the don't-touch list twice over.

### 10. Two walkers at once

The floor is sparse and slice 11 already answered this: one walker, because a second needs collision
rules that do not exist. Do not "start with two and see" — file the issue with the collision model
in it, or take a ledger row. This is a design, not a constant.

### 11. Who is entitled to know what the room knows

**This item was written on a false premise and re-scoped on 2026-10-24 after reading the code.** It
claimed a thing said to Dinesh can never reach Gilfoyle's mouth. It can: `buildOfficeLogDigest()` in
`officeLogDigest.js` renders **every** colleague's `walkby` / `email` / `pitch` / `chat` into the
shared `officeLog` field that already rides on every office request, so third-party exchange _facts_
cross mouths today. What does not cross is the **body**, and that is not a gap — it is stated in that
module's own header ("a chat logs that it happened and with whom; what was said stays between you and
them") and pinned by `officeLog.test.js`. **Do not build the original version of this item**: it would
re-ship a fact the office already has, and pay for it by breaking a documented privacy rule.

The real gap runs the other way and is worth more: **the shared digest hands every listener every
line.** Gary is told about your private thread with Gilfoyle as plainly as about the fridge, and the
room has no notion of who was standing there. So the slice is _scoping_, not _carrying_.

**It is a wire change, not a prompt change — and the first version of this paragraph called it cheap,
and was wrong.** Verified 2026-10-24: `officeLog` is **one field per request**, and three of its four
consumers script _many_ speakers out of that single field — `useMeetingPlayback.js`,
`useHuddlePlayback.js` and `useAdvisorOrchestrator.js` each pass one `getOfficeLogDigest()` into a
multi-attendee prompt that `buildOfficeLogBlock()` renders for the whole room. Only `/moment` carries
the one `colleagueId` a per-speaker scope needs. Filtering inside `officeLogStore.js` therefore cannot
scope per speaker, whatever the budget arithmetic looks like.

Two honest shapes; the cheap-looking third is forbidden:

- **Structured entries instead of rendered strings.** Send a `{ line, colleagueId, kind }` object per
  fact and let the server render per speaker. This is the correct fix — it moves projection to where
  the audience is actually known. Cost: `OfficeMeetingRequestSchema` plus the moment, interjection and
  huddle restates, the both-sides caps that must match (drift is a 400 the user experiences as
  silence), and the 12-line / 700-char budget re-derived over a longer payload.
- **Co-presence, one scope per room.** Keep the string payload and scope the _request_ to everyone in
  it: a line survives if any attendee or the facilitator is party to it. No schema change, and the
  fiction is defensible — a meeting is a room that knows collectively. It does not protect your
  messages from Gary at his own desk, so it fixes the ensemble surfaces and leaves the floor as it is.
- **Never** scope by substring-matching the rendered English against attendee ids. The lines do name
  cast ids, so it would mostly work, and it is precisely the instrument § 14 retracted a claim over: a
  keyword test standing in for a semantic property. If a scope has to read meaning, the data has to
  carry the field.

### 12. A title the office invented to keep you — **FALSE PREMISE, do not build as written**

**Retracted 2026-10-24 before anyone spends a run on it.** This item claimed the level number exists
and "nothing in the office wears it". It is already worn: `OfficeLayerSlot.jsx` passes
`getUserTitle={() => gamification.levelTitle}` into the moment delivery funnel, which threads it as
the `{userTitle}` slot, and that slot is carried by **three pieces of canned copy** — Linda's welcome
subject ("Welcome aboard, {userTitle}! 🎉"), Chad's welcome body, and Linda's wellness-survey nag
("(We can see you haven't started, {userTitle}. Anonymously.)"), the last two of which also reach the
LLM path, since `fillOfficeSlots` is the same function the generated lines run through. So the office
already promotes you out loud, today. (Three, not seven: the raw `grep -c` counts the slot-fill
implementation and its comments as well, and those are not copy.)

What is actually un-built is narrower and much less valuable: a _second_, office-only honorary title
distinct from the ladder. That is a new gag, not a missing memory, and at four places per line it is
the most expensive way to buy the least change on this list. **Skip it unless the owner asks for the
joke specifically.** The queue's real gaps are 6 (props that do nothing), 11 (who is entitled to know
what — a wire change, see its own note) and 13 (declines are silent).

### 13. Declines should have content

Every surface has an ✕ and every ✕ is silent: "Not my circus", "Escalate to HR", "Nah, not today" —
`sceneJoin`'s decline path in particular ends the offer and records nothing. A one-line canned
reaction to a _decline_ is honest spend (nobody typed anything, so §11 keeps it canned) and it is the
difference between a room that asked and a room that noticed. It must **not** re-offer: the soft
errand's no-TTL rule is the same rule, and a decline that gets chased is auto-fix-on-idle in a hat.

### 14. The register is set in the card, not in the shared tail

Landed 2026-10-24 (see `docs/agents/domains/office.md` § blanket tone caps). The standing rule for
any future copy or prompt slice here: **bite is capped by target, never by presence.** Two invented
cards banned sarcasm outright while every named seat was tuned sharp, which read as one cheerful
voice wearing seven names. The measured asymmetry — the changed global tail moved `helpdesk` and
`greybeard` by ~nothing, and `helpdesk`'s _aimed_ score went **down** — means a room-wide tone rule
is weaker copy than the one card it lands on. So: write an _interest_ into the individual card, do
not add a clause to the shared tail, and `officePersonas.test.js` now fails a blanket ban while
accepting one scoped to the user. The exclamation marks are the tell: Pam's arm went 2.00 to 0.00.

**And one thing this slice first claimed, then lost.** A post-commit note here said the six invented
cards needed a do-not-relent clause because `intern` conceded 1 of 4 when told "ship it". **That was
wrong and is retracted: a dedicated baseline put all seven invented cards at 0 of 6 folds** (42
samples, two pushback phrasings, meaning-judging LLM at temperature 0.1). The 1 of 4 came from scoring
concession with a **keyword regex** — it matched Chad saying the diagram finally "makes sense to me"
and then immediately raising an objection about the gap between `Verify email` and `Trial workspace`.
Agreement-shaped words are not agreement, and a regex cannot tell the two apart. **So the office cards
need no such clause; the register already holds.** The transferable rule: score a register property
with the judge, never with a phrase regex — a regex stays trustworthy only for what it can literally
see, which is why the exclamation-mark and emoji counts in this section are still worth quoting.

**The follow-through, same day: the card was fixed and the copy under it was not.** The voice cards
permit bite; the canned banks — what a user reads when no backend resolves — still said _"Amazing
energy. Parking lot pending. Thank you so much for the visibility!!"_ That is a card promising aim over
a line delivering none, and it is the version a reviewer **without an API key sees every single time**,
which is the audience this repo demos to. Fourteen lines sharpened across the five banks
(`officeWalkbyFallbacks`, `officeImReplyFallbacks` × 2, `officeDwellFallbacks`,
`officeEmailReplyFallbacks`) plus the ambient Pam lines and her `introLine`. Two things came out of it
that are worth more than the copy:

- **It was prompt work, not cosmetics.** A canned reply is written into working memory and comes back
  as `they wrote back: …` inside the _next_ `/moment` request for that same speaker, so a flat fallback
  teaches the model to be flat for the rest of the visit, in the one channel where the user typed
  something personally. The place-count asymmetry (only the walk-by and ambient banks are mirrored into
  the locale bundles; the four provoked banks are English-only, which is also why a zh-CN user gets an
  English answer when they talk to somebody — an i18n gap, not a register one, and deliberately not
  fixed here) is in [`docs/agents/domains/office.md`](../agents/domains/office.md).
- **The cut is aimed, not louder.** Every edit moved the cheer onto a target — the ceremony, the
  calendar, the process, whoever called a three-hour meeting quick — and left both floors standing:
  never cruel to the user, never blocking their work. Chad was the check on this: his card says he
  _genuinely likes the user's diagram_, so the line of his that mocked it contradicted its own speaker
  and became a doubt about himself instead. And one tell of the old register survived by being aimed —
  Pam's meeting cap still ends "Amazing energy." because there it sits on top of "We're at time", which
  is a shutdown, not a compliment. `officeCannedBanks.test.js` pins only what is mechanical — casting,
  slot names against the four `fillOfficeSlots` actually replaces, the retired strings, the shape of a
  refusal. The tone itself stays a reader's judgment, for the reason two paragraphs up.

The ambient email and senior-email banks were **not** touched: they are four-place changes across the
locale bundles and most of their lines already bite. That is the remaining tail for a future rung.

### 15. The whiteboard's own record — build spec

The how for § 6a's ruling; read § 6a first for why. **This is the slice to take next** — it is the
only verified-open item that answers "interactive **and** helpful", and it hands queue 11 a boundary it
cannot invent (a note on a board is public by definition, so entitlement becomes a thing you point at
rather than a schema change).

**One new pure module, no new state.** Create `officeFloorNotes.js` under `apps/web/src/utils/`,
DOM-free like its sibling `officeFloorBoard.js`, exporting `boardNotesFor({ officeLog, dayPhase, cast })`
→ at most **three** short notes, each carrying its **author `colleagueId`** (so a note is attributable
and quotable) and a **kind**: `stale` (the re-org nobody undid), `open` (the migration nobody approved,
Pam's parked item, Linda's training deadline), `heard-about-yours` (your churn problem sketched by
somebody who only heard about it, therefore slightly wrong). Inputs are `officeLogStore.js`,
`deskDoingFor(id)` and the stale bank — nothing new is written, so the slice stays record-not-trigger
(ADR-0010) and needs no second renderer (ADR-0011 rule 1). **The board must lag reality**; a live board
is a dashboard, and a stale one is a whiteboard.

**One switch, not a rewrite.** `boardFrom` keeps feeding the player's monitor and the glass-room table
exactly as today. Only `isoArt.jsx:479`'s `whiteboard` case changes source. `officeFloorBoard.js`'s
header then narrows from "the one derivation all three surfaces read" to two — update it in the same
commit, or the next reader trusts a false claim about fan-out.

**Two tests decide whether this was done correctly.**

- `officeFloorProps.test.jsx:480` ("inks the whiteboard, connectors and all") pins the **mirror** and
  must be **rewritten to the new contract**, not deleted: the board carries the room's notes while the
  monitor and the table still ink your work. A deleted test is indistinguishable from a lost invariant.
- `officeFloorProps.test.jsx:467` ("never puts your work on a colleague's screen", ADR-0010) must stay
  green **untouched**. The board is not a colleague's screen — that distinction is the whole design, and
  if the rewrite needs this test loosened, the design is wrong, not the test.

**Quotable both ways — ruled 2026-10-24, no further decision needed.** The owner's own word was
"discuss". So a colleague standing at the board can say what is on it (this is the same fact-gated
conversion queue 2 and queue 4 bought: a dwell or walk-by speaks from a fact when it has one), and the
user can read the board and answer out loud through the existing talk channel, which is already
LLM-first because the user spoke first. The notes must therefore be **text the prompt can carry**, not
pixels — that is what separates a conversation partner from scenery.

**Copy cost is bounded, and only for the card.** The art stays shapes (62px is not a document); the
readable words live on the **Look closer** card via `lineYours`, so `officeCast.js:2286/2321` plus
`office.en-AU.js`, `office.zh-CN.js` and `office.zh-TW.js` move together — four places, not a bank.

**Not in this slice.** No user-pinned notes: those are genuinely new office state and rule 1 then
demands a desk-world renderer for the same notes; build that once the derived board proves the surface is
worth reading. The infra wall stays parked (§ 6) — and note the free alternative already in the room:
`officeFloorPlan.js:465` has a `serverRack` prop as pure scenery, so a rack that hums and confidently
lies is funnier than a dashboard telling the truth and crosses no ADR-0019 boundary.

**Evidence rule applies.** New visual surface on a 62px panel: render it and carry the evidence —
`apps/web/test/officeVisitTrace.mjs`, or the browser recipe in `docs/office-isometric-mode.md` § 8.
jsdom's stubbed `getBBox` cannot adjudicate whether a note is legible.

## 4. Rules this domain already paid for

[`docs/agents/domains/office.md`](../agents/domains/office.md) is the domain's own findings file —
read its Short form before touching a scene, and append to it rather than rediscovering. What follows
is the subset that has burned runs before, including the ones that stayed green while doing it.

- **A new `situation` is a four-place contract.** `packages/shared/src/officeScript.ts`'s
  `OFFICE_MOMENT_SITUATIONS` enum → `isSpokenMomentSituation` → `MOMENT_SITUATION_RULES` →
  `buildMomentSituationReminder` in `apps/server/src/agents/officePersonas.js`. Miss the predicate
  and your rule block is dead code the typed path silently outranks. `situation` is an **enum, never
  free text** — the route 400s prose, and a client writing sentences into a system prompt is an
  injection surface. Field caps must match on both sides (`officeLogDigest.js` 12 / relationship 3 /
  working memory 6 vs the zod restate in `apps/server/src/routes/office.js`); a client that drifts
  becomes a 400 the user experiences as "the office went quiet".
- **A situation may state the circumstance, never a delta the prompt does not carry.** Measured:
  **8 of 12** turns fabricated a change to the diagram when the moment ended "react to what changed",
  against **0 of 12** with no situation at all. The method that found it is the method for any prompt
  change here: a throwaway script replicating the route handler, one fixed diagram, ~4 samples per
  arm, **a control arm** — a failure rate means nothing without one — and the script deleted before
  commit. `api.deepseek.com` reachable check: `curl -sS -o /dev/null -w "%{http_code}"` → 401 means
  reachable, 000 means blocked. Never route around a block; report it and take a canned-free slice.
- **Prohibitions crowd out a hedged permission.** Three "do NOT"s against one "let this colour how
  you sound" auditioned _inert_. Lead with the register in the imperative, keep one guard, and never
  offer an escape hatch ("say nothing if nothing earns it") — the model takes that branch every time.
- **Locale copy does not fall back, and the UI side merges too well.** `officeChromeCopy()` swaps
  whole bundles, so a key missing from `apps/web/src/i18n/locales/office.zh-CN.js` is a feature that
  does not exist in that language, silently. Add the key to all three bundles **and** a parity
  assertion to `apps/web/test/officeLocale.test.js`; sweep the per-prop bank over
  `usablePropKinds()`, not over `WANDER_BIAS_WINDOWS` (narrowing that sweep hid two props for two
  slices). `apps/web/test/uiLocale.test.js` pins `{placeholder}` parity and array-id parity — array
  entries **replace wholesale** across locales, so a step added to English is absent everywhere else.
- **The floor must not re-render while you type.** `OfficeLayerSlot.jsx` hands the diagram over as
  getters on purpose. Anything that reflects the user's work is _sampled_ on an edge. A new
  `diagramStore` subscription in a floor component repaints sixteen animated figures per keystroke.
- **ADR-0010: record, never trigger.** The office log, working memory and the errand all _record_.
  The moment one of them schedules or fires something, it is auto-fix-on-idle in a new hat. The
  soft errand is defined by the timer it does not have, and is absent from `hasActiveOfficeSurface()`
  deliberately — do not "fix" either.
- **ADR-0011: `floorActivityFor` is the only composer of floor activity.** Six components draw
  figures; a second composition point is the finding that started this rule.
- **Voice leads, text is the fallback.** `shouldShowSpokenText` hides the balloon when TTS speaks;
  emails and Slop Chat™ messages are never voiced (`isSpokenLine`, not an inline check); captions
  stay because they are the accessibility path and the TTS-failure path. **Never delete captions or
  optimise bubbles to make the room feel less scripted** — that is § 6 of
  `docs/office-isometric-mode.md`, closed.
- **Proximity is one ladder, not two radii.** `NAME_CHIP_RANGE_TILES` (1) is _they talk to you_;
  `EARSHOT_RANGE_TILES` (3) is _you overhear two others_; an overheard exchange refuses to exist
  inside a tile of either speaker. Define any new rung as what the one inside it is not, and assert
  it over **every standable tile** — a layout change, not a logic change, is what breaks it.
- **A test that loops over a derived set needs a companion non-empty assertion**, and an
  `act`-block pair: `rerender(...)` and `advanceTimersByTimeAsync(...)` in one block advances the
  clock before the timer exists. Two slice-22 probes came back green while examining nothing.
- **Three office files are large and unregistered, and growing them is not this run's call.**
  Measured: `officeCast.js` 2790, `OfficeFloor.css` 1971, `OfficeLayer.jsx` 1791,
  `officeFloorPlan.js` 1065. None is on `docs/agents/ratchet.json`'s `monolithLoc` (nine files, not
  one of them the office) — the register gap the ledger records as `blocked-by-paths` for `improve`,
  which owns every budget on both shelves. New copy goes in a new module beside the bank, not into
  the bank; a slice that cannot avoid `OfficeLayer.jsx` takes the extraction instead, and if the
  extraction is bigger than `maxFiles`, the ledger gets the row.
- **A new `officeFloor*`-named suite is a wall, not a budget.** `scripts/test-affected.test.mjs`
  reverse-sweeps `apps/web/test/` against `/^officeFloor.*\.test\.(js|jsx)$/` and fails **`npm test`**
  on any match missing from `ISOMETRIC_FLOOR_BLAST_TESTS` — that guard exists because ten floor suites
  sat unselected until #473 found them. The script is `improve`'s and outside this playbook's paths,
  so: **extend an existing office suite**, which is nearly always the right shape here anyway. A
  genuinely new file is fine when it is not a floor-geometry suite — `test:affected`'s basename
  mirror selects a new content suite on its own once a module of the same basename exists — but a new
  `officeFloor*` file cannot go green without
  `improve`, and rule 3 deletes a red branch rather than landing it. Record the ask as
  `blocked-by-paths` naming the file, and keep
  [`docs/agents/isometric-floor-tests.md`](../agents/isometric-floor-tests.md) (33/33 since #529) in
  sync with whichever way it settles.

- **Answered already — do not re-derive these.** `docs/office-isometric-mode.md` § 8 keeps a list of
  questions the floor has settled with reasoning, and each one looks like an obvious improvement from
  a cold start: **one walker at a time** (a second needs collision rules that do not exist);
  **ambient movement is never narrated** (slice 11); **only a settled figure is clickable**, so
  "reachable" and "clickable" are one question, not two; **the camera is directed, not controlled**
  (slice 14); **no sixth command surface** (verb placement is frequency, not category); **a fifth
  usable prop needs a reason beyond "it is there"** — the water cooler, fridge and server rack are
  unreachable on purpose, and moving one is a furniture change wearing a copy change's clothes, which
  must be re-validated against § 6 rule 11. And one that will specifically tempt this rung:
  **topic hotspots read off the diagram were built and removed on trial** — they ate the talk card.
  If you are about to re-add something in that list, the finding you owe the ledger is what changed
  since it was taken out, not a better implementation of it.

## 5. What this automation owns, and what it borrows

- **Owned**: the office and its chrome — the floor, the desk, the voices, the parody OS frame, the
  cast and its banks, the three locale bundles, `/api/office/*`, the `officeScript.ts` contract, the
  office suites, and `docs/agents/domains/office.md` for findings.
- **Borrowed, on request**: every budget (`improve` only — `maxFiles` and `allowedPaths` are not
  yours to edit, and the guard refuses the diff anyway); the ratchet register;
  `scripts/test-affected-lib.mjs`; `DiagramCanvas.jsx` and anything diagram-side (that is
  `canvas-graph-edit`'s and the renderers'); baked audio; `package-lock.json`.
- **Not anyone's**: slot content, ever. ADR-0010 reserves a diagram document for the human's own
  pipeline, and a run unattended at 21:00 is precisely the thing that must not write one. The
  harness drives the office with a fixture, not a user's diagram.
- The diagram **slots** belong to the other three feature automations. This one's subject is the
  room the diagram sits in. If a slice looks like it needs a renderer, it needs a ledger row and a
  different rung's queue.

## 6. The experiment, and how it ends

The owner's condition for standing this up was a few weeks of nightly runs and a look at what the app
did. So the run log **is** the verdict, and it has a date:

- **2026-09-26** — three weeks, ~21 firings. Read the ledger's rows and answer, in one paragraph
  posted as a ledger row rather than an issue: how many PRs merged, what the visit trace's numbers
  moved to, whether a provoked line still arrives prewritten, and what this rung costs.
- **Stop rule**: if by the 14th firing there is no merged product PR to its name, or the visit trace
  has not moved on any axis, write `experiment-inconclusive` in the run log and **stop taking
  slices** — one a night on the harness and the ledger only, until the owner decides. A rung that
  keeps spending while proving nothing is the thing `digest`'s watchdog 1 exists to notice, and
  noticing it is cheaper than being surprised by it.
- Deleting or disabling the routine is the owner's, not a run's (`claude -p '/schedule'` cannot
  delete anything, and that is page bar #2 anyway).

## Verification

```bash
npm run routine:guard -- --preflight office-life     # BEFORE starting
npm run test:floor
npm run precommit
npm run check
npm run routine:guard -- --postflight office-life    # BEFORE pushing
```

Before applying `ready-for-agent` to anything you file, ask the guard whether any agent can reach
the file (`routine:guard -- --reachable <path>`) — the sweep test refuses a `scripts/` path owned by
nobody, and this playbook's globs are all verified against the live tree on purpose. Every issue body
opened here starts with the line `filed-by: office-life`, takes `maxIssues: 1` seriously, and labels
a feature-shaped finding `enhancement` — `resolve` refuses design questions on sight, and
`ready-for-agent` on one is a label no scheduler will ever honour.

A visual or behavioural claim about the floor is proven by **rendering it** and putting the capture
in the PR body, the same way `metaphor3d` must: the standing viewports, what was measured, before and
after. A claim that the office feels more alive with no trace and no test behind it is exactly what
`review`'s Spec axis catches the following night, and it will.
