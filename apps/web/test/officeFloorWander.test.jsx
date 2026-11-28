// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OfficeFloor from '../src/components/OfficeFloor.jsx';
import FloorWanderer from '../src/components/officeFloor/FloorWanderer.jsx';
import { useFloorWander } from '../src/components/officeFloor/useFloorWander.js';
import { OFFICE_CHROME_COPY, officeChromeCopy } from '../src/utils/officeCast.js';
import { deepMergeLocale } from '../src/i18n/deepMergeLocale.js';
import { OFFICE_FLOOR_TEST_MIDDAY, renderFloor } from './helpers/officeFloorTestUtils.jsx';
import {
  _resetWanderHabitsForTests,
  unfinishedErrandFrom,
  wanderHabitFor,
  wanderNewsFrom,
  wanderTripWeight,
  wanderTripsFor,
  wanderingSeatIds
} from '../src/utils/officeFloorWander.js';
import { useFloorInterruptMemory } from '../src/components/officeFloor/useFloorInterruptMemory.js';
import { deskDoingFor } from '../src/utils/officeFloorActivity.js';
import { approachTileFor, propTileFor, usablePropKinds } from '../src/utils/officeFloorMovement.js';
import { propHandsFor, propUseFor } from '../src/utils/officeFloorProps.js';
import {
  OFFICE_PROP_NEWS_WINDOW_MS,
  OFFICE_UNFINISHED_ERRAND_WINDOW_MS
} from '../src/utils/officeCadence.js';
import {
  _resetOfficeLogForTests,
  getOfficeLogDigest,
  recordOfficeLogEntry
} from '../src/state/officeLogStore.js';
import { interruptSpeech } from '../src/utils/officeFloorInterrupt.js';
import {
  FLOOR_SEATS,
  boxesOverlap,
  figureBox,
  headBox,
  isStandableTile,
  projectIso,
  seatFor
} from '../src/utils/officeFloorPlan.js';
import { _resetOfficeViewModeForTests } from '../src/state/officeViewModeStore.js';
import {
  _resetOfficeWorkingMemoryForTests,
  getWorkingMemoryWith,
  hasWorkingMemoryFact,
  rememberWorkingMemoryBeat,
  workingMemoryPromptLines
} from '../src/state/officeWorkingMemoryStore.js';

/**
 * Ambient floor life (slice 11).
 *
 * Without a WAAPI engine `useWalkAnimation` settles immediately, so a trip's
 * legs land in the tick they start — which makes the whole state machine
 * assertable with nothing but fake timers.
 */

const LEADERSHIP = ['belson', 'cfo', 'ciso', 'barker'];

/** The floor's copy bundle, for the two tests that render an actor directly. */
const FLOOR_COPY = () => officeChromeCopy().floor;

/** Deterministic picks: index 0 everywhere, and the low end of every delay. */
function stubRandom(value = 0) {
  vi.spyOn(Math, 'random').mockReturnValue(value);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  _resetOfficeViewModeForTests();
  /*
   * Slice 18's memory outlives the trip on purpose, so it also outlives the
   * test — and every case in this file that mounts the floor can now write to
   * it. Clearing both halves: the module rows, and the day-stamped copy on disk
   * that a fresh read would hydrate from.
   */
  _resetOfficeWorkingMemoryForTests();
  _resetWanderHabitsForTests();
  /*
   * The news thumb reads the office log, so the cases below write to it — and
   * `localStorage.clear()` alone does not undo that: the store keeps the day's
   * entries in a module array and only hydrates from disk on first read. Both
   * halves again, for the working-memory reason one comment up.
   */
  _resetOfficeLogForTests();
  window.localStorage.clear();
});

describe('who wanders is an answer the room gives', () => {
  it('seals leadership in as well as out', () => {
    /*
     * § 6 rule 17's pay-off, running backwards. Nobody wrote down that
     * executives do not fetch their own coffee: there is no route out of the
     * fishbowl that does not cross glass, so `wanderTripsFor` finds nowhere for
     * them to go. If a layout change ever opens the glass, this fails — which
     * is the same regression the peek-mark roster is pinned against.
     */
    for (const id of LEADERSHIP) {
      expect(wanderTripsFor(id), `${id} escaped the fishbowl`).toEqual([]);
    }
    expect(wanderingSeatIds()).not.toContain('belson');
  });

  it('leaves out anybody with no desk to leave, and you', () => {
    // Gary lives at the fridge; he is already where he wants to be.
    expect(wanderTripsFor('facilities')).toEqual([]);
    expect(wanderTripsFor('you')).toEqual([]);
  });

  it('pins the roster, so a layout change cannot quietly grow it', () => {
    expect(wanderingSeatIds()).toEqual([
      'gilfoyle',
      'dinesh',
      'erlich',
      'jared',
      'richard',
      'russ',
      'helpdesk',
      'scrumMaster',
      'intern',
      'greybeard',
      'hr'
    ]);
  });

  it('sends people to prop marks rather than to new geometry', () => {
    const roster = wanderingSeatIds();
    expect(roster.length).toBeGreaterThan(0);
    let tripCount = 0;
    for (const id of roster) {
      for (const trip of wanderTripsFor(id)) {
        tripCount += 1;
        // The same tile you stand on to use the thing — one definition of
        // "somebody could stand here and be seen", not a second one.
        expect(trip.mark).toEqual(propTileFor(trip.kind));
        expect(isStandableTile(trip.mark, { excludeSeatId: id })).toBe(true);
      }
    }
    expect(tripCount).toBeGreaterThan(0);
  });

  it('clears your head too, which standability does not check', () => {
    /*
     * `isStandableTile` skips `you` in its face test, on the reasonable
     * assumption that you are the one doing the walking — every mark family
     * before this one was a tile *you* stand on, and you are not at your desk
     * while you stand on it. A wanderer inherits that assumption and breaks it:
     * they stand there while you are still sitting down. The three marks happen
     * to be clear today; this is what notices if a layout change makes one of
     * them park a colleague's shoulders across your face.
     */
    const standing = { seated: false };
    const marks = new Map();
    for (const id of wanderingSeatIds()) {
      for (const trip of wanderTripsFor(id)) marks.set(trip.kind, trip.mark);
    }
    expect(marks.size).toBeGreaterThan(0);

    for (const [kind, mark] of marks) {
      for (const seat of FLOOR_SEATS) {
        const theirs = { x: seat.x, y: seat.y };
        expect(
          boxesOverlap(figureBox(mark, standing), headBox(theirs)),
          `a wanderer at the ${kind} covers ${seat.id}'s head`
        ).toBe(false);
        expect(
          boxesOverlap(figureBox(theirs), headBox(mark, standing)),
          `${seat.id} hides a wanderer at the ${kind}`
        ).toBe(false);
      }
    }
  });
});

