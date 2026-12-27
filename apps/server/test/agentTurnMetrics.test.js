import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAgentTurnError, recordAgentTurn } from '../src/metrics/agentTurnMetrics.js';

test('recordAgentTurn emits nothing when MERMAID_METRICS is unset', () => {
  const lines = [];
  const out = recordAgentTurn(
    { mode: 'go', accepted: true, durationMs: 12 },
    { env: {}, sink: (line) => lines.push(line) }
  );
  assert.equal(out, null);
  assert.equal(lines.length, 0);
});

test('recordAgentTurn emits structured line when enabled', () => {
  const lines = [];
  const out = recordAgentTurn(
    {
      contentType: 'chart',
      mode: 'russ',
      model: 'qwen/qwen3-235b-a22b',
      profile: 'quality',
      durationMs: 1287.4,
      accepted: true,
      validator: 'sanitizer-rescue',
      repairAttempts: 0,
      sanitizerHits: 2,
      errorClass: null
    },
    { env: { MERMAID_METRICS: '1' }, sink: (line) => lines.push(line) }
  );
  assert.equal(lines.length, 1);
  const parsed = JSON.parse(lines[0]);
  assert.equal(parsed.tag, 'agent_turn');
  assert.equal(parsed.contentType, 'chart');
  assert.equal(parsed.mode, 'russ');
  assert.equal(parsed.durationMs, 1287);
  assert.equal(parsed.validator, 'sanitizer-rescue');
  assert.equal(parsed.sanitizerHits, 2);
  assert.equal(out.accepted, true);
});

test('recordAgentTurn defaults contentType to mermaid when omitted', () => {
  const lines = [];
  recordAgentTurn(
    { mode: 'go', accepted: true, durationMs: 5 },
    { env: { MERMAID_METRICS: '1' }, sink: (line) => lines.push(line) }
  );
  assert.equal(lines.length, 1);
  assert.equal(JSON.parse(lines[0]).contentType, 'mermaid');
});

test('classifyAgentTurnError buckets common failures', () => {
  assert.equal(classifyAgentTurnError(null), null);
  assert.equal(
    classifyAgentTurnError(
      'Proposed source is not valid Mermaid syntax (missing known diagram type).'
    ),
    'missing-diagram-type'
  );
  assert.equal(
    classifyAgentTurnError('Mermaid parser rejected source: Parse error on line 3'),
    'parser-rejected'
  );
  assert.equal(classifyAgentTurnError('Upstream service returned 503'), 'other');
  assert.equal(
    classifyAgentTurnError('Your previous response did not apply a diagram patch.'),
    'no-patch'
  );
  assert.equal(classifyAgentTurnError('something unexpected'), 'other');
});

test('recordAgentTurn never throws even if sink fails', () => {
  assert.doesNotThrow(() => {
    recordAgentTurn(
      { mode: 'go', accepted: false, durationMs: 1 },
      {
        env: { MERMAID_METRICS: '1' },
        sink: () => {
          throw new Error('disk full');
        }
      }
    );
  });
});

test('recordAgentTurn stamps the deployed sha and Cloud Run revision', () => {
  const lines = [];
  recordAgentTurn(
    { mode: 'go', accepted: true, durationMs: 5 },
    {
      env: {
        MERMAID_METRICS: '1',
        APP_BUILD_SHA: '409D700ABCDEF0123456789',
        K_REVISION: 'mermaid-gen-main-00835-xyz'
      },
      sink: (line) => lines.push(line)
    }
  );
  const parsed = JSON.parse(lines[0]);
  assert.equal(parsed.sha, '409d700abcde');
  assert.equal(parsed.rev, 'mermaid-gen-main-00835-xyz');
});

test('recordAgentTurn leaves sha null when APP_BUILD_SHA is missing or not hex', () => {
  const invalidShas = [undefined, '', 'main', 'HEAD; rm -rf /'];
  assert.ok(
    invalidShas.length > 0,
    'invalidSha sweep must not be empty — it would pass while examining nothing'
  );
  for (const APP_BUILD_SHA of invalidShas) {
    const lines = [];
    recordAgentTurn(
      { mode: 'go', accepted: true, durationMs: 5 },
      { env: { MERMAID_METRICS: '1', APP_BUILD_SHA }, sink: (line) => lines.push(line) }
    );
    assert.equal(JSON.parse(lines[0]).sha, null, String(APP_BUILD_SHA));
  }
});
