import test from 'node:test';
import assert from 'node:assert/strict';
import { inferDiagramType } from '../src/agents/inferDiagramType.js';
import { RULE_PACK_TYPES } from '../src/prompts/mermaidSyntaxGuard.js';

/** One-line header per rule-pack type — drift between RULE_PACKS and inferDiagramType must fail here. */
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

test('inferDiagramType handles flowchart variants', () => {
  assert.equal(inferDiagramType('flowchart TD\n  A --> B'), 'flowchart');
  assert.equal(inferDiagramType('graph LR\n  A --> B'), 'flowchart');
  assert.equal(inferDiagramType('   flowchart TD'), 'flowchart');
});

test('inferDiagramType handles other diagram types', () => {
  assert.equal(inferDiagramType('sequenceDiagram\n  Alice->>Bob: hi'), 'sequenceDiagram');
  assert.equal(inferDiagramType('classDiagram\n  ClassA <|-- ClassB'), 'classDiagram');
  assert.equal(inferDiagramType('stateDiagram-v2\n  A --> B'), 'stateDiagram-v2');
  assert.equal(inferDiagramType('stateDiagram\n  A --> B'), 'stateDiagram-v2');
  assert.equal(inferDiagramType('erDiagram\n  A ||--o{ B : has'), 'erDiagram');
  assert.equal(inferDiagramType('gitGraph\n  commit'), 'gitGraph');
  assert.equal(inferDiagramType('block-beta\n  A B'), 'block-beta');
  assert.equal(inferDiagramType('C4Context\n  title X'), 'C4Context');
});

test('inferDiagramType skips init directives and blank lines', () => {
  assert.equal(
    inferDiagramType('\n\n%%{init: {"theme":"dark"}}%%\nflowchart TD\n  A --> B'),
    'flowchart'
  );
});

test('inferDiagramType returns null for unknown or empty source', () => {
  assert.equal(inferDiagramType(''), null);
  assert.equal(inferDiagramType(null), null);
  assert.equal(inferDiagramType('something\nflowchart TD'), null);
  assert.equal(inferDiagramType('not-a-diagram'), null);
});

test('inferDiagramType resolves every RULE_PACK_TYPES entry from its header token', () => {
  assert.ok(
    RULE_PACK_TYPES.length > 0,
    'RULE_PACK_TYPES must not be empty — the sweep below would pass while examining nothing'
  );
  for (const type of RULE_PACK_TYPES) {
    const header = MINIMAL_HEADER_LINE[type];
    assert.ok(header, `missing minimal header fixture for rule-pack type ${type}`);
    assert.equal(inferDiagramType(`${header}\n  body`), type, type);
  }
});

test('inferDiagramType resolves Mermaid 12 beta types, including the bare name', () => {
  assert.equal(
    inferDiagramType('agentflow-beta TB\n  a["A"]@{ shape: task } --> b["B"]'),
    'agentflow-beta'
  );
  assert.equal(inferDiagramType('usecase-beta\n  actor User\n  User --> Login'), 'usecase-beta');
  // The sanitizer promotes these, but the type must resolve before it runs so the right
  // rule pack gets injected into the repair prompt.
  assert.equal(inferDiagramType('agentflow TB\n  A --> B'), 'agentflow-beta');
  assert.equal(inferDiagramType('usecase\n  actor User'), 'usecase-beta');
});
