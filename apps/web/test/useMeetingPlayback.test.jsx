// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { OFFICE_DIAGRAM_SOURCE_MAX_CHARS } from '@archislop/shared';
import {
  beatDelayMs,
  meetingMinutes,
  useMeetingPlayback
} from '../src/hooks/useMeetingPlayback.js';

const ATTENDEES = ['scrumMaster', 'barker', 'greybeard'];

const SCRIPT = {
  scriptVersion: 1,
  title: 'WG: Diagram Governance Sync (recurring)',
  beats: [
    { speakerId: 'scrumMaster', kind: 'procedural', text: 'Welcome! Time-boxed to 15.' },
    { speakerId: 'greybeard', kind: 'offRails', text: 'We had this diagram in 1979.' },
    {
      speakerId: 'barker',
      kind: 'substantive',
      text: 'Merge Discovery and Research.',
      actionPrompt: 'Merge the Discovery and Research nodes'
    },
    { speakerId: 'scrumMaster', kind: 'procedural', text: 'Parking-lotted. Great energy!' }
  ]
};

const PARAMS = {
  getSessionId: () => 'test-session',
  getContentType: () => 'mermaid',
  getDiagramSource: () => 'flowchart TD\n A[Discovery]-->B[Research]',
  onUsage: vi.fn()
};

