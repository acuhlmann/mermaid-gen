import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { z } from 'zod';
import {
  ArchipelagoMetaphorSchema,
  BridgeMetaphorSchema,
  CITY_MAX_ITEMS,
  CityMetaphorSchema,
  CycleMetaphorSchema,
  GalaxyMetaphorSchema,
  GardenMetaphorSchema,
  IcebergMetaphorSchema,
  LayercakeMetaphorSchema,
  MachineMetaphorSchema,
  METAPHOR_BASE_KINDS,
  METAPHOR_GLYPH_KINDS,
  MetaphorDslSchema,
  MetaphorLegendSchema,
  OrreryMetaphorSchema,
  RiverMetaphorSchema,
  SubwayMetaphorSchema,
  TerrainMetaphorSchema,
  TreeMetaphorSchema,
  sanitizeMetaphorDsl
} from '../src/index.js';
import { METAPHOR_NUMERIC_FIELDS, parseNumericText } from '../src/metaphorNumericFields.js';

test('sanitizeMetaphorDsl parses a well-formed city DSL and fills scene defaults', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [{ id: 'auth', label: 'Auth Service', height: 12, footprint: 3 }]
  });

  const result = sanitizeMetaphorDsl(input);

  assert.ok(result.dsl);
  assert.equal(result.dsl?.metaphor, 'city');
  assert.equal(result.dsl?.scene.theme, 'whiteboard');
  assert.equal(result.dsl?.scene.camera, 'orbit');
  assert.equal(result.dsl?.items.length, 1);
  assert.equal(result.dsl?.links.length, 0);
  assert.ok(result.applied.includes('default-scene'));
});

test('sanitizeMetaphorDsl clamps item position and drops invalid links', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', position: [100, 0, -5] },
      { id: 'b', label: 'B' }
    ],
    links: [
      { from: 'a', to: 'b', label: 'ok' },
      { from: 'a', to: 'missing' },
      { from: 'a', to: 'b' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.items[0].position?.[0], 30);
    assert.equal(result.dsl.links.length, 1);
    assert.equal(result.dsl.links[0].from, 'a');
  }
  assert.ok(result.applied.includes('clamp-position'));
  assert.ok(result.applied.includes('sanitize-links'));
});

test('MetaphorDslSchema parses city links', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'city',
    scene: {},
    items: [
      { id: 'api', label: 'API', height: 8, footprint: 2 },
      { id: 'db', label: 'DB', height: 5, footprint: 3 }
    ],
    links: [{ from: 'api', to: 'db', label: 'queries' }]
  });
  assert.equal(dsl.metaphor, 'city');
  if (dsl.metaphor === 'city') {
    assert.equal(dsl.links.length, 1);
    assert.equal(dsl.links[0].label, 'queries');
  }
});

test('sanitizeMetaphorDsl returns null dsl for empty input but does not throw', () => {
  const result = sanitizeMetaphorDsl('');
  assert.equal(result.dsl, null);
  assert.equal(result.text, '');
  assert.match(String(result.error), /empty/i);
});

test('sanitizeMetaphorDsl returns null dsl for unparseable JSON without throwing', () => {
  const result = sanitizeMetaphorDsl('{not json');
  assert.equal(result.dsl, null);
  assert.match(String(result.error), /not valid JSON/i);
});

test('sanitizeMetaphorDsl reports the JSON.parse root cause for truncated JSON', () => {
  const result = sanitizeMetaphorDsl('{"metaphor":"city","items":[{"id":"a","label":"A"}');
  assert.equal(result.dsl, null);
  // The verbatim engine message must survive so repair prompts see the failure site.
  assert.match(String(result.error), /Metaphor DSL is not valid JSON: .+/);
});

test('sanitizeMetaphorDsl rejects a non-object top level with a typed error', () => {
  const result = sanitizeMetaphorDsl('["not","an","object"]');
  assert.equal(result.dsl, null);
  assert.match(String(result.error), /must be a JSON object/i);
});

test('sanitizeMetaphorDsl formats Zod issues path-by-path on schema failure', () => {
  // `height` must be a number — survives all rescue passes and fails the final safeParse.
  const input = JSON.stringify({
    metaphor: 'city',
    items: [{ id: 'a', label: 'A', height: 'tall' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.equal(result.dsl, null);
  assert.match(String(result.error), /did not match schema/i);
  assert.match(String(result.error), /items\.0\.height/);
});

test('sanitizeMetaphorDsl names the offending metaphor kind when rewrite is disabled', () => {
  const result = sanitizeMetaphorDsl(JSON.stringify({ metaphor: 'spaceship', items: [] }), {
    allowStructureRewrite: false
  });
  assert.equal(result.dsl, null);
  assert.match(String(result.error), /metaphor: must be one of/);
  assert.match(String(result.error), /"spaceship"/);
});

test('sanitizeMetaphorDsl omits error on success', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({ metaphor: 'city', items: [{ id: 'a', label: 'A' }] })
  );
  assert.ok(result.dsl);
  assert.equal(result.error, undefined);
});

test('sanitizeMetaphorDsl defaults missing metaphor when structure rewrite is allowed', () => {
  const input = JSON.stringify({ items: [{ id: 'a', label: 'A' }] });
  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: true });
  assert.equal(result.dsl?.metaphor, 'city');
  assert.ok(result.applied.includes('default-metaphor-city'));
});

test('sanitizeMetaphorDsl refuses structural rewrite when disabled', () => {
  const input = JSON.stringify({ items: [] });
  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: false });
  assert.equal(result.dsl, null);
});

test('sanitizeMetaphorDsl drops malformed items', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'good', label: 'Good' },
      { label: 'Missing id' },
      'not an object',
      { id: 'also-good', label: 'Also Good' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.equal(result.dsl?.items.length, 2);
  assert.ok(result.applied.includes('drop-malformed-items'));
});

test('sanitizeMetaphorDsl caps city items at CITY_MAX_ITEMS', () => {
  const items = Array.from({ length: CITY_MAX_ITEMS + 10 }, (_, i) => ({
    id: `s${i}`,
    label: `Service ${i}`
  }));
  const input = JSON.stringify({ metaphor: 'city', items });
  const result = sanitizeMetaphorDsl(input);
  assert.equal(result.dsl?.items.length, CITY_MAX_ITEMS);
  assert.ok(result.applied.includes('cap-items'));
});

test('MetaphorDslSchema parses a layercake DSL with components', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'layercake',
    scene: { theme: 'noir', camera: 'isometric' },
    items: [
      { id: 'db', label: 'Database', thickness: 2, components: ['postgres', 'redis'] },
      { id: 'app', label: 'App', thickness: 3 }
    ]
  });
  assert.equal(dsl.metaphor, 'layercake');
  if (dsl.metaphor === 'layercake') {
    assert.equal(dsl.items[0].components.length, 2);
    assert.equal(dsl.items[1].components.length, 0);
  }
});

