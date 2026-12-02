// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useOfficeRunReactions,
  RUN_REACTION_DELAY_MS,
  RUN_REACTION_COOLDOWN_MS
} from '../src/hooks/useOfficeRunReactions.js';
import { _resetForTests, getOfficeSnapshot } from '../src/state/officeMomentStore.js';
import { _resetOfficeWorkingMemoryForTests } from '../src/state/officeWorkingMemoryStore.js';

/*
 * This file deliberately runs against the REAL delivery modules, with `fetch`
 * as the only seam.
 *
 * It used to open with three `vi.mock` calls for `officeAmbienceStorage`,
 * `officeMomentDelivery` and `officeMomentStore` — all written as `../utils/…`
 * and `../state/…`, which from `apps/web/test/` resolve to `apps/web/utils/`
 * and `apps/web/state/`: directories that do not exist. Vitest does not fail a
 * mock whose specifier resolves nowhere, so all three silently no-opped and the
 * real modules ran anyway. They have been removed rather than repaired: making
 * them live would stub out the very request these tests assert on, and would
 * re-mock the store this file imports `_resetForTests` from.
 *
 * The general trap, worth remembering: a `vi.mock` path that resolves nowhere
 * fails silently, so a suite can pass for the wrong reason. Note that a `.js`
 * specifier pointing at a `.ts` file is NOT an instance of it — that is the
 * ordinary TypeScript import convention and Vite resolves it.
 */

/** The shape `/api/office/moment` returns; the body text is never asserted on. */
function stubOfficeFetch() {
  const fetchMock = vi.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => ({
        moment: { body: 'those boxes multiplied', colleagueId: 'intern', kind: 'im' }
      })
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** `random: () => 0` clears both the reaction-chance and LLM-share rolls, so the LLM rung is taken. */
function mountHook(extra = {}) {
  return renderHook(
    ({ runSignal }) =>
      useOfficeRunReactions({
        runSignal,
        getDiagramSource: () => 'graph TD\n  A-->B',
        random: () => 0,
        ...extra
      }),
    { initialProps: { runSignal: null } }
  );
}

/*
 * Two `act` blocks, never one. The effect that schedules the reaction timer
 * flushes when the act scope closes, so advancing the clock inside the same
 * block advances it *before* the timer exists and nothing ever fires. Measured:
 * one block leaves `fetch` on zero calls, two blocks land exactly one.
 */
async function fireRun(rerender, id) {
  await act(async () => {
    rerender({ runSignal: { id, variant: 'jared' } });
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(RUN_REACTION_DELAY_MS + 50);
  });
}

describe('useOfficeRunReactions fire()', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    _resetForTests();
    _resetOfficeWorkingMemoryForTests();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reaches delivery when a run signal fires (memory read before planRunReaction)', async () => {
    // Guards the ordering bug this test was written for: `readOfficeCadenceMemory`
    // must be read before `planRunReaction` consumes it. Asserting that the
    // request actually goes out is what makes that guard real — the previous
    // form only asserted "does not throw" while, as it turns out, never firing.
    const fetchMock = stubOfficeFetch();
    const { rerender } = mountHook();

    await fireRun(rerender, 1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tells the model a run just landed, which is the only reason it is talking', async () => {
    // The trigger for this whole hook stopped at the hook: the prompt got a
    // plain cold-open IM, so the colleague commented on the diagram as if they
    // had wandered past it rather than on the change that had just happened.
    const fetchMock = stubOfficeFetch();
    const { rerender } = mountHook();

    await fireRun(rerender, 2);

    expect(fetchMock).toHaveBeenCalled();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(body.kind).toBe('im');
    expect(body.situation).toBe('run');
  });

  it('walks over when a run lands while the floor is idle', async () => {
    const fetchMock = stubOfficeFetch();
    const { rerender } = mountHook({
      onFloor: true,
      getRunContext: () => ({ idle: true, awayIds: [], youTile: { x: 8, y: 7 } })
    });

    await fireRun(rerender, 3);

    expect(fetchMock).toHaveBeenCalled();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(body.kind).toBe('walkby');
    expect(body.situation).toBe('runWalk');
    expect(body.colleagueId).toBe('intern');
    expect(getOfficeSnapshot().walkBy?.actionPrompt).toBeUndefined();
  });

  it('does not let floorActive swallow the producer; a busy floor stays IM', async () => {
    const fetchMock = stubOfficeFetch();
    const { rerender } = mountHook({
      floorActive: true,
      onFloor: true,
      getRunContext: () => ({ idle: false, awayIds: [], youTile: { x: 8, y: 7 } })
    });

    await fireRun(rerender, 4);

    expect(fetchMock).toHaveBeenCalled();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(body.kind).toBe('im');
    expect(body.situation).toBe('run');
  });

  it('sends a different colleague to the second run of a session', async () => {
    /*
     * The half a picker probe cannot see: the loop only closes because the
     * delivery records who spoke. Two runs through the real delivery modules,
     * with the real working-memory write in between — before the rotation both
     * requests named `intern`.
     */
    const fetchMock = stubOfficeFetch();
    const { rerender } = mountHook();

    await fireRun(rerender, 11);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RUN_REACTION_COOLDOWN_MS + 1_000);
    });
    await fireRun(rerender, 12);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const named = fetchMock.mock.calls.map(
      (call) => JSON.parse(String(call?.[1]?.body ?? '{}')).colleagueId
    );
    expect(named[0]).toBe('intern');
    expect(named[1]).not.toBe(named[0]);
  });

  it('strips actionPrompt from this producer even when the model sends one', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: async () => ({
          moment: {
            body: 'those boxes multiplied',
            colleagueId: 'intern',
            kind: 'walkby',
            actionPrompt: 'split the node'
          }
        })
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const { rerender } = mountHook({
      onFloor: true,
      getRunContext: () => ({ idle: true, awayIds: [], youTile: { x: 8, y: 7 } })
    });

    await fireRun(rerender, 5);

    expect(getOfficeSnapshot().walkBy?.body).toMatch(/boxes/);
    expect(getOfficeSnapshot().walkBy?.actionPrompt).toBeUndefined();
  });
});