function mockFetchWith(payload, ok = true) {
  return vi.fn(() =>
    Promise.resolve({
      ok,
      json: () => Promise.resolve(payload)
    })
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useMeetingPlayback', () => {
  it('plays the script beat by beat, then ends completed with minutes', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetchWith({ script: SCRIPT, usage: { inputTokens: 5, outputTokens: 9 } })
    );
    const onUsage = vi.fn();
    const { result } = renderHook(() => useMeetingPlayback({ ...PARAMS, onUsage }));

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    expect(result.current.meeting.state).toBe('playing');
    expect(result.current.meeting.title).toBe(SCRIPT.title);
    expect(onUsage).toHaveBeenCalledWith({ inputTokens: 5, outputTokens: 9, model: null });

    for (const beat of SCRIPT.beats) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(beatDelayMs(beat) + 5);
      });
    }
    expect(result.current.meeting.state).toBe('ended');
    expect(result.current.meeting.completed).toBe(true);
    expect(result.current.meeting.transcript).toHaveLength(SCRIPT.beats.length);
    const minutes = meetingMinutes(result.current.meeting);
    expect(minutes).toHaveLength(1);
    expect(minutes[0].actionPrompt).toBe('Merge the Discovery and Research nodes');
  });

  it('cancels in-fiction when the script fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline')))
    );
    const { result } = renderHook(() => useMeetingPlayback(PARAMS));
    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    expect(result.current.meeting.state).toBe('cancelled');
  });

  // Anything/forms slots routinely exceed the office route's diagramSource
  // ceiling. Sending the raw slot used to 400 the meeting and surface as Pam's
  // CANCELLED: Working group sync email — truncate so the call still starts.
  it('truncates oversized diagramSource so the meeting request stays valid', async () => {
    const huge = `flowchart TD\n  A-->B\n${'x'.repeat(OFFICE_DIAGRAM_SOURCE_MAX_CHARS + 5_000)}`;
    const fetchMock = vi.fn(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (String(body.diagramSource ?? '').length > OFFICE_DIAGRAM_SOURCE_MAX_CHARS) {
        return {
          ok: false,
          json: async () => ({ error: 'Invalid meeting payload' })
        };
      }
      return { ok: true, json: async () => ({ script: SCRIPT }) };
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() =>
      useMeetingPlayback({ ...PARAMS, getDiagramSource: () => huge })
    );
    await act(async () => {
      await result.current.startMeeting({
        attendees: ['facilities'],
        contextSource: 'email',
        contextDetail: 'FRIDGE CLEANOUT\nPlease label the shelves.'
      });
    });
    expect(fetchMock).toHaveBeenCalled();
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(sent.diagramSource.length).toBeLessThanOrEqual(OFFICE_DIAGRAM_SOURCE_MAX_CHARS);
    expect(result.current.meeting.state).toBe('playing');
    expect(result.current.meeting.title).toBe(SCRIPT.title);
  });

  it('records the user line, spends an interjection, and splices revised beats', async () => {
    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith('/interject')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              beats: [
                { speakerId: 'barker', kind: 'smalltalk', text: 'Great point. Hard stop in four.' }
              ]
            })
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ script: SCRIPT }) });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useMeetingPlayback(PARAMS));
    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    await act(async () => {
      await result.current.interject('What about the budget?');
    });
    expect(result.current.meeting.interjectionsLeft).toBe(1);
    const userLines = result.current.meeting.transcript.filter((b) => b.speakerId === 'you');
    expect(userLines).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    const lastBeat = result.current.meeting.transcript.at(-1);
    expect(lastBeat.text).toBe('Great point. Hard stop in four.');
  });

  it('leaving early ends the meeting incomplete; closing resets to null', async () => {
    vi.stubGlobal('fetch', mockFetchWith({ script: SCRIPT }));
    const { result } = renderHook(() => useMeetingPlayback(PARAMS));
    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    act(() => {
      result.current.leaveMeeting();
    });
    expect(result.current.meeting.state).toBe('ended');
    expect(result.current.meeting.completed).toBe(false);
    act(() => {
      result.current.closeMeeting();
    });
    expect(result.current.meeting).toBeNull();
  });

  it('paces beats to narrateBeat when synthesis speaks, and cancels on leave', async () => {
    vi.stubGlobal('fetch', mockFetchWith({ script: SCRIPT }));
    const narrateBeat = vi.fn(() => Promise.resolve({ spoken: true }));
    const prefetchBeat = vi.fn();
    const onCancelNarration = vi.fn();
    const { result } = renderHook(() =>
      useMeetingPlayback({
        ...PARAMS,
        narrateBeat,
        prefetchBeat,
        narrationGapMs: 50,
        onCancelNarration
      })
    );

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });

    expect(prefetchBeat).toHaveBeenCalledWith(SCRIPT.beats[0]);

    // First beat reveals immediately under narration, then waits for speak + gap.
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.meeting.transcript).toHaveLength(1);
    expect(narrateBeat).toHaveBeenCalledWith(SCRIPT.beats[0]);
    expect(prefetchBeat).toHaveBeenCalledWith(SCRIPT.beats[1]);

    for (let i = 1; i < SCRIPT.beats.length; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
        await Promise.resolve();
        await Promise.resolve();
      });
    }
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
      await Promise.resolve();
    });
    expect(result.current.meeting.state).toBe('ended');
    expect(
      SCRIPT.beats.length,
      'meeting script has no beats — the sweep below proves nothing'
    ).toBeGreaterThan(0);
    expect(narrateBeat).toHaveBeenCalledTimes(SCRIPT.beats.length);
    expect(narrateBeat.mock.calls.every(([beat]) => beat.speakerId !== 'you')).toBe(true);

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    act(() => {
      result.current.leaveMeeting();
    });
    expect(onCancelNarration).toHaveBeenCalled();
  });

  it('falls back to reading-pace delay when narrateBeat does not speak', async () => {
    vi.stubGlobal('fetch', mockFetchWith({ script: SCRIPT }));
    const narrateBeat = vi.fn(() => Promise.resolve({ spoken: false }));
    const { result } = renderHook(() => useMeetingPlayback({ ...PARAMS, narrateBeat }));

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.meeting.transcript).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(beatDelayMs(SCRIPT.beats[0]) + 5);
      await Promise.resolve();
    });
    expect(result.current.meeting.transcript).toHaveLength(2);
  });

  it('threads the escalation venue into the request and the meeting state', async () => {
    const fetchMock = vi.fn(async (_url, init) => {
      const _body = JSON.parse(String(init?.body ?? '{}'));
      return {
        ok: true,
        json: async () => ({ script: SCRIPT })
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useMeetingPlayback(PARAMS));

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES, venue: 'cab' });
    });
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(sent.venue).toBe('cab');
    expect(result.current.meeting.venue).toBe('cab');
  });

  it('defaults the venue to a working group and omits it from the request', async () => {
    const fetchMock = vi.fn(async (_url, init) => {
      const _body = JSON.parse(String(init?.body ?? '{}'));
      return {
        ok: true,
        json: async () => ({ script: SCRIPT })
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useMeetingPlayback(PARAMS));

    await act(async () => {
      await result.current.startMeeting({ attendees: ATTENDEES });
    });
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(sent.venue).toBeUndefined();
    expect(result.current.meeting.venue).toBe('workingGroup');
  });
});
