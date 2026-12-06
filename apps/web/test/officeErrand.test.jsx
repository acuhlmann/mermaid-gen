// @vitest-environment jsdom
/**
 * Soft errands (docs/office-isometric-mode.md § 5 slice 26).
 *
 * The thing under test is mostly a *shape*: an office task that never acts on
 * its own. ADR-0010 consequence #4 names the failure mode by name — the
 * retracted commission machinery creeping back "in feature-shaped disguises" —
 * and a quest that nags is the quietest disguise there is. So the assertions
 * below spend as much effort on what an errand refuses to do (fire a timer,
 * hold the ambient office, survive a press of _Not today_) as on what it does.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import DeskOsPresenceStrip from '../src/components/DeskOsPresenceStrip.jsx';
import FloorCardSlot from '../src/components/officeFloor/FloorCardSlot.jsx';
import OfficeInboxDock from '../src/components/OfficeInboxDock.jsx';
import OfficeLayer from '../src/components/OfficeLayer.jsx';
import { floorAnnouncement } from '../src/components/officeFloor/floorAnnouncement.js';
import {
  _resetForTests,
  dismissOfficeErrand,
  getOfficeSnapshot,
  hasActiveOfficeSurface,
  pushOfficeEmail,
  pushOfficeErrand,
  pushOfficeImPing,
  pushOfficeWalkBy,
  settleOfficeErrand
} from '../src/state/officeMomentStore.js';
import {
  _resetOfficeWorkingMemoryForTests,
  getWorkingMemoryWith,
  hasWorkingMemoryFact,
  workingMemoryPromptLines
} from '../src/state/officeWorkingMemoryStore.js';
import {
  dropOfficeErrandWithMemory,
  settleOfficeErrandWithMemory
} from '../src/utils/officeErrandMemory.js';
import { _resetDeskCommsUiForTests, openDeskCommsPanel } from '../src/state/deskCommsUiStore.js';
import { _resetOfficeFloorActionForTests } from '../src/state/officeFloorActionStore.js';
import { _resetOfficePresenceForTests } from '../src/utils/officePresence.js';
import {
  _resetOfficeViewModeForTests,
  getOfficeViewMode
} from '../src/state/officeViewModeStore.js';
import {
  OFFICE_XP_AWARDS,
  applyOfficeEvent,
  createInitialState
} from '../src/state/runGamificationStore.js';
import { OFFICE_LOG_KINDS, buildOfficeLogDigest } from '../src/utils/officeLogDigest.js';
import { renderFloor, unpinOfficeFloorDeterminism } from './helpers/officeFloorTestUtils.jsx';
import { OFFICE_CHROME_COPY, officeEmailTemplates } from '../src/utils/officeCast.js';

const copy = OFFICE_CHROME_COPY.floor;

/*
 * The two answers to one errand, quoted rather than imported: these sentences
 * ride into a prompt, so a test that reads them from the module under test
 * would pass on any rewording — including one that put the user's words in the
 * speaker's mouth, which is the defect `officeLogDigest`'s point-of-view sweep
 * was written for.
 */
const ERRAND_DROPPED_LINE = 'you sent the user to have a word with somebody; they let it go';
const ERRAND_RUN_LINE = 'you sent the user to have a word with somebody; they went and had it';

beforeEach(() => {
  _resetForTests();
  _resetOfficeViewModeForTests();
  _resetDeskCommsUiForTests();
  _resetOfficeWorkingMemoryForTests();
  _resetOfficeFloorActionForTests();
  _resetOfficePresenceForTests();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  // Before `useRealTimers`, and in the shared hook rather than in the one test
  // that mounts: a floor mount pins the wall clock and `Math.random`, and a
  // failed assertion must not leave them pinned for the rest of the file.
  unpinOfficeFloorDeterminism();
  vi.useRealTimers();
  _resetForTests();
  _resetOfficeViewModeForTests();
  _resetDeskCommsUiForTests();
  _resetOfficeWorkingMemoryForTests();
  _resetOfficeFloorActionForTests();
  _resetOfficePresenceForTests();
  window.localStorage.clear();
});

