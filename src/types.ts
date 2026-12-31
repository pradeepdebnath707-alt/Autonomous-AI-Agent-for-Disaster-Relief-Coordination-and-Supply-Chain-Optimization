export type PriorityTier = 'P0' | 'P1' | 'P2' | 'P3';

export type IncidentStatus =
  | 'new'
  | 'triaged'
  | 'pending_hitl'
  | 'dispatched'
  | 'resolved'
  | 'queued_offline';

export type VulnerabilityFlag = 'medical' | 'children' | 'elderly' | 'trapped';

export type SupplyType = 'water' | 'medical_kit' | 'food_ration' | 'shelter_kit' | 'power_pack';

export type IntakeChannel = 'voice_radio' | 'sms' | 'lora_mesh' | 'citizen_app' | 'satellite_feed';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export interface GeoPoint {
  x: number; // Normalized 0..100 for tactical schematic map
  y: number; // Normalized 0..100 for tactical schematic map
  lat: number;
  lon: number;
}

export interface VectorClock {
  [nodeId: string]: number;
}

export interface Incident {
  id: string;
  clusterId: string;
  sourceChannel: IntakeChannel;
  language: string;
  rawText: string;
  landmark: string;
  location: GeoPoint;
  incidentType: string;
  affectedCount: number;
  vulnerabilities: VulnerabilityFlag[];
  requestedSupplies: Partial<Record<SupplyType, number>>;
  hoursUntilCritical: number;
  priorityScore: number; // 0..100
  priorityTier: PriorityTier;
  confidenceLow: number;
  confidenceHigh: number;
  scoreBreakdown: string[];
  duplicateOfId?: string;
  status: IncidentStatus;
  assignedVehicleId?: string;
  riskLevel?: RiskLevel;
  riskReasons?: string[];
  hitlRequired: boolean;
  reportedAt: string;
  updatedAtMs: number;
  originNodeId: string;
  vectorClock: VectorClock;
}

export interface Depot {
  id: string;
  name: string;
  code: string;
  location: GeoPoint;
  inventory: Record<SupplyType, number>;
  safetyThreshold: Record<SupplyType, number>;
  powerStatus: 'grid' | 'generator' | 'solar_battery';
}

export interface Vehicle {
  id: string;
  callsign: string;
  mode: 'truck_4x4' | 'ambulance' | 'cargo_drone';
  homeDepotId: string;
  capacityUnits: number;
  maxRangeKm: number;
  speedKmh: number;
  fuelOrBatteryPct: number;
  available: boolean;
}

export interface HazardZone {
  id: string;
  name: string;
  type: 'flooding' | 'landslide' | 'structural_collapse' | 'storm_cell';
  severity: RiskLevel;
  center: { x: number; y: number };
  radius: number;
  active: boolean;
}

export interface RoadSegment {
  id: string;
  name: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  lengthKm: number;
  blocked: boolean;
  hazardOverlap?: string;
}

export interface RouteStop {
  incidentId: string;
  landmark: string;
  priorityTier: PriorityTier;
  location: GeoPoint;
  etaMinutes: number;
  demandUnits: number;
  supplies: Partial<Record<SupplyType, number>>;
  riskLevel: RiskLevel;
  riskReasons: string[];
  requiresHitl: boolean;
}

export interface PlannedRoute {
  vehicleId: string;
  callsign: string;
  mode: Vehicle['mode'];
  depotId: string;
  depotName: string;
  depotLocation: GeoPoint;
  waypoints: Array<{ x: number; y: number }>;
  stops: RouteStop[];
  totalDistanceKm: number;
  totalEtaMinutes: number;
  loadUnits: number;
  capacityUnits: number;
  rangePctUsed: number;
  routeRiskLevel: RiskLevel;
  mitigationNote: string;
  detourApplied: boolean;
  hitlRequired: boolean;
}

export interface RoutingResult {
  routes: PlannedRoute[];
  unservedIncidentIds: string[];
  objectiveCost: number;
  p0CoveragePct: number;
  optimalityGapEstimatePct: number;
  solveDurationMs: number;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: 'Orchestrator' | 'Triage' | 'Routing' | 'Risk' | 'Operator' | 'MeshSync';
  action: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface DtnQueueItem {
  id: string;
  incidentId: string;
  originNodeId: string;
  vectorClock: VectorClock;
  updatedAtMs: number;
  compactBytes: number;
  checksum: string;
  status: 'buffered' | 'synced' | 'conflict_merged';
  summary: string;
}

export type AppSection =
  | 'operations'
  | 'architecture'
  | 'schemas'
  | 'contracts'
  | 'code'
  | 'roadmap'
  | 'guardrails';
