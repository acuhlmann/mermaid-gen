import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INFOGRAPHIC_ANALYSIS_SYSTEM_PROMPT,
  INFOGRAPHIC_CRITIQUE_TASK,
  INFOGRAPHIC_EXPLAIN_TASK,
  INFOGRAPHIC_SYSTEM_PROMPT,
  INFOGRAPHIC_TEMPLATE_WHITELIST,
  buildInfographicRepairInstruction,
  getInfographicRulePack,
  inferInfographicTemplate
} from '../src/prompts/infographicSyntaxGuard.js';

test('template whitelist is populated from @antv/infographic at load time', () => {
  assert.ok(INFOGRAPHIC_TEMPLATE_WHITELIST.length > 50);
  assert.ok(INFOGRAPHIC_TEMPLATE_WHITELIST.includes('list-row-simple-horizontal-arrow'));
  assert.ok(INFOGRAPHIC_TEMPLATE_WHITELIST.includes('compare-swot'));
});

test('getInfographicRulePack resolves a whitelisted template for every major family', () => {
  const samples = [
    ['list', /For `list-\*`/, (name) => name.startsWith('list-')],
    ['sequence', /sequence-/, (name) => name.startsWith('sequence-')],
    ['compare', /compare-/, (name) => name.startsWith('compare-')],
    ['chart', /chart-/, (name) => name.startsWith('chart-')],
    ['hierarchy', /hierarchy/, (name) => name.startsWith('hierarchy-')],
    ['relation', /relation-/, (name) => name.startsWith('relation-')]
  ];
  assert.ok(
    INFOGRAPHIC_TEMPLATE_WHITELIST.length > 0,
    'INFOGRAPHIC_TEMPLATE_WHITELIST must not be empty — the sweep below would pass while examining nothing'
  );
  assert.equal(samples.length, 6);
  for (const [family, marker, matches] of samples) {
    const template = INFOGRAPHIC_TEMPLATE_WHITELIST.find(matches);
    assert.ok(template, `expected a whitelisted template for ${family}`);
    const pack = getInfographicRulePack(template);
    assert.match(pack, marker, `${template} rule pack`);
    assert.notEqual(
      pack,
      getInfographicRulePack('totallybogus-nope'),
      `${template} should not be the COMMON-only fallback`
    );
  }
});

test('system prompt advertises one concrete template from each major family', () => {
  const families = ['list-', 'sequence-', 'compare-', 'chart-', 'hierarchy-', 'relation-'];
  assert.equal(families.length, 6);
  for (const family of families) {
    assert.match(
      INFOGRAPHIC_SYSTEM_PROMPT,
      new RegExp(family),
      `expected ${family}* template family in system prompt`
    );
  }
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /apply_infographic_patch/);
  // A canonical list example must appear, with a dash-prefixed item under `lists`.
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /data\n[\s\S]*?lists\n[\s\S]*?- label /);
  // Language-lock and icon-by-default and self-check sections must all be present.
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /LANGUAGE LOCK/);
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /ICONS/);
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /Self-check before emitting/);
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /Under `theme`, ONLY `palette`/);
  // Per-family data shapes must spell out the correct main data field for sequence/chart/relation.
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /`sequence-\*` → `sequences`/);
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /`chart-\*` → `values`/);
  assert.match(INFOGRAPHIC_SYSTEM_PROMPT, /`relation-\*` → `nodes`/);
});

test('analysis system prompt does not allow mutation', () => {
  assert.match(INFOGRAPHIC_ANALYSIS_SYSTEM_PROMPT, /read-only/i);
});

test('critique task requires the canonical section headers (Strengths is optional / last)', () => {
  // Weaknesses, Template fit, Visual, Actionable are mandatory; Strengths is optional / last.
  const headings = [
    '## Weaknesses and limits',
    '## Template fit',
    '## Visual and information density',
    '## Actionable improvements'
  ];
  assert.equal(headings.length, 4);
  for (const heading of headings) {
    assert.ok(INFOGRAPHIC_CRITIQUE_TASK.includes(heading), `expected ${heading}`);
  }
  // Auditor voice: skews negative, no forced affirmation.
  assert.match(INFOGRAPHIC_CRITIQUE_TASK, /Audit voice/i);
  assert.match(INFOGRAPHIC_CRITIQUE_TASK, /AT LEAST 2/);
});