describe('the trip machine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    stubRandom();
  });

  /**
   * A bare harness renders no figure, so nothing calls `handleArrive` — the
   * walk is what advances a trip, and the hook only owns departing and
   * yielding. That split is worth seeing: `arrive()` below stands in for the
   * animation, and the whole-floor suite further down does it for real.
   */
  function harness(props = {}) {
    const seen = { wanderer: null, handleArrive: () => {} };
    function Probe(inner) {
      Object.assign(seen, useFloorWander(inner));
      return null;
    }
    const view = render(<Probe {...props} />);
    return { seen, view, Probe, arrive: () => act(() => seen.handleArrive()) };
  }

  it('sends somebody out, lets them dwell, and brings them back', () => {
    const { seen, arrive } = harness();
    expect(seen.wanderer).toBeNull();

    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.seatId).toBe('gilfoyle');
    expect(seen.wanderer?.phase).toBe('out');

    arrive();
    expect(seen.wanderer?.phase).toBe('dwell');

    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.phase).toBe('home');
    // A second leg, so the walk restarts rather than the figure teleporting.
    expect(seen.wanderer?.leg).toBe(2);

    arrive();
    expect(seen.wanderer).toBeNull();
  });

  it('comes back holding what the prop handed over', () => {
    /*
     * § 8's "a held item is drawn, never carried", closed. The trip is the only
     * thing that remembers it, and it remembers it exactly once: empty-handed on
     * the way out, carrying on the way back, forgotten when they sit down.
     */
    const { seen, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.kind).toBe('coffeeMachine');
    expect(seen.wanderer?.carrying).toBeNull();

    arrive();
    // Still at the machine — they are using it, not walking away with it yet.
    expect(seen.wanderer?.phase).toBe('dwell');
    expect(seen.wanderer?.carrying).toBeNull();

    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.phase).toBe('home');
    expect(seen.wanderer?.carrying).toBe('coffee');

    // The errand ends with the trip; nothing outlives it.
    arrive();
    expect(seen.wanderer).toBeNull();
  });

  it('comes back empty-handed when you turn them round before they arrive', () => {
    /*
     * The honest half of the rule. `goHome` has two callers and only one of them
     * means "they used the thing" — claiming their tile mid-stride sends them
     * back from wherever they got to, which was not the coffee machine.
     */
    const { seen, view, Probe } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    const mark = seen.wanderer.to;
    expect(seen.wanderer.phase).toBe('out');

    act(() => view.rerender(<Probe avoidTile={mark} />));
    expect(seen.wanderer.phase).toBe('home');
    expect(seen.wanderer.carrying).toBeNull();
  });

  it('has something to say about it, but only because you are the reason', () => {
    /*
     * Slice 18's whole trigger. `goHome` has two callers and the hook now knows
     * which one rang: an errand that simply ended has nothing to say, and one
     * you walked into does. That distinction is what keeps this on the reactive
     * side of `office-parody.md` § 11 rather than making every ambient trip
     * talkative — nothing here can fire while you are sitting still.
     */
    const { seen, view, Probe } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    const mark = seen.wanderer.to;
    expect(seen.wanderer.interrupted).toBeNull();

    act(() => view.rerender(<Probe avoidTile={mark} />));
    expect(seen.wanderer.interrupted?.reaction).toBe('gaveUp');
  });

  it('stays quiet when the errand just ended on its own', () => {
    const { seen, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    arrive();

    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.phase).toBe('home');
    // They got the coffee and are walking back with it, exactly as in slice 11.
    // Nobody caused that, so nobody is owed a word about it.
    expect(seen.wanderer?.carrying).toBe('coffee');
    expect(seen.wanderer?.interrupted).toBeNull();
  });

  it('says the polite line when they had already used the thing', () => {
    /*
     * The pair, asserted together because they are one fact. `phase === 'dwell'`
     * is what fills the hand *and* what picks the reaction, so somebody
     * apologising for a coffee they are visibly holding is unreachable by
     * construction rather than by review.
     */
    const { seen, view, Probe, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    const mark = seen.wanderer.to;
    arrive();
    expect(seen.wanderer.phase).toBe('dwell');

    act(() => view.rerender(<Probe avoidTile={mark} />));
    expect(seen.wanderer.interrupted?.reaction).toBe('gotIt');
    expect(seen.wanderer.carrying).toBe(propHandsFor(seen.wanderer.kind));
  });

  it('takes the hand from the prop table rather than deciding for itself', () => {
    /*
     * Ties the trip to `FLOOR_PROP_USES` without asserting a literal, so the day
     * somebody gives the whiteboard something to hand over — or takes the
     * printer's away — this test follows rather than fails. Not every errand is
     * a fetch, and which ones are is the table's call, not the hook's.
     */
    const { seen, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    const { kind } = seen.wanderer;

    arrive();
    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.phase).toBe('home');
    expect(seen.wanderer?.carrying).toBe(propHandsFor(kind));
  });

  it('never picks somebody a real moment already has', () => {
    const busy = wanderingSeatIds();
    const { seen } = harness({ busyIds: busy });

    act(() => vi.advanceTimersByTime(30_000));
    expect(seen.wanderer).toBeNull();
  });

  it('clears whoever a scene claims mid-trip, rather than walking them back', () => {
    const { seen, view, Probe } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.seatId).toBe('gilfoyle');

    // A coffee scene starts and wants Refine: two of him is what § 6 rule 5
    // exists to prevent, and the scene is already drawing one.
    act(() => view.rerender(<Probe busyIds={['gilfoyle']} />));
    expect(seen.wanderer).toBeNull();
  });

  it('gives up the square when you head for it, mid-walk or standing', () => {
    const { seen, view, Probe, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    const mark = seen.wanderer.to;

    // Still walking to it — you can claim a tile before they get there, which
    // is what makes the turn-round-in-place handling reachable (§ 6 rule 19).
    expect(seen.wanderer.phase).toBe('out');
    act(() => view.rerender(<Probe avoidTile={mark} />));
    expect(seen.wanderer.phase).toBe('home');
    expect(seen.wanderer.to).toEqual({ x: seatFor('gilfoyle').x, y: seatFor('gilfoyle').y });

    // Walked home rather than cleared: nothing else is drawing them, so they
    // have to actually leave rather than vanish.
    arrive();
    /*
     * Slice 18: an errand *you* ended pauses at the desk before it clears, so
     * the line it is carrying is readable however short the walk back was. An
     * ordinary trip still clears on arrival — see below.
     */
    expect(seen.wanderer?.lingering).toBe(true);
    act(() => vi.advanceTimersByTime(1_800));
    expect(seen.wanderer).toBeNull();
  });

  it('pauses only for a trip that has something to say', () => {
    /*
     * The pause is the delivery, not a new resting state: slice 11's machine is
     * untouched for every errand nobody walked into, which is nearly all of
     * them. A wanderer who lingered after an ordinary trip would just be
     * somebody standing at their own desk for no reason.
     */
    const { seen, arrive } = harness();
    act(() => vi.advanceTimersByTime(9_000));
    arrive();
    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.phase).toBe('home');
    expect(seen.wanderer?.interrupted).toBeNull();

    arrive();
    expect(seen.wanderer).toBeNull();
  });

  it('does not send anybody to the tile you are already on', () => {
    const { seen } = harness({ avoidTile: propTileFor('coffeeMachine') });

    act(() => vi.advanceTimersByTime(9_000));
    expect(seen.wanderer?.to).not.toEqual(propTileFor('coffeeMachine'));
  });

  it('stays put entirely under reduced motion', () => {
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener() {},
      removeEventListener() {}
    }));
    const { seen } = harness();

    // A walk with no engine is a teleport, and somebody blinking between their
    // desk and the kitchen is not calmer than somebody walking there.
    act(() => vi.advanceTimersByTime(60_000));
    expect(seen.wanderer).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('the floor with somebody up and about', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(OFFICE_FLOOR_TEST_MIDDAY);
    stubRandom();
  });

  it('empties their desk while they are out and fills it again after', () => {
    const view = renderFloor({}, { pinDeterminism: false });
    const seat = () => view.container.querySelector('[data-seat="gilfoyle"]');

    expect(seat()?.dataset.vacant).toBeUndefined();

    act(() => vi.advanceTimersByTime(9_000));
    expect(screen.getByTestId('office-floor-wanderer').dataset.wanderer).toBe('gilfoyle');
    // § 6 rule 5: the furniture stays, the person doesn't.
    expect(seat()).toBeTruthy();
    expect(seat()?.dataset.vacant).toBe('true');

    act(() => vi.advanceTimersByTime(9_000));
    expect(screen.queryByTestId('office-floor-wanderer')).toBeNull();
    expect(seat()?.dataset.vacant).toBeUndefined();
  });

  it('says nothing about it', () => {
    renderFloor({}, { pinDeterminism: false });
    const region = screen.getByTestId('office-floor-narration');
    const before = region.textContent;

    act(() => vi.advanceTimersByTime(9_000));

    /*
     * Ambient traffic is the one class of event on this floor with nothing to
     * say. A live region that reads out every trip to the printer is a live
     * region people turn off, and then it is not there for the walk-by that
     * mattered.
     */
    expect(screen.getByTestId('office-floor-wanderer')).toBeTruthy();
    expect(region.textContent).toBe(before);
  });

  it('walks them from their own desk', () => {
    const view = renderFloor({}, { pinDeterminism: false });
    act(() => vi.advanceTimersByTime(9_000));

    const desk = seatFor('gilfoyle');
    const trip = wanderTripsFor('gilfoyle')[0];
    expect(view.container.querySelector('[data-wanderer="gilfoyle"]')).toBeTruthy();
    // Started at the desk they vacated, ended at a real prop mark.
    expect(trip.mark).toEqual(propTileFor(trip.kind));
    expect(desk.desk).toBe(true);
  });
});

/**
 * A uniform stream that does not inherit whatever the rest of the suite left
 * on `Math.random`, but is still a distribution rather than one pinned roll.
 * Slice 23's lesson stands: no arm here consumes a different *number* of
 * randoms — only the list rolled against changes.
 *
 * Seeded from a caller-supplied number so two arms of the same experiment can
 * be handed the *same* stream when the thing under test is the weighting, and
 * different ones when it is the hour.
 */
