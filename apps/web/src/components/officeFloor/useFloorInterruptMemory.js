/**
 * An errand you walked into is still true five minutes later, and the room saw
 * it happen (`docs/automations/office-life.md` queue 2).
 *
 * The floor has been able to ruin somebody's coffee run since slice 18: you
 * claim the tile they were heading for, `goHome({ byYou: true })` turns them
 * round, and `officeFloorInterrupt.js` gives them a line about it. Then the trip
 * ends and **nothing anywhere remembers it happened.** So `useFloorDwell`'s
 * gate — ask the model only when this colleague has a fact about you, deal from
 * the canned deck otherwise (`useDeskActions.remarkTo`, `cap: 0`) — almost never
 * opened, and the person whose mug you cost them had forgotten you by the time
 * you walked over. A colleague who forgets being run into does not have a life;
 * they have a script with a pause in it.
 *
 * **This records, it does not trigger** (ADR-0010). Nothing here schedules a
 * moment, and the beat changes no timer: it changes how the *next* exchange goes
 * if you start one. That is the same self-limiting property that makes slice
 * 18's line safe — you cannot cause any of it sitting still.
 *
 * **The fact is the trip's; the quote is the room's.** Both writes used to hang
 * off `interruptSpeech`'s answer, which reads as the one-derivation rule and is
 * actually a record gated on a *translation*: that function returns `null`
 * whenever the bundle has no sayable line for the reaction
 * (`copy.interrupt[reaction]` missing, or every line in it carrying `{prop}`
 * with no prop name to fill), and `officeFloorInterrupt.test.js` pins that it
 * "goes quiet rather than throwing". Quiet was the right call for the balloon
 * and the wrong one for the memory: the collision happened, they turned round,
 * their hand is empty, and a locale that ships `floor` without `floor.interrupt`
 * would have the room forget all of it because nobody had written the sentence
 * in that language yet. So the two halves now come from two places — the
 * **fact** (`speakerId`, the reaction, the errand's prop, the leg) off the trip
 * that `interruptionFor` already decided, and the **quote** off `said`, when
 * there is one.
 *
 * **It still never quotes a line nobody heard.** `theirs` is `said.text` or it
 * is absent; there is no second derivation of the sentence and no fallback
 * phrasing invented here. What the model reads about the circumstance is
 * `INTERRUPTION_PROMPT_LINES` in `officeWorkingMemoryStore.js`, which is keyed
 * on the reaction and has always been that store's own copy rather than the
 * floor's — which is why a bank-less bundle still produces a usable beat.
 *
 * **It writes what the room drew, not a second derivation of it.** The reaction
 * and the prop are read off `wanderer.interrupted` / `wanderer.kind`, which is
 * exactly where `interruptSpeech` reads them from to build the balloon, so
 * working memory, the narrator and the figure still cannot disagree — the
 * one-derivation-two-consumers rule ADR-0011 rule 1 asks for, extended to a
 * third consumer.
 *
 * **The errand is part of the fact, not decoration.** `interruptedProp` is the
 * prop kind the trip was for, and it is what lets `unfinishedErrandFrom` send
 * somebody back for the coffee they never got. It changes nothing about the line
 * and nothing about the prompt: `workingMemoryPromptLines` reads `interrupted`
 * alone, because naming the machine in a sentence the model will read is a delta
 * the prompt cannot check (the situation rule in
 * `docs/agents/domains/office.md`). It is a fact for the floor, not a fact for a
 * mouth.
 *
 * **Two memories, one edge, one latch.** The beat is the victim's own and
 * nobody else's — the quote in it is a line they said to you. The office log is
 * the room's, and an interruption belongs there for the plainest reason any
 * entry in it does: it happens in the middle of an open-plan floor and the
 * person it happened to announces it out loud. Until the log entry existed, the
 * one event on this floor with the most witnesses was the only one a third
 * colleague could not mention — `officeLogDigest.js` was already carrying email
 * subjects on the argument that a subject line is what the office gossips
 * about. Both writes sit behind the same `seatId:leg` latch below, because one
 * collision is one fact however many memories hold it.
 *
 * **Which half goes where is the split `officeLogDigest.js` restates.** The
 * reaction (`gotIt` / `gaveUp`) is public — you can see from across the room
 * whether they went back empty-handed — and the prop is not named on either
 * side, so the two records can never disagree about which machine it was. The
 * line itself stays out of the log entirely: it was said to you.
 *
 * The dedupe key is `seatId:leg` rather than the line or the trip object.
 * `interrupted` is set on the same tick `leg` increments and survives into the
 * `lingering` update that follows, so keying on the trip's identity would write
 * the same beat twice — once when they turn round, once when they reach their
 * desk — and the second one is not a second interruption.
 */

