/**
 * Verify the three gate-level Mermaid diagram-type allowlists still agree.
 *
 * A new type is a multi-registry edit (see docs/agent-blast-radius.md). Three of
 * those registries are plain string lists in source — nothing compared them until
 * this sensor:
 *
 *   - KNOWN_DIAGRAM_PREFIXES in packages/shared/src/mermaidSanitizer.ts
 *   - DIAGRAM_PREFIX_PATTERN in apps/server/src/agents/mermaidReliabilitySkill.js
 *   - RULE_PACK_TYPES (keys of RULE_PACKS) in apps/server/src/prompts/mermaidSyntaxGuard.js
 *   - CANONICAL_TYPES values in apps/server/src/agents/inferDiagramType.ts
 *
 * inferDiagramType.test.js already guards RULE_PACK_TYPES ↔ inferDiagramType; this
 * closes the prefix-list ↔ heuristic-gate coupling that type additions otherwise
 * forget silently, and the sanitizer ↔ inference canonical-type coupling that
 * otherwise leaves requirementDiagram-style gaps invisible until production.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { RULE_PACK_TYPES } from '../apps/server/src/prompts/mermaidSyntaxGuard.js';

export const MERMAID_SANITIZER_FILE = 'packages/shared/src/mermaidSanitizer.ts';
export const MERMAID_RELIABILITY_SKILL_FILE = 'apps/server/src/agents/mermaidReliabilitySkill.js';
export const MERMAID_SYNTAX_GUARD_FILE = 'apps/server/src/prompts/mermaidSyntaxGuard.js';
export const INFER_DIAGRAM_TYPE_FILE = 'apps/server/src/agents/inferDiagramType.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @param {string} source
 * @returns {string[]}
 */
export function parseKnownDiagramPrefixes(source) {
  const match = source.match(/KNOWN_DIAGRAM_PREFIXES\s*=\s*\[([\s\S]*?)\];/);
  if (!match) {
    throw new Error('verify-mermaid-type-registries: KNOWN_DIAGRAM_PREFIXES block not found');
  }
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

/**
 * @param {string} source
 * @returns {string[]}
 */
export function parseDiagramPrefixPatternAlternates(source) {
  const match = source.match(/DIAGRAM_PREFIX_PATTERN\s*=\s*\n?\s*\/\^\(([^)]+)\)/);
  if (!match) {
    throw new Error('verify-mermaid-type-registries: DIAGRAM_PREFIX_PATTERN not found');
  }
  return match[1].split('|');
}

/**
 * @param {string} source
 * @returns {string[]}
 */
export function parseCanonicalTypeValues(source) {
  const match = source.match(/CANONICAL_TYPES[^=]+=\s*\{([\s\S]*?)\n\};/);
  if (!match) {
    throw new Error('verify-mermaid-type-registries: CANONICAL_TYPES block not found');
  }
  const values = [...match[1].matchAll(/:\s*'([^']+)'/g)].map((m) => m[1]);
  return [...new Set(values)].sort();
}

/**
 * @param {string[]} a
 * @param {string[]} b
 */
function symmetricDiff(a, b) {
  const setA = new Set(a);
  const setB = new Set(b);
  const onlyA = [...setA].filter((x) => !setB.has(x)).sort();
  const onlyB = [...setB].filter((x) => !setA.has(x)).sort();
  return { onlyA, onlyB };
}

/**
 * @param {{ knownPrefixes: string[], patternAlternates: string[], rulePackTypes: string[], canonicalValues: string[] }} input
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function compareMermaidTypeRegistries(input) {
  const { knownPrefixes, patternAlternates, rulePackTypes, canonicalValues } = input;
  /** @type {string[]} */
  const errors = [];

  const knownVsPattern = symmetricDiff(knownPrefixes, patternAlternates);
  if (knownVsPattern.onlyA.length) {
    errors.push(
      `KNOWN_DIAGRAM_PREFIXES entries missing from DIAGRAM_PREFIX_PATTERN: ${knownVsPattern.onlyA.join(', ')}`
    );
  }
  if (knownVsPattern.onlyB.length) {
    errors.push(
      `DIAGRAM_PREFIX_PATTERN alternates missing from KNOWN_DIAGRAM_PREFIXES: ${knownVsPattern.onlyB.join(', ')}`
    );
  }

  const knownSet = new Set(knownPrefixes);
  const ruleMissingKnown = rulePackTypes.filter((type) => !knownSet.has(type)).sort();
  if (ruleMissingKnown.length) {
    errors.push(
      `RULE_PACK_TYPES missing from KNOWN_DIAGRAM_PREFIXES: ${ruleMissingKnown.join(', ')}`
    );
  }

  const patternSet = new Set(patternAlternates);
  const ruleMissingPattern = rulePackTypes.filter((type) => !patternSet.has(type)).sort();
  if (ruleMissingPattern.length) {
    errors.push(
      `RULE_PACK_TYPES missing from DIAGRAM_PREFIX_PATTERN: ${ruleMissingPattern.join(', ')}`
    );
  }

  const canonicalSet = new Set(canonicalValues);
  const canonicalMissingKnown = canonicalValues.filter((type) => !knownSet.has(type)).sort();
  if (canonicalMissingKnown.length) {
    errors.push(
      `CANONICAL_TYPES values missing from KNOWN_DIAGRAM_PREFIXES: ${canonicalMissingKnown.join(', ')}`
    );
  }

  const ruleMissingCanonical = rulePackTypes.filter((type) => !canonicalSet.has(type)).sort();
  if (ruleMissingCanonical.length) {
    errors.push(
      `RULE_PACK_TYPES missing from CANONICAL_TYPES values: ${ruleMissingCanonical.join(', ')}`
    );
  }

  return { ok: errors.length === 0, errors };
}

/**
 * @param {string} root
 * @param {{ rulePackTypes: string[] }} rulePackTypes
 */
export function verifyMermaidTypeRegistries(root, rulePackTypes) {
  const sanitizerSource = fs.readFileSync(path.join(root, MERMAID_SANITIZER_FILE), 'utf8');
  const skillSource = fs.readFileSync(path.join(root, MERMAID_RELIABILITY_SKILL_FILE), 'utf8');
  const inferSource = fs.readFileSync(path.join(root, INFER_DIAGRAM_TYPE_FILE), 'utf8');
  const knownPrefixes = parseKnownDiagramPrefixes(sanitizerSource);
  const patternAlternates = parseDiagramPrefixPatternAlternates(skillSource);
  const canonicalValues = parseCanonicalTypeValues(inferSource);
  return compareMermaidTypeRegistries({
    knownPrefixes,
    patternAlternates,
    rulePackTypes,
    canonicalValues
  });
}

function main() {
  const result = verifyMermaidTypeRegistries(ROOT, RULE_PACK_TYPES);
  if (!result.ok) {
    console.error('verify-mermaid-type-registries: registry drift detected.');
    for (const line of result.errors) {
      console.error(`  - ${line}`);
    }
    console.error(
      'Fix: add the type to all three lists (and the remaining registries in docs/agent-blast-radius.md).'
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    `verify-mermaid-type-registries: OK (${RULE_PACK_TYPES.length} rule-pack types, ${parseKnownDiagramPrefixes(fs.readFileSync(path.join(ROOT, MERMAID_SANITIZER_FILE), 'utf8')).length} known prefixes)`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
