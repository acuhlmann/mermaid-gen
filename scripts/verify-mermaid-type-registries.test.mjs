import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { RULE_PACK_TYPES } from '../apps/server/src/prompts/mermaidSyntaxGuard.js';
import {
  MERMAID_RELIABILITY_SKILL_FILE,
  MERMAID_SANITIZER_FILE,
  compareMermaidTypeRegistries,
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
  for (const rel of [MERMAID_SANITIZER_FILE, MERMAID_RELIABILITY_SKILL_FILE]) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `${rel} disappeared`);
  }
});

test('compareMermaidTypeRegistries reports rule-pack types missing from prefix lists', () => {
  const sanitizer = fs.readFileSync(path.join(ROOT, MERMAID_SANITIZER_FILE), 'utf8');
  const skill = fs.readFileSync(path.join(ROOT, MERMAID_RELIABILITY_SKILL_FILE), 'utf8');
  const knownPrefixes = parseKnownDiagramPrefixes(sanitizer);
  const patternAlternates = parseDiagramPrefixPatternAlternates(skill);
  const result = compareMermaidTypeRegistries({
    knownPrefixes,
    patternAlternates,
    rulePackTypes: [...RULE_PACK_TYPES, 'synthetic-missing-type']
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
    rulePackTypes: ['flowchart']
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((line) => line.includes('orphan-prefix')));
});