import { useEffect, useRef } from 'react';
import { recordOfficeLogEntry } from '../../state/officeLogStore.js';
import { rememberWorkingMemoryBeat } from '../../state/officeWorkingMemoryStore.js';

/**
 * @param {{ seatId?: string, kind?: string, leg?: number,
 *   interrupted?: { reaction: string } | null } | null} wanderer
 * @param {{ text: string } | null | undefined} said
 * @returns {{ key: string, speakerId: string, reaction: string, quote?: string, propKind?: string } | null}
 */
function interruptBeatFromTrip(wanderer, said) {
  const reaction = wanderer?.interrupted?.reaction;
  if (!reaction) return null;
  const speakerId = wanderer.seatId;
  if (typeof speakerId !== 'string') return null;
  const leg = wanderer.leg ?? 0;
  const key = `${speakerId}:${leg}`;
  const quote = typeof said?.text === 'string' ? said.text : undefined;
  return { key, speakerId, reaction, quote, propKind: wanderer.kind };
}

/**
 * @param {{ speakerId: string, reaction: string, quote?: string, propKind?: string }} beat
 */
function writeInterruptMemoryBeat({ speakerId, reaction, quote, propKind }) {
  rememberWorkingMemoryBeat(speakerId, {
    /*
     * Absent rather than empty when the room had no words for it: the store's
     * normalizer drops a blank `theirs` anyway, and the beat is still a beat
     * because `interrupted` carries it. A quote nobody said is the one thing
     * this writer must never produce.
     */
    theirs: quote,
    interrupted: reaction,
    interruptedProp: propKind
  });
  /*
   * The room's half. `colleagueId` is who you walked into and `detail` is
   * which of the two reactions the floor drew, which is also what keeps the
   * log's consecutive-duplicate collapse honest here: two collisions with the
   * same person and the same outcome, back to back inside a minute, read as
   * one line — which is the truthful reading, since the second says nothing
   * the first did not — while ruining the errand and then catching them on the
   * way back stays two, because the reactions differ.
   */
  recordOfficeLogEntry('interrupt', {
    colleagueId: speakerId,
    detail: reaction
  });
}

/**
 * @param {{
 *   wanderer: { seatId?: string, kind?: string, leg?: number,
 *     interrupted?: { reaction: string } | null } | null,
 *   said?: { text: string } | null
 * }} options `wanderer` is `useFloorWander`'s trip and carries the fact;
 *   `said` is `OfficeFloor`'s `wandererSaid` and carries only the sentence,
 *   which a bundle without the bank does not have.
 */
export function useFloorInterruptMemory({ wanderer = null, said = null } = {}) {
  const written = useRef('');
  const beat = interruptBeatFromTrip(wanderer, said);
  const key = beat?.key ?? '';

  useEffect(() => {
    if (!key) {
      /*
       * Nothing in flight. Clearing here is what makes the key mean "this
       * interruption" rather than "this seat and leg number": a later trip by
       * the same person starts at `leg: 1` again, so a latch that never cleared
       * would silently swallow the second time you walked into them — the
       * failure being fixed here, one level up.
       */
      written.current = '';
      return;
    }
    if (written.current === key) return;
    written.current = key;
    writeInterruptMemoryBeat(beat);
    // Everything else is derived from the same trip as `key` and changes with
    // it; depending on `quote` as well would re-run this on a copy bundle swap
    // mid-linger and file the collision a second time in the new language.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- (reason: `key` is the identity of the fact being recorded; the reaction, prop and quote are its payload and are stable for a given key)
  }, [key]);
}

export default useFloorInterruptMemory;
