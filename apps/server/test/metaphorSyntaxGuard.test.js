import test from 'node:test';
import assert from 'node:assert/strict';
import { METAPHOR_BASE_KINDS } from '@archislop/shared';
import {
  METAPHOR_ANALYSIS_SYSTEM_PROMPT,
  METAPHOR_RULE_PACK,
  METAPHOR_SELF_CHECK,
  buildMetaphorRepairInstruction
} from '../src/prompts/metaphorSyntaxGuard.js';

test('metaphor rule pack is non-trivial and names the patch tool', () => {
  assert.ok(typeof METAPHOR_RULE_PACK === 'string' && METAPHOR_RULE_PACK.length > 200);
  assert.match(METAPHOR_RULE_PACK, /apply_metaphor_patch/);
});

test('metaphor self-check documents every base kind the schema accepts', () => {
  assert.ok(
    METAPHOR_BASE_KINDS.length > 0,
    'METAPHOR_BASE_KINDS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const kind of METAPHOR_BASE_KINDS) {
    assert.ok(
      METAPHOR_SELF_CHECK.includes(`"${kind}"`),
      `self-check should mention base kind ${kind}`
    );
  }
  assert.match(METAPHOR_SELF_CHECK, /"composite"/);
});

test('metaphor analysis system prompt does not allow mutation', () => {
  assert.match(METAPHOR_ANALYSIS_SYSTEM_PROMPT, /read-only/i);
});

test('buildMetaphorRepairInstruction injects rule pack, self-check, and error', () => {
  const broken = JSON.stringify({ metaphor: 'city', scene: { title: 'X' }, items: [], links: [] });
  const instr = buildMetaphorRepairInstruction({
    errorMessage: 'item missing label',
    brokenSource: broken,
    originalRequest: 'show the deploy pipeline as a city'
  });
  assert.match(instr, /item missing label/);
  assert.match(instr, /show the deploy pipeline/);
  assert.match(instr, /RULES/);
  assert.match(instr, /apply_metaphor_patch/);
  assert.match(instr, /PREVIOUS ATTEMPT/);
  assert.ok(instr.includes(broken), 'repair instruction should echo the failed JSON');
  assert.match(instr, /Self-check before calling apply_metaphor_patch/);
});

test('buildMetaphorRepairInstruction omits PREVIOUS ATTEMPT when brokenSource is empty', () => {
  const instr = buildMetaphorRepairInstruction({
    errorMessage: 'Some error',
    brokenSource: ''
  });
  assert.ok(!instr.includes('PREVIOUS ATTEMPT'));
  assert.match(instr, /Some error/);
});