test('GalaxyMetaphorSchema accepts cluster grouping', () => {
  const dsl = GalaxyMetaphorSchema.parse({
    metaphor: 'galaxy',
    scene: {},
    items: [{ id: 's1', label: 'S1', magnitude: 3, cluster: 'core' }]
  });
  assert.equal(dsl.items[0].cluster, 'core');
});

test('MetaphorDslSchema rejects invalid metaphor discriminator', () => {
  const result = MetaphorDslSchema.safeParse({ metaphor: 'unknown-shape', items: [] });
  assert.equal(result.success, false);
});

test('MetaphorDslSchema parses a tree DSL with parents', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'tree',
    scene: {},
    items: [
      { id: 'ceo', label: 'CEO', weight: 8 },
      { id: 'cto', label: 'CTO', parent: 'ceo', weight: 5 },
      { id: 'lead', label: 'Lead', parent: 'cto', weight: 3 }
    ]
  });
  assert.equal(dsl.metaphor, 'tree');
  if (dsl.metaphor === 'tree') {
    assert.equal(dsl.items.length, 3);
    assert.equal(dsl.items[1].parent, 'ceo');
  }
});

test('sanitizeMetaphorDsl breaks tree cycles', () => {
  const input = JSON.stringify({
    metaphor: 'tree',
    items: [
      { id: 'a', label: 'A', parent: 'b' },
      { id: 'b', label: 'B', parent: 'a' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'tree') {
    const withParents = result.dsl.items.filter((it) => typeof it.parent === 'string');
    assert.ok(withParents.length < 2, 'cycle should have been broken');
  }
  assert.ok(result.applied.includes('break-tree-cycle'));
});

test('sanitizeMetaphorDsl clears orphan tree parents to root', () => {
  const input = JSON.stringify({
    metaphor: 'tree',
    items: [
      { id: 'root', label: 'Root' },
      { id: 'child', label: 'Child', parent: 'nope' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'tree') {
    const child = result.dsl.items.find((it) => it.id === 'child');
    assert.equal(child?.parent, undefined);
  }
  assert.ok(result.applied.includes('orphan-parent-to-root'));
});

test('sanitizeMetaphorDsl breaks tree self-parent', () => {
  const input = JSON.stringify({
    metaphor: 'tree',
    items: [{ id: 'self', label: 'Self', parent: 'self' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  assert.ok(result.applied.includes('break-tree-self-parent'));
});

test('MetaphorDslSchema parses a terrain DSL with surface metadata', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'terrain',
    scene: { surface: { metric: 'risk', baseline: 0 } },
    items: [
      { id: 'payments', label: 'Payments', elevation: 14, intensity: 4 },
      { id: 'search', label: 'Search', elevation: 2, intensity: 3 }
    ]
  });
  assert.equal(dsl.metaphor, 'terrain');
  if (dsl.metaphor === 'terrain') {
    assert.equal(dsl.scene.surface?.metric, 'risk');
    assert.equal(dsl.items[0].elevation, 14);
  }
});

test('sanitizeMetaphorDsl clamps terrain elevation and intensity', () => {
  const input = JSON.stringify({
    metaphor: 'terrain',
    items: [
      { id: 'high', label: 'High', elevation: 50, intensity: 20 },
      { id: 'low', label: 'Low', elevation: -30, intensity: 0.01 }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'terrain') {
    assert.equal(result.dsl.items[0].elevation, 20);
    assert.equal(result.dsl.items[0].intensity, 10);
    assert.equal(result.dsl.items[1].elevation, -10);
    assert.equal(result.dsl.items[1].intensity, 0.1);
  }
  assert.ok(result.applied.includes('clamp-elevation'));
  assert.ok(result.applied.includes('clamp-intensity'));
});

test('CityItemSchema accepts new lighting and condition fields', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'city',
    scene: {},
    items: [
      { id: 'svc', label: 'Svc', height: 5, footprint: 2, lighting: 'lit', condition: 'aging' }
    ]
  });
  if (dsl.metaphor === 'city') {
    assert.equal(dsl.items[0].lighting, 'lit');
    assert.equal(dsl.items[0].condition, 'aging');
  }
});

test('sanitizeMetaphorDsl normalizes city lighting/condition case and drops invalid values', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', lighting: 'LIT', condition: 'Aging' },
      { id: 'b', label: 'B', lighting: 'glowing', condition: 'haunted' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.items[0].lighting, 'lit');
    assert.equal(result.dsl.items[0].condition, 'aging');
    assert.equal(result.dsl.items[1].lighting, undefined);
    assert.equal(result.dsl.items[1].condition, undefined);
  }
  assert.ok(result.applied.includes('normalize-lighting-case'));
  assert.ok(result.applied.includes('drop-invalid-lighting'));
});

test('LayercakeSchema accepts cracks and tilt; sanitizer clamps out-of-range values', () => {
  const input = JSON.stringify({
    metaphor: 'layercake',
    items: [{ id: 'l1', label: 'L1', thickness: 1, cracks: 2, tilt: 30 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'layercake') {
    assert.equal(result.dsl.items[0].cracks, 1);
    assert.equal(result.dsl.items[0].tilt, 15);
  }
  assert.ok(result.applied.includes('clamp-cracks'));
  assert.ok(result.applied.includes('clamp-tilt'));
});

test('Galaxy binary field is dropped when referencing missing or self', () => {
  const input = JSON.stringify({
    metaphor: 'galaxy',
    items: [
      { id: 'sun', label: 'Sun', magnitude: 4, binary: 'sun' },
      { id: 'moon', label: 'Moon', magnitude: 3, binary: 'ghost' },
      { id: 'pair', label: 'Pair', magnitude: 3, binary: 'sun' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'galaxy') {
    assert.equal(result.dsl.items[0].binary, undefined);
    assert.equal(result.dsl.items[1].binary, undefined);
    assert.equal(result.dsl.items[2].binary, 'sun');
  }
  assert.ok(result.applied.includes('drop-orphan-binary'));
});

test('Galaxy scene parses nebula clouds and new blueprint theme/cinematic camera', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'galaxy',
    scene: {
      theme: 'blueprint',
      camera: 'cinematic',
      nebula: [{ center: [0, 0, 0], radius: 5, color: '#ff00ff' }]
    },
    items: [{ id: 's', label: 'S', magnitude: 3 }]
  });
  if (dsl.metaphor === 'galaxy') {
    assert.equal(dsl.scene.theme, 'blueprint');
    assert.equal(dsl.scene.camera, 'cinematic');
    assert.equal(dsl.scene.nebula?.length, 1);
  }
});

test('MetaphorDslSchema round-trips item.glyph and scene.subtitle/legend', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'city',
    scene: {
      title: 'Payment platform',
      subtitle: 'Production stack, Aug 2026',
      legend: { height: 'monthly transaction volume', district: 'team' }
    },
    items: [
      { id: 'checkout', label: 'Checkout', height: 18, footprint: 3, glyph: 'service' },
      { id: 'postgres', label: 'Postgres', height: 10, footprint: 4, glyph: 'database' }
    ]
  });
  if (dsl.metaphor === 'city') {
    assert.equal(dsl.scene.subtitle, 'Production stack, Aug 2026');
    assert.equal(dsl.scene.legend?.height, 'monthly transaction volume');
    assert.equal(dsl.scene.legend?.district, 'team');
    assert.equal(dsl.items[0].glyph, 'service');
    assert.equal(dsl.items[1].glyph, 'database');
  }
});

test('MetaphorLegendSchema rejects unknown axis keys (strict)', () => {
  const ok = MetaphorLegendSchema.safeParse({ height: 'x' });
  assert.equal(ok.success, true);
  const bad = MetaphorLegendSchema.safeParse({ height: 'x', bogus: 'y' });
  assert.equal(bad.success, false);
});

test('MetaphorDslSchema rejects unknown glyph value', () => {
  const result = MetaphorDslSchema.safeParse({
    metaphor: 'city',
    scene: {},
    items: [{ id: 'a', label: 'A', glyph: 'imaginary-thing' }]
  });
  assert.equal(result.success, false);
});

test('sanitizeMetaphorDsl drops unknown item glyph and records drop-invalid-glyph', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', glyph: 'imaginary-thing' },
      { id: 'b', label: 'B', glyph: 'database' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.items[0].glyph, undefined);
    assert.equal(result.dsl.items[1].glyph, 'database');
  }
  assert.ok(result.applied.includes('drop-invalid-glyph'));
});

test('sanitizeMetaphorDsl normalizes mixed-case glyph values', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [{ id: 'a', label: 'A', glyph: 'DataBase' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.items[0].glyph, 'database');
  }
  assert.ok(result.applied.includes('normalize-glyph-case'));
});

test('sanitizeMetaphorDsl drops unknown legend axes without rejecting the DSL', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    scene: {
      title: 'X',
      legend: { height: 'h', mystery: 'y', district: 'd' }
    },
    items: [{ id: 'a', label: 'A' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.scene.legend?.height, 'h');
    assert.equal(result.dsl.scene.legend?.district, 'd');
    assert.equal((result.dsl.scene.legend as Record<string, unknown>).mystery, undefined);
  }
  assert.ok(result.applied.includes('drop-invalid-legend-axis'));
});