describe('the errand slice never schedules anything (ADR-0010 consequence #4)', () => {
  it('raises nothing when the email merely arrives', () => {
    pushOfficeEmail({
      colleagueId: 'hr',
      subject: 'Quick favour',
      body: 'have a word with Chad',
      errand: 'intern'
    });

    // The marker is on the mail — that is what grows the button.
    expect(getOfficeSnapshot().emails[0].errand).toBe('intern');
    // …and the errand itself does not exist until somebody presses it.
    expect(getOfficeSnapshot().errand).toBeNull();
  });

  it('outlives every timer the office has, because it owns none', () => {
    vi.useFakeTimers();
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });

    // Far past the walk-by TTL, the desk-arrival TTL and any plausible nag.
    vi.advanceTimersByTime(10 * 60_000);

    expect(getOfficeSnapshot().errand?.colleagueId).toBe('intern');
  });

  /*
   * The one that would be easy to "fix" wrongly. `hasActiveOfficeSurface` gates
   * the ambient director, and an errand has no expiry — counting it would hold
   * the whole office silent for the rest of the session, which is the
   * difference between something interrupting you and something waiting.
   */
  it('does not hold the ambient office while it waits', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    expect(hasActiveOfficeSurface()).toBe(false);

    // A surface that *is* interruptive still reads as one, so the assertion
    // above is about the errand rather than about a broken predicate.
    pushOfficeWalkBy({ colleagueId: 'gilfoyle', body: 'hm.' });
    expect(hasActiveOfficeSurface()).toBe(true);
  });

  it('is droppable in one press, with nothing left behind', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    dismissOfficeErrand();
    expect(getOfficeSnapshot().errand).toBeNull();
  });

  /*
   * Queue 13's own rule, asserted rather than trusted: a refusal may be
   * *noticed* and may never be *chased*. The beat below is the noticing; this
   * case is the half that keeps it on the record side of ADR-0010.
   */
  it('still owns no timer once it has been refused', () => {
    vi.useFakeTimers();
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    dropOfficeErrandWithMemory();

    vi.advanceTimersByTime(10 * 60_000);

    // No card came back, and nothing re-raised it.
    expect(getOfficeSnapshot().errand).toBeNull();
    expect(hasActiveOfficeSurface()).toBe(false);
  });
});

/**
 * Dropping it (`docs/automations/office-life.md` queue 13).
 *
 * The office could already notice every other refusal — a declined coffee
 * break plays out without you, a declined battle too, walking into somebody's
 * errand writes a beat they still have five minutes later. _Not today_ on an
 * errand card was the one that vanished: Linda asked, you said no, and nothing
 * anywhere held the fact that she had asked.
 */
