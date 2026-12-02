import { describe, expect, it } from 'vitest';
import { CAST_TIERS } from '../src/utils/castTiers.js';
import { VISITOR_TILE } from '../src/utils/officeFloorPlan.js';
import {
  OFFICE_RUN_WALK_CAST,
  pickRunReactionColleague
} from '../src/utils/officeRunReactionPicker.js';

describe('pickRunReactionColleague', () => {
  it('is the IM ∩ walk intersection, never senior', () => {
    expect(OFFICE_RUN_WALK_CAST).toEqual(['intern', 'scrumMaster', 'greybeard']);
    expect(OFFICE_RUN_WALK_CAST.some((id) => CAST_TIERS.senior.includes(id))).toBe(false);
  });

  it('walks when asked and a path exists', () => {
    expect(
      pickRunReactionColleague({
        wantWalk: true,
        youTile: VISITOR_TILE
      })
    ).toEqual({ colleagueId: 'intern', kind: 'walkby', situation: 'runWalk' });
  });

  it("prefers someone already in today's memory who can walk", () => {
    expect(
      pickRunReactionColleague({
        wantWalk: true,
        youTile: VISITOR_TILE,
        memoryIds: ['greybeard', 'intern']
      })
    ).toEqual({ colleagueId: 'greybeard', kind: 'walkby', situation: 'runWalk' });
  });

  it('never picks someone already away', () => {
    expect(
      pickRunReactionColleague({
        wantWalk: true,
        youTile: VISITOR_TILE,
        awayIds: ['intern', 'scrumMaster']
      })
    ).toEqual({ colleagueId: 'greybeard', kind: 'walkby', situation: 'runWalk' });
  });

  it('falls back to IM when a walk is not asked, using the same picker', () => {
    expect(
      pickRunReactionColleague({
        wantWalk: false,
        memoryIds: ['scrumMaster']
      })
    ).toEqual({ colleagueId: 'scrumMaster', kind: 'im', situation: 'run' });
  });

  it('rotates past somebody who has already reacted this session', () => {
    // The loop this closes: the delivery writes a working-memory beat on
    // whoever reacted, `listWorkingMemoryColleagueIds()` sorts most-recent
    // first, and an absolute memory preference then re-picks the same person
    // for the rest of the day.
    expect(
      pickRunReactionColleague({
        wantWalk: true,
        youTile: VISITOR_TILE,
        memoryIds: ['greybeard'],
        reactedIds: ['greybeard']
      })
    ).toEqual({ colleagueId: 'intern', kind: 'walkby', situation: 'runWalk' });
  });

  it('never goes quiet once everybody eligible has been heard — it is a ladder, not a gate', () => {
    expect(
      pickRunReactionColleague({
        wantWalk: false,
        memoryIds: ['greybeard'],
        reactedIds: OFFICE_RUN_WALK_CAST
      })
    ).toEqual({ colleagueId: 'greybeard', kind: 'im', situation: 'run' });
  });

  it('an empty reactedIds is the old ordering, exactly', () => {
    const args = { wantWalk: true, youTile: VISITOR_TILE, memoryIds: ['greybeard', 'intern'] };
    expect(pickRunReactionColleague({ ...args, reactedIds: [] })).toEqual(
      pickRunReactionColleague(args)
    );
  });

  it('spreads a whole session over the eligible roster instead of one voice', () => {
    // Replays the session the hook drives: every pick is fed back as both the
    // freshest memory row (what the beat does) and a reacted id.
    const reacted = [];
    for (let i = 0; i < 5; i += 1) {
      const pick = pickRunReactionColleague({
        wantWalk: false,
        memoryIds: reacted.length > 0 ? [reacted.at(-1)] : [],
        reactedIds: reacted
      });
      reacted.push(pick.colleagueId);
    }
    expect(reacted).toHaveLength(5);
    expect(new Set(reacted).size).toBe(OFFICE_RUN_WALK_CAST.length);
    // The first reactor is untouched by rotation — that is the control.
    expect(reacted[0]).toBe('intern');
  });

  it('stays silent when the whole intersection is away', () => {
    expect(
      pickRunReactionColleague({
        wantWalk: true,
        awayIds: OFFICE_RUN_WALK_CAST
      })
    ).toEqual({ colleagueId: null, kind: 'im', situation: 'run' });
  });
});