function seededRandomFrom(seed) {
  let state = seed * 2_654_435_761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * Where one named colleague ends up over `runs` fresh mounts of the hook at a
 * fixed hour, as a list of prop kinds.
 *
 * Everybody else is marked busy, so the roll that picks a *person* is settled
 * and every arm is about the *destination*. Shared by the three distribution
 * describes below — the hour's thumb on the scale, the colleague's own, and
 * yours — because they are the same experiment with a different variable held
 * still.
 *
 * `prepare` runs after the clock is set and before the hook mounts, for the one
 * arm whose variable is a *store* rather than a constant: the news thumb reads
 * the office log, and a log entry is only fresh relative to the instant the run
 * is pinned to. It consumes no randoms, so the seeded stream is identical in
 * every arm with or without it.
 */
function tripsFor({ seatId, hour, seed = hour, runs = 200, prepare = null }) {
  const busyIds = wanderingSeatIds().filter((id) => id !== seatId);
  const randomSpy = vi.spyOn(Math, 'random').mockImplementation(seededRandomFrom(seed));
  const kinds = [];
  try {
    for (let run = 0; run < runs; run += 1) {
      vi.setSystemTime(new Date(2026, 7, 10, hour, 15, 0, 0));
      prepare?.();
      const box = { wanderer: null };
      function Probe() {
        Object.assign(box, useFloorWander({ busyIds }));
        return null;
      }
      const view = render(<Probe />);
      act(() => vi.advanceTimersByTime(9_000));
      view.unmount();
      if (box.wanderer?.kind) kinds.push(box.wanderer.kind);
    }
  } finally {
    randomSpy.mockRestore();
  }
  return kinds;
}

/** What share of a run of trips ended at one prop. */
function shareOf(kinds, kind) {
  return kinds.filter((k) => k === kind).length / kinds.length;
}

/**
 * The afternoon slump (slice 24) — the hour with its thumb on the scale.
 *
 * Driven through the hook with a *real* random rather than a pinned one,
 * because a bias is a distribution: one trip proves nothing either way, and a
 * fixed roll would only prove which entry index the weighting happens to land
 * on. The two arms are the same code at two different clock readings.
 */
describe('where the room drifts at three in the afternoon', () => {
  /**
   * Somebody whose errands include the kitchen *and* somewhere else — and who
   * has no habit of their own, or this describe would be measuring two thumbs
   * at once and calling the sum "the hour".
   */
  const CHOOSY = wanderingSeatIds().find((id) => {
    const kinds = wanderTripsFor(id).map((t) => t.kind);
    return kinds.includes('coffeeMachine') && kinds.length > 1 && wanderHabitFor(id) === null;
  });

  function tripsAt(hour, runs = 200) {
    return tripsFor({ seatId: CHOOSY, hour, runs });
  }

  /** Everybody except the one person we want picked, so the arm is about the destination. */
  const BUSY_EXCEPT_CHOOSY = wanderingSeatIds().filter((id) => id !== CHOOSY);

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  it('has somebody with a real choice to make, or the rest of this is vacuous', () => {
    expect(CHOOSY, 'nobody has the kitchen plus another errand').toBeTruthy();
    expect(wanderTripsFor(CHOOSY).map((t) => t.kind)).toContain('coffeeMachine');
  });

  it('sends more of them to the kitchen in the slump than at eleven', () => {
    const morning = tripsAt(11);
    const slump = tripsAt(15);
    expect(morning.length, 'no trips started at all').toBeGreaterThan(50);
    expect(slump.length).toBeGreaterThan(50);

    const share = (kinds) => shareOf(kinds, 'coffeeMachine');
    // A bias, not a schedule: the morning still sends people for coffee and the
    // afternoon still sends them elsewhere. Only the proportion moves.
    expect(share(slump)).toBeGreaterThan(share(morning));
    expect(share(slump)).toBeLessThan(1);
    expect(share(morning)).toBeGreaterThan(0);
  });

  /**
   * The property that keeps this change invisible to every other floor suite.
   *
   * Slice 23 learned that an unpinned suite shares one `Math.random` stream
   * across a file, so a change that consumes a *different number* of randoms
   * re-seeds who is wandering everywhere else — a red assertion in a test about
   * something else entirely. Weighting by repeating list entries and rolling
   * once keeps the count identical in both arms.
   */
  it('costs the same number of randoms biased or not', () => {
    const rolls = (hour) => {
      const spy = vi.spyOn(Math, 'random');
      vi.setSystemTime(new Date(2026, 7, 10, hour, 15, 0, 0));
      function Probe() {
        useFloorWander({ busyIds: BUSY_EXCEPT_CHOOSY });
        return null;
      }
      const view = render(<Probe />);
      act(() => vi.advanceTimersByTime(9_000));
      const count = spy.mock.calls.length;
      view.unmount();
      spy.mockRestore();
      return count;
    };

    const unbiased = rolls(11);
    expect(unbiased, 'no randoms consumed — the trip never started').toBeGreaterThan(0);
    expect(rolls(15)).toBe(unbiased);
  });
});

/**
 * A habit per colleague (queue 5) — the second thumb on the same pick, and the
 * first one that is about a person rather than a clock.
 *
 * Two halves, deliberately: the derivation is a pure sweep of the whole roster
 * (no browser, no clock), and the *effect* is a distribution through the hook,
 * for the reason the slump describe above gives — one trip proves nothing.
 */
describe('a habit per colleague', () => {
  /** Somebody the printer belongs to, and somebody it does not. */
  const HABITUAL = wanderingSeatIds().find((id) => wanderHabitFor(id)?.kind === 'printer');
  const CREATURE_OF_NO_HABIT = wanderingSeatIds().find(
    (id) => wanderHabitFor(id) === null && wanderTripsFor(id).some((t) => t.kind === 'printer')
  );

  describe('is read off the room rather than written down', () => {
    it('gives nobody an errand they cannot walk to', () => {
      const withHabits = wanderingSeatIds().filter((id) => wanderHabitFor(id) !== null);
      // The companion non-empty assertion: a sweep over a derived set that
      // came back empty would pass every claim below while examining nothing.
      expect(withHabits.length, 'nobody on the roster has a habit at all').toBeGreaterThan(0);
      for (const id of withHabits) {
        const { kind } = wanderHabitFor(id);
        expect(
          wanderTripsFor(id).map((t) => t.kind),
          `${id} cannot reach ${kind}`
        ).toContain(kind);
      }
    });

    it('only ever favours a prop that hands something over', () => {
      const kinds = wanderingSeatIds()
        .map((id) => wanderHabitFor(id)?.kind)
        .filter(Boolean);
      expect(kinds.length).toBeGreaterThan(0);
      for (const kind of kinds) expect(propHandsFor(kind)).not.toBeNull();
      /*
       * The whiteboard belongs to nobody, and that is the derivation being
       * honest rather than a gap: you cannot carry a whiteboard away, so
       * `FLOOR_PROP_USES` hands nothing over, so nothing refills from it.
       */
      expect(kinds).not.toContain('whiteboard');
    });

    it('matches the hand they are already holding', () => {
      /*
       * The whole rule in one assertion, over every seat rather than a sample:
       * a habit is the prop that refills `deskDoingFor(id).hold` — `papers`
       * from the printer, and a desk `mug` from the machine that hands out
       * `coffee` (the props table documents those two as one object at two
       * stages). Empty hands, or a `phone` no prop dispenses, means no habit.
       */
      const refill = { papers: 'papers', mug: 'coffee' };
      let matched = 0;
      for (const id of wanderingSeatIds()) {
        const { hold } = deskDoingFor(id);
        const habit = wanderHabitFor(id);
        if (!refill[hold]) {
          expect(habit, `${id} holds ${hold} and should have no habit`).toBeNull();
          continue;
        }
        expect(propHandsFor(habit.kind)).toBe(refill[hold]);
        matched += 1;
      }
      expect(matched, 'nobody on the roster holds anything a prop refills').toBeGreaterThan(0);
    });

    it('is a fact about the person, so the hour cannot hand it to everybody', () => {
      /*
       * `deskDoingFor`, never `baseDoingFor`: `PHASE_ART` puts a mug in every
       * hand through `earlyMorning` and papers in every hand through
       * `windDown`, so a habit read off the *phased* art would give the whole
       * roster the same errand twice a day — the clock wearing a fourth face,
       * which is exactly what the cadence's two-dials rule forbids.
       */
      const at = (hour) => {
        vi.setSystemTime(new Date(2026, 7, 10, hour, 15, 0, 0));
        _resetWanderHabitsForTests();
        return wanderingSeatIds().map((id) => wanderHabitFor(id)?.kind ?? null);
      };
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const morning = at(8);
        expect(morning.filter(Boolean).length).toBeGreaterThan(0);
        expect(at(12)).toEqual(morning);
        expect(at(18)).toEqual(morning);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('shows up in where they actually go', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    it('has two colleagues who differ only in their habit, or the rest is vacuous', () => {
      expect(HABITUAL, 'nobody has the printer as a habit').toBeTruthy();
      expect(CREATURE_OF_NO_HABIT, 'everybody who can reach the printer has a habit').toBeTruthy();
      expect(
        wanderTripsFor(HABITUAL)
          .map((t) => t.kind)
          .sort()
      ).toEqual(
        wanderTripsFor(CREATURE_OF_NO_HABIT)
          .map((t) => t.kind)
          .sort()
      );
    });

    it('sends the printer’s owner there more often than the colleague beside them', () => {
      // One stream, one hour, one set of available errands — the only thing
      // that differs between the arms is whose habit is being consulted.
      const theirs = tripsFor({ seatId: HABITUAL, hour: 11, seed: 11 });
      const anybody = tripsFor({ seatId: CREATURE_OF_NO_HABIT, hour: 11, seed: 11 });
      expect(theirs.length, 'no trips started at all').toBeGreaterThan(50);
      expect(anybody.length).toBeGreaterThan(50);

      expect(shareOf(theirs, 'printer')).toBeGreaterThan(shareOf(anybody, 'printer'));
      // A bias, not a rota: they still go elsewhere, and the colleague with no
      // habit still uses the printer sometimes.
      expect(shareOf(theirs, 'printer')).toBeLessThan(1);
      expect(shareOf(anybody, 'printer')).toBeGreaterThan(0);
    });

    it('keeps the printer somebody’s through the afternoon slump', () => {
      /*
       * The playbook's own phrasing for this slice — "the printer belongs to
       * somebody at 14:00". `wanderTripWeight` takes the larger of the two
       * multipliers rather than their product, so the hour that drags the rest
       * of the room to the kitchen cannot outrank a habit; the colleague with
       * no habit is dragged, and the printer's owner is not.
       */
      const theirs = tripsFor({ seatId: HABITUAL, hour: 15, seed: 15 });
      const anybody = tripsFor({ seatId: CREATURE_OF_NO_HABIT, hour: 15, seed: 15 });
      expect(theirs.length).toBeGreaterThan(50);

      expect(shareOf(theirs, 'printer')).toBeGreaterThan(shareOf(anybody, 'printer'));
      expect(shareOf(theirs, 'printer')).toBeGreaterThan(shareOf(anybody, 'coffeeMachine') / 2);
      // And the slump is still a slump for them: the kitchen outruns the one
      // prop nobody's habit favours.
      expect(shareOf(theirs, 'coffeeMachine')).toBeGreaterThan(shareOf(theirs, 'whiteboard'));
    });

    it('costs the same number of randoms with a habit or without', () => {
      /*
       * Slice 23's rule, re-pinned for the second dial: the weighted list is
       * longer for somebody with a habit and the roll count is not, so a suite
       * that mounts the floor without pinning the PRNG sees no difference.
       */
      const rolls = (seatId) => {
        const busyIds = wanderingSeatIds().filter((id) => id !== seatId);
        const spy = vi.spyOn(Math, 'random');
        vi.setSystemTime(new Date(2026, 7, 10, 11, 15, 0, 0));
        function Probe() {
          useFloorWander({ busyIds });
          return null;
        }
        const view = render(<Probe />);
        act(() => vi.advanceTimersByTime(9_000));
        const count = spy.mock.calls.length;
        view.unmount();
        spy.mockRestore();
        return count;
      };

      const plain = rolls(CREATURE_OF_NO_HABIT);
      expect(plain, 'no randoms consumed — the trip never started').toBeGreaterThan(0);
      expect(rolls(HABITUAL)).toBe(plain);
    });
  });
});

/**
 * Reaching them while they are up (slice 12).
 *
 * Without a WAAPI engine a walk settles in the tick it starts, so `handleArrive`
 * has already fired by the time the timers are flushed — which is why a single
 * `advanceTimersByTime` lands a wanderer in `dwell` rather than in `out`.
 */
/**
 * The prop you just used (the news thumb) — the third claimant on the same
 * pick, and the first ambient destination on this floor that is decided by
 * something *you* did rather than by a clock or a trait row.
 *
 * Two halves for the reason the habit describe above gives: the derivation is a
 * pure read of a log the room already keeps (no browser, no hook), and the
 * *effect* is a distribution through the hook, because one trip proves nothing.
 */
describe('the prop you were last at', () => {
  /**
   * The props that can ever be news, derived rather than listed.
   *
   * `useFloorPropUse` records a `prop` log entry for a prop with **no verb**
   * only — the coffee machine's break logs `coffee` through the event funnel,
   * and logging here too would say one thing twice. So the pullable set is the
   * usable props minus the ones that do something, which is the same derivation
   * `officeFloorPropsTable.test.js` sweeps for the log sentences.
   */
  const NEWSWORTHY = usablePropKinds().filter((kind) => !propUseFor(kind)?.verb);

  /** A fixed instant to hang the window arithmetic off, so no case reads a real clock. */
  const NOW = 1_700_000_000_000;

  const logOf = (kind, ageMs = 0) => [{ at: NOW - ageMs, kind: 'prop', detail: kind }];

  describe('is read off the log the room already keeps', () => {
    it('has a prop that can be news at all, or the rest of this is vacuous', () => {
      // The companion non-empty assertion: a sweep over a derived set that came
      // back empty would pass every claim below while examining nothing.
      expect(NEWSWORTHY.length).toBeGreaterThan(0);
      expect(NEWSWORTHY).not.toContain('coffeeMachine');
    });

    it('turns every one of them into somewhere to be sent', () => {
      for (const kind of NEWSWORTHY) {
        expect(wanderNewsFrom(logOf(kind), NOW), kind).toEqual({ kind, weight: 3 });
      }
    });

    it('stops being news after the window, so a morning errand does not pull all day', () => {
      /*
       * The boundary either side, not a comfortable middle. The office log is
       * day-scoped and persisted, so without this the printer you used before
       * lunch would still be pulling traffic at four — a standing bias wearing
       * a reaction's clothes.
       */
      const kind = NEWSWORTHY[0];
      expect(wanderNewsFrom(logOf(kind, OFFICE_PROP_NEWS_WINDOW_MS - 1), NOW)).toEqual({
        kind,
        weight: 3
      });
      expect(wanderNewsFrom(logOf(kind, OFFICE_PROP_NEWS_WINDOW_MS), NOW)).toBeNull();
    });

    it('is the last prop you used, not the first', () => {
      const [first, last] = [NEWSWORTHY[0], NEWSWORTHY[NEWSWORTHY.length - 1]];
      expect(last, 'only one newsworthy prop — this case needs two').not.toBe(first);
      const log = [
        { at: NOW - 30_000, kind: 'prop', detail: first },
        { at: NOW - 5_000, kind: 'prop', detail: last }
      ];
      expect(wanderNewsFrom(log, NOW)?.kind).toBe(last);
    });

    it('goes quiet for a stale newest entry rather than reaching past it', () => {
      /*
       * The pair of the case above, and the reason the scan stops at the first
       * `prop` entry it finds: "the last thing you did" needs no tie-break, and
       * an older errand is not what the room would be interested in.
       */
      const log = [
        { at: NOW - 5_000, kind: 'prop', detail: NEWSWORTHY[0] },
        { at: NOW - OFFICE_PROP_NEWS_WINDOW_MS, kind: 'prop', detail: NEWSWORTHY[0] }
      ];
      expect(wanderNewsFrom(log, NOW)).toBeNull();
    });

    it('refuses anything that is not somewhere a person can be sent', () => {
      expect(wanderNewsFrom([], NOW)).toBeNull();
      expect(wanderNewsFrom([{ at: NOW, kind: 'chat', colleagueId: 'gilfoyle' }], NOW)).toBeNull();
      // A kind the room can no longer give anybody a mark for — the same check
      // `wanderHabitFor` makes against `wanderTripsFor`, from the other side.
      expect(wanderNewsFrom([{ at: NOW, kind: 'prop', detail: 'teleporter' }], NOW)).toBeNull();
    });

    it('weighs exactly what the hour and the habit weigh, so no thumb can dominate', () => {
      /*
       * `wanderTripWeight` is a `Math.max`, so a bigger number here would not
       * be a stronger pull — it would be a strictly dominant one, erasing
       * every colleague's own habit the moment you touched a prop. Equal
       * weights make the three claimants peers: the news pulls the half of the
       * roster with no habit and merely ties for the rest.
       */
      const habitual = wanderingSeatIds().find((id) => wanderHabitFor(id) !== null);
      expect(habitual, 'nobody has a habit — this case needs one').toBeTruthy();
      const habit = wanderHabitFor(habitual);
      const news = wanderNewsFrom(logOf(NEWSWORTHY[0]), NOW);
      expect(news.weight).toBe(habit.weight);
      // Their own habit survives somebody else's news being on the board.
      expect(wanderTripWeight(habitual, habit.kind, null, news)).toBe(habit.weight);
    });
  });

  describe('shows up in where the room actually goes', () => {
    /**
     * Somebody whose errands include a newsworthy prop *and* somewhere else,
     * and who has no habit of their own — or this would be measuring two thumbs
     * at once and calling the sum "the news".
     */
    const PULLABLE = NEWSWORTHY[0];
    const CHOOSY = wanderingSeatIds().find((id) => {
      const kinds = wanderTripsFor(id).map((t) => t.kind);
      return kinds.includes(PULLABLE) && kinds.length > 1 && wanderHabitFor(id) === null;
    });

    /** Eleven in the morning: outside the slump, so the hour's thumb is off the scale. */
    const QUIET_HOUR = 11;

    function tripsAfter({ used = null, runs = 200 }) {
      return tripsFor({
        seatId: CHOOSY,
        hour: QUIET_HOUR,
        runs,
        prepare: used
          ? () => {
              _resetOfficeLogForTests();
              recordOfficeLogEntry('prop', { detail: used, now: Date.now() });
            }
          : () => _resetOfficeLogForTests()
      });
    }

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    it('has somebody with a real choice to make, or the rest of this is vacuous', () => {
      expect(CHOOSY, `nobody has ${PULLABLE} plus another errand and no habit`).toBeTruthy();
      expect(wanderTripsFor(CHOOSY).map((t) => t.kind)).toContain(PULLABLE);
    });

    it('sends more of them there after you have used it than before', () => {
      const cold = tripsAfter({});
      const afterYou = tripsAfter({ used: PULLABLE });
      expect(cold.length, 'no trips started at all').toBeGreaterThan(50);
      expect(afterYou.length).toBeGreaterThan(50);

      const share = (kinds) => shareOf(kinds, PULLABLE);
      // A bias, not a schedule: the room still goes elsewhere afterwards and it
      // went there sometimes before. Only the proportion moves.
      expect(share(afterYou)).toBeGreaterThan(share(cold));
      expect(share(afterYou)).toBeLessThan(1);
      expect(share(cold)).toBeGreaterThan(0);
    });

    it('forgets about it again once the window has passed', () => {
      /*
       * The window measured through the hook rather than against the pure
       * function, because the thing that could break is the sampling: a log read
       * hoisted out of the fire-time path would keep the first run's answer for
       * the whole visit and this arm would match the fresh one.
       */
      const share = (kinds) => shareOf(kinds, PULLABLE);
      const stale = tripsFor({
        seatId: CHOOSY,
        hour: QUIET_HOUR,
        runs: 200,
        prepare: () => {
          _resetOfficeLogForTests();
          recordOfficeLogEntry('prop', {
            detail: PULLABLE,
            now: Date.now() - OFFICE_PROP_NEWS_WINDOW_MS
          });
        }
      });
      expect(share(stale)).toBe(share(tripsAfter({})));
    });

    /**
     * The property that keeps this change invisible to every other floor suite
     * — the same one the slump and the habit describes pin, for the same slice
     * 23 reason: an unpinned suite shares one `Math.random` stream across the
     * file, so consuming a different *number* of randoms re-seeds who is
     * wandering everywhere else and reddens an assertion about something else.
     */
    it('costs the same number of randoms with news or without', () => {
      const busyExceptChoosy = wanderingSeatIds().filter((id) => id !== CHOOSY);
      const rolls = (used) => {
        _resetOfficeLogForTests();
        const spy = vi.spyOn(Math, 'random');
        vi.setSystemTime(new Date(2026, 7, 10, QUIET_HOUR, 15, 0, 0));
        if (used) recordOfficeLogEntry('prop', { detail: used, now: Date.now() });
        function Probe() {
          useFloorWander({ busyIds: busyExceptChoosy });
          return null;
        }
        const view = render(<Probe />);
        act(() => vi.advanceTimersByTime(9_000));
        const count = spy.mock.calls.length;
        view.unmount();
        spy.mockRestore();
        return count;
      };

      const cold = rolls(null);
      expect(cold, 'no randoms consumed — the trip never started').toBeGreaterThan(0);
      expect(rolls(PULLABLE)).toBe(cold);
    });
  });
});

describe('somebody who is not at their desk', () => {
  /**
   * 0.7 picks Chad (`intern`) out of the ten-strong roster, which matters: the
   * five advisors are the *team* tier and have no Slop Chat™, so the default
   * 0-pick lands on somebody with no social verbs at all and none of this is
   * observable. 0.7 also fixes every delay at the same fraction — a 7.5 s first
   * trip and a 7.5 s dwell.
   */
  const CHAD = 'intern';
  const WHITEBOARD = { x: 8, y: 4 };

  beforeEach(() => {
    vi.useFakeTimers();
    /*
     * The seed alone stopped being enough at slice 24: `wanderBiasAt` gives the
     * wall clock a say in *where* a wanderer goes (3× the coffee machine from
     * two until half four), so an unpinned hour sends Chad to the kitchen for
     * two and a half hours a day and every geometry assertion below is suddenly
     * about the wrong prop. The coverage checks in `floorWithWanderer` do not
     * catch it — he is still Chad and still settled. Midday for
     * `officeFloorActivity.test.jsx`'s reason too: no `PHASE_ART`, so nobody is
     * handed a mug the tests would then have to know about.
     */
    vi.setSystemTime(new Date(2026, 7, 11, 12, 0, 0));
    stubRandom(0.75);
  });

  /** The floor with Chad stood at the prop his ladder picks. */
  function floorWithWanderer(props = {}) {
    const view = renderFloor(props);
    act(() => vi.advanceTimersByTime(9_000));
    const figure = screen.getByTestId('office-floor-wanderer');
    expect(figure.dataset.wanderer).toBe(CHAD);
    expect(figure.dataset.settled).toBe('true');
    return { view, figure, mark: WHITEBOARD };
  }

  it('goes to the prop mark the geometry picked, so the rest of this is pinned', () => {
    const { mark } = floorWithWanderer();
    expect(propTileFor('whiteboard')).toEqual(mark);
    expect(wanderTripsFor(CHAD).map((t) => t.kind)).toContain('whiteboard');
  });

  it('names the prop in the DOM, so nobody has to infer it from geometry', () => {
    const { figure, mark } = floorWithWanderer();

    /*
     * The fact and the geometry, asserted against each other. Until 2026-10-30
     * only the geometry existed: the prop-news probe named a wanderer's
     * destination by measuring the settled figure's rect against every
     * `[data-prop]` rect and taking the nearest, which was unambiguous on this
     * layout (158 px against 109 px) and is the same shape playbook § 14
     * retracted a claim over — an inference that is right today and wrong the
     * first time two props sit near each other.
     *
     * jsdom has no layout, so this case cannot check that the two agree *on
     * screen*; what it can pin is that the attribute names the prop whose mark
     * the ladder actually chose, which is the half a later reader will trust.
     */
    expect(figure.dataset.wanderProp).toBe('whiteboard');
    expect(propTileFor(figure.dataset.wanderProp)).toEqual(mark);
  });

  it('keeps naming the prop on the leg home, when they are no longer settled', () => {
    /*
     * The attribute is about the errand, not the tile, and the whole-floor
     * harness cannot show it: without a WAAPI engine a walk settles in the tick
     * it starts, so `out` and `home` are never on screen there. `goHome`
     * spreads `current`, so `kind` survives the turn — which is what makes one
     * attribute enough for both questions a reader has, since `data-settled`
     * already says which leg they are on.
     */
    const base = { seatId: CHAD, kind: 'whiteboard', from: seatFor(CHAD), to: WHITEBOARD };
    for (const [phase, leg] of [
      ['out', 1],
      ['dwell', 1],
      ['home', 2]
    ]) {
      const view = render(<FloorWanderer wanderer={{ ...base, phase, leg }} copy={FLOOR_COPY()} />);
      const figure = view.container.querySelector('.office-floor-walker');
      expect(figure.dataset.wanderProp, phase).toBe('whiteboard');
      expect(figure.dataset.settled, phase).toBe(phase === 'dwell' ? 'true' : undefined);
      cleanup();
    }
  });

  it('writes no attribute at all for a trip with no prop', () => {
    /*
     * Green either side of this slice on purpose, like slice 24's vacuity
     * guards. It pins the *shape* of the choice rather than the feature: the
     * attribute is passed bare, so React drops it when `kind` is absent, and
     * the next reader who reaches for a `?? ''` or a `String(kind)` to tidy it
     * up turns a missing prop into the literal word "undefined" in a field the
     * instrument reads as a prop name.
     */
    const view = render(
      <FloorWanderer
        wanderer={{ seatId: CHAD, from: seatFor(CHAD), to: WHITEBOARD, phase: 'dwell', leg: 1 }}
        copy={FLOOR_COPY()}
      />
    );
    const figure = view.container.querySelector('.office-floor-walker');
    expect(figure.getAttribute('data-wander-prop')).toBeNull();
  });

  it('makes the settled figure the button, and leaves nothing on their chair', () => {
    const { view, figure } = floorWithWanderer();

    /*
     * One person, one hit target: it travels with them rather than being copied
     * onto the chair, which is what keeps them out of the tab order twice and out
     * of § 6 rule 23's way. Same class as a seated figure because it is literally
     * the same component — the 34 × 58 box has one definition.
     */
    const button = figure.querySelector('button.office-floor-person');
    expect(button).toBeTruthy();
    expect(button.className).not.toContain('is-seated');
    expect(button.querySelector('.office-floor-person-name')?.textContent).toContain('Chad');
    expect(
      view.container.querySelector(`[data-seat="${CHAD}"] button.office-floor-person`)
    ).toBeNull();
  });

  it('says where they are in the label, which is where the room answers it', () => {
    const { figure } = floorWithWanderer();
    const label = figure.querySelector('button.office-floor-person').getAttribute('aria-label');

    /*
     * Slice 11 decided ambient traffic is not narrated and slice 12 does not
     * reopen that — a live region reading out every trip to the printer is one
     * people turn off, and then it is not there for the walk-by that mattered.
     * What changed is that a *target* has to say what it is, so the place rides
     * on the button instead of on the region.
     */
    expect(label).toContain('Chad');
    expect(label.toLowerCase()).toContain('whiteboard');
  });

  it('renders no button at all while they are crossing the room', () => {
    /*
     * The mid-walk case, which the whole-floor harness cannot show: without a
     * WAAPI engine a walk settles in the tick it starts, so `out` and `home` are
     * never on screen there. A moving hit target is a coin flip and a mark
     * derived from a tile they have not reached is a mark they will not be at, so
     * both legs render the plain slice 11 figure.
     */
    const base = { seatId: CHAD, kind: 'whiteboard', from: seatFor(CHAD), to: WHITEBOARD, leg: 1 };
    for (const phase of ['out', 'home']) {
      const view = render(
        <FloorWanderer wanderer={{ ...base, phase }} copy={FLOOR_COPY()} onSelect={() => {}} />
      );
      expect(view.container.querySelector('button.office-floor-person'), phase).toBeNull();
      expect(view.container.querySelector('.office-floor-walker-anchor'), phase).toBeTruthy();
      cleanup();
    }

    const settled = render(
      <FloorWanderer
        wanderer={{ ...base, phase: 'dwell' }}
        copy={FLOOR_COPY()}
        onSelect={() => {}}
      />
    );
    expect(settled.container.querySelector('button.office-floor-person')).toBeTruthy();
  });

  it('actually draws what they are carrying on the walk back', () => {
    /*
     * The same reason the slice 13 suite renders its holds rather than trusting
     * `data-hold`: every assertion above this one would still pass with
     * `HeldItem` drawing nothing, which is what a renamed case looks like from
     * the outside. Chad's row is `typing`, so he carries nothing of his own —
     * anything in his hand here came off the trip.
     */
    const base = { seatId: CHAD, kind: 'coffeeMachine', from: seatFor(CHAD), to: WHITEBOARD };

    const out = render(
      <FloorWanderer
        wanderer={{ ...base, phase: 'out', leg: 1, carrying: null }}
        copy={FLOOR_COPY()}
      />
    );
    expect(out.container.querySelector('.office-floor-person-hold')).toBeNull();
    cleanup();

    const back = render(
      <FloorWanderer
        wanderer={{ ...base, phase: 'home', leg: 2, carrying: 'coffee' }}
        copy={FLOOR_COPY()}
      />
    );
    const figure = back.container.querySelector('.office-floor-person-figure');
    expect(figure.getAttribute('data-hold')).toBe('coffee');
    const layer = figure.querySelector('.office-floor-person-hold');
    expect(layer, 'carrying a coffee with no art').toBeTruthy();
    expect(layer.innerHTML.length, 'the cup is empty').toBeGreaterThan(0);
  });

  it('opens a card that says where they are, with no shoulder to look over', () => {
    const { figure } = floorWithWanderer();
    fireEvent.click(figure.querySelector('button.office-floor-person'));

    // The card explains the verb that is missing rather than disabling it
    // (slice 9's rule), and a peek needs a shoulder that is still at the desk.
    expect(screen.getByText(/Away from their desk/i).textContent.toLowerCase()).toContain(
      'whiteboard'
    );
    expect(screen.queryByRole('button', { name: /Their screen/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Go and talk/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Message/i })).toBeNull();
  });

  it('aims Go and talk at where they are standing, not at the chair they left', () => {
    const { mark } = floorWithWanderer({ onTalkGreet: vi.fn() });
    fireEvent.click(screen.getByTestId('office-floor-wanderer').querySelector('button'));
    fireEvent.click(screen.getByRole('button', { name: /Go and talk/i }));

    const stand = approachTileFor(CHAD, { at: mark });
    const { left, top } = projectIso(stand.x, stand.y);
    expect(screen.getByTestId('office-floor-player').style.transform).toBe(
      `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`
    );
    // Emphatically not the seat mark — that is the bug the slice exists to fix.
    expect(stand).not.toEqual(approachTileFor(CHAD));
  });

  it('holds them while you have their card open, and lets them go when you close it', () => {
    const { figure } = floorWithWanderer();
    fireEvent.click(figure.querySelector('button.office-floor-person'));

    /*
     * The dwell clock is 4–9 s and reading a card takes longer than that. Without
     * the hold, whoever you crossed the room for wanders off mid-sentence and the
     * card you are reading describes somebody who has gone. Ambience still loses
     * — it loses by waiting.
     */
    act(() => vi.advanceTimersByTime(30_000));
    expect(screen.getByTestId('office-floor-wanderer').dataset.settled).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Close/i }));
    // Released, and the clock starts fresh rather than having run down while held.
    act(() => vi.advanceTimersByTime(9_000));
    expect(screen.queryByTestId('office-floor-wanderer')).toBeNull();
  });

  it('lights their chip within a tile of you, wherever they are settled (slice 15)', () => {
    /*
     * The seat loop in `FloorStage` cannot see them — a wanderer is drawn by
     * `FloorActors` and their desk stands empty — so the reveal has to reach
     * them through `youTile` too. (7, 5) is the standable tile one step from
     * the whiteboard mark; (8, 5) would be nearer but the desk next to it
     * refuses it.
     */
    const { figure } = floorWithWanderer();
    const button = figure.querySelector('button.office-floor-person');
    expect(button.className).not.toContain('is-nearby');

    const { left, top } = projectIso(7, 5);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });

    expect(
      screen.getByTestId('office-floor-wanderer').querySelector('button.office-floor-person')
        ?.className
    ).toContain('is-nearby');
  });

  it('puts their answer over their head at the prop, not over their desk', () => {
    const imHistory = [
      {
        id: 'a',
        colleagueId: CHAD,
        body: 'Have you tried turning the diagram off and on again?',
        // Answering you where they stand is speech, so it rides the talk
        // channel — the floor only voices what was spoken (medium rule).
        channel: 'talk',
        createdAt: Date.now()
      }
    ];
    const { mark } = floorWithWanderer({ imHistory, onTalkGreet: vi.fn() });
    fireEvent.click(screen.getByTestId('office-floor-wanderer').querySelector('button'));
    fireEvent.click(screen.getByRole('button', { name: /Go and talk/i }));

    const bubble = screen.getByTestId('office-floor-talk-line');
    const { left, top } = projectIso(mark.x, mark.y);
    expect(bubble.style.left).toBe(`${left}px`);
    expect(bubble.style.top).toBe(`${top}px`);
    // § 6 rule 20 generalized: away from their desk there is no seat lift to
    // clear, whatever their desk would imply.
    expect(bubble.querySelector('.office-floor-walker-anchor--over-standing')).toBeTruthy();
    expect(bubble.querySelector('.office-floor-walker-anchor--over-seat')).toBeNull();
  });
});