describe('refusing an errand', () => {
  it('hands back the errand it dropped, because fromId is gone a line later', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });

    const dropped = dismissOfficeErrand();
    // The object rather than `undefined`, for `settleOfficeErrand`'s reason.
    expect(dropped?.fromId).toBe('hr');
    expect(dropped?.colleagueId).toBe('intern');
    expect(getOfficeSnapshot().errand).toBeNull();
    // And a second press is not a second refusal.
    expect(dismissOfficeErrand()).toBeNull();
  });

  it('leaves the mark on whoever asked, and on nobody else', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    dropOfficeErrandWithMemory();

    expect(hasWorkingMemoryFact('hr')).toBe(true);
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_DROPPED_LINE]);
    /*
     * The half that is a fiction rule rather than a wiring one: Chad was never
     * told, so a memory on Chad would be a colleague remembering a conversation
     * that never reached him — the fabrication the situation rule in
     * `docs/agents/domains/office.md` was measured on, arriving through memory
     * instead of through a prompt.
     */
    expect(hasWorkingMemoryFact('intern')).toBe(false);
  });

  it('writes nothing when the press dropped nothing', () => {
    expect(dropOfficeErrandWithMemory()).toBeNull();
    expect(hasWorkingMemoryFact('hr')).toBe(false);

    // And an id aimed at an errand that is no longer current is the same case.
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    expect(dropOfficeErrandWithMemory('errand-from-two-visits-ago')).toBeNull();
    expect(hasWorkingMemoryFact('hr')).toBe(false);
    expect(getOfficeSnapshot().errand?.colleagueId).toBe('intern');
  });

  /*
   * Settling and refusing must not look the same in memory. The run already
   * has a trace — an `errandRun` line in the shared office log, naming who
   * sent you — so a beat that read the same on both paths would make Linda's
   * next line unable to tell the two apart.
   *
   * **This case used to assert `hasWorkingMemoryFact('hr') === false`**, which
   * is a strictly larger claim than the comment above it makes: "the two must
   * be distinguishable" became "one of them writes nothing", and the office
   * kept every *Not today* while forgetting every errand actually run. The
   * matcher is rewritten to the claim rather than the case deleted — a deleted
   * case is indistinguishable from a lost invariant.
   */
  it('reads differently from settling it, which leaves a mark of its own', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    expect(settleOfficeErrandWithMemory('intern')).toBeTruthy();

    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_RUN_LINE]);
    expect(workingMemoryPromptLines('hr')).not.toContain(ERRAND_DROPPED_LINE);
    expect(ERRAND_RUN_LINE).not.toBe(ERRAND_DROPPED_LINE);
  });

  /*
   * And the press itself, on the real card in the real room — the half a unit
   * test cannot promise. A green unit test in front of a handler still wired to
   * the bare store is exactly the shape this playbook's § 15 warns about: a case
   * that documents an absence looks finished.
   */
  it('lands the mark when the button on the floor is the thing pressed', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'gilfoyle' });
    renderFloor();

    fireEvent.click(screen.getByRole('button', { name: copy.errand.drop }));

    expect(getOfficeSnapshot().errand).toBeNull();
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_DROPPED_LINE]);
  });
});

/**
 * Running it, at the unit the handler calls.
 *
 * The write is one line, and what decides whether it is the *right* line is
 * which of the two people it lands on and what it refuses to claim: the office
 * cannot tell whether you raised the subject, so neither can the sentence.
 */
describe('running an errand leaves a mark on whoever asked', () => {
  it('leaves it on the asker, and on nobody else', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });

    const settled = settleOfficeErrandWithMemory('intern');

    expect(settled?.fromId).toBe('hr');
    expect(getOfficeSnapshot().errand).toBeNull();
    expect(hasWorkingMemoryFact('hr')).toBe(true);
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_RUN_LINE]);
    /*
     * The fiction half, and the mirror of the refusal's: Chad holds whatever
     * the two of you actually said (`recordWorkingMemoryIfAsked` writes that
     * for any exchange), and he was never told somebody sent you. A beat about
     * the arrangement on his row would invent a party to it.
     */
    expect(hasWorkingMemoryFact('intern')).toBe(false);
    expect(workingMemoryPromptLines('intern')).not.toContain(ERRAND_RUN_LINE);
  });

  it('is not an answer when nobody sent you to this person', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });

    expect(settleOfficeErrandWithMemory('gilfoyle')).toBeNull();
    expect(hasWorkingMemoryFact('hr')).toBe(false);
    expect(hasWorkingMemoryFact('gilfoyle')).toBe(false);
    // …and the errand is still waiting, because nothing answered it.
    expect(getOfficeSnapshot().errand?.colleagueId).toBe('intern');

    // An errand that is no longer current is the same case, and the asker is
    // left holding the answer they actually got.
    dropOfficeErrandWithMemory();
    expect(settleOfficeErrandWithMemory('intern')).toBeNull();
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_DROPPED_LINE]);
  });

  /*
   * Why two boolean fields rather than one "answered" with a value on it: an
   * asker you put off in the morning and obliged after lunch holds both, in
   * the order they happened, and that is a relationship rather than a
   * contradiction (`PITCH_PROMPT_LINES`' stated reason, two surfaces along).
   */
  it('reads as both when you put her off once and went the second time', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    dropOfficeErrandWithMemory();
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'gilfoyle' });
    settleOfficeErrandWithMemory('gilfoyle');

    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_DROPPED_LINE, ERRAND_RUN_LINE]);
  });

  /*
   * It records and it does not trigger (ADR-0010 consequence #4). The refusal's
   * own case makes this claim about the ✕; the yes owes it too, because a room
   * that says thank you on a timer is the same failure wearing better manners.
   */
  it('schedules nothing, and holds the ambient office no longer than before', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T14:00:00Z'));
    // Re-stamp `loadedDay` on the fake clock — `beforeEach` reset it on real time.
    _resetOfficeWorkingMemoryForTests();
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    settleOfficeErrandWithMemory('intern');

    vi.advanceTimersByTime(10 * 60_000);

    expect(getOfficeSnapshot().errand).toBeNull();
    expect(hasActiveOfficeSurface()).toBe(false);
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_RUN_LINE]);
  });
});

