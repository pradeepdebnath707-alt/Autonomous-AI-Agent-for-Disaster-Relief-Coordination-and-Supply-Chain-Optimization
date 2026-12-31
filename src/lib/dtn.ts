import type { VectorClock } from '../types';

export type ClockRelation = 'before' | 'after' | 'equal' | 'concurrent';

export function compareVectorClocks(a: VectorClock, b: VectorClock): ClockRelation {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let aGreater = false;
  let bGreater = false;

  for (const key of keys) {
    const av = a[key] ?? 0;
    const bv = b[key] ?? 0;
    if (av > bv) aGreater = true;
    if (bv > av) bGreater = true;
  }

  if (aGreater && bGreater) return 'concurrent';
  if (aGreater) return 'after';
  if (bGreater) return 'before';
  return 'equal';
}

export function mergeVectorClocks(a: VectorClock, b: VectorClock): VectorClock {
  const merged: VectorClock = { ...a };
  for (const [key, val] of Object.entries(b)) {
    merged[key] = Math.max(merged[key] ?? 0, val);
  }
  return merged;
}

export function incrementClock(clock: VectorClock, nodeId: string): VectorClock {
  return {
    ...clock,
    [nodeId]: (clock[nodeId] ?? 0) + 1,
  };
}

export interface ReplicatedRecord<T> {
  id: string;
  updatedAtMs: number;
  originNodeId: string;
  vectorClock: VectorClock;
  payload: T;
}

export function resolveCrdtConflict<T>(
  local: ReplicatedRecord<T>,
  remote: ReplicatedRecord<T>
): { winner: ReplicatedRecord<T>; mergedClock: VectorClock; conflictDetected: boolean } {
  const rel = compareVectorClocks(local.vectorClock, remote.vectorClock);
  const mergedClock = mergeVectorClocks(local.vectorClock, remote.vectorClock);

  if (rel === 'after') {
    return { winner: { ...local, vectorClock: mergedClock }, mergedClock, conflictDetected: false };
  }
  if (rel === 'before') {
    return { winner: { ...remote, vectorClock: mergedClock }, mergedClock, conflictDetected: false };
  }

  // Concurrent write or equal clock -> deterministic LWW with nodeId tie-breaker
  const remoteWins =
    remote.updatedAtMs > local.updatedAtMs ||
    (remote.updatedAtMs === local.updatedAtMs && remote.originNodeId > local.originNodeId);

  const chosen = remoteWins ? remote : local;
  return {
    winner: { ...chosen, vectorClock: mergedClock },
    mergedClock,
    conflictDetected: rel === 'concurrent',
  };
}

export function estimateCompactLoraBytes(input: {
  id: string;
  lat: number;
  lon: number;
  tier: string;
  affected: number;
  text: string;
}): number {
  // Compact Protobuf/CBOR header (28B) + quantized coords (8B) + tier/count/flags (4B) + compressed UTF-8 text
  const textBytes = Math.ceil(Math.min(180, input.text.length) * 0.62);
  return 28 + 8 + 4 + textBytes;
}

export function fnv1aChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