/**
 * "Excuse me" — the floor answering back (slice 18).
 *
 * The derivation is unit-tested in `officeFloorInterrupt.test.js`; what is left
 * for here is the part that can only be seen on a stage: the balloon travels
 * with the walker rather than hanging over the tile they left, it clears the
 * signage layer while it is up, and it obeys the same voice-first hide every
 * other line on this floor obeys.
 */
describe('what they say on the way back (slice 18)', () => {
  const CHAD = 'intern';

  /** A trip on its leg home, with or without you having caused it. */
  const goingHome = (interrupted) => ({
    seatId: CHAD,
    kind: 'printer',
    from: propTileFor('printer'),
    to: { x: seatFor(CHAD).x, y: seatFor(CHAD).y },
    phase: 'home',
    leg: 2,
    carrying: null,
    interrupted
  });

  const drawWith = (interrupted) => {
    const trip = goingHome(interrupted);
    return render(
      <FloorWanderer
        wanderer={trip}
        copy={FLOOR_COPY()}
        said={interruptSpeech(trip, FLOOR_COPY())}
        scale={1}
      />
    );
  };

  it('hangs the line on the figure, so it travels home with them', () => {
    /*
     * The reason this is a `FloorBubble` inside the walking anchor rather than a
     * `FloorDeskSpeech` at a tile: every other speaker on this floor is standing
     * still, and this one is walking away from you. A balloon pinned to the tile
     * they were interrupted at points at an empty square by the time it is read.
     */
    const view = drawWith({ reaction: 'gaveUp', roll: 0.25 });
    const anchor = view.container.querySelector('.office-floor-walker-anchor');
    const bubble = anchor.querySelector('.office-floor-bubble');

    expect(bubble, 'no balloon on the walk home').toBeTruthy();
    expect(bubble.textContent).toContain(FLOOR_COPY().props.items.printer.name);
    expect(view.container.querySelector('.office-floor-walker').dataset.said).toBe('gaveUp');
  });

  it('lifts them over the zone signage while the line is up, and not after', () => {
    // § 6 rule 6: a bubble that keeps its depth ordering ends up behind the word
    // POD. Every other floor balloon takes the same lift.
    const speaking = drawWith({ reaction: 'gotIt', roll: 0 });
    expect(
      Number(speaking.container.querySelector('.office-floor-walker').style.zIndex)
    ).toBeGreaterThan(9000);
    cleanup();

    const quiet = drawWith(null);
    const wrapper = quiet.container.querySelector('.office-floor-walker');
    expect(wrapper.querySelector('.office-floor-bubble')).toBeNull();
    expect(wrapper.dataset.said).toBeUndefined();
    expect(Number(wrapper.style.zIndex)).toBeLessThan(9000);
  });
});

