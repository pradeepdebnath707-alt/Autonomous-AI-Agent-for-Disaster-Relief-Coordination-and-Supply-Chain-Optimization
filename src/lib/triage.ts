import type {
  Incident,
  IntakeChannel,
  PriorityTier,
  SupplyType,
  VulnerabilityFlag,
} from '../types';

export interface TriageInput {
  rawText: string;
  language: string;
  sourceChannel: IntakeChannel;
  affectedCount?: number;
  vulnerabilities?: VulnerabilityFlag[];
  hoursUntilCritical?: number;
  landmark?: string;
  lat?: number;
  lon?: number;
}

export interface TriageResult {
  incidentType: string;
  affectedCount: number;
  vulnerabilities: VulnerabilityFlag[];
  requestedSupplies: Partial<Record<SupplyType, number>>;
  hoursUntilCritical: number;
  priorityScore: number;
  priorityTier: PriorityTier;
  confidenceLow: number;
  confidenceHigh: number;
  scoreBreakdown: string[];
  hitlRequired: boolean;
}

const CRITICAL_KEYWORDS = [
  'trapped',
  'collapsed',
  'bleeding',
  'insulin',
  'oxygen',
  'drowning',
  'no water',
  'sin agua',
  'heridos',
  'graves',
  'heart attack',
  'atrapado',
  'atrapados',
  'sangrando',
  'agua',
  'coincé',
  'inondé',
  'inundada',
  'फँस',
  'पानी',
  'गंभीर',
  'urgent',
  'critical',
];

const SUPPLY_PATTERNS: Array<{ type: SupplyType; terms: string[]; unitsPerPerson: number }> = [
  { type: 'water', terms: ['water', 'thirst', 'agua', 'eau', 'पानी', 'hydration'], unitsPerPerson: 2 },
  {
    type: 'medical_kit',
    terms: ['medical', 'insulin', 'oxygen', 'blood', 'injury', 'bleeding', 'doctor', 'med', 'médic', 'herido', 'blessé'],
    unitsPerPerson: 1,
  },
  { type: 'food_ration', terms: ['food', 'hungry', 'starv', 'comida', 'ration', 'meal'], unitsPerPerson: 1 },
  { type: 'shelter_kit', terms: ['shelter', 'roof', 'blanket', 'tent', 'cold', 'refugio'], unitsPerPerson: 0.5 },
  { type: 'power_pack', terms: ['power', 'battery', 'generator', 'blackout', 'electric', 'dialysis'], unitsPerPerson: 0.3 },
];

export function detectVulnerabilities(text: string): VulnerabilityFlag[] {
  const lower = text.toLowerCase();
  const flags = new Set<VulnerabilityFlag>();
  if (/insulin|oxygen|medical|injury|bleed|hospital|dialysis|trauma|médic|heart|fracture|herid|blessé|grave/.test(lower)) {
    flags.add('medical');
  }
  if (/child|baby|infant|school|kid|niño|niña|escuela|enfant|pediatric/.test(lower)) {
    flags.add('children');
  }
  if (/elder|senior|grandparent|anciano|wheelchair|nursing|aged|âgé/.test(lower)) {
    flags.add('elderly');
  }
  if (/trapped|rubble|collapsed|roof|stranded|cut off|atrapad|coincé|stuck|isolated/.test(lower)) {
    flags.add('trapped');
  }
  return Array.from(flags);
}

export function inferIncidentType(text: string, vulnerabilities: VulnerabilityFlag[]): string {
  const lower = text.toLowerCase();
  if (/collapse|rubble|building|quake|derrumbe/.test(lower)) return 'Structural Collapse';
  if (/flood|inund|water rising|submerged|drowning|dam|bridge out/.test(lower)) return 'Flash Flood';
  if (/landslide|mudslide|slope|debris|deslizamiento/.test(lower)) return 'Landslide';
  if (/fire|smoke|burn|incendio/.test(lower)) return 'Wildfire / Smoke';
  if (vulnerabilities.includes('medical') || /clinic|hospital|oxygen|insulin/.test(lower)) {
    return 'Medical Emergency';
  }
  return 'Supply Shortfall';
}

export function extractSupplyDemand(
  text: string,
  affectedCount: number
): Partial<Record<SupplyType, number>> {
  const lower = text.toLowerCase();
  const supplies: Partial<Record<SupplyType, number>> = {};
  for (const pattern of SUPPLY_PATTERNS) {
    if (pattern.terms.some((term) => lower.includes(term))) {
      supplies[pattern.type] = Math.max(1, Math.ceil(affectedCount * pattern.unitsPerPerson));
    }
  }
  if (Object.keys(supplies).length === 0) {
    supplies.water = Math.max(2, Math.ceil(affectedCount * 1.5));
    supplies.food_ration = Math.max(1, affectedCount);
  }
  return supplies;
}

