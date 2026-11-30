/**
 * How a meeting that ran its course is remembered — and the one ending the room
 * had no memory of at all (`docs/automations/office-life.md` queue 13's
 * inverse, question 1's _afterwards_, at the top of the escalation ladder).
 *
 * **The gap, stated as the asymmetry it is.** `useRunCeremony.js`'s
 * `handleOfficeEvent` is where office events become office-log entries, and it
 * carries exactly two meeting endings: `meetingSurvived` →
 * `{kind: 'meeting', detail: 'survived'}` and `meetingLeftEarly` →
 * `detail: 'left'`. A *completed* meeting at the **CAB** venue fires neither —
 * `OfficeLayer.jsx` fires `cabApproved` for it, because §10.10's hearing pays
 * its own achievement and the largest meeting award in `OFFICE_XP_AWARDS` (40
 * against `meetingSurvived`'s 25) — and the funnel has no case for that kind.
 * So the Change Advisory Board, the end of the escalation ladder and the
 * biggest thing that can happen to a diagram in this fiction, left **nothing**
 * in the room's public memory, while walking out of the same hearing early was
 * recorded like any other room, because `meetingLeftEarly` does not branch on
 * venue. **The room kept every CAB you walked out of and forgot every CAB that
 * approved your change.**
 *
 * It is also the clearest case of `officeLogDigest.js`'s own test for what
 * earns a line — *something the whole office would plausibly know about by
 * lunchtime.* A board sign-off is the most public thing in the building; the
 * log was holding the paperwork and dropping the verdict.
 *
 * **It records, it does not trigger** (ADR-0010 consequence #4). Nothing here
 * re-raises the hearing, books a follow-up or nags. The entry changes what a
 * colleague's *next* line can be spoken from — the digest rides every office
 * request — and it cannot start one.
 *
 * **Why the write is here rather than in the funnel.** The funnel is keyed on
 * the event kind and has no `cabApproved` case; `rememberPairHuddle`
 * (`officeHuddleMemory.js`) is the precedent for exactly this shape and for
 * exactly this reason — a pair huddle closes from a phase that never fires
 * `huddled`, so the room's line is written beside the thing that happened
 * instead of inside the funnel that missed it. The log has six writers outside
 * `handleOfficeEvent` already (`officeMomentStore.js` × 3,
 * `useFloorPropUse.js`, `useFloorInterruptMemory.js`, `OfficeLayerSlot.jsx`),
 * so this is the house pattern and not a second composer.
 *
 * **And only this ending is written here**, which is the one rule a later
 * reader has to keep. `meetingSurvived` and `meetingLeftEarly` already reach
 * the funnel, so recording them again would say one thing twice — the
 * derive-once rule `useFloorPropUse` states for the coffee machine. If a
 * future change gives the funnel a `cabApproved` case, this write is the one to
 * delete, not to keep beside it.
 *
 * **One ternary, one place.** `OfficeLayer.jsx` had
 * `venue === MEETING_VENUE_CAB ? 'cabApproved' : 'meetingSurvived'` written out
 * at both endings — the same fact drawn twice, which is the defect shape
 * `docs/agents/domains/office.md` records for the remote sync's headset — and
 * at one of the two sites the CAB arm is **dead**: `handleEscalate` returns
 * early when `nextMeetingVenue(venue)` is `null`, which is precisely the CAB.
 * One named function is what stops the third ending from being written three
 * times.
 */

import { MEETING_VENUE_CAB } from '@archislop/shared';
import { MEETING_APPROVED_DETAIL } from './officeLogDigest.js';
import { recordOfficeLogEntry } from '../state/officeLogStore.js';

/*
 * A third value on the existing `meeting` kind rather than a sixteenth kind:
 * `meeting` already branches on `detail` (`survived` / `left`), so the
 * vocabulary `officeLogDigest.js` owns grows by a branch instead of by an entry
 * in `OFFICE_LOG_KINDS` and its privacy set. The name lives with the renderer
 * that speaks it, and is re-exported here so a writer and its sentence are one
 * import apart.
 */
export { MEETING_APPROVED_DETAIL };

/**
 * Settle a meeting that reached its end: name the office event it pays out,
 * and file the ending the funnel cannot.
 *
 * @param {string | undefined} venue the venue of the room that just wrapped
 *   (`MEETING_VENUES`).
 * @returns {'cabApproved' | 'meetingSurvived'} the office event for the caller
 *   to fire. The caller still fires it — XP, achievements and the funnel's own
 *   records are `handleOfficeEvent`'s business, and this function only adds the
 *   memory that was missing.
 */
export function rememberMeetingSurvived(venue) {
  if (venue !== MEETING_VENUE_CAB) return 'meetingSurvived';
  /*
   * No `colleagueId`: a hearing is a room, not a person, and the board is a
   * roster. The same bodiless-and-public split every other `meeting` line
   * takes — the office knows the board signed it off, never what was said in
   * there. No `detail` beyond the verdict either, so the log's
   * consecutive-duplicate collapse reads two approvals inside a minute as one,
   * which is the truthful reading of dismissing a hearing and immediately
   * re-opening it.
   */
  recordOfficeLogEntry('meeting', { detail: MEETING_APPROVED_DETAIL });
  return 'cabApproved';
}

export default rememberMeetingSurvived;
