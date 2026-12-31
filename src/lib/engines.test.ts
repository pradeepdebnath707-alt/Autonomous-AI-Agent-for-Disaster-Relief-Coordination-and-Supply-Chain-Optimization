import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePriorityTier,
  findDuplicateCluster,
  haversineKm,
  scoreIncident,
} from './triage';
import { evaluateSegmentRisk, solveCvrptw } from './routing';
import {
  compareVectorClocks,
  estimateCompactLoraBytes,
  fnv1aChecksum,
  resolveCrdtConflict,
} from './dtn';
import {
  INITIAL_DEPOTS,
  INITIAL_HAZARDS,
  INITIAL_INCIDENTS,
  INITIAL_ROADS,
  INITIAL_VEHICLES,
} from '../data/seed';

test('triage scores critical trapped multilingual report as P0 with HITL required', () => {
  const result = scoreIncident({
    rawText: 'Escuela inundada, 20 niños atrapados sin agua potable y heridos graves.',
    language: 'es',
    sourceChannel: 'lora_mesh',
    hoursUntilCritical: 2,
  });

  assert.equal(result.priorityTier, 'P0');
  assert.ok(result.priorityScore >= 80);
  assert.ok(result.vulnerabilities.includes('trapped'));
  assert.ok(result.vulnerabilities.includes('children'));
  assert.equal(result.hitlRequired, true);
  assert.ok(result.confidenceLow <= result.priorityScore);
  assert.ok(result.priorityScore <= result.confidenceHigh);
});

test('triage maps score bands cleanly to P0-P3 tiers', () => {
  assert.equal(computePriorityTier(85), 'P0');
  assert.equal(computePriorityTier(64), 'P1');
  assert.equal(computePriorityTier(42), 'P2');
  assert.equal(computePriorityTier(25), 'P3');
});

test('geospatial deduplication clusters nearby matching reports', () => {
  const first = INITIAL_INCIDENTS[0];
  const dup = findDuplicateCluster(
    {
      rawText: 'Clinic roof damaged, dialysis and insulin patients need emergency power and medical kits',
      lat: first.location.lat + 0.001,
      lon: first.location.lon + 0.001,
    },
    INITIAL_INCIDENTS
  );
  assert.ok(dup);
  assert.equal(dup?.id, first.id);

  const dist = haversineKm(14.624, 121.076, 14.625, 121.077);
  assert.ok(dist < 0.25);
});

test('routing engine covers all P0 incidents and triggers detour when bridge is blocked', () => {
  const openResult = solveCvrptw({
    incidents: INITIAL_INCIDENTS,
    depots: INITIAL_DEPOTS,
    vehicles: INITIAL_VEHICLES,
    hazards: INITIAL_HAZARDS,
    roads: INITIAL_ROADS,
  });

  assert.equal(openResult.p0CoveragePct, 100);
  assert.ok(openResult.routes.length >= 2);

  const blockedRoads = INITIAL_ROADS.map((r) =>
    r.id === 'RD-BRIDGE' ? { ...r, blocked: true } : r
  );
  const blockedEval = evaluateSegmentRisk(
    { x: 45, y: 25 },
    { x: 45, y: 65 },
    INITIAL_HAZARDS,
    blockedRoads,
    'truck_4x4'
  );
  assert.equal(blockedEval.detourApplied, true);
  assert.ok(blockedEval.distanceMultiplier > 1);

  const droneEval = evaluateSegmentRisk(
    { x: 45, y: 25 },
    { x: 45, y: 65 },
    INITIAL_HAZARDS,
    blockedRoads,
    'cargo_drone'
  );
  assert.equal(droneEval.detourApplied, false);
});

test('vector clock comparison and CRDT LWW merge resolve concurrent edits deterministically', () => {
  assert.equal(compareVectorClocks({ a: 2, b: 1 }, { a: 1, b: 1 }), 'after');
  assert.equal(compareVectorClocks({ a: 1, b: 2 }, { a: 2, b: 1 }), 'concurrent');

  const merged = resolveCrdtConflict(
    {
      id: 'INC-X',
      updatedAtMs: 1000,
      originNodeId: 'edge-1',
      vectorClock: { 'edge-1': 2, core: 1 },
      payload: { note: 'older' },
    },
    {
      id: 'INC-X',
      updatedAtMs: 2000,
      originNodeId: 'edge-2',
      vectorClock: { 'edge-1': 1, 'edge-2': 2 },
      payload: { note: 'newer' },
    }
  );

  assert.equal(merged.conflictDetected, true);
  assert.equal(merged.winner.payload.note, 'newer');
  assert.deepEqual(merged.mergedClock, { 'edge-1': 2, 'edge-2': 2, core: 1 });
});

test('compact LoRa payload estimator stays within mesh frame budget and checksum is deterministic', () => {
  const bytes = estimateCompactLoraBytes({
    id: 'INC-1042',
    lat: 14.596,
    lon: 121.055,
    tier: 'P0',
    affected: 25,
    text: 'Flooded school, 25 trapped need water',
  });
  assert.ok(bytes < 180);
  assert.equal(fnv1aChecksum('aegis-test'), fnv1aChecksum('aegis-test'));
  assert.notEqual(fnv1aChecksum('aegis-test'), fnv1aChecksum('aegis-other'));
});