test('METAPHOR_GLYPH_KINDS contains a stable, deduplicated list', () => {
  const set = new Set(METAPHOR_GLYPH_KINDS);
  assert.equal(set.size, METAPHOR_GLYPH_KINDS.length, 'glyph kinds must be unique');
  assert.ok(METAPHOR_GLYPH_KINDS.length >= 20, 'expected at least 20 curated glyph kinds');
  for (const k of METAPHOR_GLYPH_KINDS) {
    assert.equal(typeof k, 'string');
    assert.match(k, /^[a-z][a-z0-9-]*$/);
  }
});

test('sanitizeMetaphorDsl round-trips link.kind and normalizes its case', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', height: 5, footprint: 2 },
      { id: 'b', label: 'B', height: 5, footprint: 2 }
    ],
    links: [{ from: 'a', to: 'b', kind: 'Flow' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.links[0]?.kind, 'flow');
  }
  assert.ok(result.applied.includes('normalize-link-kind'));
});

test('sanitizeMetaphorDsl drops an invalid link.kind without rejecting the DSL', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', height: 5, footprint: 2 },
      { id: 'b', label: 'B', height: 5, footprint: 2 }
    ],
    links: [{ from: 'a', to: 'b', kind: 'sideways' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.equal(result.dsl.links[0]?.kind, undefined);
  }
  assert.ok(result.applied.includes('drop-invalid-link-kind'));
});

test('sanitizeMetaphorDsl clamps an over-long item.note to 140 chars', () => {
  const input = JSON.stringify({
    metaphor: 'galaxy',
    items: [{ id: 'a', label: 'A', magnitude: 5, note: 'x'.repeat(200) }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'galaxy') {
    assert.equal(result.dsl.items[0]?.note?.length, 140);
  }
  assert.ok(result.applied.includes('clamp-note'));
});

test('MetaphorDslSchema parses an orrery DSL with moons and defaults', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'orrery',
    scene: {},
    items: [
      { id: 'core', label: 'Core Platform', orbit: 0, size: 8 },
      { id: 'billing', label: 'Billing', orbit: 2, size: 4 },
      { id: 'invoices', label: 'Invoices', orbit: 2, size: 1.5, moon: 'billing' },
      { id: 'partner-api', label: 'Partner API' }
    ]
  });
  assert.equal(dsl.metaphor, 'orrery');
  if (dsl.metaphor === 'orrery') {
    assert.equal(dsl.items[0].orbit, 0);
    assert.equal(dsl.items[2].moon, 'billing');
    assert.equal(dsl.items[3].orbit, 3);
    assert.equal(dsl.items[3].size, 3);
  }
});

test('sanitizeMetaphorDsl clamps orrery orbit/size and drops orphan or nested moons', () => {
  const input = JSON.stringify({
    metaphor: 'orrery',
    items: [
      { id: 'sun', label: 'Sun', orbit: -3, size: 40 },
      { id: 'p1', label: 'P1', orbit: 30, size: 2, moon: 'ghost' },
      { id: 'm1', label: 'M1', orbit: 2, size: 1, moon: 'p1' },
      { id: 'm2', label: 'M2', orbit: 2, size: 1, moon: 'm1' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'orrery') {
    assert.equal(result.dsl.items[0].orbit, 0);
    assert.equal(result.dsl.items[0].size, 10);
    assert.equal(result.dsl.items[1].orbit, 12);
    assert.equal(result.dsl.items[1].moon, undefined);
    assert.equal(result.dsl.items[2].moon, 'p1');
    assert.equal(result.dsl.items[3].moon, undefined);
  }
  assert.ok(result.applied.includes('clamp-orbit'));
  assert.ok(result.applied.includes('clamp-size'));
  assert.ok(result.applied.includes('drop-orphan-moon'));
  assert.ok(result.applied.includes('flatten-nested-moon'));
});

test('MetaphorDslSchema parses a river DSL with stages, flow, and hazard', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'river',
    scene: { legend: { stage: 'pipeline step', flow: 'daily events' } },
    items: [
      { id: 'ingest', label: 'Ingest', stage: 0, flow: 12 },
      { id: 'validate', label: 'Validate', stage: 1, flow: 10, hazard: 0.7 },
      { id: 'publish', label: 'Publish', stage: 2, flow: 6 }
    ]
  });
  assert.equal(dsl.metaphor, 'river');
  if (dsl.metaphor === 'river') {
    assert.equal(dsl.items[1].hazard, 0.7);
    assert.equal(dsl.scene.legend?.flow, 'daily events');
  }
});

