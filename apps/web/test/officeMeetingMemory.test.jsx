// @vitest-environment jsdom
/**
 * The top of the escalation ladder leaves a mark — the ending the room had no
 * memory of at all.
 *
 * `useRunCeremony.js`'s event funnel turns `meetingSurvived` into
 * `{kind: 'meeting', detail: 'survived'}` and `meetingLeftEarly` into
 * `detail: 'left'`, and a completed room at the **CAB** venue fires neither:
 * `OfficeLayer.jsx` pays it out as `cabApproved`, which the funnel has no case
 * for. So §10.10's Change Advisory Board hearing — the end of the ladder, the
 * largest meeting award in `OFFICE_XP_AWARDS` and the one ending with an
 * achievement behind it — left nothing in the office log, while walking out of
 * the same hearing early was filed like any other room, because
 * `meetingLeftEarly` does not branch on venue. **The room kept every CAB you
 * walked out of and forgot every CAB that approved your change.**
 *
 * jsdom, because the point of a log entry is that it survives a reload: these
 * drive the real `officeLogStore.js` and read the sentence back off the real
 * digest, rather than asserting against the writer's own return value.
 *
 * Four things are pinned and only one of them is the write. The **approval is
 * recorded**; the other two venues record **nothing here**, because the funnel
 * already files them and a second write would say one thing twice; the
 * **event name** the caller fires is unchanged for every venue, so XP and the
 * achievement are untouched; and the ladder **sweeps itself**, so a fourth
 * venue cannot arrive without a decision about what the room remembers of it.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MEETING_VENUES,
  MEETING_VENUE_CAB,
  MEETING_VENUE_STEERING,
  MEETING_VENUE_WORKING_GROUP
} from '@archislop/shared';
import {
  _resetOfficeLogForTests,
  getOfficeLogDigest,
  getOfficeLogSnapshot
} from '../src/state/officeLogStore.js';
import {
  MEETING_APPROVED_DETAIL,
  rememberMeetingSurvived
} from '../src/utils/officeMeetingMemory.js';

describe('rememberMeetingSurvived', () => {
  beforeEach(() => {
    _resetOfficeLogForTests();
  });

  afterEach(() => {
    _resetOfficeLogForTests();
  });

  it('files a board sign-off, so the floor knows the biggest meeting happened', () => {
    expect(rememberMeetingSurvived(MEETING_VENUE_CAB)).toBe('cabApproved');

    const entries = getOfficeLogSnapshot();
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('meeting');
    expect(entries[0].detail).toBe(MEETING_APPROVED_DETAIL);
    /*
     * No `colleagueId`: a hearing is a room and the board is a roster, so this
     * is a fact about the office rather than about one person — the same
     * bodiless-and-public split `prop` and the other two meeting endings take.
     */
    expect(entries[0].colleagueId).toBeUndefined();
    /* And it is speakable, which is the whole point of writing it down. */
    expect(getOfficeLogDigest()).toEqual([
      expect.stringContaining("the change advisory board approved the user's change")
    ]);
  });

  it('leaves the other two endings to the funnel, so nothing is said twice', () => {
    for (const venue of [MEETING_VENUE_WORKING_GROUP, MEETING_VENUE_STEERING]) {
      expect(rememberMeetingSurvived(venue)).toBe('meetingSurvived');
    }
    /*
     * `handleOfficeEvent` already records both of these off `meetingSurvived`.
     * Recording them here as well is the derive-once failure `useFloorPropUse`
     * states for the coffee machine, and it would read in the digest as two
     * meetings where there was one.
     */
    expect(getOfficeLogSnapshot()).toEqual([]);
    /* An absent or unknown venue is a plain room, not a hearing. */
    expect(rememberMeetingSurvived(undefined)).toBe('meetingSurvived');
    expect(getOfficeLogSnapshot()).toEqual([]);
  });

  it('pays out the same event for every venue it ever did', () => {
    /*
     * The gamification half must not move: `cabApproved` is 40 XP plus an
     * achievement and `meetingSurvived` is 25, and this slice only adds a
     * memory. Swept over `MEETING_VENUES` with the companion non-empty
     * assertion, because the way it re-breaks is a fourth venue.
     */
    expect(MEETING_VENUES.length).toBeGreaterThan(2);
    const events = MEETING_VENUES.map((venue) => {
      _resetOfficeLogForTests();
      return rememberMeetingSurvived(venue);
    });
    expect(events).toEqual(
      MEETING_VENUES.map((venue) =>
        venue === MEETING_VENUE_CAB ? 'cabApproved' : 'meetingSurvived'
      )
    );
    expect(new Set(events).size).toBe(2);
  });

  it('records for exactly the top of the ladder, and nowhere else on it', () => {
    /*
     * The sweep that makes a fourth venue a decision rather than a silence: for
     * every venue the office can hold a meeting in, either the funnel files the
     * ending or this does, and the two sets do not overlap.
     */
    const recorded = MEETING_VENUES.filter((venue) => {
      _resetOfficeLogForTests();
      rememberMeetingSurvived(venue);
      return getOfficeLogSnapshot().length > 0;
    });
    expect(recorded).toEqual([MEETING_VENUE_CAB]);
  });
});
