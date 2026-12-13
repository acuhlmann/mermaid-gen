import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiagramMutationSystemMessage,
  buildSyntaxGuidanceSystemMessage
} from '../src/agents/mermaidRepairPrompts.js';
import { RULE_PACK_TYPES } from '../src/prompts/mermaidSyntaxGuard.js';

/** Mirrors inferDiagramType.test.js — one-line header per rule-pack type. */
const MINIMAL_HEADER_LINE = {
  flowchart: 'flowchart TD',
  sequenceDiagram: 'sequenceDiagram',
  classDiagram: 'classDiagram',
  'stateDiagram-v2': 'stateDiagram-v2',
  erDiagram: 'erDiagram',
  gantt: 'gantt',
  journey: 'journey',
  mindmap: 'mindmap',
  timeline: 'timeline',
  gitGraph: 'gitGraph',
  pie: 'pie',
  quadrantChart: 'quadrantChart',
  'block-beta': 'block-beta',
  C4Context: 'C4Context',
  C4Container: 'C4Container',
  C4Component: 'C4Component',
  C4Dynamic: 'C4Dynamic',
  C4Deployment: 'C4Deployment',
  'sankey-beta': 'sankey-beta',
  'xychart-beta': 'xychart-beta',
  'agentflow-beta': 'agentflow-beta',
  'usecase-beta': 'usecase-beta'
};

function mermaidStore(diagramSource) {
  return {
    getSlot: (kind) => (kind === 'mermaid' ? { diagramSource } : undefined)
  };
}

test('buildDiagramMutationSystemMessage requires a patch-first workflow', () => {
  const msg = buildDiagramMutationSystemMessage();
  assert.equal(msg.role, 'system');
  assert.match(msg.content, /apply_mermaid_patch/);
  assert.match(msg.content, /not a request for a tutoring session/);
});

test('buildSyntaxGuidanceSystemMessage is null when the slot has no inferable type', () => {
  assert.equal(
    buildSyntaxGuidanceSystemMessage({ stateStore: mermaidStore(''), mode: 'go' }),
    null
  );
  assert.equal(
    buildSyntaxGuidanceSystemMessage({ stateStore: mermaidStore('not a diagram'), mode: 'go' }),
    null
  );
});

test('buildSyntaxGuidanceSystemMessage injects the active type rule pack on first turn', () => {
  const msg = buildSyntaxGuidanceSystemMessage({
    stateStore: mermaidStore('flowchart TD\n  A --> B'),
    mode: 'go'
  });
  assert.ok(msg);
  assert.match(msg.content, /Active diagram type: flowchart/);
  assert.match(msg.content, /Universal Mermaid rules:/);
  assert.doesNotMatch(msg.content, /IF you keep this type/);
});

test('erlich and russ modes mark pre-turn syntax guidance as advisory', () => {
  const modes = ['erlich', 'russ'];
  assert.equal(modes.length, 2);
  for (const mode of modes) {
    const msg = buildSyntaxGuidanceSystemMessage({
      stateStore: mermaidStore('sequenceDiagram\n  Alice->>Bob: hi'),
      mode
    });
    assert.ok(msg, `expected guidance for mode ${mode}`);
    assert.match(msg.content, /IF you keep this type/);
    assert.match(msg.content, /Universal Mermaid rules:/);
  }
});

test('buildSyntaxGuidanceSystemMessage carries a rule pack for every RULE_PACK_TYPES entry', () => {
  assert.ok(
    RULE_PACK_TYPES.length > 0,
    'RULE_PACK_TYPES must not be empty — the sweep below would pass while examining nothing'
  );
  for (const type of RULE_PACK_TYPES) {
    const header = MINIMAL_HEADER_LINE[type];
    assert.ok(header, `missing minimal header fixture for ${type}`);
    const msg = buildSyntaxGuidanceSystemMessage({
      stateStore: mermaidStore(`${header}\n  body`),
      mode: 'gilfoyle'
    });
    assert.ok(msg, `expected guidance for ${type}`);
    assert.match(
      msg.content,
      new RegExp(`Active diagram type: ${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
    );
    assert.match(msg.content, /Universal Mermaid rules:/);
  }
});