test('sanitizeMetaphorDsl clamps river stage/flow/hazard', () => {
  const input = JSON.stringify({
    metaphor: 'river',
    items: [{ id: 'a', label: 'A', stage: 500, flow: 99, hazard: 3 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'river') {
    assert.equal(result.dsl.items[0].stage, 100);
    assert.equal(result.dsl.items[0].flow, 20);
    assert.equal(result.dsl.items[0].hazard, 1);
  }
  assert.ok(result.applied.includes('clamp-stage'));
  assert.ok(result.applied.includes('clamp-flow'));
  assert.ok(result.applied.includes('clamp-hazard'));
});

test('MetaphorLegendSchema accepts the orrery and river axes', () => {
  const ok = MetaphorLegendSchema.safeParse({
    orbit: 'distance from platform core',
    size: 'team size',
    stage: 'funnel step',
    flow: 'weekly signups'
  });
  assert.equal(ok.success, true);
});

test('MetaphorLegendSchema accepts the machine axes', () => {
  const ok = MetaphorLegendSchema.safeParse({
    size: 'criticality',
    speed: 'throughput',
    axle: 'subsystem',
    torque: 'saturation'
  });
  assert.equal(ok.success, true);
});

test('sanitizeMetaphorDsl drops a non-string item.note', () => {
  const input = JSON.stringify({
    metaphor: 'galaxy',
    items: [{ id: 'a', label: 'A', magnitude: 5, note: 42 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'galaxy') {
    assert.equal(result.dsl.items[0]?.note, undefined);
  }
  assert.ok(result.applied.includes('drop-invalid-note'));
});

test('MetaphorDslSchema parses a garden with semantic growth and health fields', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'garden',
    scene: {
      title: 'Capability garden',
      legend: {
        maturity: 'delivery maturity',
        impact: 'customer impact',
        bed: 'strategic theme',
        health: 'delivery health'
      }
    },
    items: [
      {
        id: 'support-copilot',
        label: 'Support copilot',
        maturity: 0.8,
        impact: 7,
        bed: 'Customer care',
        health: 'thriving'
      }
    ]
  });
  assert.equal(dsl.metaphor, 'garden');
  if (dsl.metaphor === 'garden') {
    assert.equal(dsl.items[0].maturity, 0.8);
    assert.equal(dsl.items[0].health, 'thriving');
    assert.equal(dsl.scene.legend?.impact, 'customer impact');
  }
});

test('sanitizeMetaphorDsl clamps garden metrics and repairs health values', () => {
  const input = JSON.stringify({
    metaphor: 'garden',
    items: [
      { id: 'healthy', label: 'Healthy', maturity: 2, impact: 99, health: 'THRIVING' },
      { id: 'unknown', label: 'Unknown', maturity: -1, impact: 0.01, health: 'wilting' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'garden') {
    assert.equal(result.dsl.items[0].maturity, 1);
    assert.equal(result.dsl.items[0].impact, 10);
    assert.equal(result.dsl.items[0].health, 'thriving');
    assert.equal(result.dsl.items[1].maturity, 0);
    assert.equal(result.dsl.items[1].impact, 0.1);
    assert.equal(result.dsl.items[1].health, 'steady');
  }
  assert.ok(result.applied.includes('clamp-maturity'));
  assert.ok(result.applied.includes('clamp-impact'));
  assert.ok(result.applied.includes('normalize-garden-health-case'));
  assert.ok(result.applied.includes('drop-invalid-garden-health'));
});

test('MetaphorDslSchema parses an archipelago with mass, relief, and chain', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'archipelago',
    scene: {
      title: 'Commerce domains',
      legend: {
        mass: 'weekly orders',
        relief: 'domain maturity',
        chain: 'region'
      }
    },
    items: [
      {
        id: 'checkout-eu',
        label: 'Checkout EU',
        mass: 14,
        relief: 0.85,
        chain: 'Europe'
      }
    ]
  });
  assert.equal(dsl.metaphor, 'archipelago');
  if (dsl.metaphor === 'archipelago') {
    assert.equal(dsl.items[0].mass, 14);
    assert.equal(dsl.items[0].relief, 0.85);
    assert.equal(dsl.scene.legend?.chain, 'region');
  }
});

test('sanitizeMetaphorDsl clamps archipelago mass and relief', () => {
  const input = JSON.stringify({
    metaphor: 'archipelago',
    items: [
      { id: 'huge', label: 'Huge', mass: 99, relief: 2 },
      { id: 'tiny', label: 'Tiny', mass: 0.01, relief: -1 }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'archipelago') {
    assert.equal(result.dsl.items[0].mass, 20);
    assert.equal(result.dsl.items[0].relief, 1);
    assert.equal(result.dsl.items[1].mass, 0.5);
    assert.equal(result.dsl.items[1].relief, 0);
  }
  assert.ok(result.applied.includes('clamp-mass'));
  assert.ok(result.applied.includes('clamp-relief'));
});

test('MetaphorDslSchema parses a machine with size, speed, axle, torque, and mesh', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'machine',
    scene: {
      title: 'Checkout drive train',
      legend: {
        size: 'criticality',
        speed: 'rps',
        axle: 'subsystem',
        torque: 'saturation'
      }
    },
    items: [
      {
        id: 'cart',
        label: 'Cart',
        size: 6,
        speed: 8,
        axle: 'Checkout',
        torque: 0.6,
        mesh: 'pricing'
      },
      { id: 'pricing', label: 'Pricing', size: 5, speed: 7, axle: 'Checkout' }
    ]
  });
  assert.equal(dsl.metaphor, 'machine');
  if (dsl.metaphor === 'machine') {
    assert.equal(dsl.items[0].size, 6);
    assert.equal(dsl.items[0].speed, 8);
    assert.equal(dsl.items[0].torque, 0.6);
    assert.equal(dsl.items[0].mesh, 'pricing');
    assert.equal(dsl.scene.legend?.axle, 'subsystem');
  }
});

test('sanitizeMetaphorDsl clamps machine size, speed, and torque', () => {
  const input = JSON.stringify({
    metaphor: 'machine',
    items: [{ id: 'hot', label: 'Hot', size: 99, speed: 40, torque: 3 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'machine') {
    assert.equal(result.dsl.items[0].size, 10);
    assert.equal(result.dsl.items[0].speed, 10);
    assert.equal(result.dsl.items[0].torque, 1);
  }
  assert.ok(result.applied.includes('clamp-size'));
  assert.ok(result.applied.includes('clamp-speed'));
  assert.ok(result.applied.includes('clamp-torque'));
});

test('MetaphorDslSchema parses an experimental composite with city + river layers', () => {
  const input = {
    metaphor: 'composite',
    scene: { theme: 'whiteboard', title: 'Platform + journey' },
    layout: 'adjacent',
    layers: [
      {
        id: 'skyline',
        as: 'city',
        label: 'Systems',
        items: [{ id: 'api', label: 'API', height: 12, footprint: 3, district: 'Edge' }]
      },
      {
        id: 'flow',
        as: 'river',
        label: 'Journey',
        items: [{ id: 'signup', label: 'Signup', stage: 0, flow: 10 }]
      }
    ],
    items: [],
    links: [{ from: 'api', to: 'signup', kind: 'flow' }]
  };
  const dsl = MetaphorDslSchema.parse(input);
  assert.equal(dsl.metaphor, 'composite');
  if (dsl.metaphor === 'composite') {
    assert.equal(dsl.layout, 'adjacent');
    assert.equal(dsl.layers.length, 2);
    assert.equal(dsl.layers[0].as, 'city');
    assert.equal(dsl.layers[1].as, 'river');
    assert.equal(dsl.links.length, 1);
  }
});

test('sanitizeMetaphorDsl rescues composite layers and keeps cross-layer links', () => {
  const input = JSON.stringify({
    metaphor: 'composite',
    layout: 'Adjacent',
    layers: [
      {
        id: 'a',
        as: 'City',
        items: [{ id: 'tower', label: 'Tower', height: 8, footprint: 2 }]
      },
      {
        id: 'b',
        as: 'garden',
        items: [
          {
            id: 'bloom',
            label: 'Bloom',
            maturity: 0.7,
            impact: 4,
            health: 'thriving',
            bed: 'Core'
          }
        ]
      }
    ],
    links: [
      { from: 'tower', to: 'bloom', kind: 'Dependency' },
      { from: 'tower', to: 'missing', kind: 'flow' }
    ]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl, result.error ?? 'expected composite dsl');
  assert.equal(result.dsl?.metaphor, 'composite');
  if (result.dsl?.metaphor === 'composite') {
    assert.equal(result.dsl.layout, 'adjacent');
    assert.equal(result.dsl.layers[0].as, 'city');
    assert.equal(result.dsl.layers.length, 2);
    assert.equal(result.dsl.items.length, 0);
    assert.equal(result.dsl.links.length, 1);
    assert.equal(result.dsl.links[0].kind, 'dependency');
  }
  assert.ok(result.applied.includes('normalize-composite-layout'));
  assert.ok(result.applied.includes('normalize-composite-layer-as'));
});

test('sanitizeMetaphorDsl rejects nested composite layers (as must be a base kind)', () => {
  const input = JSON.stringify({
    metaphor: 'composite',
    layers: [{ id: 'bad', as: 'composite', items: [] }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.equal(result.dsl, null);
});

test('Composite v2 defaults to fused with deterministic bounded planner controls', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'composite',
    scene: {},
    layers: [
      {
        id: 'services',
        as: 'city',
        items: [{ id: 'api', label: 'API', height: 8, footprint: 2 }]
      }
    ],
    items: [],
    links: []
  });
  assert.equal(dsl.metaphor, 'composite');
  if (dsl.metaphor === 'composite') {
    assert.equal(dsl.layout, 'fused');
    assert.equal(dsl.seed, 0);
    assert.equal(dsl.novelty, 0.55);
    assert.equal(dsl.motionIntensity, 0.65);
  }
});

test('sanitizeMetaphorDsl normalizes Composite v2 controls and defaults invalid values', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'composite',
      layout: 'FUSED',
      seed: 9.8,
      novelty: 3,
      motionIntensity: -2,
      layers: [
        {
          id: 'services',
          as: 'city',
          items: [{ id: 'api', label: 'API' }]
        }
      ]
    })
  );
  assert.ok(result.dsl, result.error ?? 'expected composite dsl');
  if (result.dsl?.metaphor === 'composite') {
    assert.equal(result.dsl.layout, 'fused');
    assert.equal(result.dsl.seed, 10);
    assert.equal(result.dsl.novelty, 1);
    assert.equal(result.dsl.motionIntensity, 0);
  }
  assert.ok(result.applied.includes('normalize-composite-layout'));
  assert.ok(result.applied.includes('clamp-composite-seed'));
  assert.ok(result.applied.includes('clamp-composite-novelty'));
  assert.ok(result.applied.includes('clamp-composite-motionIntensity'));
});

test('sanitizeMetaphorDsl deduplicates composite item ids so anchors stay unambiguous', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'composite',
      layers: [
        { id: 'domains', as: 'archipelago', items: [{ id: 'shared', label: 'Domain' }] },
        { id: 'services', as: 'city', items: [{ id: 'shared', label: 'Service' }] }
      ]
    })
  );
  assert.ok(result.dsl, result.error ?? 'expected composite dsl');
  if (result.dsl?.metaphor === 'composite') {
    assert.equal(result.dsl.layers[0].items.length, 1);
    assert.equal(result.dsl.layers[1].items.length, 0);
  }
  assert.ok(result.applied.includes('dedupe-composite-item-ids'));
});

