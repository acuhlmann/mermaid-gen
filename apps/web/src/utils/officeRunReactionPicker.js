/**
 * Who reacts to a completed run, and how they arrive
 * (docs/office-continuity.md).
 *
 * One colleague. Prefer someone already in today's working memory who can
 * walk. Else the intersection who can both IM and walk. Never senior. Never
 * already away in a set piece. Path must exist for a walk. Otherwise IM-in-tray.
 *
 * Desk IM for this producer uses the same picker, skipping the path check.
 * Walk-by only happens when the caller asks for a walk *and* a path exists —
 * canned fallbacks stay IM (no fake walk from the walk-by bank).
 *
 * **The memory preference is absolute, and on its own it closed the channel.**
 * This producer fires up to `RUN_REACTION_SESSION_CAP` (5) times a session, and
 * every rung of the delivery ladder is called with `recordWorkingMemory: true`
 * — so whoever reacts gets a beat written on them, `listWorkingMemoryColleagueIds()`
 * sorts most-recent-beat-first, and the picker's own preference puts that same
 * person back at the head of the list for the rest of the day. Measured through
 * the real store over five reactions: **1 distinct reactor of the 3 eligible, in
 * every arm** (cold memory, cold memory + walk, and a day already underway).
 * Because working memory is day-scoped in `localStorage` rather than
 * session-scoped, a second visit on the same day inherits the same head. So the
 * preference written to make a reaction feel continuous with your day was the
 * thing turning three people into one.
 *
 * `reactedIds` is the fix and it is a **ladder, not a gate**: already-heard
 * names are only pushed to the back, so the picker still never goes silent and
 * an empty `reactedIds` reproduces the old ordering exactly. Rotation lives in
 * the caller's session state, not in a store — nothing here records anything
 * (ADR-0010), the same way `memoryIds` is read at fire time and passed in.
 */

import { CAST_TIERS } from './castTiers.js';
import { VISITOR_TILE, walkPathFrom } from './officeFloorPlan.js';

/**
 * Intersection of `OFFICE_IM_LLM_CAST` and the walkable office tier, minus
 * `russ` (he can IM, he does not walk for this producer). Do not use
 * `OFFICE_WALKBY_LLM_CAST` — that list is larger and includes people this
 * slice is not licensed to send.
 */
export const OFFICE_RUN_WALK_CAST = ['intern', 'scrumMaster', 'greybeard'];

const SENIOR = new Set(CAST_TIERS.senior);
const WALK_CAST = new Set(OFFICE_RUN_WALK_CAST);

function canWalkTo(id, youTile) {
  if (SENIOR.has(id)) return false;
  const path = walkPathFrom(id, youTile ?? VISITOR_TILE);
  return Array.isArray(path) && path.length >= 2;
}

/**
 * @param {{
 *   wantWalk?: boolean,
 *   awayIds?: Iterable<string>,
 *   youTile?: { x: number, y: number } | null,
 *   memoryIds?: string[],
 *   reactedIds?: string[]
 * }} args
 *   `reactedIds` is who has already reacted to a run **this session**. It
 *   re-orders the four tiers below; it never removes anybody, so a session
 *   longer than the eligible roster keeps reacting rather than going quiet.
 * @returns {{
 *   colleagueId: string | null,
 *   kind: 'walkby' | 'im',
 *   situation: 'runWalk' | 'run'
 * }}
 */
export function pickRunReactionColleague({
  wantWalk = false,
  awayIds = [],
  youTile = null,
  memoryIds = [],
  reactedIds = []
} = {}) {
  const away = new Set(awayIds);
  const reacted = new Set(Array.isArray(reactedIds) ? reactedIds : []);
  const eligible = OFFICE_RUN_WALK_CAST.filter((id) => !away.has(id) && !SENIOR.has(id));
  const memoryEligible = (Array.isArray(memoryIds) ? memoryIds : []).filter(
    (id) => WALK_CAST.has(id) && !away.has(id) && !SENIOR.has(id)
  );
  const unheard = (list) => list.filter((id) => !reacted.has(id));
  /*
   * The ladder, highest first. The last two rungs are the old two-list
   * preference verbatim, which is why an empty `reactedIds` is a provable
   * no-op: tier 1 is then `memoryEligible` and tier 2 is `eligible`.
   */
  const prefer =
    [unheard(memoryEligible), unheard(eligible), memoryEligible, eligible].find(
      (tier) => tier.length > 0
    ) ?? [];

  if (wantWalk) {
    const walker = prefer.find((id) => canWalkTo(id, youTile)) ?? null;
    if (walker) {
      return { colleagueId: walker, kind: 'walkby', situation: 'runWalk' };
    }
  }

  const speaker = prefer[0] ?? null;
  return { colleagueId: speaker, kind: 'im', situation: 'run' };
}
