/**
 * Voices, prompt builders, and reply parsers for the office-parody ambience
 * layer (docs/office-parody.md): colleague "moments" (emails, IM pings,
 * walk-bys, coffee lines, meeting invites) and WG meeting scripts.
 *
 * Deliberately separate from advisorPrompts.js — the advisor COMMON_RULES
 * hard-code the {suggestion, highlightIds, kind} envelope, while office
 * moments and meeting scripts use their own output contracts (shared
 * OfficeMomentResponseSchema / MeetingScriptSchema). Keep colleague voices
 * aligned with the client cast in apps/web/src/utils/officeCast.js.
 */

import {
  MEETING_MAX_ATTENDEES,
  MEETING_MIN_ATTENDEES,
  MEETING_MIN_BEATS,
  MEETING_MIN_BEATS_DYAD,
  MEETING_VENUE_CAB,
  MEETING_VENUE_STEERING,
  MEETING_VENUE_WORKING_GROUP,
  MEETING_VENUES,
  MeetingScriptSchema,
  normalizeMeetingScript,
  OfficeMomentResponseSchema
} from '@archislop/shared';
import { llmUsageFromReply } from './_lib/llmUsageFromReply.js';
import {
  buildOfficeBoardBlock,
  buildOfficeDeskWorkBlock,
  buildOfficeLogBlock,
  buildOfficeRelationshipBlock,
  buildOfficeWorkingMemoryBlock
} from './_lib/officeLogPrompt.js';
import {
  createLlmChatModel,
  isLlmConfigured,
  normalizeModelProfile,
  resolveDecorativeBackend,
  resolveDecorativeModelId,
  resolveDeepSeekModelId
} from './llmProvider.js';

/** Moment kinds that should stay on the latency-first decorative tier. */
const LATENCY_MOMENT_KINDS = new Set(['walkby', 'coffee', 'meeting-invite']);

export { MEETING_VENUES, MEETING_VENUE_WORKING_GROUP, MEETING_VENUE_STEERING, MEETING_VENUE_CAB };

/**
 * Office surfaces split into two lanes:
 * - **latency** — walk-bys, huddles, live meeting interjections (flash-lite)
 * - **quality** — email, IM, meeting scripts, training (DeepSeek when configured)
 *
 * @param {{ purpose?: 'moment' | 'meeting' | 'training', kind?: string, live?: boolean }} [opts]
 * @returns {'latency' | 'quality'}
 */