test('Composite v1 explicit adjacent and overlay layouts remain valid', () => {
  const layouts = ['adjacent', 'overlay'] as const;
  assert.equal(
    layouts.length,
    2,
    'composite layout sweep must cover both v1 layouts — an empty list passes while examining nothing'
  );
  for (const layout of layouts) {
    const parsed = MetaphorDslSchema.safeParse({
      metaphor: 'composite',
      scene: {},
      layout,
      layers: [{ id: 'legacy', as: 'city', items: [{ id: 'api', label: 'API' }] }],
      items: [],
      links: []
    });
    assert.equal(parsed.success, true, `${layout} should remain compatible`);
    if (parsed.success && parsed.data.metaphor === 'composite') {
      assert.equal(parsed.data.layout, layout);
    }
  }
});

test('Composite layers retain each base kind item cap', () => {
  const items = Array.from({ length: 51 }, (_, index) => ({
    id: `item-${index}`,
    label: `Item ${index}`
  }));
  const galaxy = MetaphorDslSchema.safeParse({
    metaphor: 'composite',
    scene: {},
    layers: [{ id: 'stars', as: 'galaxy', items }],
    items: [],
    links: []
  });
  const city = MetaphorDslSchema.safeParse({
    metaphor: 'composite',
    scene: {},
    layers: [{ id: 'buildings', as: 'city', items }],
    items: [],
    links: []
  });

  assert.equal(galaxy.success, true);
  assert.equal(city.success, false);
});

