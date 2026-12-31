export interface SchemaArtifact {
  id: string;
  label: string;
  language: string;
  filename: string;
  summary: string;
  code: string;
}

export const SCHEMA_ARTIFACTS: SchemaArtifact[] = [
  {
    id: 'postgis',
    label: 'PostgreSQL / PostGIS DDL',
    language: 'sql',
    filename: 'migrations/001_initial_postgis.sql',
    summary:
      'Production DDL with PostGIS geography/geometry GIST indexes, double-entry inventory ledger, pgRouting road graph edges, HITL approvals, DTN sync queue, and immutable AuditLogs.',
    code: `CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE priority_tier AS ENUM ('P0', 'P1', 'P2', 'P3');
CREATE TYPE incident_status AS ENUM (
  'new', 'triaged', 'pending_hitl', 'dispatched', 'resolved', 'queued_offline'
);
CREATE TYPE risk_level AS ENUM ('low', 'moderate', 'high', 'critical');
CREATE TYPE vehicle_mode AS ENUM ('truck_4x4', 'ambulance', 'cargo_drone', 'boat');

CREATE TABLE depots (
  id                TEXT PRIMARY KEY,
  code              TEXT UNIQUE NOT NULL,
  name              TEXT NOT NULL,
  geom              GEOGRAPHY(POINT, 4326) NOT NULL,
  power_status      TEXT NOT NULL CHECK (power_status IN ('grid', 'generator', 'solar_battery')),
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_depots_geom ON depots USING GIST (geom);

CREATE TABLE inventory_ledger (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  depot_id          TEXT NOT NULL REFERENCES depots(id),
  supply_type       TEXT NOT NULL,
  delta_units       INTEGER NOT NULL,
  balance_after     INTEGER NOT NULL CHECK (balance_after >= 0),
  safety_threshold  INTEGER NOT NULL DEFAULT 20,
  reason            TEXT NOT NULL,
  route_id          UUID,
  actor_id          TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_inventory_depot_supply ON inventory_ledger (depot_id, supply_type, created_at DESC);

CREATE TABLE vehicles (
  id                TEXT PRIMARY KEY,
  callsign          TEXT UNIQUE NOT NULL,
  mode              vehicle_mode NOT NULL,
  home_depot_id     TEXT NOT NULL REFERENCES depots(id),
  capacity_units    INTEGER NOT NULL CHECK (capacity_units > 0),
  max_range_km      NUMERIC(6,2) NOT NULL,
  speed_kmh         NUMERIC(5,2) NOT NULL,
  fuel_battery_pct  SMALLINT NOT NULL CHECK (fuel_battery_pct BETWEEN 0 AND 100),
  available         BOOLEAN NOT NULL DEFAULT TRUE,
  last_location     GEOGRAPHY(POINT, 4326),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE incidents (
  id                    TEXT PRIMARY KEY,
  cluster_id            TEXT NOT NULL,
  duplicate_of_id       TEXT REFERENCES incidents(id),
  source_channel        TEXT NOT NULL,
  language_code         CHAR(2) NOT NULL DEFAULT 'en',
  raw_text              TEXT NOT NULL,
  landmark              TEXT NOT NULL,
  geom                  GEOGRAPHY(POINT, 4326) NOT NULL,
  incident_type         TEXT NOT NULL,
  affected_count        INTEGER NOT NULL CHECK (affected_count >= 1),
  vulnerabilities       TEXT[] NOT NULL DEFAULT '{}',
  requested_supplies    JSONB NOT NULL,
  hours_until_critical  NUMERIC(5,2) NOT NULL,
  priority_score        SMALLINT NOT NULL CHECK (priority_score BETWEEN 0 AND 100),
  priority_tier         priority_tier NOT NULL,
  confidence_low        SMALLINT NOT NULL CHECK (confidence_low BETWEEN 0 AND 100),
  confidence_high       SMALLINT NOT NULL CHECK (confidence_high BETWEEN 0 AND 100),
  score_breakdown       JSONB NOT NULL,
  status                incident_status NOT NULL DEFAULT 'new',
  hitl_required         BOOLEAN NOT NULL DEFAULT FALSE,
  origin_node_id        TEXT NOT NULL,
  vector_clock          JSONB NOT NULL,
  reported_at           TIMESTAMPTZ NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_confidence_range CHECK (confidence_low <= priority_score AND priority_score <= confidence_high)
);
CREATE INDEX idx_incidents_geom ON incidents USING GIST (geom);
CREATE INDEX idx_incidents_priority ON incidents (priority_tier, status, priority_score DESC);
CREATE INDEX idx_incidents_cluster ON incidents (cluster_id);

CREATE TABLE road_segments (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  geom              GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  length_km         NUMERIC(6,2) NOT NULL,
  blocked           BOOLEAN NOT NULL DEFAULT FALSE,
  hazard_reason     TEXT,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_roads_geom ON road_segments USING GIST (geom);

CREATE TABLE hazard_zones (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  hazard_type       TEXT NOT NULL,
  severity          risk_level NOT NULL,
  geom              GEOGRAPHY(POLYGON, 4326) NOT NULL,
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  source_feed       TEXT NOT NULL,
  expires_at        TIMESTAMPTZ
);
CREATE INDEX idx_hazards_geom ON hazard_zones USING GIST (geom);

CREATE TABLE routes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id        TEXT NOT NULL REFERENCES vehicles(id),
  depot_id          TEXT NOT NULL REFERENCES depots(id),
  total_distance_km NUMERIC(7,2) NOT NULL,
  total_eta_minutes INTEGER NOT NULL,
  load_units        INTEGER NOT NULL,
  route_risk        risk_level NOT NULL,
  geometry_path     GEOGRAPHY(LINESTRING, 4326) NOT NULL,
  manifest_json     JSONB NOT NULL,
  hitl_status       TEXT NOT NULL CHECK (hitl_status IN ('auto_approved', 'pending', 'approved', 'rejected')),
  approved_by       TEXT,
  approved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trace_id          TEXT NOT NULL,
  actor_service     TEXT NOT NULL,
  actor_identity    TEXT NOT NULL,
  action            TEXT NOT NULL,
  entity_type       TEXT NOT NULL,
  entity_id         TEXT NOT NULL,
  severity          TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  payload_json      JSONB NOT NULL,
  prev_hash         TEXT,
  entry_hash        TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_trace ON audit_logs (trace_id, created_at);`,
  },
  {
    id: 'pydantic',
    label: 'Pydantic v2 (Python)',
    language: 'python',
    filename: 'services/triage/app/schemas.py',
    summary:
      'Strict Pydantic v2 schemas enforced by the FastAPI Intake & Triage microservice for ingestion, deduplication, and explainable priority scoring.',
    code: `from datetime import datetime
from enum import Enum
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

class PriorityTier(str, Enum):
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"
    P3 = "P3"

class RiskLevel(str, Enum):
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"

class GeoCoord(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)

class IncidentIntakeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source_channel: Literal["voice_radio", "sms", "lora_mesh", "citizen_app", "satellite_feed"]
    language_code: str = Field(default="en", min_length=2, max_length=5)
    raw_text: str = Field(..., min_length=5, max_length=4000)
    landmark: str = Field(..., min_length=2, max_length=160)
    location: GeoCoord
    origin_node_id: str = Field(..., min_length=2, max_length=64)
    vector_clock: Dict[str, int] = Field(default_factory=dict)
    reported_at: datetime

class TriageAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    incident_id: str
    cluster_id: str
    duplicate_of_id: Optional[str] = None
    incident_type: str
    affected_count: int = Field(..., ge=1)
    vulnerabilities: List[Literal["medical", "children", "elderly", "trapped"]]
    requested_supplies: Dict[str, int]
    hours_until_critical: float = Field(..., gt=0)
    priority_score: int = Field(..., ge=0, le=100)
    priority_tier: PriorityTier
    confidence_low: int = Field(..., ge=0, le=100)
    confidence_high: int = Field(..., ge=0, le=100)
    score_breakdown: List[str]
    hitl_required: bool

    @model_validator(mode="after")
    def validate_interval(self) -> "TriageAssessment":
        if not (self.confidence_low <= self.priority_score <= self.confidence_high):
            raise ValueError("priority_score must fall within [confidence_low, confidence_high]")
        return self`,
  },
  {
    id: 'protobuf',
    label: 'Protobuf v3 (gRPC)',
    language: 'protobuf',
    filename: 'proto/relief/v1/coordination.proto',
    summary:
      'Shared polyglot wire contract compiled for Go Orchestrator, Java OR-Tools Routing, TypeScript Risk, Python Triage, and Rust DTN Edge relays.',
    code: `syntax = "proto3";
package relief.v1;

option go_package = "github.com/aegis-relief/gen/relief/v1;reliefv1";
option java_package = "org.aegisrelief.proto.v1";

enum PriorityTier {
  PRIORITY_TIER_UNSPECIFIED = 0;
  PRIORITY_TIER_P0 = 1;
  PRIORITY_TIER_P1 = 2;
  PRIORITY_TIER_P2 = 3;
  PRIORITY_TIER_P3 = 4;
}

enum RiskLevel {
  RISK_LEVEL_UNSPECIFIED = 0;
  RISK_LEVEL_LOW = 1;
  RISK_LEVEL_MODERATE = 2;
  RISK_LEVEL_HIGH = 3;
  RISK_LEVEL_CRITICAL = 4;
}

message GeoPoint {
  double lat = 1;
  double lon = 2;
}

message RouteStop {
  string incident_id = 1;
  PriorityTier priority = 2;
  GeoPoint location = 3;
  int32 eta_minutes = 4;
  int32 demand_units = 5;
  map<string, int32> supplies = 6;
}

message OptimizeRoutesRequest {
  string trace_id = 1;
  repeated string active_incident_ids = 2;
  repeated string blocked_road_ids = 3;
  int32 solver_time_limit_ms = 4;
  bool force_recompute = 5;
}

message PlannedRoute {
  string vehicle_id = 1;
  string depot_id = 2;
  repeated RouteStop stops = 3;
  double total_distance_km = 4;
  int32 total_eta_minutes = 5;
  int32 load_units = 6;
}

message OptimizeRoutesResponse {
  repeated PlannedRoute routes = 1;
  repeated string unserved_incident_ids = 2;
  int64 objective_cost = 3;
  double optimality_gap_pct = 4;
  int32 solve_duration_ms = 5;
}

service RoutingService {
  rpc OptimizeRoutes(OptimizeRoutesRequest) returns (OptimizeRoutesResponse);
}

message EvaluateRiskRequest {
  string trace_id = 1;
  PlannedRoute route = 2;
}

message EvaluateRiskResponse {
  RiskLevel risk_level = 1;
  bool hitl_required = 2;
  repeated string violated_rules = 3;
  repeated string mitigation_actions = 4;
}

service RiskService {
  rpc EvaluateRisk(EvaluateRiskRequest) returns (EvaluateRiskResponse);
}`,
  },
  {
    id: 'go',
    label: 'Go Structs',
    language: 'go',
    filename: 'services/orchestrator/internal/domain/manifest.go',
    summary:
      'Command manifest and HITL escalation types used by the Go 1.23 Orchestrator and Temporal durable workflows.',
    code: `package domain

import "time"

type PriorityTier string

const (
	TierP0 PriorityTier = "P0"
	TierP1 PriorityTier = "P1"
	TierP2 PriorityTier = "P2"
	TierP3 PriorityTier = "P3"
)

type ApprovalState string

const (
	ApprovalAutoApproved ApprovalState = "auto_approved"
	ApprovalPending      ApprovalState = "pending"
	ApprovalApproved     ApprovalState = "approved"
	ApprovalRejected     ApprovalState = "rejected"
)

type CommandManifest struct {
	ManifestID      string            \`json:"manifest_id"\`
	TraceID         string            \`json:"trace_id"\`
	VehicleID       string            \`json:"vehicle_id"\`
	DepotID         string            \`json:"depot_id"\`
	HighestTier     PriorityTier      \`json:"highest_tier"\`
	IncidentIDs     []string          \`json:"incident_ids"\`
	LoadSummary     map[string]int    \`json:"load_summary"\`
	TotalEtaMinutes int               \`json:"total_eta_minutes"\`
	RiskLevel       string            \`json:"risk_level"\`
	ApprovalState   ApprovalState     \`json:"approval_state"\`
	HitlReasons     []string          \`json:"hitl_reasons"\`
	Mitigations     []string          \`json:"mitigations"\`
	VectorClock     map[string]uint64 \`json:"vector_clock"\`
	IssuedAt        time.Time         \`json:"issued_at"\`
}`,
  },
  {
    id: 'java',
    label: 'Java 21 Records',
    language: 'java',
    filename: 'services/routing/src/main/java/org/aegisrelief/model/RouteModels.java',
    summary:
      'Immutable Java 21 records bridging Spring Boot gRPC requests directly into the Google OR-Tools CVRPTW solver matrices.',
    code: `package org.aegisrelief.model;

import java.util.List;
import java.util.Map;

public final class RouteModels {
  public enum Tier { P0, P1, P2, P3 }

  public record DemandNode(
      String incidentId,
      double lat,
      double lon,
      Tier tier,
      int demandUnits,
      long windowStartMin,
      long windowEndMin,
      long serviceMin,
      Map<String, Integer> supplies
  ) {}

  public record VehicleSpec(
      String vehicleId,
      int depotIndex,
      int capacityUnits,
      int maxDistanceMeters,
      String mode
  ) {}

  public record SolveManifest(
      List<AssignedRoute> routes,
      List<String> unservedIncidentIds,
      long objectiveValue,
      double optimalityGapPct,
      long solveDurationMs
  ) {}

  public record AssignedRoute(
      String vehicleId,
      List<String> orderedIncidentIds,
      long totalDistanceMeters,
      long totalDurationMinutes,
      int loadUnits
  ) {}
}`,
  },
  {
    id: 'rust',
    label: 'Rust Serde / Mesh',
    language: 'rust',
    filename: 'services/mesh-edge/src/frame.rs',
    summary:
      'Compact CBOR/Serde wire envelope stored in SQLite WAL and transmitted over bandwidth-constrained LoRa Meshtastic links.',
    code: `use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompactDistressFrame {
    pub id: String,
    pub node_id: String,
    /// Quantized lat/lon (scaled by 1e5, fits in i32 for 1.1m precision)
    pub lat_e5: i32,
    pub lon_e5: i32,
    pub tier_hint: u8,         // 0=P0 .. 3=P3
    pub affected_count: u16,
    pub vuln_bitmask: u8,      // bit0=med, bit1=child, bit2=elder, bit3=trapped
    pub message_utf8: String,
    pub vector_clock: BTreeMap<String, u64>,
    pub updated_at_ms: i64,
    pub checksum_fnv1a: u32,
}`,
  },
];