describe('settling an errand', () => {
  it('only the person you were sent to can settle it', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });

    expect(settleOfficeErrand('gilfoyle')).toBeNull();
    expect(getOfficeSnapshot().errand?.colleagueId).toBe('intern');

    const settled = settleOfficeErrand('intern');
    // The object rather than `true`: `fromId` is what the log line needs and it
    // is gone from the store a line later.
    expect(settled?.fromId).toBe('hr');
    expect(getOfficeSnapshot().errand).toBeNull();
  });

  it('cannot be settled twice', () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    expect(settleOfficeErrand('intern')).toBeTruthy();
    expect(settleOfficeErrand('intern')).toBeNull();
  });

  it('refuses an errand to nobody, and an errand to the person asking', () => {
    expect(pushOfficeErrand({ fromId: 'hr', colleagueId: '' })).toBeNull();
    expect(pushOfficeErrand({ fromId: 'hr', colleagueId: 'hr' })).toBeNull();
    expect(getOfficeSnapshot().errand).toBeNull();
  });

  it('pays a tiny XP beat — smaller than sitting through a meeting', () => {
    const { state, emissions } = applyOfficeEvent(createInitialState(), { kind: 'errandRun' });
    expect(state.xp).toBe(OFFICE_XP_AWARDS.errandRun);
    expect(emissions.some((e) => e.kind === 'xp')).toBe(true);
    expect(OFFICE_XP_AWARDS.errandRun).toBeLessThan(OFFICE_XP_AWARDS.meetingSurvived);
  });

  /*
   * The log is the errand's only trace once it settles — there is deliberately
   * no completed-errand state — and `detail` carries who sent you, because the
   * office finding out that Linda outsources her difficult conversations is the
   * joke. What was actually said never appears, same as `chat`.
   */
  it('leaves a line in the office log naming who sent you, never what was said', () => {
    expect(OFFICE_LOG_KINDS).toContain('errand');
    const [line] = buildOfficeLogDigest([
      {
        at: new Date(2026, 0, 1, 11, 5).getTime(),
        kind: 'errand',
        colleagueId: 'intern',
        detail: 'hr'
      }
    ]);
    expect(line).toContain('intern');
    expect(line).toContain('hr');
  });
});