test('sanitizeMetaphorDsl keeps machine legend axes (speed/axle/torque regression)', () => {
  const input = JSON.stringify({
    metaphor: 'machine',
    scene: {
      legend: {
        size: 'criticality',
        speed: 'requests per second',
        axle: 'subsystem',
        torque: 'saturation'
      }
    },
    items: [{ id: 'cart', label: 'Cart', size: 6, speed: 8, axle: 'Checkout', torque: 0.6 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  assert.equal(result.dsl?.scene?.legend?.speed, 'requests per second');
  assert.equal(result.dsl?.scene?.legend?.axle, 'subsystem');
  assert.equal(result.dsl?.scene?.legend?.torque, 'saturation');
  assert.ok(!result.applied.includes('drop-invalid-legend-axis'));
});

test('sanitizeMetaphorDsl keeps a valid scene.mood and normalizes its case', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    scene: { mood: 'Dusk' },
    items: [{ id: 'a', label: 'A' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  assert.equal(result.dsl?.scene?.mood, 'dusk');
  assert.ok(result.applied.includes('normalize-mood-case'));
});

test('sanitizeMetaphorDsl drops an invalid scene.mood without rejecting the DSL', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    scene: { mood: 'vaporwave' },
    items: [{ id: 'a', label: 'A' }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  assert.equal(result.dsl?.scene?.mood, undefined);
  assert.ok(result.applied.includes('drop-invalid-mood'));
});

test('MetaphorDslSchema parses a bridge with span, load, side, and strain', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'bridge',
    scene: {
      title: 'Monolith → services migration',
      legend: {
        span: 'migration phase',
        load: 'traffic share',
        side: 'system',
        strain: 'cutover risk'
      }
    },
    items: [
      { id: 'auth-bridge', label: 'Auth bridge', span: 20, load: 6, side: 'legacy', strain: 0.7 },
      { id: 'data-sync', label: 'Data sync', span: 60, load: 4, side: 'target' }
    ]
  });
  assert.equal(dsl.metaphor, 'bridge');
  if (dsl.metaphor === 'bridge') {
    assert.equal(dsl.items[0].span, 20);
    assert.equal(dsl.items[0].strain, 0.7);
    assert.equal(dsl.items[1].side, 'target');
  }
});

test('sanitizeMetaphorDsl clamps bridge span, load, and strain', () => {
  const input = JSON.stringify({
    metaphor: 'bridge',
    items: [{ id: 'deck', label: 'Deck', span: 140, load: 99, strain: 4 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'bridge') {
    assert.equal(result.dsl.items[0].span, 100);
    assert.equal(result.dsl.items[0].load, 10);
    assert.equal(result.dsl.items[0].strain, 1);
  }
  assert.ok(result.applied.includes('clamp-span'));
  assert.ok(result.applied.includes('clamp-load'));
  assert.ok(result.applied.includes('clamp-strain'));
});

test('MetaphorDslSchema parses a cycle with phase, size, and friction', () => {
  const dsl = MetaphorDslSchema.parse({
    metaphor: 'cycle',
    scene: {
      title: 'Sprint loop',
      legend: { phase: 'ceremony order', size: 'effort', friction: 'blockers' }
    },
    items: [
      { id: 'plan', label: 'Plan', phase: 0, size: 4 },
      { id: 'review', label: 'Review', phase: 80, size: 3, friction: 0.5 }
    ]
  });
  assert.equal(dsl.metaphor, 'cycle');
  if (dsl.metaphor === 'cycle') {
    assert.equal(dsl.items[1].phase, 80);
    assert.equal(dsl.items[1].friction, 0.5);
  }
});

test('sanitizeMetaphorDsl clamps cycle phase, size, and friction', () => {
  const input = JSON.stringify({
    metaphor: 'cycle',
    items: [{ id: 'step', label: 'Step', phase: 120, size: 0, friction: 9 }]
  });
  const result = sanitizeMetaphorDsl(input);
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'cycle') {
    assert.equal(result.dsl.items[0].phase, 100);
    assert.equal(result.dsl.items[0].size, 0.1);
    assert.equal(result.dsl.items[0].friction, 1);
  }
  assert.ok(result.applied.includes('clamp-phase'));
  assert.ok(result.applied.includes('clamp-friction'));
});

test('MetaphorLegendSchema accepts the bridge and cycle axes', () => {
  const ok = MetaphorLegendSchema.safeParse({
    span: 'position along crossing',
    load: 'traffic share',
    side: 'system',
    strain: 'cutover risk',
    phase: 'ceremony order',
    friction: 'blockers'
  });
  assert.equal(ok.success, true);
});

test('sanitizeMetaphorDsl keeps at most two accented items', () => {
  // `accent` is the scene's thesis marker and its label is exempt from
  // decluttering, so an over-marked scene re-creates exactly the label smear
  // the declutter pass exists to prevent. Models over-mark boolean flags
  // reliably, so the cap is enforced here rather than trusted to the prompt.
  const input = JSON.stringify({
    metaphor: 'city',
    items: [
      { id: 'a', label: 'A', accent: true },
      { id: 'b', label: 'B', accent: true },
      { id: 'c', label: 'C', accent: true },
      { id: 'd', label: 'D', accent: true }
    ]
  });

  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: true });

  assert.ok(result.dsl);
  const accented = result.dsl.items.filter((item) => item.accent === true);
  assert.equal(accented.length, 2);
  assert.deepEqual(
    accented.map((item) => item.id),
    ['a', 'b']
  );
  assert.ok(result.applied.includes('drop-excess-accent'));
});

test('sanitizeMetaphorDsl drops a non-boolean accent', () => {
  const input = JSON.stringify({
    metaphor: 'city',
    items: [{ id: 'a', label: 'A', accent: 'yes' }]
  });

  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: true });

  assert.ok(result.dsl);
  assert.equal(result.dsl.items[0].accent, undefined);
  assert.ok(result.applied.includes('drop-invalid-accent'));
});