test('explain task requires the canonical section headers', () => {
  const headings = ['## Explanation', '## Main message', '## Key data points', '## Takeaways'];
  assert.equal(headings.length, 4);
  for (const heading of headings) {
    assert.ok(INFOGRAPHIC_EXPLAIN_TASK.includes(heading), `expected ${heading}`);
  }
});

test('getInfographicRulePack returns family-specific rules', () => {
  const listRow = getInfographicRulePack('list-row-simple-horizontal-arrow');
  assert.match(listRow, /list-\*/);
  assert.match(listRow, /lists/);

  // Sequence templates have their own pack now (separate from list).
  const sequence = getInfographicRulePack('sequence-steps-simple');
  assert.match(sequence, /sequence-/);
  assert.match(sequence, /sequences/);

  // sequence-interaction-* is described inside the sequence pack with `children` + `relations`.
  const interaction = getInfographicRulePack('sequence-interaction-default-badge-card');
  assert.match(interaction, /sequence-interaction-\*/);
  assert.match(interaction, /relations/);

  const chart = getInfographicRulePack('chart-bar-plain-text');
  assert.match(chart, /chart-/);
  assert.match(chart, /values/);

  const hierarchy = getInfographicRulePack('hierarchy-structure');
  assert.match(hierarchy, /root/);
  assert.match(hierarchy, /children/);

  const swot = getInfographicRulePack('compare-swot');
  assert.match(swot, /compare-/);
  // SWOT now uses `compares` + `children`, not `lists` of quadrants.
  assert.match(swot, /compares/);
  assert.match(swot, /children/);

  // compare-binary uses 2 root nodes under `compares`, each with `children`.
  const binary = getInfographicRulePack('compare-binary-horizontal-simple-arrow');
  assert.match(binary, /EXACTLY TWO root nodes/);

  // relation-* uses `nodes` + `relations`.
  const relation = getInfographicRulePack('relation-dagre-flow-tb-simple-circle-node');
  assert.match(relation, /nodes/);
  assert.match(relation, /relations/);
});

test('getInfographicRulePack falls back to COMMON for unknown family', () => {
  const fallback = getInfographicRulePack('totallybogus-nope');
  assert.match(fallback, /Universal AntV Infographic DSL rules/);
});

test('inferInfographicTemplate reads the template from the first line', () => {
  assert.equal(
    inferInfographicTemplate('infographic list-grid-simple\ndata\n  lists'),
    'list-grid-simple'
  );
  assert.equal(inferInfographicTemplate('not even close'), null);
  assert.equal(inferInfographicTemplate(''), null);
});

test('buildInfographicRepairInstruction injects rule pack and error', () => {
  const instr = buildInfographicRepairInstruction({
    errorMessage: 'Unknown template "broken"',
    brokenSource: 'infographic list-row-simple-horizontal-arrow\n  data'
  });
  assert.match(instr, /Unknown template "broken"/);
  assert.match(instr, /apply_infographic_patch/);
  assert.match(instr, /RULES/);
  // Repair now echoes the previous attempt and re-includes the self-check.
  assert.match(instr, /PREVIOUS ATTEMPT/);
  assert.match(instr, /infographic list-row-simple-horizontal-arrow/);
  assert.match(instr, /Self-check before emitting/);
});

test('buildInfographicRepairInstruction omits PREVIOUS ATTEMPT when brokenSource is empty', () => {
  const instr = buildInfographicRepairInstruction({
    errorMessage: 'Some error',
    brokenSource: ''
  });
  assert.ok(!instr.includes('PREVIOUS ATTEMPT'));
  assert.match(instr, /Some error/);
});
