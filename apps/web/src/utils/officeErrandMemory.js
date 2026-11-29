/**
 * Answering an errand leaves a mark on whoever asked — either way
 * (`docs/automations/office-life.md` queue 13, and question 1's inverse at the
 * same door).
 *
 * Every refusal on this floor had content except this one. A declined coffee
 * break keeps its cast and plays out in the kitchen without you (§ 5 slice 28);
 * a declined battle does the same; walking into somebody's errand writes a beat
 * they still have five minutes later (`useFloorInterruptMemory`). _Not today_
 * on an errand card called `dismissOfficeErrand` and that was the end of it:
 * Linda asked you to go and have a word with Chad, you said no, and the office
 * held no fact about having asked. **A room that asks and never notices the
 * answer is a room that was only ever reciting.**
 *
 * **It records, it does not trigger** (ADR-0010 consequence #4). Nothing here
 * schedules a reminder, re-raises the card or nags — which is the whole reason
 * an errand is droppable in one press with no confirmation. A refusal that gets
 * chased is auto-fix-on-idle wearing a lanyard, and the beat below cannot chase
 * anything: it changes how the *next* exchange with the asker goes, if you start
 * one.
 *
 * **The beat lands on the asker and nowhere else.** `fromId` is the one person
 * who knows the errand existed — they are the one still waiting for it. Writing
 * it on `colleagueId` as well would give the person you never spoke to a memory
 * of a conversation that never reached them, which is the fabrication the
 * situation rule in `docs/agents/domains/office.md` was measured on, arriving
 * through memory instead of through a prompt.
 *
 * **Why a function and not a line in a handler.** The drop button lives on the
 * floor today, but what a refusal costs is renderer-agnostic (ADR-0011 rule 1):
 * if the desk ever grows a way to drop an errand it calls this, rather than
 * re-deriving the same write beside a second button. It is also why the store
 * returns the dropped errand instead of writing the beat itself — the store
 * records state, and memory has one writer per edge.
 */

import { dismissOfficeErrand, settleOfficeErrand } from '../state/officeMomentStore.js';
import { rememberWorkingMemoryBeat } from '../state/officeWorkingMemoryStore.js';

/**
 * Drop the errand you are carrying, and leave the asker knowing you did.
 *
 * @param {string} [id] the errand's id, when a caller holds one — the store
 *   ignores a drop aimed at an errand that is no longer current.
 * @returns {{id: string, fromId: string, colleagueId: string, createdAt: number} | null}
 *   the errand that was dropped, or `null` when there was nothing to drop. A
 *   `null` writes no beat: a press that dropped nothing is not a refusal.
 */
export function dropOfficeErrandWithMemory(id) {
  const dropped = dismissOfficeErrand(id);
  if (!dropped) return null;
  rememberWorkingMemoryBeat(dropped.fromId, { errandDropped: true });
  return dropped;
}

/**
 * You said something to the person you were sent to see, and the asker is left
 * knowing you went.
 *
 * **This file said "every refusal on this floor has content except this one"
 * and was read as though the refusal were the only answer worth a fact.** The
 * reading it licensed is the asymmetry `officeSceneJoinMemory.js` and
 * `acceptOfficeMeetingInviteWithMemory` were each written to close one door
 * further along: the office kept every *Not today* and forgot every errand
 * actually run, so Linda remembered the version of you who let it go and was a
 * stranger to the version who went. A room that keeps every no and forgets
 * every yes is keeping score of itself rather than remembering you.
 *
 * **It records, it does not trigger** (ADR-0010 consequence #4), exactly like
 * its twin: the beat changes how the *next* exchange with the asker goes, if
 * you start one, and nothing here thanks you, re-raises anything or schedules a
 * follow-up.
 *
 * **The beat lands on the asker and nowhere else**, and the reason is the
 * mirror of the drop's rather than the same sentence. The person you were sent
 * to holds the conversation itself — `recordWorkingMemoryIfAsked` writes
 * `yours` / `theirs` on them as it would for any other exchange — and the one
 * thing they were never told is that somebody sent you. A beat about the
 * arrangement on *their* row would invent a party to it.
 *
 * **It returns the settled errand rather than paying for it.** `fromId` is gone
 * from the store a line later and the caller needs it for `onOfficeEvent`, so
 * the XP beat and the office log keep their single funnel — the split
 * `settleOfficeErrand` already draws, and the reason this is a function beside
 * the store rather than a line inside it.
 *
 * @param {string} [colleagueId] who you just said something to
 * @returns {{id: string, fromId: string, colleagueId: string, createdAt: number} | null}
 *   the errand that was settled, or `null` when this was not who you were sent
 *   to see. A `null` writes no beat: saying something to somebody nobody sent
 *   you to is not an errand run.
 */
export function settleOfficeErrandWithMemory(colleagueId) {
  const settled = settleOfficeErrand(colleagueId);
  if (!settled) return null;
  rememberWorkingMemoryBeat(settled.fromId, { errandRun: true });
  return settled;
}

export default dropOfficeErrandWithMemory;