test('sanitizeMetaphorDsl drops subway interchanges pointing at unknown stops', () => {
  // A dangling id would merge a station with nothing, or draw a transfer to a
  // stop that is not in the document.
  const input = JSON.stringify({
    metaphor: 'subway',
    items: [
      { id: 'a', label: 'A', line: 'One', stop: 0, interchange: ['b', 'ghost', 'a'] },
      { id: 'b', label: 'B', line: 'Two', stop: 0 }
    ]
  });

  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: true });

  assert.ok(result.dsl);
  assert.equal(result.dsl.metaphor, 'subway');
  if (result.dsl.metaphor === 'subway') {
    assert.deepEqual(result.dsl.items[0].interchange, ['b']);
  }
  assert.ok(result.applied.includes('drop-unknown-interchange'));
});

test('sanitizeMetaphorDsl clamps iceberg depth across the waterline', () => {
  const input = JSON.stringify({
    metaphor: 'iceberg',
    items: [
      { id: 'tip', label: 'Tip', depth: 4, mass: 2 },
      { id: 'keel', label: 'Keel', depth: -9, mass: 40, peril: 3 }
    ]
  });

  const result = sanitizeMetaphorDsl(input, { allowStructureRewrite: true });

  assert.ok(result.dsl);
  assert.equal(result.dsl.metaphor, 'iceberg');
  if (result.dsl.metaphor === 'iceberg') {
    assert.equal(result.dsl.items[0].depth, 1);
    assert.equal(result.dsl.items[1].depth, -1);
    assert.equal(result.dsl.items[1].mass, 20);
    assert.equal(result.dsl.items[1].peril, 1);
  }
});

// ── the numeric-rescue table, swept against the schema ───────────────────────
//
// The ladder this replaced was 238 lines of inline `if (kind === 'terrain')`
// blocks with every bound hand-copied from `metaphorSchema.ts`, and four
// fields had fallen out of it: `city.height`, `city.footprint`,
// `galaxy.magnitude`, `layercake.thickness` — the primary size encoding of
// three kinds, one of which is the kind an unrecognized document defaults to.
// Nothing could see the omission, because the list was a statement inside a
// function body rather than a value any test could read. The sweeps below are
// the part that stops it happening again; the table itself is the smaller half.

const BASE_SCHEMA_BY_KIND: Record<string, z.ZodTypeAny> = {
  city: CityMetaphorSchema,
  layercake: LayercakeMetaphorSchema,
  galaxy: GalaxyMetaphorSchema,
  tree: TreeMetaphorSchema,
  terrain: TerrainMetaphorSchema,
  orrery: OrreryMetaphorSchema,
  river: RiverMetaphorSchema,
  garden: GardenMetaphorSchema,
  archipelago: ArchipelagoMetaphorSchema,
  machine: MachineMetaphorSchema,
  bridge: BridgeMetaphorSchema,
  cycle: CycleMetaphorSchema,
  subway: SubwayMetaphorSchema,
  iceberg: IcebergMetaphorSchema
};

/** The item shape a kind's document schema accepts, via public Zod surface only. */
function itemShapeOf(kind: string): Record<string, z.ZodTypeAny> {
  const schema = BASE_SCHEMA_BY_KIND[kind] as unknown as {
    shape: { items: { unwrap(): { element: { shape: Record<string, z.ZodTypeAny> } } } };
  };
  return schema.shape.items.unwrap().element.shape;
}

/** A field is numeric when it takes a number and refuses a string. */
function numericFieldsOf(kind: string): string[] {
  return Object.entries(itemShapeOf(kind))
    .filter(([, field]) => field.safeParse(1).success && !field.safeParse('x').success)
    .map(([name]) => name)
    .sort();
}

function parsesWith(kind: string, field: string, value: unknown): boolean {
  return BASE_SCHEMA_BY_KIND[kind].safeParse({
    metaphor: kind,
    scene: {},
    items: [{ id: 'a', label: 'A', [field]: value }],
    links: []
  }).success;
}

test('METAPHOR_NUMERIC_FIELDS carries exactly the numeric fields the schema has', () => {
  assert.ok(
    METAPHOR_BASE_KINDS.length > 0,
    'METAPHOR_BASE_KINDS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const kind of METAPHOR_BASE_KINDS) {
    const fromSchema = numericFieldsOf(kind);
    const fromTable = METAPHOR_NUMERIC_FIELDS[kind].map((entry) => entry.field).sort();
    assert.deepEqual(
      fromTable,
      fromSchema,
      `${kind}: the rescue table and metaphorSchema.ts disagree about which item fields are numeric. ` +
        'A field the table misses is never clamped and never coerced, so a document that overshoots ' +
        'it is rejected outright instead of rescued.'
    );
  }
});

test('every METAPHOR_NUMERIC_FIELDS bound is the schema bound, not a hand-copy of it', () => {
  const epsilon = 1e-6;
  assert.ok(
    METAPHOR_BASE_KINDS.length > 0,
    'METAPHOR_BASE_KINDS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const kind of METAPHOR_BASE_KINDS) {
    for (const bound of METAPHOR_NUMERIC_FIELDS[kind]) {
      const where = `${kind}.${bound.field}`;
      assert.ok(parsesWith(kind, bound.field, bound.max), `${where}: max ${bound.max} must parse`);
      assert.ok(
        !parsesWith(kind, bound.field, bound.max + epsilon),
        `${where}: the schema accepts more than max ${bound.max} — clamping there throws range away`
      );
      assert.ok(parsesWith(kind, bound.field, bound.min), `${where}: min ${bound.min} must parse`);
      if (bound.positive) {
        assert.ok(bound.min > 0, `${where}: a positive field's rescue floor must be above 0`);
        assert.ok(!parsesWith(kind, bound.field, 0), `${where}: marked positive but 0 parses`);
      } else {
        assert.ok(
          !parsesWith(kind, bound.field, bound.min - epsilon),
          `${where}: the schema accepts less than min ${bound.min}`
        );
      }
    }
  }
});

test('every numeric field rescues an overshoot and an undershoot, on every kind', () => {
  assert.ok(
    METAPHOR_BASE_KINDS.length > 0,
    'METAPHOR_BASE_KINDS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const kind of METAPHOR_BASE_KINDS) {
    for (const bound of METAPHOR_NUMERIC_FIELDS[kind]) {
      for (const overshoot of [bound.max * 10 + 100, bound.min - 1000]) {
        const result = sanitizeMetaphorDsl(
          JSON.stringify({
            metaphor: kind,
            items: [{ id: 'a', label: 'A', [bound.field]: overshoot }]
          }),
          { allowStructureRewrite: true }
        );
        assert.ok(
          result.dsl,
          `${kind}.${bound.field} = ${overshoot} was rejected rather than clamped: ${result.error}`
        );
        assert.ok(result.applied.includes(`clamp-${bound.field}`));
      }
    }
  }
});

