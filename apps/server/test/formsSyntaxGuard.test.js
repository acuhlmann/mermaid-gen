import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMS_CORE_RULES } from '../src/prompts/formsSystemPrompt.js';
import {
  FORMS_ANALYSIS_SYSTEM_PROMPT,
  FORMS_CRITIQUE_TASK,
  FORMS_EXPLAIN_TASK,
  FORMS_SELF_CHECK,
  buildFormsRepairInstruction
} from '../src/prompts/formsSyntaxGuard.js';

test('forms self-check is non-trivial and names the patch tool', () => {
  assert.ok(typeof FORMS_SELF_CHECK === 'string' && FORMS_SELF_CHECK.length > 200);
  assert.match(FORMS_SELF_CHECK, /apply_forms_patch/);
  assert.match(FORMS_SELF_CHECK, /basic-catalog/);
});

test('forms self-check documents every basic-catalog input it lists', () => {
  const inputs = ['TextField', 'CheckBox', 'ChoicePicker', 'Slider', 'DateTimeInput'];
  assert.ok(
    inputs.length > 0,
    'input probe list must not be empty — the sweep below would pass while examining nothing'
  );
  for (const name of inputs) {
    assert.ok(FORMS_SELF_CHECK.includes(name), `self-check should mention ${name}`);
  }
});

test('forms analysis system prompt does not allow mutation', () => {
  assert.match(FORMS_ANALYSIS_SYSTEM_PROMPT, /read-only/i);
});

test('buildFormsRepairInstruction injects core rules, self-check, and error', () => {
  const broken = JSON.stringify({
    archislopFormsVersion: 1,
    formTitle: 'Form 27-B',
    messages: []
  });
  const instr = buildFormsRepairInstruction({
    errorMessage: 'missing createSurface',
    brokenSource: broken,
    originalRequest: 'intake form for deploy access'
  });
  assert.match(instr, /missing createSurface/);
  assert.match(instr, /intake form for deploy access/);
  assert.match(instr, /RULES/);
  assert.match(instr, /A2UI document contract/);
  assert.match(instr, /apply_forms_patch/);
  assert.match(instr, /PREVIOUS ATTEMPT/);
  assert.match(instr, /Self-check before calling apply_forms_patch/);
});

test('buildFormsRepairInstruction omits PREVIOUS ATTEMPT when brokenSource is empty', () => {
  const instr = buildFormsRepairInstruction({
    errorMessage: 'Some error',
    brokenSource: ''
  });
  assert.ok(!instr.includes('PREVIOUS ATTEMPT'));
  assert.match(instr, /Some error/);
});

test('forms critique task requires actionable improvements section', () => {
  const headings = [
    '## Weaknesses and limits',
    '## Usability and flow',
    '## Bureaucratic craft',
    '## Actionable improvements',
    '## Strengths'
  ];
  assert.ok(
    headings.length > 0,
    'heading sweep must not be empty — it would pass while examining nothing'
  );
  for (const heading of headings) {
    assert.ok(FORMS_CRITIQUE_TASK.includes(heading), `expected ${heading}`);
  }
  assert.match(FORMS_CRITIQUE_TASK, /Jared Dunn/);
  assert.match(FORMS_CRITIQUE_TASK, /AT LEAST 2/);
});

test('forms explain task requires the canonical section headers', () => {
  const headings = ['## Explanation', '## What it asks', '## Controls and flow', '## Takeaways'];
  assert.ok(headings.length > 0, 'heading sweep must not be empty');
  for (const heading of headings) {
    assert.ok(FORMS_EXPLAIN_TASK.includes(heading), `expected ${heading}`);
  }
});