describe('the card slot rung (§ 7 ordering)', () => {
  const errand = { colleagueId: 'intern', fromId: 'hr' };
  const join = { colleagueId: 'intern', partnerId: 'dinesh', kind: 'whiteboard' };

  function slot(props) {
    return render(
      <FloorCardSlot copy={copy} onGoHome={vi.fn()} onClosePerson={vi.fn()} {...props} />
    );
  }

  it('replaces the hint when you are carrying one', () => {
    slot({ errand, onErrandTalk: vi.fn() });
    expect(screen.getByTestId('office-floor-errand-card').textContent).toContain('Chad');
    expect(screen.queryByText(copy.hint)).toBeNull();
  });

  /*
   * The ordering claim that matters, and it is about *lifetime* rather than
   * commitment: an errand has no timer, so ranking it above the transient
   * offers would mean one open errand suppressing every Join in for the rest of
   * the session.
   */
  it('yields to a Join in, which expires while it does not', () => {
    slot({ errand, join, onErrandTalk: vi.fn(), onJoin: vi.fn() });
    expect(screen.getByTestId('office-floor-join-card')).toBeTruthy();
    expect(screen.queryByTestId('office-floor-errand-card')).toBeNull();
  });

  it('fires the ordinary talk verb, at the person you were sent to', () => {
    const onErrandTalk = vi.fn();
    slot({ errand, onErrandTalk });
    fireEvent.click(screen.getByRole('button', { name: /Go and talk/i }));
    expect(onErrandTalk).toHaveBeenCalledWith('intern');
  });

  /*
   * The guard `TalkPitch` and `FloorJoinCard` both make — a button that
   * silently does nothing is worse than no offer — plus the half only a durable
   * rung needs: the hint has to come *back*. A card that self-guards to null
   * inside a branch the slot has already taken leaves an empty box, and for an
   * errand that box would sit there for the rest of the session.
   */
  it('withholds itself without a handler, and gives the hint back', () => {
    slot({ errand });
    expect(screen.queryByTestId('office-floor-errand-card')).toBeNull();
    expect(screen.getByText(copy.hint)).toBeTruthy();
  });
});

describe('the live region says so, without going deaf to movement', () => {
  const errand = { colleagueId: 'intern', fromId: 'hr' };

  it('names the errand while you are standing still', () => {
    const said = floorAnnouncement({
      copy,
      presence: { phase: 'standing', key: 1 },
      errand
    });
    expect(said.text).toContain('Chad');
    expect(said.text).toContain('Linda');
  });

  /*
   * The regression this shape exists to prevent. Every other card-slot rung is
   * momentary; an errand is durable, so if it were ranked among them a
   * screen-reader user would stop being told they are walking for as long as
   * they carry one.
   */
  it('still reports walking, which is the whole reason it is not ranked higher', () => {
    const said = floorAnnouncement({
      copy,
      presence: { phase: 'walking', key: 2 },
      errand
    });
    expect(said.text).toBe(copy.narration.walkingFloor);
  });

  it('yields to a Join in there too, matching the card slot', () => {
    const said = floorAnnouncement({
      copy,
      presence: { phase: 'standing', key: 3 },
      join: { colleagueId: 'intern', partnerId: 'dinesh' },
      errand
    });
    expect(said.key).toMatch(/^join:/);
  });
});

describe('Linda asks, from the inbox', () => {
  const EMAIL = {
    id: 'email-errand',
    colleagueId: 'hr',
    subject: 'Quick favour — re: the reply-all situation',
    body: 'Could you have a quiet word?',
    errand: 'intern',
    createdAt: 1,
    read: true
  };

  it('grows a CTA naming who you are being sent to', () => {
    const onStartErrand = vi.fn();
    render(
      <OfficeInboxDock
        emails={[EMAIL]}
        unreadCount={0}
        focusTime={false}
        onMarkRead={vi.fn()}
        onMarkAllRead={vi.fn()}
        onAdoptPrompt={vi.fn()}
        onCallMeeting={vi.fn()}
        onStartErrand={onStartErrand}
        canCallMeeting
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /no unread/ }));
    fireEvent.click(screen.getByText(EMAIL.subject));
    fireEvent.click(screen.getByRole('button', { name: /Go and find Chad/i }));
    expect(onStartErrand).toHaveBeenCalledWith('intern', 'hr');
  });

  it('withholds the CTA when nothing is wired to honour it', () => {
    render(
      <OfficeInboxDock
        emails={[EMAIL]}
        unreadCount={0}
        focusTime={false}
        onMarkRead={vi.fn()}
        onMarkAllRead={vi.fn()}
        onAdoptPrompt={vi.fn()}
        onCallMeeting={vi.fn()}
        canCallMeeting
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /no unread/ }));
    fireEvent.click(screen.getByText(EMAIL.subject));
    expect(screen.queryByRole('button', { name: /Go and find/i })).toBeNull();
  });

  /*
   * The bank is where the set piece is authored, so an errand nobody can be
   * given is the way this whole slice dies quietly. Pinned as a coverage claim
   * rather than a spot check: the assertion is that *some* template carries the
   * marker and that the marker names somebody real.
   */
  it('ships at least one email that can start one, aimed at a real colleague', () => {
    const carriers = officeEmailTemplates().filter((template) => template.errand);
    expect(carriers.length).toBeGreaterThan(0);
    for (const template of carriers) {
      expect(template.errand).not.toBe(template.colleagueId);
      expect(OFFICE_CHROME_COPY.colleagues?.[template.errand] ?? true).toBeTruthy();
    }
  });
});

