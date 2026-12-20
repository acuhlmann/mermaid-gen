import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INFOGRAPHIC_TRANSFORM_INSTRUCTIONS,
  buildInfographicRussEscalation,
  buildInfographicTransformUserContent
} from '../src/agents/infographicTransformPrompts.js';

const DSL =
  'infographic list-row-simple-horizontal-arrow\n' + 'data\n' + '  lists\n' + '    - label A';

test('gilfoyle instructions require keeping template', () => {
  assert.match(INFOGRAPHIC_TRANSFORM_INSTRUCTIONS.gilfoyle, /KEEP the exact same/i);
  assert.match(INFOGRAPHIC_TRANSFORM_INSTRUCTIONS.gilfoyle, /at most 2 new items/i);
});

test('erlich prefers current template first', () => {
  assert.match(INFOGRAPHIC_TRANSFORM_INSTRUCTIONS.erlich, /CURRENT template/i);
});

test('russ tier 1 escalation keeps template', () => {
  const text = buildInfographicRussEscalation(2, DSL);
  assert.match(text, /KEEP template/i);
  assert.doesNotMatch(text, /OFF-LIMITS/);
});

test('russ tier 3 escalation requires family switch', () => {
  const text = buildInfographicRussEscalation(3, DSL);
  assert.match(text, /Switch template family/i);
});

test('buildInfographicTransformUserContent includes advisor prompt', () => {
  const body = buildInfographicTransformUserContent({
    mode: 'gilfoyle',
    currentDsl: DSL,
    advisorPrompt: 'Rename A → Acquire'
  });
  assert.match(body, /Stakeholder suggestion/);
  assert.match(body, /Acquire/);
});

test('every transform persona ships non-trivial instructions', () => {
  const modes = Object.keys(INFOGRAPHIC_TRANSFORM_INSTRUCTIONS);
  assert.ok(
    modes.length > 0,
    'INFOGRAPHIC_TRANSFORM_INSTRUCTIONS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const mode of modes) {
    const text = INFOGRAPHIC_TRANSFORM_INSTRUCTIONS[mode];
    assert.ok(typeof text === 'string' && text.length > 120, `${mode} instructions`);
    assert.match(text, /Transform mode:/i, `${mode} persona banner`);
  }
});

test('buildInfographicTransformUserContent embeds the active persona for every mode', () => {
  const modes = Object.keys(INFOGRAPHIC_TRANSFORM_INSTRUCTIONS);
  assert.ok(modes.length > 0, 'transform modes must not be empty');
  for (const mode of modes) {
    const body = buildInfographicTransformUserContent({ mode, currentDsl: DSL });
    assert.match(body, /Transform mode:/i, `${mode} banner in user content`);
    assert.match(body, /Current committed infographic DSL/);
    assert.match(body, /list-row-simple-horizontal-arrow/);
  }
});