describe('walking into somebody else s errand, on a real floor', () => {
  /**
   * 0.75 puts Chad at the whiteboard, as the slice 12 suite above relies on —
   * and only once the hour is pinned as well, for the reason recorded there.
   */
  const CHAD = 'intern';

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 11, 12, 0, 0));
    stubRandom(0.75);
  });

  it('takes the square, and gets a word about it', () => {
    /*
     * The whole slice, end to end and through the real wiring: Chad is stood at
     * the whiteboard, you click the tile he is on, and the room does what it has
     * always done — turns him round and walks him back — except that now he says
     * something on the way. Nothing here is new physics; `inYourWay` has sent
     * people home since slice 11.
     */
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));
    expect(screen.getByTestId('office-floor-wanderer').dataset.settled).toBe('true');

    const mark = propTileFor('whiteboard');
    const { left, top } = projectIso(mark.x, mark.y);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });

    const figure = screen.getByTestId('office-floor-wanderer');
    // He had already reached the board, so this is the polite line and not the
    // sorry one — the same `phase === 'dwell'` that decides what is in his hand.
    expect(figure.dataset.said).toBe('gotIt');
    expect(figure.querySelector('.office-floor-bubble')).toBeTruthy();
    expect(figure.dataset.wanderer).toBe(CHAD);
  });

  it('speaks it, and drops the balloon when the voice took the line', async () => {
    /*
     * Voice-first (slice 10), through the wiring rather than at a prop: captions
     * off and TTS succeeded means the line was heard, so drawing it as well says
     * it twice. Two things this pins that a direct render cannot — that the
     * narrator is handed the *same* line the balloon would have drawn (one
     * `interruptSpeech`, two consumers), and that the signage lift goes with the
     * balloon rather than stranding the figure on top of the zone signs.
     */
    const narrateLine = vi.fn(() => Promise.resolve({ spoken: true }));
    renderFloor({ sceneHandlers: { narrateLine } });
    act(() => vi.advanceTimersByTime(9_000));

    const mark = propTileFor('whiteboard');
    const { left, top } = projectIso(mark.x, mark.y);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });

    // Derived the same way the stage derives it, so this asserts the wiring and
    // not the contents of the bank.
    const expected = interruptSpeech(
      { seatId: CHAD, kind: 'whiteboard', interrupted: { reaction: 'gotIt', roll: 0.75 } },
      FLOOR_COPY()
    );
    expect(narrateLine).toHaveBeenCalledWith({ speakerId: CHAD, text: expected.text });

    // Flush the optimistic-hide promise the narration hook is waiting on.
    await act(async () => {});
    const figure = screen.getByTestId('office-floor-wanderer');
    expect(figure.querySelector('.office-floor-bubble')).toBeNull();
    expect(figure.dataset.said).toBeUndefined();
    expect(Number(figure.style.zIndex)).toBeLessThan(9000);
  });

  it('hands the chair back exactly once, after the line has been read', () => {
    /*
     * § 6 rule 5 across the new pause: while somebody is delivering the line
     * they are drawn by the walker and their chair is empty, and when the trip
     * finally clears the chair fills and the walker goes. Two of anybody — or a
     * seat that refills while the figure is still standing in front of it — is
     * what this rule exists to prevent, and the linger is the first thing on
     * this floor to hold that handover open long enough to assert.
     */
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));

    const mark = propTileFor('whiteboard');
    const { left, top } = projectIso(mark.x, mark.y);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });

    const seat = () => document.querySelector(`[data-seat="${CHAD}"]`);
    expect(screen.getByTestId('office-floor-wanderer').dataset.said).toBe('gotIt');
    expect(seat().dataset.vacant).toBe('true');
    expect(seat().querySelectorAll('.office-floor-person-figure')).toHaveLength(0);

    act(() => vi.advanceTimersByTime(1_800));
    expect(screen.queryByTestId('office-floor-wanderer')).toBeNull();
    expect(seat().dataset.vacant).toBeUndefined();
    expect(seat().querySelectorAll('.office-floor-person-figure')).toHaveLength(1);
  });

  it('keeps the line out of the live region, because a line is not a location', () => {
    /*
     * Slice 11's rule survives slice 18 intact, and the distinction is the one
     * `floor.narration` was written around: the region reports where *bodies*
     * are, and what anybody says stays in their balloon. Narrating both is how
     * every line on this floor gets read out twice.
     *
     * Asserted as "the region never quotes the balloon" rather than as "the
     * region does not change", because it does change and should: you just
     * walked across the room, and where you are standing is exactly what this
     * region is for.
     */
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));

    const mark = propTileFor('whiteboard');
    const { left, top } = projectIso(mark.x, mark.y);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });

    const figure = screen.getByTestId('office-floor-wanderer');
    const said = figure.querySelector('.office-floor-bubble-body').textContent;
    const region = screen.getByTestId('office-floor-narration').textContent;

    expect(said.length).toBeGreaterThan(4);
    expect(region).not.toContain(said);
    expect(region.toLowerCase()).not.toContain('chad');
  });

  /**
   * …and afterwards (`docs/automations/office-life.md` queue 2).
   *
   * Everything above asserts the beat you can see. These assert the one you
   * cannot: whether the colleague still knows about it once the balloon is
   * gone. Before this slice the answer was no, so `useFloorDwell`'s "ask the
   * model only when they have a fact about you" gate stayed shut for the one
   * person in the room with the most reason to mention you.
   */
  const interruptChad = () => {
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));
    const mark = propTileFor('whiteboard');
    const { left, top } = projectIso(mark.x, mark.y);
    fireEvent.click(screen.getByTestId('office-floor-roam'), { clientX: left, clientY: top });
  };

  it('leaves a mark the colleague still has when the trip is over', () => {
    expect(hasWorkingMemoryFact(CHAD)).toBe(false);
    interruptChad();
    // Read after the linger has expired and the figure has gone: a fact that
    // dies with the trip is the `carrying` field, not a memory.
    act(() => vi.advanceTimersByTime(1_800));
    expect(screen.queryByTestId('office-floor-wanderer')).toBeNull();

    expect(hasWorkingMemoryFact(CHAD)).toBe(true);
    const lines = workingMemoryPromptLines(CHAD);
    // The circumstance, and then the line the room actually drew — asserted
    // against `interruptSpeech` rather than against the bank, so this follows
    // the copy instead of pinning it.
    const drawn = interruptSpeech(
      { seatId: CHAD, kind: 'whiteboard', interrupted: { reaction: 'gotIt', roll: 0.75 } },
      FLOOR_COPY()
    );
    expect(lines[0]).toMatch(/^the user took the spot/);
    expect(lines).toContain(`you said: ${drawn.text}`);
  });

  it('remembers which errand it was, not only that there was one', () => {
    /*
     * The field `unfinishedErrandFrom` reads. It is written on both reactions
     * on purpose: `gotIt` is what lets a finished trip *cancel* an earlier
     * ruined one, so the newest errand beat is always the current answer.
     * Nothing is owed here — Chad had already used the board.
     */
    interruptChad();
    act(() => vi.advanceTimersByTime(1_800));

    const [beat] = getWorkingMemoryWith(CHAD).beats;
    expect(beat.interrupted).toBe('gotIt');
    expect(beat.interruptedProp).toBe('whiteboard');
    expect(unfinishedErrandFrom([beat])).toBeNull();
  });

  it('records it once, not once per render of the same interruption', () => {
    /*
     * `interrupted` is set on the tick the trip turns round and survives into
     * the `lingering` update that follows, so a writer keyed on the trip object
     * would file the same collision twice — and a beat cap of four would then
     * hold two facts instead of four.
     */
    interruptChad();
    act(() => vi.advanceTimersByTime(1_800));
    expect(getWorkingMemoryWith(CHAD).beats).toHaveLength(1);
  });

  it('writes nothing when the errand simply ended', () => {
    /*
     * The `byYou` gate, seen from the memory side. An errand that ran its course
     * is a clock finishing, and `office-parody.md` § 11 puts that on the ambient
     * side of the line — nobody is owed a memory of it, and giving them one
     * would open the dwell gate for every colleague who ever fetched a coffee.
     */
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));
    const wanderer = screen.getByTestId('office-floor-wanderer').dataset.wanderer;
    act(() => vi.advanceTimersByTime(9_000));
    act(() => vi.advanceTimersByTime(9_000));

    expect(wanderer).toBeTruthy();
    expect(hasWorkingMemoryFact(wanderer)).toBe(false);
  });

  /**
   * The room's own half, end to end. The beat above is the victim's and carries
   * a line they said to you; this is the floor filing the fact everybody
   * standing in the room could see, so a third colleague can mention it.
   */
  it('files it in the shared log as well, so the room knows it happened', () => {
    expect(getOfficeLogDigest()).toEqual([]);
    interruptChad();
    act(() => vi.advanceTimersByTime(1_800));

    // Read as somebody who was in neither half of it — the collision is public.
    const digest = getOfficeLogDigest({ audience: 'gilfoyle' });
    expect(digest).toHaveLength(1);
    expect(digest[0]).toContain(`the user took the spot ${CHAD} was using`);
  });

  /*
   * There is deliberately no log-side twin of `records it once, not once per
   * render`: the log collapses consecutive duplicates inside a minute, so a
   * double write from the same tick is unobservable through the digest and a
   * case asserting one line would be green whether or not the latch held. The
   * latch is pinned where it can actually fail — on the beat, where the cap is
   * four facts and a repeat costs one of them.
   */
  it('files nothing when the errand simply ended', () => {
    /*
     * The `byYou` gate, from the log's side. An ambient trip that ran its
     * course is a clock finishing, and `office-parody.md` § 11 puts that on the
     * ambient side of the line: the room does not gossip about Chad fetching a
     * coffee nobody stopped him fetching.
     */
    renderFloor();
    act(() => vi.advanceTimersByTime(9_000));
    act(() => vi.advanceTimersByTime(9_000));
    act(() => vi.advanceTimersByTime(9_000));

    expect(getOfficeLogDigest()).toEqual([]);
  });
});