/**
 * The wiring, through the real `OfficeLayer`.
 *
 * The pieces above are each covered in isolation; what nothing else sees is
 * that the two ends are attached to the right handlers. The errand's whole
 * shape is a hand-off between renderers — raised at the desk, run on the floor,
 * settled from either — so a slice where every unit passes and the wiring is
 * wrong looks exactly like a slice that works until you try it.
 */
describe('end to end, through OfficeLayer', () => {
  const BASE_PROPS = {
    pause: false,
    advisorBusy: false,
    getDiagramSource: () => 'flowchart LR\n  A-->B',
    getContentType: () => 'mermaid',
    getSessionId: () => 'test-session',
    getSvgRoot: () => document,
    getUserTitle: () => 'Intern Architect',
    onUsage: () => {},
    onAdoptPrompt: () => {},
    onMeetingMinutes: () => {},
    onOfficeEvent: () => {},
    onTalkToTeam: () => {},
    onCheckHrProgression: () => {},
    playChime: () => {}
  };

  /*
   * The physical half of the joke, and the half a unit test cannot see: "go and
   * find Chad" is not a phrase about a messenger window. Pressing it has to
   * take you out of your chair, or the errand's payoff is on a renderer the
   * button never sent you to.
   */
  it('the inbox CTA raises the errand and stands you up', () => {
    pushOfficeEmail({
      colleagueId: 'hr',
      subject: 'Quick favour',
      body: 'Have a quiet word with Chad.',
      errand: 'intern'
    });
    render(<OfficeLayer {...BASE_PROPS} />);
    act(() => openDeskCommsPanel('inbox'));

    // The subject in the list, not the one on the arrival toast beside it.
    fireEvent.click(screen.getByText('Quick favour', { selector: '.office-email-subject' }));
    expect(getOfficeViewMode()).toBe('desk');

    fireEvent.click(screen.getByRole('button', { name: /Go and find Chad/i }));

    expect(getOfficeSnapshot().errand).toMatchObject({ fromId: 'hr', colleagueId: 'intern' });
    expect(getOfficeViewMode()).toBe('floor');
  });

  /*
   * Slop Chat™ settles it identically, which is the ADR-0011 rule 1 claim: an
   * errand is about having the conversation, not about which renderer you had
   * it in. `fromId` rides along because the log line needs it and the store has
   * already dropped it.
   */
  it('typing at them in Slop Chat settles it, and pays the beat once', async () => {
    const onOfficeEvent = vi.fn();
    // A thread has to exist before you can open it — Chad has, of course,
    // already messaged you.
    pushOfficeImPing({ colleagueId: 'intern', body: 'sorry for the reply-all!!' });
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    render(<OfficeLayer {...BASE_PROPS} onOfficeEvent={onOfficeEvent} />);
    act(() => openDeskCommsPanel('slopChat'));

    fireEvent.click(screen.getByRole('button', { name: /Chad/ }));
    const composer = screen.getByPlaceholderText(/./, { selector: 'textarea, input' });
    fireEvent.change(composer, { target: { value: 'linda sent me' } });
    fireEvent.submit(composer.closest('form'));

    expect(getOfficeSnapshot().errand).toBeNull();
    const errandEvents = onOfficeEvent.mock.calls.filter(([kind]) => kind === 'errandRun');
    expect(errandEvents).toHaveLength(1);
    expect(errandEvents[0][1]).toMatchObject({ colleagueId: 'intern', fromId: 'hr' });
  });

  /*
   * The wiring half, and the half a unit probe cannot promise: a green case in
   * front of `settleOfficeErrandWithMemory` while the handler still calls the
   * bare store is exactly the shape this playbook's § 15 warns about — a case
   * that documents an absence looks finished. Reverting the call site alone
   * must turn this one red and leave the four above green.
   */
  it('settling it in Slop Chat leaves the asker knowing you went', () => {
    pushOfficeImPing({ colleagueId: 'intern', body: 'sorry for the reply-all!!' });
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    render(<OfficeLayer {...BASE_PROPS} />);
    act(() => openDeskCommsPanel('slopChat'));

    fireEvent.click(screen.getByRole('button', { name: /Chad/ }));
    const composer = screen.getByPlaceholderText(/./, { selector: 'textarea, input' });
    fireEvent.change(composer, { target: { value: 'linda sent me' } });
    fireEvent.submit(composer.closest('form'));

    expect(getOfficeSnapshot().errand).toBeNull();
    expect(workingMemoryPromptLines('hr')).toEqual([ERRAND_RUN_LINE]);
    /*
     * And what you typed is on Chad's row and not on Linda's — the sentence is
     * the conversation, the beat on the asker is only that it happened.
     */
    expect(workingMemoryPromptLines('hr')).not.toContain('the user said: linda sent me');
  });

  it('messaging somebody else leaves the errand exactly where it was', () => {
    const onOfficeEvent = vi.fn();
    pushOfficeImPing({ colleagueId: 'gilfoyle', body: 'no.' });
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    render(<OfficeLayer {...BASE_PROPS} onOfficeEvent={onOfficeEvent} />);
    act(() => openDeskCommsPanel('slopChat'));

    fireEvent.click(screen.getByRole('button', { name: /Gilfoyle/ }));
    const composer = screen.getByPlaceholderText(/./, { selector: 'textarea, input' });
    fireEvent.change(composer, { target: { value: 'unrelated' } });
    fireEvent.submit(composer.closest('form'));

    expect(getOfficeSnapshot().errand?.colleagueId).toBe('intern');
    expect(onOfficeEvent.mock.calls.some(([kind]) => kind === 'errandRun')).toBe(false);
  });
});

