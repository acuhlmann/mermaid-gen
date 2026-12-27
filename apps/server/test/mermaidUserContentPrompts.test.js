import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCurrentDiagramContextMessage,
  createPeerInfographicContextMessage,
  extractMermaidFromAssistantResult,
  formatAgentInvokeFailure
} from '../src/agents/mermaidUserContentPrompts.js';

test('createCurrentDiagramContextMessage includes slot revision and source', () => {
  const msg = createCurrentDiagramContextMessage({
    getSlot: () => ({
      revisionId: 3,
      styleConfig: { theme: 'base' },
      diagramSource: 'flowchart TD\n  A --> B'
    })
  });
  assert.equal(msg.role, 'system');
  assert.match(msg.content, /revisionId: 3/);
  assert.match(msg.content, /flowchart TD/);
});

test('createPeerInfographicContextMessage embeds peer DSL', () => {
  const msg = createPeerInfographicContextMessage('infographic timeline\n  title Hello');
  assert.match(msg.content, /Peer Infographic DSL/);
  assert.match(msg.content, /infographic timeline/);
});

test('formatAgentInvokeFailure redacts and includes region hint when matched', () => {
  const out = formatAgentInvokeFailure(new Error('model not available in your country'), {
    LLM_PROVIDER: 'openrouter'
  });
  assert.match(out.message, /Model request failed/);
  assert.match(out.message, /region \/ model availability/i);
});

test('formatAgentInvokeFailure surfaces tool-calling guidance when the error mentions tools', () => {
  const out = formatAgentInvokeFailure(new Error('parallel_tool_calls not supported'), {
    LLM_PROVIDER: 'openrouter'
  });
  assert.match(out.message, /tools or function calling/i);
  assert.match(out.message, /qwen\/qwen3-/i);
});

test('formatAgentInvokeFailure surfaces Vertex IAM guidance when backend is vertex', () => {
  const out = formatAgentInvokeFailure(new Error('Permission denied on aiplatform'), {
    LLM_PROVIDER: 'vertex',
    VERTEX_PROJECT_ID: 'mermaidgen',
    VERTEX_LOCATION: 'us-central1'
  });
  assert.match(out.message, /aiplatform\.user/i);
  assert.match(out.message, /docs\/deploy\/gcp\.md/);
});

test('extractMermaidFromAssistantResult salvages fenced and bare sources conservatively', () => {
  const fence = (lang, body) => '```' + lang + '\n' + body + '\n```';

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [
        { role: 'assistant', content: 'Sure:\n\n' + fence('mermaid', 'flowchart TD\n  A --> B') }
      ]
    }),
    'flowchart TD\n  A --> B'
  );

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [
        { role: 'assistant', content: fence('', '%%{init: {"theme":"dark"}}%%\npie\n  "a" : 1') }
      ]
    }),
    '%%{init: {"theme":"dark"}}%%\npie\n  "a" : 1'
  );

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [{ role: 'assistant', content: fence('json', '{"a": 1}') }]
    }),
    null
  );

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [{ role: 'assistant', content: 'A flowchart would be great here, let me know.' }]
    }),
    null
  );

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [{ role: 'assistant', content: 'flowchart TD\n  A --> B' }]
    }),
    'flowchart TD\n  A --> B'
  );

  assert.equal(
    extractMermaidFromAssistantResult({
      messages: [{ role: 'user', content: fence('mermaid', 'flowchart TD\n  A --> B') }]
    }),
    null
  );
});