export function computePriorityTier(score: number): PriorityTier {
  if (score >= 80) return 'P0';
  if (score >= 60) return 'P1';
  if (score >= 38) return 'P2';
  return 'P3';
}

export function scoreIncident(input: TriageInput): TriageResult {
  const text = input.rawText.trim();
  const lower = text.toLowerCase();

  const inferredVulns = detectVulnerabilities(text);
  const vulnerabilities = Array.from(new Set([...(input.vulnerabilities ?? []), ...inferredVulns]));
  const incidentType = inferIncidentType(text, vulnerabilities);

  const affectedMatch = lower.match(/\b(\d{1,4})\s*(people|persons|patients|families|residents|children|elderly|trapped|niños|niñas|ancianos|personas|familias|enfants|personnes)\b/);
  const affectedCount = Math.max(
    1,
    input.affectedCount ?? (affectedMatch ? Number(affectedMatch[1]) : 6)
  );

  const hoursUntilCritical =
    input.hoursUntilCritical ??
    (vulnerabilities.includes('trapped')
      ? 2
      : vulnerabilities.includes('medical')
      ? 3
      : /no water|flood|rising/.test(lower)
      ? 4
      : 12);

  const requestedSupplies = extractSupplyDemand(text, affectedCount);
  const breakdown: string[] = [];

  // Base urgency from time sensitivity (0..32)
  const timePts = Math.round(Math.max(4, Math.min(32, 34 - hoursUntilCritical * 2.1)));
  breakdown.push(`Time criticality (${hoursUntilCritical}h window): +${timePts}`);

  // Vulnerability weighting (0..34)
  let vulnPts = 0;
  if (vulnerabilities.includes('trapped')) {
    vulnPts += 14;
    breakdown.push('Trapped persons flag: +14');
  }
  if (vulnerabilities.includes('medical')) {
    vulnPts += 12;
    breakdown.push('Critical medical need: +12');
  }
  if (vulnerabilities.includes('children')) {
    vulnPts += 5;
    breakdown.push('Pediatric vulnerability: +5');
  }
  if (vulnerabilities.includes('elderly')) {
    vulnPts += 5;
    breakdown.push('Elderly vulnerability: +5');
  }
  vulnPts = Math.min(34, vulnPts);

  // Scale / headcount impact (0..22)
  const headcountPts = Math.round(Math.min(22, Math.log2(affectedCount + 1) * 4.2));
  breakdown.push(`Affected headcount (${affectedCount} ppl): +${headcountPts}`);

  // Acute signal keyword boost (0..12)
  const acuteHits = CRITICAL_KEYWORDS.filter((kw) => lower.includes(kw)).length;
  const keywordPts = Math.min(12, acuteHits * 4);
  if (keywordPts > 0) {
    breakdown.push(`Acute distress markers (${acuteHits} matched): +${keywordPts}`);
  }

  const rawScore = Math.min(100, Math.max(10, timePts + vulnPts + headcountPts + keywordPts));
  const priorityTier = computePriorityTier(rawScore);

  // Confidence band tightens with richer text and structured fields
  const ambiguityPenalty =
    (input.sourceChannel === 'lora_mesh' ? 4 : 0) +
    (input.sourceChannel === 'voice_radio' ? 3 : 0) +
    (text.length < 30 ? 6 : 0) +
    (input.language !== 'en' ? 3 : 0);

  const halfBand = Math.min(15, 4 + ambiguityPenalty);
  const confidenceLow = Math.max(0, rawScore - halfBand);
  const confidenceHigh = Math.min(100, rawScore + halfBand);

  const hitlRequired = priorityTier === 'P0' || vulnerabilities.includes('trapped') || rawScore >= 78;

  return {
    incidentType,
    affectedCount,
    vulnerabilities,
    requestedSupplies,
    hoursUntilCritical,
    priorityScore: rawScore,
    priorityTier,
    confidenceLow,
    confidenceHigh,
    scoreBreakdown: breakdown,
    hitlRequired,
  };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function tokenJaccard(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersect = 0;
  for (const token of setA) {
    if (setB.has(token)) intersect += 1;
  }
  const union = setA.size + setB.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

export function findDuplicateCluster(
  candidate: { rawText: string; lat: number; lon: number },
  existing: Incident[],
  radiusKm = 0.8,
  similarityThreshold = 0.35
): Incident | null {
  for (const item of existing) {
    const dist = haversineKm(candidate.lat, candidate.lon, item.location.lat, item.location.lon);
    if (dist <= radiusKm) {
      const sim = tokenJaccard(candidate.rawText, item.rawText);
      if (sim >= similarityThreshold) {
        return item;
      }
    }
  }
  return null;
}
