import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIntentUserContent,
  extractInfographicDslFromAssistantResult,
  stripOptionalOuterFencedBlock
} from '../src/agents/infographicUserContentPrompts.js';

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