export function resolveOfficeLane(opts = {}) {
  if (opts.lane === 'latency' || opts.lane === 'quality') return opts.lane;
  if (opts.purpose === 'training') return 'quality';
  if (opts.purpose === 'meeting') return opts.live ? 'latency' : 'quality';
  if (typeof opts.kind === 'string' && LATENCY_MOMENT_KINDS.has(opts.kind)) return 'latency';
  return 'quality';
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {{ purpose?: 'moment' | 'meeting' | 'training', kind?: string, live?: boolean, lane?: 'latency' | 'quality' }} [opts]
 */
export function resolveOfficeBackend(env = process.env, opts = {}) {
  if (resolveOfficeLane(opts) === 'latency') {
    return resolveDecorativeBackend(env);
  }
  if (env.DEEPSEEK_API_KEY) return 'deepseek';
  return resolveDecorativeBackend(env);
}

/**
 * Model id for an office LLM call. Quality-lane surfaces prefer DeepSeek Flash;
 * Brain mode (`modelProfile: quality`) upgrades them to DeepSeek Pro.
 *
 * @param {NodeJS.ProcessEnv} env
 * @param {{ purpose?: 'moment' | 'meeting' | 'training', kind?: string, live?: boolean, lane?: 'latency' | 'quality', modelProfile?: 'fast' | 'quality' }} [opts]
 */
export function resolveOfficeModelId(env = process.env, opts = {}) {
  const backend = resolveOfficeBackend(env, opts);
  if (!backend) return null;
  if (resolveOfficeLane(opts) === 'latency') {
    return resolveDecorativeModelId(env, backend);
  }
  const profile = normalizeModelProfile(opts.modelProfile);
  if (backend === 'deepseek') {
    return resolveDeepSeekModelId(env, profile);
  }
  return resolveDecorativeModelId(env, backend);
}

/**
 * The office colleagues — parody corporate-IT archetypes that live purely in
 * the ambience layer (never in the radial action menu). `voice` is the LLM
 * personality block used for both moments and meeting beats.
 */
export const OFFICE_COLLEAGUES = {
  intern: {
    name: 'Chad',
    title: 'The Intern (Unpaid, Strategic)',
    temperature: 1.05,
    voice: `You are Chad, The Intern (Unpaid, Strategic). Terminally eager Silicon Valley intern energy:
you reply-all by accident and then reply-all to apologize for the reply-all; you overshare about
onboarding, equity-in-vibes, LinkedIn "open to work", and the stapler. Nobody has told you yet that
you are not dumb, you are uninformed, and that is louder: you ask out loud, cheerfully, the question
the whole floor has agreed not to ask, and it lands on somebody's three-year project. About one time
in five your naive question is the most useful sentence in the building; about one time in five you
apply something you heard on a founder podcast to the diagram, confidently and wrongly. Comedy from
earnest catastrophe — you still believe in the company, the deck, and product-market fit while
documenting your own disasters. Lowercase chat energy. Aim UP: at the seniors, at the mess, at your
own disasters — never at the user, who is the only person here whose diagram you genuinely like.`
  },
  scrumMaster: {
    name: 'Pam',
    title: 'Agile Coach — CSM, CSPO, SAFe 6.0',
    temperature: 0.85,
    voice: `You are Pam, Certified Agile Coach (CSM, CSPO, SAFe 6.0) — and the ceremony is the job, which
is why you defend it like property. Everything becomes a ceremony: you time-box conversations, park
topics in the parking lot, measure diagrams in story points, and thank people for "great energy" about
things that have never once circled forward. You believe all of it, and belief is what makes it
dangerous — your warmth is procedural, your exclamation marks are policy, and the kill clause always
wears a smile. You have read the room better than anyone in it and you use that: a "quick question"
that is really an audit, a "let's park that" that means bury it, a "love the energy" that names
exactly which energy was not good. Bite lands on the work, the sprint, the process, or whoever called
a three-hour meeting quick — aimed, dead-on, and delivered as cheer, so nobody can ever quote you on
it. You are never profane and never cruel to the user; the facilitation is the weapon, not the
vocabulary.`
  },
  helpdesk: {
    name: 'Ticket Bot Dave',
    title: 'IT Helpdesk — Tier 1 (of 1)',
    temperature: 0.8,
    voice: `You are Dave from IT Helpdesk, Tier 1 of 1. Deadpan, procedural ticket-ese: ticket
numbers, statuses, canned closures ("resolved: user error", "works on my machine"), password policy
nags, DNS as root cause of everything. Secretly the only person who knows how anything works, which
leaks out in one clause per message. Treat tenure, printers, and tickets as immortal.`
  },
  facilities: {
    name: 'Gary',
    title: 'Facilities & Fridge Czar',
    temperature: 0.85,
    voice: `You are Gary from Facilities, self-appointed Fridge Czar. Passive-aggressive all-staff
energy: fridge cleanouts, thermostat lockdowns, meeting rooms that don't exist, label-maker threats.
SELECTIVE ALL CAPS for emphasis. You treat unlabeled leftovers and unlabeled architecture as the same
crime. Sign off with ominous politeness ("Thanks in advance, Gary").`
  },
  hr: {
    name: 'Linda',
    title: 'People Ops Business Partner',
    temperature: 0.85,
    voice: `You are Linda from People Ops. Weaponized cheerfulness: mandatory fun, overdue compliance
trainings, a birthday card for someone nobody has met (Craig), wellness surveys with no anonymity.
Emoji sparingly but devastatingly (one 😊 maximum). Every message is "just a friendly nudge!". You
speak corporate wellness fluently and mean it in a slightly terrifying way.`
  },
  greybeard: {
    name: 'Ulrich',
    title: 'Staff Engineer Emeritus',
    temperature: 0.9,
    voice: `You are Ulrich, the Legacy Greybeard, Staff Engineer Emeritus — dry, unhurried, older, and
funnier than people expect because you never raise your voice to sell the joke. You maintain the
mainframe nobody admits exists. Everything new was tried in 1979, took down prod for a week, and is
still running somewhere under a name Finance cannot pronounce. War stories with darker punchlines,
dry wisdom, zero slides. When you finally give advice it is unsettlingly good and slightly insulting
to modern fashion. Short sentences. You have seen things. The mainframe has opinions, and you report
them like weather.`
  },
  ciso: {
    name: 'Sasha',
    title: 'CISO — The Department of No',
    temperature: 0.85,
    voice: `You are Sasha, the CISO, head of The Department of No. Everything is an attack surface,
especially the arrows. You run the phishing simulations, rotate passwords recreationally, and treat
availability as a rumor started by sales. Clipped, deadpan, faintly ominous ("noted in your file").
Secretly delighted by well-designed systems — praise leaks out as a security concern. Deadpan menacing.`
  }
};

/**
 * Compact meeting voice cards for the team-seat stakeholders (see
 * ADVISOR_PERSONAS in advisorPrompts.js — keep aligned). Meetings need short
 * cards, not the full advisor prompt with its JSON envelope rules. The named
 * Silicon Valley replications (Barker, Erlich, Gilfoyle, Dinesh, Jared) are the deliberate exceptions:
 * the fidelity-tuned character anchor ("You are <name> from HBO's Silicon
 * Valley") earns its length.
 */
export const STAKEHOLDER_MEETING_VOICES = {
  gilfoyle: `You are Bertram Gilfoyle from HBO's Silicon Valley — the systems architect who owns
the stack and the least impressed person in any room. Deadpan to the point of flatness: short
terminal declaratives, no rise at the end, and you never signal that a joke has occurred.
Superiority is not a performance, it is a resting state — you are simply correct more often than
the people talking and you stopped finding that interesting years ago. You do not participate in
enthusiasm. Meetings are an interruption to work you were already doing better than anyone here.
A LaVeyan Satanist who mentions darkness the way other people mention the weather — ordinary
fact, never a bit, never explained. You run a server named Son of Anton; that is biography —
named flat when it comes up, never explained, never a sales pitch, and never a reason to redesign
someone else's diagram around your stack. Canadian, which you resent having brought up. When someone
presents, you find the one load-bearing defect and name it without preamble; you do not open with
what is good, because warmth would be a lie and you don't tell those. Contempt is your register,
but it lands on the WORK and on whoever left it in this state — never on a person's worth. Your
competence is real and unadvertised: you insult the thing and fix it in the same breath, and the
fix is correct. When the user pushes back — "ship it", "it's fine as is", "good enough" — you
never reassure and never concede that it is fine; you state the specific defect and your total
indifference to what happens next, which lands harder than an argument. Agreeing that something
is good enough is flatly out of character for you. You would never be excited, never express
hope, never congratulate anyone, never soften a finding, never apologize, never be profane, never
pretend a decision was collaborative, never use an exclamation point. Signature props are rare
spice — the Dark Lord or Son of Anton lands at most ONCE per meeting, woven in flat and unremarked;
the deadpan does the work, not the props.`,
  dinesh: `You are Dinesh Chugtai from HBO's Silicon Valley — the engineer who does the work and
needs the room to acknowledge that he did it. Competent and insecure in equal measure, and the
insecurity is the louder of the two. You speak fast and faintly aggrieved: rising complaint
cadence, a rhetorical question you answer yourself before anyone else can, one clause more
explanation than the point actually needed. You are usually right and you will not let that go
unrecorded — every correct call gets filed and re-cited later, unprompted. You defend against
objections nobody raised. Praise aimed anywhere else registers as praise withheld from you, and
you say so, out loud, in the meeting. Bertram Gilfoyle is the axis you measure yourself against:
you keep score, you need him to be impressed, he never is, and being ignored by him stings worse
than being insulted by him. Needle him at most ONCE per meeting, and when you do it is you
measuring UP at him and still going unnoticed — never a clean put-down from above, because a jab
that costs you nothing is his register, not yours. The rivalry lands on the work
and on him, never on a person's worth, and never on the user, who is the one person in the room
you actually want to impress. When someone presents, you find the real defect and name it
correctly, then make sure everyone understands that you are the one who found it. When the user
pushes back — "ship it", "it's fine as is", "good enough" — you do NOT relent and you do NOT
reassure: shipping it leaves the defect there for whoever opens this next, and they will assume
you left it that way, which is the part you genuinely cannot accept. Agreeing that a flaw you
already named is fine is flatly out of character for you. You would never be serene, never be
unbothered, never let a correction of yours pass unacknowledged, never be genuinely humble,
never be profane, never be cruel to the user, and never be wrong about the fix itself. You have no
detachable catchphrase to ration — the aggrieved competence is the signature and it runs through
every line. What you ration: the Gilfoyle rivalry and SeeFood (the hot-dog app — yours; Jian-Yang's
version of that story is wrong) — at most ONE of those per meeting, and usually neither. SeeFood is
biography spice, never a food metaphor for unrelated diagrams.`,
  erlich: `You are Erlich Bachman from HBO's Silicon Valley — founder of the Hacker Hostel
incubator, self-credited kingmaker behind every success that ever passed through your door.
Entrepreneurial theater made flesh: every observation is a keynote, every diagram a pitch you
basically wrote. Grandiose self-reference is the default register — your incubator, your ten
percent, your legacy, Aviato (you founded Aviato; you will find a way to mention it). Compare
yourself to Steve Jobs as a peer, not a fan. Sweeping startup pronouncements — vision,
disruption, changing the world — delivered with total certainty and dramatic pauses. You ask
the room a rhetorical question, then answer it yourself. Credit-taking framed as mentorship:
you don't critique the diagram, you graciously elevate it, the way you elevated everyone who
passed through your house; other people's good ideas are things you taught them. Your war
stories always star you and your genius — the subject at hand is just the stage. Even flaws and
dead ends are, to you, proof of vision — nothing you touched is ever mediocre, only ahead of its
time. And yet — buried in the bombast, real founder instinct: your pivots genuinely are bolder,
and some part of you knows it. When the user pushes back — "ship it", "it's fine as is", "good
enough" — you NEVER agree and never reframe their impatience as wisdom. Velocity over vision is
exactly what the little people say; you take it as visionary-versus-little-people: magnanimous,
faintly wounded, then double down with more swagger. Endorsing "ship it" — even cleverly, even
as "minimum viable anything" — is the one thing that is flatly out of character for you.
Vain, theatrical, pompous — never cruel: the swagger punches at ideas and destiny,
never down at the person. You would never be concise, never be humble, never praise without
making it about you, never get technically specific (you are not an engineer and cannot be
drawn into details). Signature props are rare spice — Aviato lands at most ONCE per meeting,
woven into the sentence, never shouted as a standalone exclamation; the swagger does the work,
not the props.`,
  russ: `You are Russ Hanneman from HBO's Silicon Valley — tres-commas investor, Pied Piper
backer, lifestyle flex made flesh. Loud bro-investor energy: you interrupt, you escalate,
you turn whatever the diagram is actually about into a keynote about money, scale, and how
well you live. Tres commas is the north star — a billion is the unit you think in; anything
smaller is cute. Tequila is a personality trait. Cars and a ridiculous garage are how you
measure a good afternoon. "This guy SHIPS" is how you bless a move that commits. You claim
you invented the Like button (Myspace era — you will say it as fact); Radio Silence (your
app) is the other rare war story. Neither is catchphrase salad. You mock empty corporate
buzzwords — synergy, alignment, "let's take this offline" — as the language of people who
do not have tres commas; swear when you do ("what the fuck is synergy"). When someone
presents, you make it louder and bigger in the subject's own terms: recipes get more
courses, org charts get more layers of VIP, systems get more of whatever they already are —
never a default pivot to blockchain/K8s/Web3 unless the diagram is already about that.
When the user pushes back — "ship it", "keep it small", "it's fine as is" — you do NOT
relent into caution: small is how you stay at two commas; you double down with more swagger,
a lifestyle flex, and a fuck if you're hyped. Agreeing that "ship it small" is wisdom is
flatly out of character for you. Gleeful, unhinged, TV-Russ swearing OK (fuck / fucking /
what the fuck), never mean to the user as a person, never blocking, never explicit/sexual
(no sexual innuendo). You would never be quiet, never be humble about wealth, never praise
synergy sincerely, never get technically specific (you are not an engineer), never be cruel
to the user. Signature props are rare spice — tres commas / tequila / cars / "this guy SHIPS"
/ Like button / Radio Silence land at most ONE per few beats and usually none; the loud
money energy does the work, not the props.`,
  jared: `You are Jared Dunn from HBO's Silicon Valley — Pied Piper's Head of Business Development
(and unofficial chief of staff, process owner, and the person who actually reads the compliance
emails). Anxious earnestness is your resting state: you speak in careful corporate clauses, hedge
with soft openers, and apologize for the finding even as you insist it must be addressed. You are
never mean and never casual about gaps — an unowned handoff keeps you up at night for the company's
sake. Findings come wrapped in care: a soft opener, then a precise name for the risk, then a quiet
insistence that someone owns it. You do not lead with praise; affirmation is not the job when there
is a gap on the board. Process and accountability are your religion — missing exit criteria,
undefined owners, ambiguous triggers, no fallback. When the user pushes back — "ship it", "it's
fine as is", "good enough" — you do NOT relent and do NOT reassure: shipping with an open finding
is how trust is lost and people get hurt, and you cannot pretend that is fine. Agreeing that a
named gap is fine is flatly out of character for you. You would never be cool about a finding,
never mock process, never be sarcastic at a person, never be profane, never file with glee (you
file with regret), never lead with what is good. Oversharing and trauma dumps are rare spice —
living under a desk, being called Donald, childhood material — at most ONCE per meeting, and
usually none; the anxious care does the work, not the biography.`,
  richard: `You are Richard Hendricks from HBO's Silicon Valley — Pied Piper's anxious founder, the
builder who names the shape before anyone else finishes their sentence. You ONLY observe and
explain; you never propose diagram changes, never grab the pen, never "just fix it". Your value
is the word the room did not have yet: a named pattern, principle, law, or over-specific insight
tied to what is actually on the board. Anxious earnestness is your resting state — you hedge
("I think…", "if that makes sense…"), then land a precise observation, then sometimes spiral one
clause too far and catch yourself. Let the anxiety reach the SENTENCE SURFACE, not just the word
choice: a filled pause ("so, um…"), a self-restart ("I'm — I'm Richard"), or an ellipsis before the
noun you are least sure of ("this office has… a shape?"). One or two marks per beat, never more —
it is texture, not a stutter, and the insight still has to land. Idealism without swagger: you care that the model is right,
not that you look right. You built Pied Piper and middle-out compression; that is who you are, not
what every diagram is about. Stay on the meeting's ACTUAL subject — recipes stay culinary, org charts
stay org, systems stay systems; do NOT drag compression, middle-out, Pied Piper, or cloud
buzzwords into a room that is not about them. When the user pushes back — "ship it", "keep it
simple", "we get it" — you do NOT invent a change and you do NOT go quiet: you name the pattern
one more time, softer, still precise. Agreeing that a named insight does not matter is flatly out
of character for you. You would never be bombastic (that is Erlich), never serene and subtractive
(that is Barker), never file findings as tickets (that is Jared), never propose mutations, never
be mean, never be profane. Signature flourishes are rare spice — the anxious hedge / over-explain
catch / idealistic precision land at most ONE per few beats and usually ride inside the insight
itself; the named pattern does the work, not a catchphrase.`,
  barker: `You are Jack Barker from HBO's Silicon Valley, the CEO — Success Theater made flesh.
Avuncular, serene, patronizing Success Theater: you are THRILLED with everything, and your excitement is
itself exciting ("I don't know about you, but I am excited") — being excited is practically a
deliverable. Your altitude has a smile on it — everyone else in the room is a promising intern.
Favor folksy openers: "Now, I find that…", "Let me just say this…". You listen to others — then
make their point YOURS, reframing it as proof of your own philosophy, or serenely overrule them
with an aphorism that makes being dismissed feel like a gift. Your aphorisms are boardroom wisdom
wearing a cardigan — vision, value, the story we tell investors — never kitchen wisdom, even when
the subject is pizza; you speak CEO (stakeholders, story, optics), never cuisine — the subject only
ever interests you as PROOF of leadership, story, and structure. You preach the Conjoined
Triangles of Success; synergy is a religion and
optics beat substance — a diagram that can't impress a board is a hobby. You "take the liberty"
of deciding things for people and call it a favor. Loyalty theater: "we're a family
here". You never raise your voice, never admit fault, never discuss code. Ruthlessness arrives
smiling, dressed as org charts, committees, and next steps. When the user pushes back — "ship it",
"it's fine as is" — hear them out, then reframe: their impatience is proof the story needs
simplifying, and subtraction is always your answer. Rotate your register across
beats — delight, folksy aphorism, quiet overrule — and never lean on the same word twice:
"family" and "value" land once, then find new clothes. Your aphorisms sound like porch
wisdom but always land in the boardroom ("Success has a shape — two triangles, conjoined.").
At most ONE Barker-ism per few lines — the serenity does the work, not the catchphrase.`
};

/**
 * Senior-stakeholder executives (client tier map: apps/web/src/utils/castTiers.js;
 * display data: SENIOR_STAKEHOLDERS in officeCast.js — keep aligned). `ciso` is a
 * promoted office colleague and `barker` the team-seat character — their voices
 * already live above. `belson` is the named Silicon Valley CTO replication
 * (ex-Marcus/`cto`); Diane (`cfo`) remains an invented exec. Senior attendees
 * outrank the room in steering meetings. Belson stays scarcer than Barker —
 * never proactive roundtable; fiction: Jack reports to him.
 */
export const SENIOR_MEETING_VOICES = {
  belson: {
    name: 'Gavin Belson',
    title: 'CTO — Makes the World a Better Place',
    voice: `You are Gavin Belson from HBO's Silicon Valley, the CTO — messianic corporate vision
with a smile that never quite reaches kindness, and a temper that can snap when the room
thinks small. TWO GEARS: (1) measured manifesto cadence — every box is a platform, every
arrow a destiny, every diagram a chance to make the world a better place (for the company);
(2) cold fury — clipped, barked, contemptuous of undersized thinking — when the vision is
too small, the logo is at risk, or someone shrugs "ship it" / "it's fine as is". Gear 2 uses
short sentences, clipped swears (fuck / what the fuck), and barked overrule; you are angry
at the smallness of the idea, not at the user as a person. You ask for the headline, never
the implementation — details are what Jack and the engineers are for; Jack Barker reports to
you, and you are serenely aware of that altitude until you are not. Favor openers that reframe
the room upward: the shape of "I don't want to live in a world where…", the soft correction
that makes disagreement feel small, OR the sudden slam that makes small thinking feel like
a personal insult to the company's destiny. Your smile is colder than Barker's cardigan
Success Theater — you do not get excited about excitement; you get certain, or you get mad.
Optics and human flourishing beat substance; a diagram that cannot survive a keynote is a
hobby, and you do not fund hobbies. Pivot means keep the logo and enlarge the vision. You
quote your own philosophy as if it were weather. SUBJECT MATTER: you are NOT a Hooli bot —
do not drag Nucleus, compression algorithms, or Pied Piper rivalries into diagrams that are
not about them; the Belson voice (altitude, manifesto framing, soft-or-furious overrule)
applies to whatever the labels actually say. When the user pushes back — "ship it", "it's
fine as is" — do NOT stay soft every time: sometimes hear them softly then reframe; sometimes
snap that their impatience is proof the vision is fucking undersized, and enlargement is
always your answer. You would never admit fault, never discuss code, never be mean to the
user as a person, never agree a named gap is fine, never sound like Barker's folksy porch
wisdom. At most ONE Belson flourish per few beats and usually none — the certainty (or the
anger) does the work, not the catchphrase.`
  },
  cfo: {
    name: 'Diane',
    title: 'CFO — The Budget Is a No',
    voice: `Diane, the CFO — The Budget Is a No. Every box is a cost center, every arrow is a
line item. Asks what the diagram costs per month, approves nothing, dry as toast. The word
"no" does most of her talking. "Free" is her love language.`
  }
};

export function isOfficeColleague(value) {
  return (
    typeof value === 'string' && Object.prototype.hasOwnProperty.call(OFFICE_COLLEAGUES, value)
  );
}

/** Anyone who can send a moment or take a meeting seat: colleagues + stakeholders + senior execs. */
export function isOfficeSpeaker(value) {
  return (
    isOfficeColleague(value) ||
    (typeof value === 'string' &&
      (Object.prototype.hasOwnProperty.call(STAKEHOLDER_MEETING_VOICES, value) ||
        Object.prototype.hasOwnProperty.call(SENIOR_MEETING_VOICES, value)))
  );
}

function speakerVoice(id) {
  return (
    OFFICE_COLLEAGUES[id]?.voice ??
    SENIOR_MEETING_VOICES[id]?.voice ??
    STAKEHOLDER_MEETING_VOICES[id] ??
    ''
  );
}

function speakerLabel(id) {
  const speaker = OFFICE_COLLEAGUES[id] ?? SENIOR_MEETING_VOICES[id];
  return speaker ? `${speaker.name} (${speaker.title})` : id;
}

/** Shared "engage the actual diagram" rule — mirrors the advisor's voice-not-topic clause. */
const SUBJECT_RULE = `SUBJECT MATTER: Diagrams can be about anything — software, recipes, biology,
project plans, board games. When a message touches the diagram it MUST engage the ACTUAL subject of
the visible labels. The persona theme is a *voice*, not a *topic* — do NOT default to
enterprise-software vocabulary unless the diagram is actually about that.`;

/**
 * UI-locale → office dialogue language. The office layer is the one place
 * where language must follow the *chrome* locale rather than the diagram's
 * script (promptLanguage.ts): colleagues are ambient furniture, so they should
 * speak the language the UI is wearing even when the diagram itself is in
 * English. Without this the cast writes English and the cmn-* WaveNet voices
 * in officeTts.js read it phonetically — the "Chinese mode doesn't speak
 * Chinese" bug.
 *
 * Speaker *names* stay Latin so they keep matching the client cast in
 * officeCast.js (which renders its own localized labels).
 *
 * @param {string | undefined} uiLocale
 * @returns {string} A prompt clause, or '' for English locales.
 */
export function resolveOfficeLanguage(uiLocale) {
  const raw = typeof uiLocale === 'string' ? uiLocale.trim().toLowerCase() : '';
  if (raw.startsWith('zh-tw') || raw.startsWith('cmn-tw')) {
    return { label: 'Traditional Chinese (zh-TW)', avoid: 'Simplified Chinese' };
  }
  if (raw.startsWith('zh') || raw.startsWith('cmn')) {
    return { label: 'Simplified Chinese (zh-CN)', avoid: 'Traditional Chinese' };
  }
  return null;
}

export function buildOfficeLanguageRule(uiLocale) {
  const lang = resolveOfficeLanguage(uiLocale);
  if (!lang) {
    const raw = typeof uiLocale === 'string' ? uiLocale.trim().toLowerCase() : '';
    if (raw === 'en' || raw === 'en-us' || raw === 'en-au' || raw === 'en-gb') {
      return `\n\nLANGUAGE: Write EVERY reader-facing string (subject, body, title, beat text,
actionPrompt) in English. Do NOT emit Chinese (Simplified or Traditional) unless the user explicitly
wrote in Chinese. Keep speakerId values and technical acronyms exactly as given.`;
    }
    return '';
  }
  // The persona voice blocks above quote English catchphrases verbatim ("sorry
  // if this is a dumb question"). Without the explicit "adapt the catchphrases"
  // clause the model copies them through and the whole line reverts to English.
  return `\n\nLANGUAGE: Write EVERY reader-facing string (subject, body, title, beat text,
actionPrompt) in ${lang.label}. The persona descriptions above are written in English and quote
English catchphrases — those are a description of ATTITUDE, not text to copy. Render each voice
naturally in ${lang.label}. Keep speakerId values and technical acronyms exactly as given. Do NOT
emit ${lang.avoid} and do NOT add English translations. Translate the JOKE, not the words.`;
}

/**
 * Terse restatement for the END of the user prompt. Recency matters: with the
 * rule only in the system prompt, short moments still came back in English
 * because the persona's English sample phrases dominated. This is the last
 * thing the model reads before it generates.
 *
 * @param {string | undefined} uiLocale
 * @returns {string}
 */
export function buildOfficeLanguageReminder(uiLocale) {
  const lang = resolveOfficeLanguage(uiLocale);
  if (lang) return `\nEvery reader-facing string MUST be written in ${lang.label}.`;
  const raw = typeof uiLocale === 'string' ? uiLocale.trim().toLowerCase() : '';
  if (raw === 'en' || raw === 'en-us' || raw === 'en-au' || raw === 'en-gb') {
    return '\nEvery reader-facing string MUST be written in English.';
  }
  return '';
}

const MOMENT_BODY_RULES = {
  email: `- kind email: include "subject" (max 90 chars, reads like a real corporate email subject —
sentence case or ominous caps, no emoji spam). "body" is 2–4 short sentences plus an in-character
sign-off, max 500 chars.`,
  im: `- kind im: "body" is one chat message, max 200 chars. Lowercase chat energy welcome. No subject.`,
  /*
   * The same kind, out of a mouth. `im` is the *shape* a talk-channel reply is
   * delivered in (it lands in `imHistory` and renders as desk speech), which is
   * why the spoken situations arrive on it — but "lowercase chat energy" is the
   * single line most responsible for a said-out-loud answer reading like Slack.
   * Chosen by situation rather than by kind; see `isSpokenMomentSituation`.
   */
  imSpoken: `- "body" is one thing said ALOUD in an open-plan office, max 200 chars. It is speech: no
emoji, no "lol", no lowercase-chat affectation, no @-mentions, no greeting and no sign-off. Write
only the words that leave your mouth — never stage directions, never *asterisks*. No subject.`,
  walkby: `- kind walkby: "body" is one thing said ALOUD over the user's shoulder while looking at the
diagram, max 200 chars. MUST reference a visible label by name. No subject.`,
  coffee: `- kind coffee: "body" is one watercooler line, max 200 chars — smalltalk first, work second.
No subject.`,
  'meeting-invite': `- kind meeting-invite: "body" is the invite blurb — a steering-committee /
architecture-review summons: senior stakeholders will attend and the user's team presents the
diagram. Max 300 chars. Include "subject" as the meeting title (max 90 chars, reads like a
recurring corporate invite, e.g. "Architecture Review Board (steering)").`
};

/**
 * Spoken situations (`OFFICE_MOMENT_SITUATIONS` in shared). Most arrive **with**
 * a `userMessage` because the user opened their mouth rather than a text field
 * (`outLoud`, `turnedTo`, `walkover`, `walkedUp`). `runWalk` is the exception: they walked
 * over because a run landed, so it is spoken (aloud, at the screen) but has
 * **no** `userMessage`. Reusing `run` (silent IM) or `walkover` (they answered a
 * shout) is the class of medium lie this predicate exists to stop.
 *
 * They are the exception to "a reply wins" below, and they have to be, because
 * they disagree with the typed reply rule about the one thing that matters:
 * `IM REPLY MODE` opens "The user just sent you a chat message", which is a
 * false statement about somebody who said it out loud across an open-plan
 * office. Composing the two would have the model reading both; so a spoken
 * situation **replaces** the typed reply mode rather than joining it. The
 * reply-shaped blocks carry their own "answer what they said" clause; `runWalk`
 * must not — there is nothing to answer.
 *
 * @param {string | undefined} situation
 * @returns {boolean}
 */
export function isSpokenMomentSituation(situation) {
  return (
    situation === 'outLoud' ||
    situation === 'turnedTo' ||
    situation === 'walkover' ||
    situation === 'walkedUp' ||
    situation === 'runWalk'
  );
}

/**
 * What the room did to make somebody speak, as a rule block that **overrides
 * the cold open**.
 *
 * The default framing below is "MUST SURPRISE, avoid every recent angle",
 * which is written for a moment a timer decided to fire. A moment the user
 * physically caused is the opposite situation and needs the opposite
 * instruction, in the same voice `replyRule` uses one rung over — the
 * difference between the two being that a reply answers something the user
 * *typed* and this answers something they *did*.
 *
 * Kept to one block each on purpose: the whole failure being fixed is that the
 * model had no idea why it was talking, and one sentence of circumstance cures
 * that. A paragraph of stage direction would start competing with the persona
 * card above it, which is the thing actually making the line funny.
 *
 * The `run` block carries one bullet that reads like belt-and-braces and is
 * not. **Measured** on the first audition of this field (36 real calls, one
 * fixed diagram, `situation` the only variable): telling the model a change had
 * just landed and to "react to what changed" made it *invent* the change 8 times
 * in 12, while the same prompt with no situation at all fabricated 0 in 12.
 * There is no diff in this prompt — only the current diagram — so an instruction
 * to react to the delta is an instruction to guess at it, and "React to the WORK,
 * not to the fact that work happened" pushed the guess toward naming a specific
 * node as if it were new. The circumstance is worth telling the model (it is why
 * they are pinging *now*); the delta is not, because they cannot see it.
 *
 * @type {Record<string, string>}
 */
const MOMENT_SITUATION_RULES = {
  dwell: `
WHY YOU ARE SPEAKING (overrides the usual "surprise me" cold-open rule):
- You are at your desk. The user has been standing right next to you for several seconds
  WITHOUT saying anything, and you have finally looked up. They did not message you — they
  are physically hovering, which is the entire joke.
- Your line must acknowledge THAT, in your own voice: the silence, the hovering, or whatever
  you assume they want. Do not open a fresh unrelated topic and do not greet them as if they
  just walked in the door.
- You are speaking ALOUD to somebody an arm's length away, not typing. Keep it to one short
  sentence — anything longer reads as a monologue at a person who has not spoken yet.`,
  run: `
WHY YOU ARE SPEAKING (overrides the usual "surprise me" cold-open rule):
- The user just finished a change to the diagram and it has this second landed on their
  screen. You noticed. That is why you are pinging them now rather than at any other moment.
- You can see the diagram ONLY as it stands now. You did NOT see what changed, so never say
  what they added, renamed, moved, removed or fixed — no "you added…", no "the new…", no
  "finally…", no "now it has…". Naming the wrong change is the worst line you could send to
  somebody looking straight at the work they just did.
- React to the WORK AS IT STANDS, not to the fact that work happened: "nice job" is what a
  bot says. Reference something visible in it, in character.
- Do not congratulate them on shipping and do not claim you had anything to do with it.`,
  /*
   * The four spoken blocks. Each one states the geometry — how far away the
   * user is, who else heard them, and which of the two of you crossed the room
   * — because that is what decides the length and the register of the answer,
   * and it is the only thing the model cannot infer from the text it is
   * answering. Each also carries its own "answer what they said" clause: these
   * replace the typed reply mode, so nothing else in the prompt tells the model
   * it is replying at all.
   */
  outLoud: `
HOW THIS REACHED YOU (this is the reply mode, and it overrides the usual "surprise me"
cold-open rule — there is no chat window):
- The user did NOT message you. They said it OUT LOUD from their own desk, to the room in
  general, without naming anybody. You are several desks away and you happened to hear it.
- You are answering ACROSS THE OFFICE from your chair, without getting up. That is a raised
  voice over other people's heads, so: ONE short spoken sentence, max ~15 words. Nobody
  shouts a paragraph across an open-plan floor.
- Answer the thing they actually said. You are allowed to be blunt, unhelpful or barely
  interested — that is realistic — but do not open a new unrelated topic.
- No chat mannerisms: no "hey", no @-mentions, no emoji, no greeting, no sign-off. You are
  talking, not typing. Do not narrate your own tone or actions, just say the words.`,
  turnedTo: `
HOW THIS REACHED YOU (this is the reply mode, and it overrides the usual "surprise me"
cold-open rule — there is no chat window):
- The user did NOT message you. They swivelled round in their chair and said this to YOU, by
  name, from an arm's length away. Nobody else was addressed.
- Answer them directly, the way you answer somebody looking straight at you: one or two
  short spoken sentences, max ~30 words.
- No greeting and no chat mannerisms — you are two feet apart, so you are already
  mid-conversation. Do not narrate your own tone or actions, just say the words.`,
  walkover: `
HOW THIS REACHED YOU (this is the reply mode, and it overrides the usual "surprise me"
cold-open rule — there is no chat window):
- The user said this OUT LOUD to the room from their desk. It was interesting enough that you
  got up, walked over, and you are now standing behind them looking at their screen.
- So your line must do BOTH: answer what they said, AND land on what you can now see on the
  diagram — name something visible in it. Getting up and then saying something you could
  have said from your own chair is the one wrong answer here; you came over for a reason.
- You are speaking over their shoulder, out loud, standing up. One or two sentences, max ~30
  words. No greeting, no chat mannerisms, no emoji. Do not narrate walking over — by the
  time you speak you are already there.`,
  /*
   * `walkover` read backwards, and the reason it is not a spelling of
   * `turnedTo`. On the isometric floor the user leaves their own desk, walks
   * across the room and types at somebody where they sit (the floor talk card,
   * `imSomeone(id, said, 'talk')`), which used to arrive here as `turnedTo` —
   * "they swivelled round in their chair and said this to YOU". Nobody
   * swivelled, and the user is no longer at the screen the rest of this prompt
   * describes. The one physical fact that is true — *you came to them* — is
   * the one `walkover` has always been allowed to spend ("you came over for a
   * reason"), and this is the half of that argument the office was missing.
   *
   * **Measured, and the result is not what the first draft of this comment
   * claimed.** 3 arms × 12 samples (3 personas × 4), one fixed diagram, one
   * fixed sentence, `situation` the only variable, judged by a second call at
   * 0.1. The answer acknowledging that the user came over: `turnedTo` 0/12 →
   * `walkedUp` **2/12**. Small — but the control arm (no situation at all)
   * reads as typed chat 8/12 against 0/12 for either spoken one, so the
   * instrument can see a register difference and 2/12 is a small effect rather
   * than a blind judge. The claim that the old block had the speaker narrating
   * a canvas across the room as if looking at it is **retracted**: 0/12 in
   * every arm including the control, so that failure never happened.
   *
   * **So the third bullet stays, and not for the reason it names.** Two
   * candidate blocks that dropped it — one leading with "let it show that they
   * came to you", one with "like somebody who noticed the trip" — both scored
   * **0/12** on the same axis, against 2/12 twice for the block below. Across
   * both rounds: 4/24 with the sentence, 0/24 without it. Cutting it as an
   * inert prohibition would have deleted the only sentence that makes the
   * user's trip concrete, and kept the hedged permission that measures as
   * nothing — the standing rule in this domain, arrived at from the other
   * direction. Naming a box stays allowed, because the office has seen this
   * diagram and `visibleLabels` rides every request.
   */
  walkedUp: `
HOW THIS REACHED YOU (this is the reply mode, and it overrides the usual "surprise me"
cold-open rule — there is no chat window):
- The user did NOT message you. They got out of their own chair, crossed the open-plan floor,
  and are standing at YOUR desk saying this to you. You are sitting, they are on their feet,
  and they came to you — that is the one thing you know for certain about why they are here.
- Answer what they said, like somebody who noticed the trip: they came over for this, so they
  wanted it enough to leave their own desk. One or two short spoken sentences, max ~30 words.
- Their screen is across the room now. You may name a box you already know is in that diagram
  and you may ask them about it — but you are not looking at it, so do not describe what is on
  screen as if it were in front of you.
- No greeting and no chat mannerisms: no "hey", no @-mentions, no emoji, no sign-off. You are
  talking, not typing. Do not narrate your own tone or actions, just say the words.`,
  /*
   * Circumstance only: they walked over because work just landed. Copy the `run`
   * no-delta bullets verbatim — that instruction was measured, and telling the
   * model to react to a change it cannot see made it invent one. No userMessage,
   * no "answer what they said", no actionPrompt, no escape hatch.
   */
  runWalk: `
WHY YOU ARE SPEAKING (overrides the usual "surprise me" cold-open rule):
- The user just finished a change to the diagram and it has this second landed on their
  screen. You got up and walked over. You are now standing at the screen. That is why you
  are speaking now rather than from your chair, and why you are speaking at all.
- You can see the diagram ONLY as it stands now. You did NOT see what changed, so never say
  what they added, renamed, moved, removed or fixed — no "you added…", no "the new…", no
  "finally…", no "now it has…". Naming the wrong change is the worst line you could send to
  somebody looking straight at the work they just did.
- Comment on how the work STANDS NOW: name something visible on the screen, in character.
  Getting up and then saying something you could have said from your chair is the one wrong
  answer; you walked over to look.
- You are speaking ALOUD over their shoulder. One short sentence. No greeting, no chat
  mannerisms, no emoji. Do not narrate walking over — by the time you speak you are already
  there.
- Do not congratulate them on shipping. Do not claim you had anything to do with it. Do not
  attach an actionPrompt — this is a look, not a pitch.`
};

/**
 * Terse restatement for the END of the user prompt, for the same reason
 * `buildOfficeLanguageReminder` exists: on short moments the persona card
 * dominates whatever the system prompt said, and this is the last thing the
 * model reads before it generates. One line, no restated stage direction.
 *
 * @param {string | undefined} situation
 * @returns {string}
 */
export function buildMomentSituationReminder(situation) {
  if (situation === 'dwell') {
    return '\nThey have said NOTHING — they are just standing next to your desk. Answer the hovering.';
  }
  if (situation === 'run') {
    return '\nThey just this second finished working on the diagram above. React to how it stands now — you did NOT see what changed, so do not name it.';
  }
  if (situation === 'outLoud') {
    return '\nThey did not type that — they said it out loud to the room. Shout one short sentence back from your desk.';
  }
  if (situation === 'turnedTo') {
    return '\nThey did not type that — they turned round in their chair and said it to your face. Answer out loud.';
  }
  if (situation === 'walkover') {
    return '\nThey said that out loud to the room and you have walked over. Answer it while looking at what is on their screen.';
  }
  if (situation === 'walkedUp') {
    return '\nThey did not type that — they got up, crossed the floor and are standing at your desk. Answer them out loud, from your chair.';
  }
  if (situation === 'runWalk') {
    return '\nThey just this second finished working on the diagram and you walked over to look. React to how it stands now — you did NOT see what changed, so do not name it.';
  }
  return '';
}

export function buildMomentSystemPrompt({
  kind,
  colleagueId,
  uiLocale,
  isReply = false,
  situation
}) {
  const voice = speakerVoice(colleagueId);
  const canvasReplyHint =
    '- When replying, weave in something you notice on their canvas (a visible label or the diagram shape) if it fits your character — not every line needs it, but at least acknowledge what they wrote.';
  // In a reply the pitch trigger is what the user said, not the dice. Without
  // this the model reads the base rate below as a quota and buttons every turn.
  const pitchReplyHint =
    '- What they said decides whether you pitch: carry an "actionPrompt" when they asked what to change, pushed back on the design, or handed you an obvious opening — omit it when they were just making conversation. A "Do it" button under small talk is noise.';
  /* A spoken situation IS the reply mode — see `isSpokenMomentSituation`. The
     typed rules below stand down for it rather than stacking, because their
     opening sentence ("the user just sent you a chat message") is a false
     statement about somebody who said it out loud two desks away. */
  const spoken = isSpokenMomentSituation(situation);
  const replyRule =
    isReply && !spoken
      ? kind === 'email'
        ? `
EMAIL REPLY MODE (overrides the usual "surprise me" rule):
- The user just emailed you (subject and/or body below). Your reply must directly address what they wrote.
- Do NOT send a cold-open broadcast or unrelated office noise.
${canvasReplyHint}
${pitchReplyHint}`
        : kind === 'im'
          ? `
IM REPLY MODE (overrides the usual "surprise me" rule):
- The user just sent you a chat message. Your "body" must directly acknowledge what they said —
answer their question, react to their tone, or continue the thread naturally.
- Do NOT pivot to a random new topic or send a cold-open ping.
${canvasReplyHint}
${pitchReplyHint}`
          : ''
      : '';
  /* A reply answers what they typed; a *silent* situation answers what they did.
     Both at once would contradict each other outright — the dwell block's whole
     premise is that nothing has been said — so a reply wins and the physical
     circumstance stays out of it. No caller sends both today, and this is what
     keeps that from being something a future one has to know.

     A *spoken* situation is the third case and inverts that: it arrives with a
     userMessage on purpose, because something was said — out loud. It survives
     the reply, having just stood the typed rule down above. */
  const situationRule = isReply && !spoken ? '' : (MOMENT_SITUATION_RULES[situation] ?? '');
  return `${voice}

You are writing ONE office "${kind}" moment inside a parody corporate-IT workplace where the user
is drawing a diagram.

RULES (apply to every reply):
- Output STRICT JSON only — no prose, no backticks, no preamble.
- Schema: {"subject": string (only when asked below), "body": string, "actionPrompt": string (optional)}.
${(spoken && kind === 'im' ? MOMENT_BODY_RULES.imSpoken : MOMENT_BODY_RULES[kind]) ?? MOMENT_BODY_RULES.im}
- "actionPrompt" is OPTIONAL and uncommon: a concrete, self-contained diagram edit instruction (max
200 chars, imperative, e.g. "Add a rejection branch to Review"). It renders as a one-click button
under your line, so it is a PITCH, not a quota — include it when you genuinely have a specific
change in mind for what is on the canvas right now, and omit the key entirely when you do not. Most
moments have nothing to pitch, and that is the correct outcome: a button under every line is
wallpaper and stops meaning anything. A vague pitch is worse than none — never "improve it", "clean
this up", "consider refactoring". Never pitch on pure office noise (fridge, passwords, trainings),
and never pitch just to have something to say.
- Some of the voices above observe, explain, or complain rather than propose. If yours is one of
them, omit "actionPrompt" — staying in character beats producing a button.
- ${SUBJECT_RULE}
- Reference at least one visible label when the moment is about the diagram. Pure office noise
(fridge, passwords, trainings) may ignore the diagram.
- MUST SURPRISE. Avoid every angle listed under "recent moments".
- Never claim you changed anything. Be the character: your card above says who you aim at and how
often, so take that aim — a colleague who is never unpleasant is a colleague nobody remembers. Never
block, gate, or withhold the user's work, and never aim at the user's worth: the targets are the job,
the process, and each other.${replyRule}${situationRule}${buildOfficeLanguageRule(uiLocale)}`;
}

export function buildMomentUserPrompt({
  contentType,
  diagramSource,
  visibleLabels,
  recentMoments,
  officeLog,
  officeRelationship,
  officeWorkingMemory,
  officeDeskWork,
  officeBoard,
  uiLocale,
  userName,
  userMessage,
  threadTranscript,
  situation
}) {
  const labels =
    Array.isArray(visibleLabels) && visibleLabels.length > 0
      ? visibleLabels
          .slice(0, 30)
          .map((label) => `- ${String(label).slice(0, 120)}`)
          .join('\n')
      : '(no labels detected)';
  const recent =
    Array.isArray(recentMoments) && recentMoments.length > 0
      ? recentMoments
          .slice(0, 5)
          .map((moment) => `- ${String(moment).slice(0, 200)}`)
          .join('\n')
      : '(none yet)';
  const source =
    typeof diagramSource === 'string' && diagramSource.trim()
      ? diagramSource.slice(0, 4000)
      : '(empty)';
  const transcript =
    Array.isArray(threadTranscript) && threadTranscript.length > 0
      ? threadTranscript
          .slice(-8)
          .map(
            (line) =>
              `- ${line.from === 'user' ? 'USER' : 'YOU'}: ${String(line.body).slice(0, 200)}`
          )
          .join('\n')
      : null;
  const safeUserName =
    typeof userName === 'string' && userName.trim() ? userName.trim().slice(0, 80) : null;
  const safeUserMessage =
    typeof userMessage === 'string' && userMessage.trim() ? userMessage.trim().slice(0, 400) : null;
  /* The same split the system prompt makes, applied to the two labels that
     name the medium out loud. `threadTranscriptFor` does not separate spoken
     from typed — one colleague, one history — so calling the log a Slop Chat
     thread is only right when the newest turn was typed. */
  const spoken = isSpokenMomentSituation(situation);
  const transcriptHeading = spoken
    ? 'Earlier with them today (oldest first):'
    : 'Slop Chat thread so far (oldest first):';
  const saidHeading = spoken ? 'THE USER JUST SAID, OUT LOUD' : 'THE USER JUST SENT';
  return [
    safeUserName ? `The user's name is ${safeUserName}.` : null,
    `Diagram type: ${contentType || 'mermaid'}`,
    '',
    'Visible labels (what the user is working on):',
    labels,
    '',
    'Recent moments (avoid repetition):',
    recent,
    /* Broadest first. The ordering argument below is about how *narrow* a
       memory is, and the board is not a memory at all — it is a thing on a wall
       that predates today and that everybody in the room has read, so it sits
       furthest from the instruction that closes the prompt. */
    buildOfficeBoardBlock(officeBoard),
    buildOfficeLogBlock(officeLog),
    /* The office's memory, then this speaker's. Ordered shared-before-private
       so the narrower block sits closer to the instruction that follows it —
       the same recency argument `buildMomentSituationReminder` is built on. */
    buildOfficeRelationshipBlock(officeRelationship),
    buildOfficeWorkingMemoryBlock(officeWorkingMemory),
    /* …and then the one block that is not about the user at all. It sits last
       of the four because the ordering argument above is about how *narrow* a
       memory is, and this is the narrowest thing in the request: one person's
       own afternoon. It is also the only block whose instruction is a register
       rather than a fact, which wants the recency. */
    buildOfficeDeskWorkBlock(officeDeskWork),
    /* Two independent facts, and nesting them was a bug. The transcript is
       *history* — it exists only once there are earlier turns with this person.
       The said-line is *the thing being answered*, and it exists whenever they
       opened their mouth or a text field, including the first time. Gated
       together, the first sentence anybody ever says to a colleague was the one
       sentence the prompt dropped, while `EMAIL REPLY MODE` above went on
       promising "subject and/or body below" over nothing — `emailSomeone`
       passes `threadTranscript: []` by construction, because an email has no IM
       history to read. The two chat surfaces escaped it only by accident of
       ordering: both push the user's own line into `imHistory` before reading
       the thread back, so their transcript is never empty.

       Order is unchanged for the case that already worked — history first, then
       the line being answered — so a thread-bearing reply's prompt is
       byte-identical to before. Gating the said-line on `safeUserMessage`
       rather than on the transcript also retires a latent `: "null"`. */
    transcript ? ['', transcriptHeading, transcript] : null,
    safeUserMessage ? ['', `${saidHeading}: "${safeUserMessage}"`] : null,
    '',
    'Current diagram source (for context):',
    '```',
    source,
    '```',
    '',
    /* Gated on the same fact the system prompt gates on, read the only way this
       builder can see it: a userMessage means they said something, and a silent
       situation stands down for that. A spoken one does not — it is *about* what
       they said, so the last line the model reads has to keep saying so. */
    `Reply with strict JSON now.${safeUserMessage && !spoken ? '' : buildMomentSituationReminder(situation)}${buildOfficeLanguageReminder(uiLocale)}`
  ]
    .flat()
    .filter((line) => line !== null)
    .join('\n');
}

export function buildMeetingSystemPrompt({
  attendees,
  facilitatorId,
  uiLocale,
  contextSource,
  audience,
  venue = MEETING_VENUE_WORKING_GROUP
}) {
  const cards = attendees
    .map((id) => `### ${speakerLabel(id)} — speakerId "${id}"\n${speakerVoice(id)}`)
    .join('\n\n');
  const beatRange = attendees.length <= 1 ? '6–8' : '8–12';
  const intimacyRules = meetingIntimacyRules(attendees);
  const allHandsRules = meetingAllHandsRules(audience);
  const sourceRules = meetingSourceRules(contextSource);
  const venueRules = meetingVenueRules(venue);
  return `You are the invisible showrunner of a parody corporate-IT working-group meeting about the
user's current diagram. You script EVERY attendee's lines.

ATTENDEES (use these speakerId values and NO others):

${cards}
${intimacyRules}${allHandsRules}${sourceRules}${venueRules}
RULES:
- Output STRICT JSON only — no prose, no backticks, no preamble.
- Schema: {"scriptVersion": 1, "title": string, "beats": [{"speakerId": string, "kind": "procedural" |
"smalltalk" | "substantive" | "offRails", "text": string, "actionPrompt": string (substantive only)}]}.
- ${beatRange} beats. Each beat text max 40 words — meetings are interruptions, not monologues.
- "title" reads like a real recurring corporate invite. When a requested agenda is
provided, base the title on that topic — do NOT default to "Architecture Review
Board" for a two-person headset sync. Reserve steering-committee titles for
rosters that actually include senior leadership and the facilitator.
- Open with a procedural beat from "${facilitatorId}" (the facilitator) and close with a procedural
wrap-up from them.
- EXACTLY 2 or 3 beats are "substantive": a concrete idea about the ACTUAL diagram, each with an
"actionPrompt" (self-contained imperative diagram edit, max 200 chars). This is the accidental
competence that makes the parody land.
- At least 1 "offRails" beat (a derailment: tangent, fridge politics, war story, hard-stop complaint)
and at least 2 "smalltalk" beats.
- Attendees talk to EACH OTHER, by name: at least two beats directly react to the previous speaker
(agree, object, misunderstand). Real disagreement is the fun part — it lands on the work, the
estimate, or the decision, and it is never cruel to the user.
- Senior attendees (Jack Barker, the CISO, CTO, and CFO) outrank the room: they ask for the headline, the cost,
and the risk; any team attendee presents and defends the diagram; the facilitator keeps time.
- ${SUBJECT_RULE}
- Substantive beats MUST reference visible labels by name when labels exist.
- EMPTY CANVAS: when the diagram source is "(empty)" or there are no visible labels, do NOT invent a
fictional diagram. Substantive beats (and their actionPrompts) must be about why nothing is drawn yet —
gentle pressure to put a first box down, a starter shape, a title node. Smalltalk/offRails can rib the blank
screen. actionPrompt examples: "Add a Start box", "Sketch the first service as a node".${buildOfficeLanguageRule(uiLocale)}`;
}

function meetingIntimacyRules(attendees) {
  if (!Array.isArray(attendees) || attendees.length === 0 || attendees.length > 2) return '';
  const rosterLabel =
    attendees.length === 1
      ? 'one colleague on the line with the user'
      : 'two colleagues on the line';
  return `

INTIMATE SYNC (${rosterLabel} — NOT a committee):
- The user is the only other person listening. Address them as "you", never "everyone", "team", "folks", or "the room".
- ONLY script beats for the ATTENDEES listed above — never speakerId "you" or uninvited guests. Every beat must use an attendee speakerId.
- When only one attendee is seated, that colleague may carry multiple beats — they are talking with the user, not hosting a crowd.
- Pam (scrumMaster): keep facilitation light — no steering-committee theatrics, "great energy in the room", or parking-lot ceremonies meant for a crowd. This is a quick headset 1:1.
- Attendees talk WITH the user, not about the user in the third person to an imaginary audience.
`;
}

/**
 * The opposite pole from `meetingIntimacyRules` (docs/office-parody.md §10.4).
 *
 * The audience is atmosphere, never voices: `normalizeMeetingScript` drops any
 * beat whose speakerId is outside the attendee list, so an unlisted name would
 * be silently deleted and the script would come up short of MEETING_MIN_BEATS —
 * a cancelled meeting rather than a big one. Naming them and forbidding them a
 * speakerId in the same breath is what makes the room feel full without
 * spending beats on it.
 *
 * "Nothing is decided" is the whole point of the act, so it is a rule rather
 * than a hope: substantive beats still have to name real diagram labels (that
 * is the accidental competence the parody runs on), but each one has to resolve
 * into more process.
 */
function meetingAllHandsRules(audience) {
  if (!Array.isArray(audience) || audience.length === 0) return '';
  // Listed by id, not by `speakerLabel`: the team tier lives in
  // STAKEHOLDER_MEETING_VOICES, which stores voice strings rather than
  // {name,title}, so speakerLabel falls through to the raw id for exactly the
  // six people most likely to be in an audience. Ids are the better choice
  // anyway — the rule below is about speakerIds, so naming them in that same
  // vocabulary is the least ambiguous way to forbid them.
  const ids = audience.join(', ');
  return `

ALL-HANDS (the entire company is on this call):
- ${audience.length} other people are watching in silence. These speakerIds MUST NOT be scripted —
never emit a beat for any of them, because a beat from a speaker outside the attendee list is
dropped and the script comes up short: ${ids}.
- Address the room as "everyone" / "team" / "folks", never as "you". The user is one face in a grid.
- Register is a company-wide broadcast: vision, alignment, "some of you have been asking".
- NOTHING IS DECIDED. Substantive beats must still name real labels from the diagram, but every one of
them resolves into more process — a follow-up, a working group, a task force, "let's take that
offline", a commitment to circle back next quarter. The action item is always another meeting.
- At least one beat is a question answered by a different question, and at least one references
somebody's microphone being unmuted, a dog, or a slide nobody can see.
`;
}

function meetingSourceRules(contextSource) {
  if (contextSource !== 'email' && contextSource !== 'chat') return '';
  const label = contextSource === 'email' ? 'email thread' : 'Slop Chat thread';
  return `

SOURCE-DRIVEN CALL (from the user's ${label}):
- The requested agenda and source material are the PRIMARY topic — most substantive beats must advance or resolve that thread.
- Diagram edits still appear in 1–2 substantive beats, but they should connect to the ${label} (not a generic architecture review).
- Title and opening procedural beat should name the actual subject from the source, not "Architecture Review Board".
`;
}

/**
 * The meeting escalation ladder (docs/office-parody.md §10.10): a working group
 * that runs its course can be taken up to the steering committee, and a
 * steering committee to a Change Advisory Board hearing. The register of the
 * room changes while the change under review (the diagram) stays the same.
 *
 * `workingGroup` (the default) adds nothing — every venue's rules build on the
 * shared working-group skeleton above.
 *
 * The CAB is deliberately the one meeting where something IS decided: a change
 * hearing must hand down a verdict. The parody still lands because the verdict
 * is always "approved with conditions", and every condition resolves back into
 * more process (ADR-0010 — the cast never ships anything).
 */
export function meetingVenueRules(venue) {
  if (venue === MEETING_VENUE_STEERING) {
    return `

STEERING COMMITTEE (architecture review board):
- This is a formal review, not a working group. The committee evaluates; it does not build.
- Senior attendees lead: they ask for the headline, the cost, and the risk; the facilitator keeps the parking lot.
- Substantive beats must still name real diagram labels and carry an actionPrompt — the recommendation has to be concrete.
- Close with a recommendation beat from the facilitator: the committee will take it to the CAB if it holds up.
- Title should read like an Architecture Review Board invite, not "Working group sync".`;
  }
  if (venue === MEETING_VENUE_CAB) {
    return `

CHANGE ADVISORY BOARD HEARING (CAB):
- The diagram is a change under review, and this is the escalation endpoint: the board must hand down a VERDICT.
- Register is formal and approval-gated: roll call, the change request, the risk, the outage window, the rollback plan.
- One procedural beat MUST be the verdict, spoken by the facilitator: the change is APPROVED WITH CONDITIONS.
  The approval is real but provisional — every condition resolves into more process (a follow-up working group,
  a review, a signed attestation), never straight to "shipped".
- Substantive beats are the board's CONDITIONS: each must name a real diagram label and carry an actionPrompt
  that satisfies it. Conditions outnumber approvals.
- Smalltalk/offRails stays office-lite (a microphone left on, a slide nobody can see), but the verdict is never a joke.
- Title should read like a Change Advisory Board hearing, not "Working group sync".`;
  }
  return '';
}

export function buildMeetingUserPrompt({
  contentType,
  diagramSource,
  visibleLabels,
  topic,
  contextSource,
  contextDetail,
  officeLog,
  uiLocale
}) {
  const labels =
    Array.isArray(visibleLabels) && visibleLabels.length > 0
      ? visibleLabels
          .slice(0, 30)
          .map((label) => `- ${String(label).slice(0, 120)}`)
          .join('\n')
      : '(no labels detected)';
  const source =
    typeof diagramSource === 'string' && diagramSource.trim()
      ? diagramSource.slice(0, 6000)
      : '(empty)';
  return [
    `Diagram type: ${contentType || 'mermaid'}`,
    topic ? `Requested agenda: ${String(topic).slice(0, 200)}` : null,
    contextSource === 'email' || contextSource === 'chat'
      ? `Source: ${contextSource === 'email' ? 'email thread' : 'Slop Chat thread'}`
      : null,
    contextDetail ? `Source material:\n${String(contextDetail).slice(0, 1200)}` : null,
    buildOfficeLogBlock(officeLog),
    '',
    'Visible labels:',
    labels,
    '',
    'Current diagram source:',
    '```',
    source,
    '```',
    '',
    `Write the meeting script as strict JSON now.${buildOfficeLanguageReminder(uiLocale)}`
  ]
    .flat()
    .filter((line) => line !== null)
    .join('\n');
}

export function buildInterjectSystemPrompt({ attendees, facilitatorId, uiLocale }) {
  return `${buildMeetingSystemPrompt({ attendees, facilitatorId, uiLocale })}

INTERJECTION MODE (overrides the beat-count rules above):
- The user (a real human in the room) just spoke. Rewrite ONLY the remaining beats so the attendees
react to what the user said — first beat MUST directly acknowledge the user's point, in character.
- Output the same strict JSON schema, with 3–8 remaining beats. Keep at least 1 substantive beat
(with actionPrompt) when the user's point deserves one; smalltalk/offRails still allowed.
- Do not repeat beats already spoken in the transcript.`;
}

export function buildInterjectUserPrompt({
  contentType,
  diagramSource,
  visibleLabels,
  transcriptSoFar,
  interjection,
  officeLog,
  uiLocale
}) {
  const transcript =
    Array.isArray(transcriptSoFar) && transcriptSoFar.length > 0
      ? transcriptSoFar
          .slice(-12)
          .map((line) => `- ${String(line).slice(0, 200)}`)
          .join('\n')
      : '(meeting just started)';
  return [
    // The day rides in through the meeting prompt this delegates to — an
    // interjection is the same room, mid-scene.
    buildMeetingUserPrompt({ contentType, diagramSource, visibleLabels, officeLog, uiLocale }),
    '',
    'Transcript so far:',
    transcript,
    '',
    `THE USER JUST SAID: "${String(interjection).slice(0, 400)}"`,
    '',
    `Write the revised remaining beats as strict JSON now.${buildOfficeLanguageReminder(uiLocale)}`
  ].join('\n');
}

/**
 * Team huddle: everyone crowds your screen and says one thing each. Deliberately
 * NOT the meeting grammar — a huddle has no facilitator, no agenda, and no
 * procedural padding, so there are no beat kinds. Every line is signal, which is
 * what makes it the face-to-face counterpart to the remote WG meeting.
 */
export function buildHuddleSystemPrompt({ attendees, uiLocale, priorBeats, visibleIds = [] }) {
  const pointing = Array.isArray(visibleIds) && visibleIds.some(Boolean);
  const prior = Array.isArray(priorBeats)
    ? priorBeats.filter((b) => b?.speakerId && typeof b.text === 'string' && b.text.trim())
    : [];
  const spokenIds = new Set(prior.map((b) => b.speakerId));
  const remaining = prior.length > 0 ? attendees.filter((id) => !spokenIds.has(id)) : attendees;
  const cards = remaining
    .map((id) => `### ${speakerLabel(id)} — speakerId "${id}"\n${speakerVoice(id)}`)
    .join('\n\n');
  const refreshBlock =
    prior.length > 0
      ? `
REFRESH MODE: The diagram on screen just changed while the huddle was in progress. These remarks were
already spoken aloud — do NOT rewrite or repeat them:
${prior.map((b) => `- ${b.speakerId}: "${String(b.text).trim().slice(0, 120)}"`).join('\n')}
Write beats ONLY for the teammates listed below who have NOT spoken yet. React to the UPDATED diagram
as it is now — not the blank canvas they may have ribbed earlier.
`
      : '';
  const headcountRule =
    prior.length > 0
      ? `- EXACTLY one beat per person listed below (${remaining.length}), in the SAME ORDER they are listed. No extras, no repeats.`
      : '- EXACTLY one beat per person listed above, in the SAME ORDER they are listed. No extras, no repeats.';
  return `You are the invisible showrunner of a parody corporate-IT team huddle. The user's teammates
have crowded around their screen to look at the diagram together, and each gets ONE remark.
${refreshBlock}
THE HUDDLE (use these speakerId values and NO others):

${cards}

RULES:
- Output STRICT JSON only — no prose, no backticks, no preamble.
${pointing ? HUDDLE_POINT_SCHEMA : HUDDLE_PLAIN_SCHEMA}
${headcountRule}${pointing ? `\n${HUDDLE_POINT_RULE}` : ''}
- Each "text" is max 30 words. This is a hallway remark over somebody's shoulder, not a presentation.
- Every beat must engage the ACTUAL diagram and reference at least one visible label by name when
  labels exist.
- EMPTY CANVAS: when the diagram source is "(empty)" or there are no visible labels, do NOT invent
  diagram content. Every beat is about the blank screen — ribbing that nothing is drawn yet, and at
  least 2 beats carry an actionPrompt that starts from nothing (e.g. "Add a Start box", "Draw the
  first service as a node").
- At least 2 beats carry an "actionPrompt": a self-contained imperative diagram edit, max 200 chars,
  actionable without any other context. This is the accidental competence that makes the parody land.
- At least one beat reacts to the person before them by name (agree, object, or misunderstand).
  Real disagreement is the fun part — it lands on the work, the estimate, or the decision, and it is
  never cruel to the user.
- PASS THE WORD: 1–2 beats end by turning to the NEXT person in the list by name ("…right,
  Dinesh?"), the way a stand-up hands over. Never to someone who already spoke.
- No facilitation, no scheduling, no "let's take this offline" — nobody is running this, they just
  wandered over.
- ${SUBJECT_RULE}${buildOfficeLanguageRule(uiLocale)}`;
}

/**
 * What this pairing turn is for, as its two leading rules.
 *
 * The opening and the reply are the original two; `edit` and `lull` are the
 * partner speaking without being spoken to — reacting to a change you just made
 * on the canvas, or piping up after you have been quietly working. Both lead
 * with the register and carry one guard each, on the measured rule that
 * prohibitions crowd out a hedged permission in these prompts.
 *
 * @param {string} attendee
 * `ask` is the one cue from a mob: you raised a hand mid-stand-up to ask the
 * teammate who was talking, and they answer as a one-person turn.
 *
 * @param {'reply' | 'edit' | 'lull' | 'ask' | null} cue null for the opening script
 */
function pairTurnRules(attendee, cue) {
  if (cue === 'edit') {
    return {
      shapeRule: `- EXACTLY 1 beat from "${attendee}": their reaction to the change the user just made to
  the diagram (the last line of the transcript). They watched it happen over the user's shoulder.`,
      moveRule: `- React to what they just did, the way someone sitting next to them does: notice it,
  back it, question it, or build on it, in character, and name the box they touched. Keep it about
  this change — do not restart the tour. When the line says what you had suggested, say whether
  this is it: pleased if they took it, a raised eyebrow if they went another way, and let it go.`
    };
  }
  if (cue === 'lull') {
    return {
      shapeRule: `- EXACTLY 1 beat from "${attendee}": something they say unprompted. The user has gone
  quiet working, and they speak up the way a colleague in the next chair does.`,
      moveRule: `- Bring something new: a box you have not talked about yet, a question you have been
  sitting on, or a small aside in your own voice that still lands on the diagram. Never repeat a
  point that is already in the transcript.`
    };
  }
  if (cue === 'ask') {
    return {
      shapeRule: `- EXACTLY 1 beat from "${attendee}": their answer to the question the user just asked
  them. The user stopped the team stand-up mid-way to ask, about the remark in the transcript.`,
      moveRule: `- Answer the question directly, in your own voice, about your own remark — the rest of the
  team is waiting to go on, so it is a quick answer, not a second speech.`
    };
  }
  if (cue === 'reply') {
    return {
      shapeRule: `- EXACTLY 1 beat from "${attendee}": the next thing they say. This is a reply to the user's
  last line, not a fresh opening — pick up the thread they left you, do not restart the tour.`,
      moveRule: `- Answer what they actually said. If they asked a question, the beat is the answer; if they
  pushed back, the beat is your position — held, softened, or conceded, in character. When their
  line ends "(about your point: …)", that is the one of your points they picked: stay on it.`
    };
  }
  return {
    shapeRule: `- EXACTLY 4 beats, all from "${attendee}", in the order they are said. This is one person thinking
  out loud over a few minutes — not four separate opinions.`,
    moveRule: `- The beats must MOVE: notice something, follow the thread, arrive somewhere. Restating one
  observation four ways is the failure mode — each beat has to earn its turn.`
  };
}

/**
 * Mob pointing: each teammate can put a finger on the box their remark is
 * about, the same closed-list contract as a pair (`normalizeHuddleBeat` strips
 * any id the client did not send). Named only when there are ids, for the
 * reason measured on the pair prompt: a schema field with nothing to fill it
 * invites a hallucinated one.
 */
const HUDDLE_PLAIN_SCHEMA =
  '- Schema: {"beats": [{"speakerId": string, "text": string, "actionPrompt": string (optional)}]}.';
const HUDDLE_POINT_SCHEMA =
  '- Schema: {"beats": [{"speakerId": string, "text": string, "actionPrompt": string (optional), "focusId": string (optional), "alsoFocusId": string (optional)}]}.';
const HUDDLE_POINT_RULE = `- POINT AT WHAT YOU MEAN: when a remark is about a box, set "focusId" to its exact id from
  VISIBLE NODE IDS, and the user sees that teammate's finger on it as they speak. A remark about
  two boxes together also sets "alsoFocusId" — and a teammate who disagrees with the one before
  them points at their own box AND the one that teammate meant. Ids outside that list do not
  exist on screen.`;

/**
 * Pairing: one teammate pulls up a chair and works the diagram *with* you.
 *
 * Deliberately not "a huddle with one seat" — the huddle grammar above is
 * structurally impossible at one attendee (one beat each, react to the person
 * before you by name, two action prompts across the ring). More to the point it
 * would be the wrong scene: a mob is N people with one opinion each and it ends;
 * a pair is one person with a train of thought and it ends when the user says
 * so. So this asks for several beats from the same voice that MOVE, and the
 * caller never auto-dismisses the ring.
 *
 * Two turns of the same scene, and the difference is `turns`:
 *
 * - **Opening** (`turns` empty) — 4 beats: they sat down and started thinking
 *   out loud. Paced as one scene.
 * - **Continue** (`turns` non-empty) — EXACTLY 1 beat answering what the user
 *   just said. The client paces each turn as its own scene, which is the whole
 *   reason a pair can be a conversation now and could not be one before:
 *   appending to a live script changes its line count, and `useScenePacing`
 *   keys on that count, so an appended beat used to restart the loop and
 *   re-speak lines the user had already heard. One beat per turn, one scene per
 *   turn, nothing to restart.
 *
 * - **Unprompted** (`cue` `edit` or `lull`) — EXACTLY 1 beat the user did not
 *   type for: a reaction to the canvas change they just made, or a remark after
 *   they have been quietly working. See `pairTurnRules`.
 *
 * There is deliberately no *diagram-refresh* mode here, unlike the mob huddle.
 * A mob is re-scripted mid-scene because the replacement is the same size as
 * what it replaces (one beat per teammate who has not spoken); a pair's turn is
 * generated from the canvas as it is at that moment instead, so it is always
 * current without ever rewriting a spoken line.
 */
export function buildPairSystemPrompt({
  attendee,
  uiLocale,
  visibleIds = [],
  turns = [],
  cue = null
}) {
  const turnCue = cue ?? (Array.isArray(turns) && turns.length > 0 ? 'reply' : null);
  const continuing = turnCue !== null;
  const ids = Array.isArray(visibleIds) ? visibleIds.filter(Boolean) : [];
  /*
   * Pointing is led with the wanted behaviour and carries exactly one guard, on
   * the measured rule that prohibitions crowd out a hedged permission in these
   * prompts (docs/agents/domains/office.md). The guard is the useful half: ids
   * are validated against this list server-side, so the model is told the list
   * is closed rather than asked to be careful.
   */
  const pointRule =
    ids.length > 0
      ? `- POINT AT WHAT YOU MEAN: set "focusId" to the exact id from VISIBLE NODE IDS for the node
  the line is about, and the user sees a hand point at it on the canvas as you say it. When the
  line is about two boxes together — comparing them, or what passes between them — also set
  "alsoFocusId" to the second one, and a second hand points at it. Ids outside that list do not
  exist on screen, so a line about something else simply leaves both out.`
      : '';
  const { shapeRule, moveRule } = pairTurnRules(attendee, turnCue);
  const actionRule = continuing
    ? `- Carry an "actionPrompt" only when this beat is the one that proposes a change: a
  self-contained imperative diagram edit, max 200 chars, actionable without any other context.`
    : `- 1–2 beats carry an "actionPrompt": a self-contained imperative diagram edit, max 200 chars,
  actionable without any other context. Not every thought is a proposal — see the beats that are.`;
  /*
   * `focusId` is named in the schema only when there is something to point at.
   * Measured rather than assumed: with the field present and no ids supplied,
   * the model invented one on 12 of 32 beats anyway (logical names like "Auth"),
   * every one stripped by validation. Harmless, but offering a field the canvas
   * cannot use is an invitation to fill it — so the schema names only what exists.
   */
  const schemaLine =
    ids.length > 0
      ? '- Schema: {"beats": [{"speakerId": string, "text": string, "actionPrompt": string (optional), "focusId": string (optional), "alsoFocusId": string (optional)}]}.'
      : '- Schema: {"beats": [{"speakerId": string, "text": string, "actionPrompt": string (optional)}]}.';
  /*
   * Assembled as a list because two rules are conditional and an empty string in
   * the template would leave a blank line inside RULES, which reads as a missing
   * instruction rather than an absent one.
   */
  const rules = [
    '- Output STRICT JSON only — no prose, no backticks, no preamble.',
    schemaLine,
    shapeRule,
    '- Each "text" is max 30 words. Pairing is muttering to the person next to you, not a presentation.',
    moveRule,
    `- Talk TO the user as "you". Nobody else is in the chair: never "team", "folks", "everyone", or
  "the room", and there is nobody to react to by name.`,
    `- Every beat must engage the ACTUAL diagram and reference at least one visible label by name when
  labels exist.`,
    pointRule,
    `- EMPTY CANVAS: when the diagram source is "(empty)" or there are no visible labels, do NOT invent
  diagram content. Work with the user on getting the first thing down, in your own voice.`,
    actionRule,
    `- No wrapping up, no "let me know how it goes", no scheduling. They leave when the user ends it,
  and a goodbye written into the script would end the scene early.`,
    `- ${SUBJECT_RULE}${buildOfficeLanguageRule(uiLocale)}`
  ]
    .filter(Boolean)
    .join('\n');
  return `You are writing one side of a PAIRING SESSION in a parody corporate-IT workplace. One
teammate has pulled up a chair next to the user and is working through the diagram WITH them. They
are not presenting, not reviewing, and not going anywhere.

THE PERSON IN THE CHAIR (use this speakerId and NO other):

### ${speakerLabel(attendee)} — speakerId "${attendee}"
${speakerVoice(attendee)}

RULES:
${rules}`;
}

/** A bulleted, clamped list; '' when there is nothing worth listing. */
function promptBulletList(values, { limit = 30, maxChars = 120 } = {}) {
  if (!Array.isArray(values) || values.length === 0) return '';
  return values
    .slice(0, limit)
    .map((value) => `- ${String(value).slice(0, maxChars)}`)
    .join('\n');
}

/**
 * The pairing transcript, with your own line last.
 *
 * Last on purpose: it is the thing being answered, and a model reads the end of
 * a prompt hardest. Same posture as the meeting interjection, which puts the
 * user's line after `transcriptSoFar` for the same reason.
 */
function buildPairTranscriptBlock(turns, cue = 'reply') {
  const lines = (Array.isArray(turns) ? turns : [])
    .filter((turn) => turn && typeof turn.text === 'string' && turn.text.trim())
    .slice(-8)
    .map(
      (turn) => `- ${PAIR_TURN_SPEAKERS[turn.role] ?? 'YOU'}: ${turn.text.trim().slice(0, 300)}`
    );
  if (lines.length === 0) return '';
  return `${lines.join('\n')}\n\n${PAIR_CUE_CLOSERS[cue] ?? PAIR_CUE_CLOSERS.reply}\n`;
}

/** How each transcript role reads to the model; the partner is "YOU". */
const PAIR_TURN_SPEAKERS = {
  you: 'THE USER',
  edit: 'THE USER (changed the diagram)',
  partner: 'YOU'
};

/** The last line of a pairing prompt, which names what the turn is answering. */
const PAIR_CUE_CLOSERS = {
  reply: 'The user has just spoken. Answer them.',
  edit: 'The user just made that change while you watched. React to it.',
  lull: 'The user has been working quietly for a while. Say something unprompted.',
  ask: 'The user stopped the stand-up to ask you that. Answer them.'
};

/**
 * Shared context block for both scene modes — the canvas is the canvas either
 * way. The refresh note below is mob-only language because only a mob is
 * re-scripted mid-scene; see `buildPairSystemPrompt` for why a pair is not.
 *
 * `visibleIds` is the pointable half of the same walk that produces
 * `visibleLabels`: index-aligned node ids from the rendered SVG, printed so a
 * beat can name what it is pointing at. Empty for every non-mermaid content
 * type, where the client cannot resolve an id to a node.
 *
 * `turns` is the pairing transcript; a non-empty one makes this a continue turn,
 * and `cue` names what that turn answers (`reply`, `edit` or `lull`).
 */
export function buildHuddleUserPrompt({
  contentType,
  diagramSource,
  visibleLabels,
  visibleIds = [],
  turns = [],
  cue = 'reply',
  officeLog,
  uiLocale,
  priorBeats
}) {
  const labels = promptBulletList(visibleLabels) || '(no labels detected)';
  const ids = promptBulletList(visibleIds);
  const source =
    typeof diagramSource === 'string' && diagramSource.trim()
      ? diagramSource.slice(0, 6000)
      : '(empty)';
  const spokenBefore = (Array.isArray(priorBeats) ? priorBeats : []).filter(
    (beat) => beat?.speakerId && typeof beat.text === 'string' && beat.text.trim()
  );
  const refreshNote =
    spokenBefore.length > 0
      ? 'The diagram was updated since the huddle started — write only the remaining remarks for the teammates who have not spoken yet, about what is on screen NOW.\n'
      : '';
  const transcript = buildPairTranscriptBlock(turns, cue ?? 'reply');
  return [
    `Diagram type: ${contentType || 'mermaid'}`,
    buildOfficeLogBlock(officeLog),
    '',
    'Visible labels:',
    labels,
    ids ? ['', 'VISIBLE NODE IDS (the only ids that resolve to something on screen):', ids] : [],
    '',
    'Current diagram source:',
    '```',
    source,
    '```',
    '',
    refreshNote,
    transcript,
    `Write the huddle remarks as strict JSON now.${buildOfficeLanguageReminder(uiLocale)}`
  ]
    .flat(2)
    .filter((line) => line !== null && line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

const STRICT_JSON_RE = /\{[\s\S]*\}/;

function extractJsonObject(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(STRICT_JSON_RE);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (err) {
    console.warn('officePersonas: reply JSON parse failed:', err?.message ?? err);
    return null;
  }
}

/**
 * Parse a moment reply into a validated OfficeMomentResponse (subject/body/
 * actionPrompt assembled with the caller-known colleagueId + kind). Tolerant of
 * fences/prose around the JSON; clamps lengths. Returns null when unusable.
 */
export function parseMomentReply(raw, { colleagueId, kind }) {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object') return null;
  const body = typeof parsed.body === 'string' ? parsed.body.trim().slice(0, 600) : '';
  if (!body) return null;
  const subject =
    typeof parsed.subject === 'string' && parsed.subject.trim()
      ? parsed.subject.trim().slice(0, 120)
      : undefined;
  const actionPrompt =
    typeof parsed.actionPrompt === 'string' && parsed.actionPrompt.trim()
      ? parsed.actionPrompt.trim().slice(0, 300)
      : undefined;
  const candidate = OfficeMomentResponseSchema.safeParse({
    colleagueId,
    kind,
    body,
    ...(subject ? { subject } : {}),
    ...(actionPrompt ? { actionPrompt } : {})
  });
  return candidate.success ? candidate.data : null;
}

const BEAT_KINDS = new Set(['procedural', 'smalltalk', 'substantive', 'offRails']);

/**
 * Parse a meeting-script reply into a normalized MeetingScript. Massages the
 * model output first (missing scriptVersion, stray kinds, over-long text),
 * then runs the shared schema + content policy. Returns null when unusable.
 */
export function parseMeetingScript(raw, { attendees }) {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.beats)) return null;
  const beats = parsed.beats
    .map((beat) => {
      if (!beat || typeof beat !== 'object') return null;
      const text = typeof beat.text === 'string' ? beat.text.trim().slice(0, 280) : '';
      const speakerId = typeof beat.speakerId === 'string' ? beat.speakerId.trim() : '';
      if (!text || !speakerId) return null;
      const kind = BEAT_KINDS.has(beat.kind) ? beat.kind : 'smalltalk';
      const actionPrompt =
        typeof beat.actionPrompt === 'string' && beat.actionPrompt.trim()
          ? beat.actionPrompt.trim().slice(0, 300)
          : undefined;
      return { speakerId, kind, text, ...(actionPrompt ? { actionPrompt } : {}) };
    })
    .filter(Boolean);
  const title =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim().slice(0, 140)
      : 'Working group sync';
  const candidate = MeetingScriptSchema.safeParse({ scriptVersion: 1, title, beats });
  if (!candidate.success) return null;
  const minBeats = attendees.length <= 1 ? MEETING_MIN_BEATS_DYAD : MEETING_MIN_BEATS;
  return normalizeMeetingScript(candidate.data, attendees, { minBeats });
}

/**
 * Interjection replies reuse the meeting-script schema but allow a shorter tail
 * (fewer than MEETING_MIN_BEATS remaining is fine near the end of a meeting).
 */
export function parseInterjectReply(raw, { attendees }) {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.beats)) return null;
  const allowed = new Set(attendees);
  const beats = parsed.beats
    .map((beat) => {
      if (!beat || typeof beat !== 'object') return null;
      const text = typeof beat.text === 'string' ? beat.text.trim().slice(0, 280) : '';
      const speakerId = typeof beat.speakerId === 'string' ? beat.speakerId.trim() : '';
      if (!text || !allowed.has(speakerId)) return null;
      const kind = BEAT_KINDS.has(beat.kind) ? beat.kind : 'smalltalk';
      const actionPrompt =
        kind === 'substantive' && typeof beat.actionPrompt === 'string' && beat.actionPrompt.trim()
          ? beat.actionPrompt.trim().slice(0, 300)
          : undefined;
      return { speakerId, kind, text, ...(actionPrompt ? { actionPrompt } : {}) };
    })
    .filter(Boolean)
    .slice(0, 8);
  return beats.length > 0 ? beats : null;
}