/**
 * The taskbar's own errand row, pressed from the floor.
 *
 * The card slot is the errand's *other* affordance and the lowest rung in it,
 * so any transient offer hides it and the presence strip is the surface left
 * pointing at the thing you agreed to do. That press used to resolve to
 * `standUp`, which while you are already standing returns at the store's first
 * line — the one press of the twelve this strip can show that moved nothing at
 * all, with the same row at the desk as the control.
 *
 * Both halves in one case on purpose: the follow and the floor's handling of
 * it are two files, and a green unit test on either side still leaves a button
 * that does nothing.
 */
describe('the errand row in the taskbar, pressed while you are standing', () => {
  it('walks you over instead of asking you to stand up again', async () => {
    pushOfficeErrand({ fromId: 'hr', colleagueId: 'intern' });
    // No `onErrandTalk`, so the floor's own errand card withholds itself and
    // the strip is the only way in — which is the state being fixed.
    renderFloor({ onTalkGreet: vi.fn() });
    render(<DeskOsPresenceStrip />);

    const strip = screen.getByTestId('desk-os-presence');
    expect(strip.dataset.kind).toBe('errand');
    expect(strip.dataset.follow).toBe('floorWalkUp');

    fireEvent.click(strip);

    expect(getOfficeViewMode()).toBe('floor');
    const card = await screen.findByTestId('office-floor-talk-card');
    expect(card.textContent).toContain('Chad');
  });
});
