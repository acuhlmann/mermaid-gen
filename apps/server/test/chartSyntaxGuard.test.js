import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHART_ANALYSIS_SYSTEM_PROMPT,
  CHART_RULE_PACK,
  CHART_SELF_CHECK,
  buildChartRepairInstruction
} from '../src/prompts/chartSyntaxGuard.js';

test('chart rule pack is non-trivial and names the patch tool', () => {
  assert.ok(typeof CHART_RULE_PACK === 'string' && CHART_RULE_PACK.length > 200);
  assert.match(CHART_RULE_PACK, /apply_chart_patch/);
});

test('chart self-check requires Vega-Lite wrapper shape', () => {
  assert.match(CHART_SELF_CHECK, /archislopVersion/);
  assert.match(CHART_SELF_CHECK, /spec\.data\.values/);
  assert.match(CHART_SELF_CHECK, /apply_chart_patch/);
});

test('chart analysis system prompt does not allow mutation', () => {
  assert.match(CHART_ANALYSIS_SYSTEM_PROMPT, /read-only/i);
});

test('buildChartRepairInstruction injects rule pack, self-check, and error', () => {
  const broken = JSON.stringify({
    archislopVersion: 1,
    theme: 'whiteboard',
    spec: { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', mark: 'bar' }
  });
  const instr = buildChartRepairInstruction({
    errorMessage: 'encoding missing type',
    brokenSource: broken,
    originalRequest: 'bar chart of signups by week'
  });
  assert.match(instr, /encoding missing type/);
  assert.match(instr, /signups by week/);
  assert.match(instr, /RULES/);
  assert.match(instr, /apply_chart_patch/);
  assert.match(instr, /PREVIOUS ATTEMPT/);
  assert.match(instr, /Self-check before calling apply_chart_patch/);
});

test('buildChartRepairInstruction omits PREVIOUS ATTEMPT when brokenSource is empty', () => {
  const instr = buildChartRepairInstruction({
    errorMessage: 'Some error',
    brokenSource: ''
  });
  assert.ok(!instr.includes('PREVIOUS ATTEMPT'));
  assert.match(instr, /Some error/);
});