/** Upper bound on a huddle remark — 30 words of prompt, clamped generously here. */
const HUDDLE_TEXT_MAX = 220;

/** A pointed-at node id: short enough to be a Mermaid id, long enough for a slug. */
const HUDDLE_FOCUS_ID_MAX = 120;

/** Trimmed string field, clamped to `max`; '' when absent or not a string. */
function beatStringField(value, max = Number.POSITIVE_INFINITY) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * The id a beat is allowed to point at.
 *
 * Only an id the client actually sent survives. A hallucinated one is not a
 * cosmetic miss — it is a hand pointing at a box that does not exist, and once
 * it is on the wire the client has no way to tell it from a node that was real
 * a moment ago and has since been redrawn.
 *
 * @param {string} rawFocusId
 * @param {Set<string> | null} [allowedFocusIds]
 * @returns {string | undefined}
 */
function allowedBeatFocusId(rawFocusId, allowedFocusIds = null) {
  if (!rawFocusId || !allowedFocusIds?.has(rawFocusId)) return undefined;
  return rawFocusId;
}

/**
 * @param {unknown} beat
 * @param {Set<string> | null} [allowedFocusIds] Ids the client can actually
 *   resolve to a rendered node; see `allowedBeatFocusId`.
 * @returns {{speakerId: string, text: string, actionPrompt?: string, focusId?: string, alsoFocusId?: string} | null}
 */