test('every numeric field accepts the number written as text, on every kind', () => {
  assert.ok(
    METAPHOR_BASE_KINDS.length > 0,
    'METAPHOR_BASE_KINDS must not be empty — the sweep below would pass while examining nothing'
  );
  for (const kind of METAPHOR_BASE_KINDS) {
    for (const bound of METAPHOR_NUMERIC_FIELDS[kind]) {
      const inRange = (bound.min + bound.max) / 2;
      const result = sanitizeMetaphorDsl(
        JSON.stringify({
          metaphor: kind,
          items: [{ id: 'a', label: 'A', [bound.field]: String(inRange) }]
        }),
        { allowStructureRewrite: true }
      );
      assert.ok(
        result.dsl,
        `${kind}.${bound.field} = "${inRange}" was rejected rather than coerced: ${result.error}`
      );
      assert.ok(result.applied.includes(`coerce-${bound.field}`));
      const item = (result.dsl as unknown as { items: Record<string, unknown>[] }).items[0];
      assert.equal(item[bound.field], inRange);
    }
  }
});

test('parseNumericText takes one decorated number and refuses a range or a word', () => {
  assert.deepEqual(parseNumericText('8'), { value: 8, percent: false });
  assert.deepEqual(parseNumericText('  8.5 '), { value: 8.5, percent: false });
  assert.deepEqual(parseNumericText('-0.6'), { value: -0.6, percent: false });
  assert.deepEqual(parseNumericText('+3'), { value: 3, percent: false });
  assert.deepEqual(parseNumericText('.5'), { value: 0.5, percent: false });
  assert.deepEqual(parseNumericText('12 kg'), { value: 12, percent: false });
  assert.deepEqual(parseNumericText('8m'), { value: 8, percent: false });
  assert.deepEqual(parseNumericText('$1,200'), { value: 1200, percent: false });
  assert.deepEqual(parseNumericText('~3'), { value: 3, percent: false });
  assert.deepEqual(parseNumericText('~ 3'), { value: 3, percent: false });
  assert.deepEqual(parseNumericText('$ 1,200'), { value: 1200, percent: false });
  assert.deepEqual(parseNumericText('1.2e3'), { value: 1200, percent: false });
  assert.deepEqual(parseNumericText('80%'), { value: 80, percent: true });

  // A second number means a range or a ratio. Taking one end of it is
  // fabrication, so these stay strings and the Zod error names the field.
  for (const notOneNumber of [
    '1-2',
    '3 of 5',
    '50/100',
    'N/A',
    'high',
    'true',
    '',
    '1,2',
    'ten',
    // A long whitespace run behind a prefix character is the shape that made
    // the first version of this regex backtrack quadratically.
    `~${' '.repeat(4000)}!`,
    `$${' '.repeat(4000)}`
  ]) {
    assert.equal(
      parseNumericText(notOneNumber),
      null,
      `should refuse ${JSON.stringify(notOneNumber)}`
    );
  }
  assert.equal(parseNumericText(8), null, 'only strings are parsed here');
});

test('a percent scales only where the ceiling says the field is normalized', () => {
  const garden = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'garden',
      items: [{ id: 'a', label: 'A', maturity: '80%', impact: '80%' }]
    }),
    { allowStructureRewrite: true }
  );
  assert.ok(garden.dsl);
  if (garden.dsl?.metaphor === 'garden') {
    // maturity is 0–1, so "80%" means 0.8.
    assert.equal(garden.dsl.items[0].maturity, 0.8);
    // impact tops out at 10, so the percent sign is noise: take 80 and clamp.
    assert.equal(garden.dsl.items[0].impact, 10);
  }
});

test('a numeric field written as text is clamped in the same pass', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({ metaphor: 'city', items: [{ id: 'a', label: 'A', height: '500m' }] }),
    { allowStructureRewrite: true }
  );
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') assert.equal(result.dsl.items[0].height, 100);
  assert.ok(result.applied.includes('coerce-height'));
});

test('a non-numeric string is left for the schema to report, not guessed at', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({ metaphor: 'city', items: [{ id: 'a', label: 'A', height: 'very tall' }] }),
    { allowStructureRewrite: true }
  );
  assert.equal(result.dsl, null);
  assert.match(String(result.error), /items\.0\.height/);
});

test('an out-of-range number in a composite layer is rescued through its own kind', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'composite',
      layers: [
        { id: 'l1', as: 'city', items: [{ id: 'a', label: 'A', height: 500, footprint: '3' }] },
        { id: 'l2', as: 'galaxy', items: [{ id: 'b', label: 'B', magnitude: 200 }] }
      ]
    }),
    { allowStructureRewrite: true }
  );
  assert.ok(result.dsl, String(result.error));
  if (result.dsl?.metaphor === 'composite') {
    assert.equal(result.dsl.layers[0].items[0].height, 100);
    assert.equal(result.dsl.layers[0].items[0].footprint, 3);
    assert.equal(result.dsl.layers[1].items[0].magnitude, 20);
  }
  assert.ok(result.applied.includes('clamp-height'));
  assert.ok(result.applied.includes('coerce-footprint'));
  assert.ok(result.applied.includes('clamp-magnitude'));
});

test('an overflowing JSON number lands on the bound instead of failing the document', () => {
  const result = sanitizeMetaphorDsl(
    '{"metaphor":"city","items":[{"id":"a","label":"A","height":1e999}]}',
    { allowStructureRewrite: true }
  );
  assert.ok(result.dsl, String(result.error));
  if (result.dsl?.metaphor === 'city') assert.equal(result.dsl.items[0].height, 100);
});

test('a position written as text keeps the placement the author asked for', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'city',
      items: [{ id: 'a', label: 'A', position: ['1', '0', '2'] }]
    }),
    { allowStructureRewrite: true }
  );
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') {
    assert.deepEqual(result.dsl.items[0].position, [1, 0, 2]);
  }
  assert.ok(result.applied.includes('coerce-position'));
  assert.ok(!result.applied.includes('drop-invalid-position'));
});

test('a position axis that is not a number at all is still dropped', () => {
  const result = sanitizeMetaphorDsl(
    JSON.stringify({
      metaphor: 'city',
      items: [{ id: 'a', label: 'A', position: ['left', 0, 2] }]
    }),
    { allowStructureRewrite: true }
  );
  assert.ok(result.dsl);
  if (result.dsl?.metaphor === 'city') assert.equal(result.dsl.items[0].position, undefined);
  assert.ok(result.applied.includes('drop-invalid-position'));
});
