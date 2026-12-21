import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalysisUserContent,
  buildAnalysisUserContentWithLanguage,
  buildIntentUserContent,
  extractInfographicDslFromAssistantResult,
  stripOptionalOuterFencedBlock
} from '../src/agents/infographicUserContentPrompts.js';
import { INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS } from '../src/agents/infographicTransformPrompts.js';
import { INFOGRAPHIC_EXPLAIN_TASK } from '../src/prompts/infographicSyntaxGuard.js';

const DSL = 'infographic list-row-simple-horizontal-arrow\ndata\n  lists\n    - label A';

test('buildIntentUserContent embeds current DSL and user prompt', () => {
  const body = buildIntentUserContent({
    prompt: 'Add step B',
    focusScope: '',
    currentDsl: DSL,
    peerMermaid: null,
    transformPersona: null,
    uiLocale: 'en'
  });
  assert.match(body, /Add step B/);
  assert.match(body, /list-row-simple-horizontal-arrow/);
});

test('stripOptionalOuterFencedBlock unwraps infographic fence', () => {
  const inner = 'infographic list-x\ndata\n  x';
  const wrapped = '```infographic\n' + inner + '\n```';
  assert.equal(stripOptionalOuterFencedBlock(wrapped), inner);
});

test('extractInfographicDslFromAssistantResult recovers DSL from assistant prose', () => {
  const recovered = extractInfographicDslFromAssistantResult({
    messages: [
      {
        role: 'assistant',
        content: '```infographic\n' + DSL + '\n```'
      }
    ]
  });
  assert.equal(recovered, DSL);
});

test('every intent persona ships non-trivial instructions', () => {
  const personas = Object.keys(INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS);
  assert.ok(
    personas.length > 0,
    'INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const persona of personas) {
    const text = INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS[persona];
    assert.ok(typeof text === 'string' && text.length > 40, `${persona} instructions`);
    assert.match(text, /Persona:/i, `${persona} persona banner`);
  }
});

test('buildIntentUserContent embeds the active persona and preserves DSL for every intent persona', () => {
  const personas = Object.keys(INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS);
  assert.ok(personas.length > 0, 'intent personas must not be empty');
  for (const transformPersona of personas) {
    const body = buildIntentUserContent({
      prompt: 'Tighten labels',
      focusScope: '',
      currentDsl: DSL,
      peerMermaid: null,
      transformPersona,
      uiLocale: 'en'
    });
    assert.match(body, /Persona:/i, `${transformPersona} banner in user content`);
    assert.match(body, /list-row-simple-horizontal-arrow/);
    assert.match(body, /keep the same `infographic <template>`/i);
  }
});

test('buildIntentUserContent surfaces peer Mermaid for cross-format intent', () => {
  const body = buildIntentUserContent({
    prompt: 'Match the flow',
    focusScope: '',
    currentDsl: '',
    peerMermaid: 'flowchart TD\n  A --> B',
    transformPersona: null,
    uiLocale: 'en'
  });
  assert.match(body, /Peer Mermaid:/);
  assert.match(body, /flowchart TD/);
  assert.doesNotMatch(body, /keep the same `infographic <template>`/);
});

test('buildAnalysisUserContent honors advisor prompt without rewriting the task', () => {
  const body = buildAnalysisUserContent({
    task: INFOGRAPHIC_EXPLAIN_TASK,
    focusScope: 'Focus: checkout funnel',
    currentDsl: DSL,
    advisorPrompt: 'Call out step two'
  });
  assert.match(body, /Focus: checkout funnel/);
  assert.match(body, /## Explanation/);
  assert.match(body, /Call out step two/);
  assert.match(body, /list-row-simple-horizontal-arrow/);
});

test('buildAnalysisUserContentWithLanguage appends a locale lock when prose is non-English', () => {
  const body = buildAnalysisUserContentWithLanguage({
    task: INFOGRAPHIC_EXPLAIN_TASK,
    focusScope: '',
    currentDsl: DSL,
    advisorPrompt: '',
    lastUserPrompt: '用中文解释这个信息图',
    uiLocale: 'zh-CN'
  });
  assert.match(body, /## Explanation/);
  assert.match(body, /Chinese|中文|简体/i);
});
