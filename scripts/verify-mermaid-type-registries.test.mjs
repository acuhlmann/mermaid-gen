import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { RULE_PACK_TYPES } from '../apps/server/src/prompts/mermaidSyntaxGuard.js';
import {
  INFER_DIAGRAM_TYPE_FILE,
  MERMAID_RELIABILITY_SKILL_FILE,
  MERMAID_SANITIZER_FILE,
  compareMermaidTypeRegistries,
  parseCanonicalTypeValues,
  parseDiagramPrefixPatternAlternates,
  parseKnownDiagramPrefixes,
  verifyMermaidTypeRegistries
} from './verify-mermaid-type-registries.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the real repo registries agree', () => {
  const result = verifyMermaidTypeRegistries(ROOT, RULE_PACK_TYPES);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('every range file backing the gate lists exists', () => {
  for (const rel of [
    MERMAID_SANITIZER_FILE,
    MERMAID_RELIABILITY_SKILL_FILE,
    INFER_DIAGRAM_TYPE_FILE
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `${rel} disappeared`);
  }
});

test('parseCanonicalTypeValues deduplicates alias targets', () => {
  const inferSource = fs.readFileSync(path.join(ROOT, INFER_DIAGRAM_TYPE_FILE), 'utf8');
  const values = parseCanonicalTypeValues(inferSource);
  assert.ok(values.length > 0, 'CANONICAL_TYPES must not be empty');
  assert.equal(values.length, new Set(values).size);
});

test('compareMermaidTypeRegistries reports rule-pack types missing from prefix lists', () => {
  const sanitizer = fs.readFileSync(path.join(ROOT, MERMAID_SANITIZER_FILE), 'utf8');
  const skill = fs.readFileSync(path.join(ROOT, MERMAID_RELIABILITY_SKILL_FILE), 'utf8');
  const knownPrefixes = parseKnownDiagramPrefixes(sanitizer);
  const patternAlternates = parseDiagramPrefixPatternAlternates(skill);
  const inferSource = fs.readFileSync(path.join(ROOT, INFER_DIAGRAM_TYPE_FILE), 'utf8');
  const canonicalValues = parseCanonicalTypeValues(inferSource);
  const result = compareMermaidTypeRegistries({
    knownPrefixes,
    patternAlternates,
    rulePackTypes: [...RULE_PACK_TYPES, 'synthetic-missing-type'],
    canonicalValues
  });
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((line) => line.includes('synthetic-missing-type')),
    result.errors.join('\n')
  );
});

test('compareMermaidTypeRegistries reports KNOWN vs pattern mismatch', () => {
  const result = compareMermaidTypeRegistries({
    knownPrefixes: ['flowchart', 'orphan-prefix'],
    patternAlternates: ['flowchart'],
    rulePackTypes: ['flowchart'],
    canonicalValues: ['flowchart']
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((line) => line.includes('orphan-prefix')));
});

test('compareMermaidTypeRegistries reports CANONICAL values missing from KNOWN_DIAGRAM_PREFIXES', () => {
  const result = compareMermaidTypeRegistries({
    knownPrefixes: ['flowchart'],
    patternAlternates: ['flowchart'],
    rulePackTypes: ['flowchart'],
    canonicalValues: ['flowchart', 'orphan-canonical']
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((line) => line.includes('orphan-canonical')));
});

test('compareMermaidTypeRegistries reports RULE_PACK types missing from CANONICAL values', () => {
  const result = compareMermaidTypeRegistries({
    knownPrefixes: ['flowchart', 'sequenceDiagram'],
    patternAlternates: ['flowchart', 'sequenceDiagram'],
    rulePackTypes: ['flowchart', 'sequenceDiagram'],
    canonicalValues: ['flowchart']
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((line) => line.includes('sequenceDiagram')));
});