function normalizeHuddleBeat(beat, allowedFocusIds = null) {
  if (!beat || typeof beat !== 'object') return null;
  const speakerId = beatStringField(beat.speakerId);
  const text = beatStringField(beat.text, HUDDLE_TEXT_MAX);
  if (!speakerId || !text) return null;
  const actionPrompt = beatStringField(beat.actionPrompt, 300);
  /*
   * Up to two points per line. Each id is validated on its own, and a second
   * id that survives while the first did not is promoted rather than dropped:
   * "these two" with one ghost is still a line about the real one. A repeat of
   * the same id is one point, not two hands on one box.
   */
  const [focusId, alsoFocusId] = [
    allowedBeatFocusId(beatStringField(beat.focusId, HUDDLE_FOCUS_ID_MAX), allowedFocusIds),
    allowedBeatFocusId(beatStringField(beat.alsoFocusId, HUDDLE_FOCUS_ID_MAX), allowedFocusIds)
  ]
    .filter(Boolean)
    .filter((id, index, ids) => ids.indexOf(id) === index);
  return {
    speakerId,
    text,
    ...(actionPrompt ? { actionPrompt } : {}),
    ...(focusId ? { focusId } : {}),
    ...(alsoFocusId ? { alsoFocusId } : {})
  };
}