/**
 * The errand you ruined (`docs/automations/office-life.md` queue 1 family —
 * question 1, "afterwards", and question 2, "because of me").
 *
 * The fourth claimant on the same pick, and the first one that is about a
 * **person**: the hour pulls everybody, a habit is a constant of somebody's
 * character, your last prop use is news about a place — and this is one named
 * colleague going back for the coffee your elbow cost them.
 *
 * Two halves, for the reason the three describes above give: the derivation is
 * a pure read of memory the room already keeps, and the *effect* is a
 * distribution through the hook, because one trip proves nothing.
 */
describe('the errand you ruined', () => {
  /** A fixed instant to hang the window arithmetic off, so no case reads a real clock. */
  const NOW = 1_700_000_000_000;

  const beatOf = (over = {}) => [
    { at: NOW, interrupted: 'gaveUp', interruptedProp: 'printer', ...over }
  ];

  describe('is read off the memory the room already keeps', () => {
    it('sends them back for every prop the floor can mark, kitchen included', () => {
      /*
       * The companion non-empty assertion, and a real difference from the news
       * thumb in the same breath: news is recorded only for a prop with no
       * verb, so the coffee machine can never be news — but an errand *to* the
       * machine is exactly the one this slice was written about, and the beat
       * carries the trip's own prop rather than a log entry.
       */
      expect(usablePropKinds().length).toBeGreaterThan(0);
      expect(usablePropKinds()).toContain('coffeeMachine');
      for (const kind of usablePropKinds()) {
        expect(unfinishedErrandFrom(beatOf({ interruptedProp: kind }), NOW), kind).toEqual({
          kind,
          weight: 3
        });
      }
    });

    it('earns nothing when they had finished and stepped aside', () => {
      // `gotIt` is the polite beat: they were done, so there is nothing to go
      // back for. Only a ruined errand is owed.
      expect(unfinishedErrandFrom(beatOf({ interrupted: 'gotIt' }), NOW)).toBeNull();
    });

    it('stops being owed after the window, so a grievance does not last all day', () => {
      // The boundary either side, not a comfortable middle: working memory is
      // day-scoped and persisted, so the window is the only decay there is.
      expect(
        unfinishedErrandFrom(beatOf({ at: NOW - OFFICE_UNFINISHED_ERRAND_WINDOW_MS + 1 }), NOW)
      ).toEqual({ kind: 'printer', weight: 3 });
      expect(
        unfinishedErrandFrom(beatOf({ at: NOW - OFFICE_UNFINISHED_ERRAND_WINDOW_MS }), NOW)
      ).toBeNull();
    });

    it('is cancelled by a later errand they did finish', () => {
      /*
       * Why the scan looks for the newest beat that names an *errand* and then
       * reads its reaction, rather than for the newest `gaveUp`. Testing the
       * latter would send somebody back for a coffee they have since had, which
       * is the room remembering harder than the office did.
       */
      const beats = [
        { at: NOW - 60_000, interrupted: 'gaveUp', interruptedProp: 'printer' },
        { at: NOW - 5_000, interrupted: 'gotIt', interruptedProp: 'coffeeMachine' }
      ];
      expect(unfinishedErrandFrom(beats, NOW)).toBeNull();
    });

    it('survives an ordinary exchange landing on top of it', () => {
      /*
       * The pair of the case above. A beat that is not about an errand says
       * nothing about whether they got their coffee, so talking to somebody
       * afterwards must not settle the debt — only another errand can.
       */
      const beats = [
        { at: NOW - 60_000, interrupted: 'gaveUp', interruptedProp: 'printer' },
        { at: NOW - 5_000, theirs: 'Fine. What.' }
      ];
      expect(unfinishedErrandFrom(beats, NOW)).toEqual({ kind: 'printer', weight: 3 });
    });

    it('refuses anything that is not somewhere a person can be sent', () => {
      expect(unfinishedErrandFrom([], NOW)).toBeNull();
      expect(unfinishedErrandFrom(null, NOW)).toBeNull();
      // An interruption with no errand named — every beat written before this
      // slice, which must read as "nothing owed" rather than as a crash.
      expect(unfinishedErrandFrom([{ at: NOW, interrupted: 'gaveUp' }], NOW)).toBeNull();
      // A kind the room can no longer give anybody a mark for. The storage
      // layer bounds the field's shape and this is where its value is refused,
      // which is why no copy of the prop list lives beside the sanitizer.
      expect(unfinishedErrandFrom(beatOf({ interruptedProp: 'teleporter' }), NOW)).toBeNull();
    });

    it('comes back through the store the floor actually writes to', () => {
      /*
       * The reader against the writer, with the real sanitizer in between: a
       * pure derivation can be perfect and still be fed a field the store
       * drops. Both refusals are the sanitizer's, and both are asserted from
       * the floor's side rather than against `normalizeWorkingMemoryBeat`.
       */
      rememberWorkingMemoryBeat('dinesh', { interrupted: 'gaveUp', interruptedProp: 'printer' });
      expect(unfinishedErrandFrom(getWorkingMemoryWith('dinesh').beats)).toEqual({
        kind: 'printer',
        weight: 3
      });

      // A prop with no interruption beside it is not a fact about anybody.
      rememberWorkingMemoryBeat('russ', { theirs: 'Hm.', interruptedProp: 'printer' });
      expect(getWorkingMemoryWith('russ').beats[0].interruptedProp).toBeUndefined();

      // And the shape guard, which is what lets the consumer own the list.
      rememberWorkingMemoryBeat('richard', {
        interrupted: 'gaveUp',
        interruptedProp: '../../etc/passwd'
      });
      expect(getWorkingMemoryWith('richard').beats[0].interruptedProp).toBeUndefined();
      expect(unfinishedErrandFrom(getWorkingMemoryWith('richard').beats)).toBeNull();
    });

    it('weighs exactly what the other three thumbs weigh, so none can dominate', () => {
      /*
       * `wanderTripWeight` is a `Math.max`, so a bigger number here would not
       * be a stronger pull — it would be a strictly dominant one, marching the
       * person you interrupted to that prop and nowhere else. Equal weights
       * make the four claimants peers: being owed an errand pulls the half of
       * the roster with no habit and merely ties for the rest.
       */
      const habitual = wanderingSeatIds().find((id) => wanderHabitFor(id) !== null);
      expect(habitual, 'nobody has a habit — this case needs one').toBeTruthy();
      const habit = wanderHabitFor(habitual);
      const owed = unfinishedErrandFrom(beatOf(), NOW);
      expect(owed.weight).toBe(habit.weight);
      expect(owed.weight).toBe(
        wanderNewsFrom([{ at: NOW, kind: 'prop', detail: 'printer' }], NOW).weight
      );

      // Their own habit survives being owed something else, and the two
      // together cannot compound past either one of them.
      expect(wanderTripWeight(habitual, habit.kind, null, null, owed)).toBe(habit.weight);
      const slump = { kind: 'coffeeMachine', weight: 3 };
      expect(wanderTripWeight(habitual, habit.kind, slump, null, owed)).toBe(habit.weight);
    });
  });

  describe('shows up in where they actually go', () => {
    /** The prop this describe owes somebody, and two colleagues who can reach it. */
    const OWED_PROP = 'printer';
    const CHOOSY = wanderingSeatIds().find((id) => {
      const kinds = wanderTripsFor(id).map((t) => t.kind);
      return kinds.includes(OWED_PROP) && kinds.length > 1 && wanderHabitFor(id) === null;
    });
    const BYSTANDER = wanderingSeatIds().find((id) => {
      const kinds = wanderTripsFor(id).map((t) => t.kind);
      return (
        id !== CHOOSY &&
        kinds.includes(OWED_PROP) &&
        kinds.length > 1 &&
        wanderHabitFor(id) === null
      );
    });

    /** Eleven in the morning: outside the slump, so the hour's thumb is off the scale. */
    const QUIET_HOUR = 11;

    /** @param {{ seatId: string, owes?: string | null, ageMs?: number, runs?: number }} opts */
    function tripsOwing({ seatId, owes = null, ageMs = 0, runs = 200 }) {
      return tripsFor({
        seatId,
        hour: QUIET_HOUR,
        seed: 11,
        runs,
        prepare: () => {
          _resetOfficeWorkingMemoryForTests();
          if (owes) {
            rememberWorkingMemoryBeat(owes.seatId, {
              interrupted: 'gaveUp',
              interruptedProp: owes.prop,
              now: Date.now() - ageMs
            });
          }
        }
      });
    }

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    it('has two colleagues with a real choice to make, or the rest is vacuous', () => {
      expect(CHOOSY, `nobody can reach ${OWED_PROP} with a choice and no habit`).toBeTruthy();
      expect(BYSTANDER, 'only one such colleague — the control case needs two').toBeTruthy();
      expect(wanderTripsFor(CHOOSY).map((t) => t.kind)).toContain(OWED_PROP);
    });

    it('sends them back for what they never got', () => {
      const cold = tripsOwing({ seatId: CHOOSY });
      const owed = tripsOwing({ seatId: CHOOSY, owes: { seatId: CHOOSY, prop: OWED_PROP } });
      expect(cold.length, 'no trips started at all').toBeGreaterThan(50);
      expect(owed.length).toBeGreaterThan(50);

      const share = (kinds) => shareOf(kinds, OWED_PROP);
      // A bias, not a schedule: they still go elsewhere, and they went there
      // sometimes before. Only the proportion moves.
      expect(share(owed)).toBeGreaterThan(share(cold));
      expect(share(owed)).toBeLessThan(1);
      expect(share(cold)).toBeGreaterThan(0);
    });

    it('owes it to one person, not to the room', () => {
      /*
       * The control that makes this a fact about somebody rather than a second
       * news thumb: the beat is written on `CHOOSY` and `BYSTANDER`'s errands
       * are drawn from exactly the same distribution as when nobody was owed
       * anything. A read that scanned the whole store instead of the walker's
       * own row would pull both.
       */
      const cold = tripsOwing({ seatId: BYSTANDER });
      const theirsNotMine = tripsOwing({
        seatId: BYSTANDER,
        owes: { seatId: CHOOSY, prop: OWED_PROP }
      });
      expect(cold.length).toBeGreaterThan(50);
      expect(shareOf(theirsNotMine, OWED_PROP)).toBe(shareOf(cold, OWED_PROP));
    });

    it('forgets about it again once the window has passed', () => {
      /*
       * The window measured through the hook rather than against the pure
       * function, for the news thumb's reason: what could break is the
       * sampling, and a memory read hoisted out of the fire-time path would
       * keep the first run's answer for the whole visit.
       */
      const stale = tripsOwing({
        seatId: CHOOSY,
        owes: { seatId: CHOOSY, prop: OWED_PROP },
        ageMs: OFFICE_UNFINISHED_ERRAND_WINDOW_MS
      });
      expect(shareOf(stale, OWED_PROP)).toBe(shareOf(tripsOwing({ seatId: CHOOSY }), OWED_PROP));
    });

    it('costs the same number of randoms owed or not', () => {
      /*
       * Slice 23's rule, re-pinned for the fourth dial: the weighted list is
       * longer for somebody who is owed an errand and the roll count is not, so
       * a suite that mounts the floor without pinning the PRNG sees no
       * difference at all.
       */
      const busyExceptChoosy = wanderingSeatIds().filter((id) => id !== CHOOSY);
      const rolls = (owes) => {
        _resetOfficeWorkingMemoryForTests();
        const spy = vi.spyOn(Math, 'random');
        vi.setSystemTime(new Date(2026, 7, 10, QUIET_HOUR, 15, 0, 0));
        if (owes) {
          rememberWorkingMemoryBeat(CHOOSY, {
            interrupted: 'gaveUp',
            interruptedProp: OWED_PROP
          });
        }
        function Probe() {
          useFloorWander({ busyIds: busyExceptChoosy });
          return null;
        }
        const view = render(<Probe />);
        act(() => vi.advanceTimersByTime(9_000));
        const count = spy.mock.calls.length;
        view.unmount();
        spy.mockRestore();
        return count;
      };

      const cold = rolls(false);
      expect(cold, 'no randoms consumed — the trip never started').toBeGreaterThan(0);
      expect(rolls(true)).toBe(cold);
    });
  });

  describe('is written by the floor, end to end', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    /**
     * One trip, shared by every case below, because the fact under test *is*
     * the trip: `gaveUp` is the beat that owes anybody anything, and it is the
     * one the whole-floor route cannot produce (a jsdom walk settles in the
     * tick it starts, so the figure is always already standing at the prop).
     */
    const RUINED_PRINTER_TRIP = Object.freeze({
      seatId: 'dinesh',
      kind: 'printer',
      leg: 1,
      interrupted: { reaction: 'gaveUp', roll: 0.25 }
    });

    it('turns a ruined errand into somewhere they go back to', () => {
      /*
       * The whole chain with nothing stubbed in the middle: the line the room
       * drew (`interruptSpeech`, carrying the trip's prop), the writer that
       * files it (`useFloorInterruptMemory`), the store's sanitizer, and the
       * derivation that reads it back. Last night's lesson, one slice on: a
       * pure module can be perfect and unwired, and only a case that walks the
       * whole chain can tell.
       *
       * `gaveUp` rather than `gotIt` because that is the beat that owes
       * anybody anything — and it is the one the whole-floor route above cannot
       * produce, since a jsdom walk settles in the tick it starts and the
       * figure is always already standing at the prop.
       */
      const said = interruptSpeech(RUINED_PRINTER_TRIP, FLOOR_COPY());
      expect(said.kind).toBe('printer');

      function Probe() {
        useFloorInterruptMemory({ wanderer: RUINED_PRINTER_TRIP, said });
        return null;
      }
      render(<Probe />);

      expect(unfinishedErrandFrom(getWorkingMemoryWith('dinesh').beats)).toEqual({
        kind: 'printer',
        weight: 3
      });
    });

    /**
     * …and the same chain with the room struck dumb.
     *
     * `interruptSpeech` returns `null` for a bundle that cannot produce a line
     * for the reaction, and both writes used to hang off that answer — so the
     * room forgot a collision everybody saw because a *translation* was short.
     * The fact is the trip's and the sentence is the room's; only the second one
     * is allowed to be absent.
     *
     * **The bundle is built the way a translator could actually ship it**, and
     * that is the whole reason this is a reachable state rather than a
     * hypothetical. An override that *omits* `floor.interrupt` falls through to
     * English (the 2026-11-15 merge finding), so omission can never empty the
     * bank. An override that writes an **array** replaces it wholesale — the
     * shape `docs/agents/domains/office.md` already names as the dangerous one
     * — so `gotIt: []` really does leave the floor with nothing to say.
     */
    const mute = () =>
      deepMergeLocale(OFFICE_CHROME_COPY, {
        floor: { interrupt: { gotIt: [], gaveUp: [] } }
      }).floor;

    it('says nothing when the bundle has no bank — that part is deliberate', () => {
      expect(interruptSpeech(RUINED_PRINTER_TRIP, mute())).toBeNull();
    });

    it('still remembers the collision when the bundle has no line for it', () => {
      const said = interruptSpeech(RUINED_PRINTER_TRIP, mute());

      function Probe() {
        useFloorInterruptMemory({ wanderer: RUINED_PRINTER_TRIP, said });
        return null;
      }
      render(<Probe />);

      const [beat, ...rest] = getWorkingMemoryWith('dinesh').beats;
      expect(rest).toEqual([]);
      expect(beat.interrupted).toBe('gaveUp');
      expect(beat.interruptedProp).toBe('printer');
      // The circumstance is this store's own copy, keyed on the reaction, so it
      // survives a bundle that cannot say anything about it.
      expect(workingMemoryPromptLines('dinesh')).toContain(
        'the user got in the way of your errand; you went back to your desk empty-handed'
      );
      // And the errand is still owed, which is the whole point of keeping it.
      expect(unfinishedErrandFrom(getWorkingMemoryWith('dinesh').beats)).toEqual({
        kind: 'printer',
        weight: 3
      });
    });

    it('quotes nothing rather than inventing a line nobody said', () => {
      /*
       * The other half of the same claim, and the one that would break if a
       * later rung "fixed" the silence with a fallback phrasing: a beat may
       * carry no quote at all, and `workingMemoryPromptLines` must not grow a
       * `they said:` bullet out of thin air.
       */
      function Probe({ said }) {
        useFloorInterruptMemory({ wanderer: RUINED_PRINTER_TRIP, said });
        return null;
      }
      render(<Probe said={interruptSpeech(RUINED_PRINTER_TRIP, mute())} />);

      const [beat] = getWorkingMemoryWith('dinesh').beats;
      expect(beat.theirs).toBeUndefined();
      expect(workingMemoryPromptLines('dinesh').some((line) => line.includes('said:'))).toBe(false);
      // Against the arm that has a bank: the quote appears, and it is the line
      // the room drew rather than a second roll out of it.
      cleanup();
      _resetOfficeWorkingMemoryForTests();
      const drawn = interruptSpeech(RUINED_PRINTER_TRIP, FLOOR_COPY());
      render(<Probe said={drawn} />);
      expect(getWorkingMemoryWith('dinesh').beats[0].theirs).toBe(drawn.text);
    });

    it('files it in the room\u2019s log too, bank or no bank', () => {
      /*
       * The public half, which has even less business being gated on copy: the
       * collision happened in the middle of an open-plan floor whatever
       * language the floor is in.
       */
      function Probe({ said }) {
        useFloorInterruptMemory({ wanderer: RUINED_PRINTER_TRIP, said });
        return null;
      }
      render(<Probe said={interruptSpeech(RUINED_PRINTER_TRIP, mute())} />);

      // Read as a third party: the interruption is public, the line is not.
      const digest = getOfficeLogDigest({ audience: 'gilfoyle' });
      expect(digest).toHaveLength(1);
      expect(digest[0]).toContain(
        "the user got in dinesh's way and they went back to their desk empty-handed"
      );
    });

    it('is still one beat per interruption with no line to key on', () => {
      /*
       * The latch moved from the sentence to the trip, so this is where that
       * move could have gone wrong: the same trip rendered twice must file one
       * fact, and a second leg must file a second.
       */
      function Probe({ wanderer }) {
        useFloorInterruptMemory({ wanderer, said: null });
        return null;
      }
      const view = render(<Probe wanderer={RUINED_PRINTER_TRIP} />);
      view.rerender(<Probe wanderer={{ ...RUINED_PRINTER_TRIP }} />);
      expect(getWorkingMemoryWith('dinesh').beats).toHaveLength(1);

      view.rerender(<Probe wanderer={{ ...RUINED_PRINTER_TRIP, leg: 2 }} />);
      expect(getWorkingMemoryWith('dinesh').beats).toHaveLength(2);
    });

    it('writes nothing at all for a trip nobody walked into', () => {
      function Probe() {
        useFloorInterruptMemory({
          wanderer: { ...RUINED_PRINTER_TRIP, interrupted: null },
          said: null
        });
        return null;
      }
      render(<Probe />);

      expect(hasWorkingMemoryFact('dinesh')).toBe(false);
      expect(getOfficeLogDigest()).toEqual([]);
    });
  });
});
