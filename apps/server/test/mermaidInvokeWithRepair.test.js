import test from 'node:test';
import assert from 'node:assert/strict';
import { extractLastAttemptedMermaidSource } from '../src/agents/mermaidInvokeWithRepair.js';

test('extractLastAttemptedMermaidSource returns null when there are no patch attempts', () => {
  assert.equal(extractLastAttemptedMermaidSource({ messages: [] }), null);
  assert.equal(
    extractLastAttemptedMermaidSource({ messages: [{ role: 'ai', content: 'hi' }] }),
    null
  );
});

test('extractLastAttemptedMermaidSource reads apply_mermaid_patch diagramSource from tool_calls', () => {
  const source = 'flowchart TD\n  A --> B';
  const result = {
    messages: [
      {
        tool_calls: [
          { name: 'apply_infographic_patch', args: { diagramSource: 'ignored' } },
          { name: 'apply_mermaid_patch', args: { diagramSource: source } }
        ]
      }
    ]
  };
  assert.equal(extractLastAttemptedMermaidSource(result), source);
});

test('extractLastAttemptedMermaidSource walks backwards and parses stringified JSON args', () => {
  const older = 'sequenceDiagram\n  Alice->>Bob: old';
  const newer = 'sequenceDiagram\n  Alice->>Bob: new';
  const result = {
    messages: [
      {
        toolCalls: [{ name: 'apply_mermaid_patch', args: { diagramSource: older } }]
      },
      {
        kwargs: {
          tool_calls: [
            {
              function: {
                name: 'apply_mermaid_patch',
                arguments: JSON.stringify({ diagramSource: newer })
              }
            }
          ]
        }
      }
    ]
  };
  assert.equal(extractLastAttemptedMermaidSource(result), newer);
});