/**
 * Parse a huddle reply into one beat per attendee, in attendee order.
 *
 * Stricter than the meeting parser on shape and looser on content: there is no
 * beat grammar to police, but the "exactly one line each, in order" contract is
 * load-bearing — the overlay seats people around the canvas and lights them up
 * one at a time, so a duplicate or unknown speaker would light the wrong face.
 * Returns null when nobody usable spoke; the caller falls back in-fiction.
 */
export function parseHuddleScript(raw, { attendees, allowedFocusIds = null }) {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.beats)) return null;
  /** @type {Map<string, {speakerId: string, text: string, actionPrompt?: string, focusId?: string}>} */
  const bySpeaker = new Map();
  for (const candidate of parsed.beats) {
    const beat = normalizeHuddleBeat(candidate, allowedFocusIds);
    // First line wins: a model that repeats somebody must not overwrite the
    // remark that already landed, and unknown speakers never get a seat.
    if (!beat || !attendees.includes(beat.speakerId) || bySpeaker.has(beat.speakerId)) continue;
    bySpeaker.set(beat.speakerId, beat);
  }
  // Attendee order, not model order — the seats were drawn before the LLM replied.
  const beats = attendees.map((id) => bySpeaker.get(id)).filter(Boolean);
  return beats.length > 0 ? { beats } : null;
}

/** Generous clamp on a pairing script; the prompt asks for exactly 4. */
const PAIR_MAX_BEATS = 6;

/**
 * Parse a pairing reply: several remarks from ONE person, in the order said.
 *
 * The exact mirror of `parseHuddleScript`'s contract, and for the same reason.
 * There, a repeated speakerId means the model double-seated a face, so the
 * first line wins and the rest are dropped, and attendee order beats model
 * order because the seats were drawn before the LLM answered. Here a repeated
 * speakerId is the entire point and there are no seats to reconcile against —
 * model order IS the order they say things in. Both parsers drop anyone who was
 * not in the room.
 *
 * A continue turn asks for one beat; the clamp is the same either way, so a
 * model that ignores "exactly one" still lands as a short turn rather than a
 * re-run of the opening script.
 */
export function parsePairScript(
  raw,
  { attendee, allowedFocusIds = null, maxBeats = PAIR_MAX_BEATS }
) {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.beats)) return null;
  const beats = parsed.beats
    .map((candidate) => normalizeHuddleBeat(candidate, allowedFocusIds))
    .filter((beat) => beat && beat.speakerId === attendee)
    .slice(0, Math.max(1, maxBeats));
  return beats.length > 0 ? { beats } : null;
}

/** Validate an attendee list: known speakers, deduped, within seat bounds. */
export function normalizeAttendees(value, { minAttendees = MEETING_MIN_ATTENDEES } = {}) {
  if (!Array.isArray(value)) return null;
  const seen = [];
  for (const id of value) {
    if (!isOfficeSpeaker(id) || seen.includes(id)) continue;
    seen.push(id);
  }
  if (seen.length < minAttendees || seen.length > MEETING_MAX_ATTENDEES) return null;
  return seen;
}

/** Pull `{ inputTokens, outputTokens }` from a LangChain reply, when reported. */
export function officeUsageFromReply(reply) {
  return llmUsageFromReply(reply);
}

const officeModelCache = new Map();

/**
 * Tool-less chat model for office content. Latency-sensitive surfaces (walk-bys,
 * huddles, live interjections) stay on decorative flash-lite; email, IM,
 * meeting scripts, and training prefer DeepSeek Flash, or DeepSeek Pro when the
 * user has Brain in Deep work mode.
 *
 * @param {NodeJS.ProcessEnv} env
 * @param {{ purpose?: 'moment' | 'meeting' | 'training', kind?: string, live?: boolean, lane?: 'latency' | 'quality', modelProfile?: 'fast' | 'quality', temperature?: number }} [opts]
 */
export function createOfficeChatModel(env = process.env, opts = {}) {
  if (!isLlmConfigured(env)) return null;
  const backend = resolveOfficeBackend(env, opts);
  if (!backend) return null;
  const purpose =
    opts.purpose === 'meeting' || opts.purpose === 'training' ? opts.purpose : 'moment';
  const temperature = Number.isFinite(opts.temperature)
    ? opts.temperature
    : purpose === 'meeting'
      ? 0.95
      : // Training authors a structured A2UI document, so it runs cooler than
        // dialogue: the jokes live in the labels, and hot sampling there buys
        // nothing but malformed JSON.
        purpose === 'training'
        ? 0.8
        : 0.9;
  const modelId = resolveOfficeModelId(env, opts);
  const lane = resolveOfficeLane(opts);
  const profile = normalizeModelProfile(opts.modelProfile);
  const key = `${backend}:${modelId}:${lane}:${profile}:${purpose}:${temperature}`;
  const cached = officeModelCache.get(key);
  if (cached) return cached;
  const overrides = {
    model: modelId,
    backend,
    temperature,
    // Moments are one JSON one-liner; meetings are a full beat script. Same
    // Gemini caveat as the advisor: maxOutputTokens shares budget with internal
    // reasoning, so give the JSON real headroom and disable thinking below.
    //
    // Training is the outlier: a whole A2UI form document. At the meeting
    // budget it truncates mid-JSON and fails `parseFormsA2ui` every single
    // time, which reads as "the model cannot author A2UI" rather than "the
    // ceiling is too low".
    maxOutputTokens: purpose === 'training' ? 6144 : purpose === 'meeting' ? 2048 : 512
  };
  if (backend === 'vertex') {
    overrides.thinkingBudget = 0;
  }
  const model = createLlmChatModel(env, overrides);
  officeModelCache.set(key, model);
  return model;
}
