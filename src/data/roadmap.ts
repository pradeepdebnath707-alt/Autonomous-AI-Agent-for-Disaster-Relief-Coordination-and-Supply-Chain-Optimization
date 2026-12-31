export interface AgentContract {
  id: 'orchestrator' | 'triage' | 'routing' | 'risk';
  name: string;
  serviceTech: string;
  purpose: string;
  escalationRule: string;
  systemPrompt: string;
  inputJson: string;
  outputJson: string;
}

export const AGENT_CONTRACTS: AgentContract[] = [
  {
    id: 'orchestrator',
    name: 'Orchestrator Agent',
    serviceTech: 'Go 1.23 · Fiber + Temporal + NATS',
    purpose:
      'Maintains global operational awareness, routes tasks between specialist agents, resolves competing supply requests, and owns the HITL escalation state machine.',
    escalationRule:
      'Mandatory commander approval for any P0 dispatch, critical/high hazard intersection, depot stock falling under 15%, or downstream evaluator timeout.',
    systemPrompt: `You are the Mission Control Orchestrator for an autonomous disaster relief system.
Invariant rules:
1. Never dispatch a vehicle without a valid RiskService verdict; fail closed to pending_hitl on timeout.
2. Preempt P2/P3 cargo allocations when P0 incidents compete for the same depot stock.
3. Emit immutable AuditLog entries containing trace_id, actor_service, entity_id, and causal vector_clock.
4. Produce concise, factual SitReps citing exact depot balances, ETA bounds, and unresolved blockers.
5. Output strictly valid JSON conforming to CommandManifest v1 schema.`,
    inputJson: `{
  "trace_id": "trc_9a8f1c02",
  "event": "relief.triage.p0",
  "incident_ids": ["INC-1041", "INC-1042"],
  "blocked_road_ids": ["RD-BRIDGE"],
  "depot_alerts": [{ "depot_id": "DEP-EAST", "supply": "medical_kit", "remaining_pct": 18 }]
}`,
    outputJson: `{
  "manifest_id": "MAN-2026-0412",
  "trace_id": "trc_9a8f1c02",
  "vehicle_id": "VEH-D1",
  "depot_id": "DEP-EAST",
  "highest_tier": "P0",
  "incident_ids": ["INC-1041"],
  "load_summary": { "medical_kit": 14, "power_pack": 4 },
  "total_eta_minutes": 18,
  "risk_level": "moderate",
  "approval_state": "pending",
  "hitl_reasons": ["p0_mandatory_signoff", "air_corridor_weather_watch"],
  "mitigations": ["Stage backup battery pack at DEP-NORTH perimeter"]
}`,
  },
  {
    id: 'triage',
    name: 'Triage Agent',
    serviceTech: 'Python 3.12 · FastAPI + Pydantic v2 + faster-whisper',
    purpose:
      'Transforms noisy multilingual voice, SMS, and LoRa distress reports into deduplicated, structured incident records with explainable P0–P3 priority scores.',
    escalationRule:
      'Confidence intervals wider than ±12 points or trapped/medical vulnerabilities flag the incident for rapid human verification.',
    systemPrompt: `You are the Humanitarian Intake & Triage Specialist.
Given a raw distress report (possibly transcribed from noisy radio audio or translated):
1. Extract incident_type, landmark, affected_count, vulnerabilities (medical, children, elderly, trapped), and requested_supplies.
2. Compute a transparent 0-100 priority_score with explicit point breakdown (time criticality, vulnerability, headcount, acute markers).
3. Map score to tier: P0 (80-100), P1 (60-79), P2 (38-59), P3 (0-37).
4. Widen [confidence_low, confidence_high] when location is vague, audio logprob is low, or message is truncated.
5. Never fabricate missing coordinates; return null and flag location_unverified.`,
    inputJson: `{
  "source_channel": "voice_radio",
  "language_code": "es",
  "raw_text": "Escuela inundada, 22 niños y 3 ancianos atrapados en segundo piso sin agua.",
  "landmark": "Santa Clara Elementary",
  "location": { "lat": 14.596, "lon": 121.055 },
  "whisper_confidence": 0.91
}`,
    outputJson: `{
  "incident_id": "INC-1042",
  "cluster_id": "CLU-02",
  "duplicate_of_id": null,
  "incident_type": "Flash Flood",
  "affected_count": 25,
  "vulnerabilities": ["trapped", "children", "elderly"],
  "requested_supplies": { "water": 36, "food_ration": 18 },
  "hours_until_critical": 3,
  "priority_score": 94,
  "priority_tier": "P0",
  "confidence_low": 83,
  "confidence_high": 100,
  "score_breakdown": [
    "Time criticality (3h window): +28",
    "Trapped persons flag: +14",
    "Pediatric + Elderly vulnerability: +10",
    "Affected headcount (25 ppl): +20",
    "Acute distress markers: +8"
  ],
  "hitl_required": true
}`,
  },
  {
    id: 'routing',
    name: 'Dynamic Routing Agent',
    serviceTech: 'Java 21 · Spring Boot 3.4 + Google OR-Tools',
    purpose:
      'Solves multi-depot CVRPTW with vehicle payload limits, fuel/battery ranges, road closures, and asymmetric P0/P1 drop penalties.',
    escalationRule:
      'Any unserved P0 demand or optimality gap exceeding 5% triggers an alert back to the Orchestrator to request mutual-aid vehicles.',
    systemPrompt: `You are the Logistics Optimization & Dynamic Routing Engine.
Objective: Minimize weighted travel distance + time-window violations + unserved demand penalties.
Hard constraints:
1. Respect vehicle capacity_units and fuel/battery max round-trip range (+15% safety reserve).
2. Exclude road segments marked blocked=true for ground vehicles (drones unaffected).
3. Enforce drop penalty weights: P0=1,000,000 · P1=250,000 · P2=50,000 · P3=5,000.
4. Provide fallback waypoints and explicit reason codes for any unserved incident.`,
    inputJson: `{
  "trace_id": "trc_9a8f1c02",
  "depots": ["DEP-NORTH", "DEP-EAST"],
  "blocked_road_ids": ["RD-BRIDGE"],
  "active_incident_ids": ["INC-1041", "INC-1042", "INC-1043", "INC-1044"],
  "solver_time_limit_ms": 2500
}`,
    outputJson: `{
  "routes": [
    {
      "vehicle_id": "VEH-D1",
      "depot_id": "DEP-EAST",
      "stops": [{ "incident_id": "INC-1041", "eta_minutes": 18, "demand_units": 18 }],
      "total_distance_km": 11.4,
      "load_units": 18,
      "detour_applied": false
    }
  ],
  "unserved_incident_ids": [],
  "objective_cost": 4820,
  "optimality_gap_pct": 1.6,
  "solve_duration_ms": 412
}`,
  },
  {
    id: 'risk',
    name: 'Risk & Safety Agent',
    serviceTech: 'TypeScript (Node 22) · Fastify 5 + OPA Rego',
    purpose:
      'Evaluates proposed dispatches against live hazard polygons, structural warnings, crew safety rules, and depot reserve depletion risk.',
    escalationRule:
      'Operates fail-closed: any hard guardrail violation blocks automated dispatch and mandates named human authorization.',
    systemPrompt: `You are the Humanitarian Operations Risk & Safety Guardrail Engine.
Evaluate every candidate route deterministically against active hazard polygons and OPA policies:
1. Veto ground vehicles entering active landslide or unverified deep-flood zones.
2. Require >= 25% return fuel/battery reserve on every sortie.
3. Enforce depot rationing if post-dispatch stock drops below safety_threshold.
4. Return concrete mitigation options (perimeter staging, drone switch, escort convoy).`,
    inputJson: `{
  "trace_id": "trc_9a8f1c02",
  "vehicle_mode": "ambulance",
  "highest_tier": "P0",
  "fuel_or_battery_pct": 92,
  "depot_remaining_pct": 42,
  "hazard_intersections": ["flooding"]
}`,
    outputJson: `{
  "risk_level": "high",
  "hitl_required": true,
  "violated_rules": ["soft_rule:flood_corridor_water_depth_unverified"],
  "mitigations": [
    "Re-assign urgent insulin payload to UAV-SWIFT-4 aerial corridor",
    "Verify water clearance at San Isidro overpass before ambulance release"
  ]
}`,
  },
];

export interface RoadmapMilestone {
  id: string;
  weeks: string;
  phase: string;
  owner: string;
  stackFocus: string;
  deliverables: string[];
  dependencies: string;
  exitCriteria: string;
}

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    id: 'w1-2',
    weeks: 'Weeks 1–2',
    phase: 'Foundation & Architecture',
    owner: 'Platform + Principal Architect',
    stackFocus: 'PostGIS · NATS · Protobuf · FastAPI · Docker',
    deliverables: [
      'Polyglot monorepo layout with Buf Protobuf codegen (Python, Go, Java, Rust, TS)',
      'PostgreSQL 16 + PostGIS 3.4 DDL with Alembic & Flyway migrations',
      'Core Pydantic v2, Go, Java, and Rust wire contracts',
      'Docker Compose local cluster with health checks and OTel collector',
    ],
    dependencies: 'None (kickoff)',
    exitCriteria: 'Clean `docker compose up` passes synthetic contract smoke tests across all 5 service skeletons.',
  },
  {
    id: 'w3-4',
    weeks: 'Weeks 3–4',
    phase: 'Intake & Triage Agent',
    owner: 'ML / Python Team',
    stackFocus: 'Python 3.12 · FastAPI · faster-whisper',
    deliverables: [
      'Quantized INT8 faster-whisper transcription pipeline with VAD & language detection',
      'Multilingual entity extraction & deterministic fallback scorer',
      'PostGIS ST_DWithin + token Jaccard deduplication/clustering',
      'Explainable P0–P3 scoring engine with confidence intervals & fixture tests',
    ],
    dependencies: 'Weeks 1–2 schemas & PostGIS',
    exitCriteria: 'P0 recall ≥ 98% on 500-report multilingual eval corpus; P95 text intake < 1.8s.',
  },
  {
    id: 'w5-6',
    weeks: 'Weeks 5–6',
    phase: 'Optimization & Dynamic Routing',
    owner: 'Logistics / Java Team',
    stackFocus: 'Java 21 · Spring Boot · Google OR-Tools',
    deliverables: [
      'Multi-depot CVRPTW solver wrapper with P0/P1 asymmetric drop penalties',
      'Transactional double-entry depot inventory ledger with safety thresholds',
      'Road-closure avoidance & dynamic re-routing triggers on new P0 events',
      'Dispatch manifest, load list, ETA, and fallback corridor generator',
    ],
    dependencies: 'Weeks 3–4 triaged incident stream',
    exitCriteria: 'Solver finishes 100-stop instances in ≤ 2.5s with ≤ 3.5% optimality gap vs offline exact run.',
  },
  {
    id: 'w7-8',
    weeks: 'Weeks 7–8',
    phase: 'Risk Agent & Orchestrator',
    owner: 'Distributed Systems (Go + TS)',
    stackFocus: 'Go 1.23 · Temporal · TypeScript · OPA Rego',
    deliverables: [
      'GeoJSON hazard-polygon intersection engine & Rego hard safety guardrails',
      'Go Orchestrator state machine with Temporal durable HITL timers',
      'Resource-contention conflict resolver & rationing escalation rules',
      'Append-only hash-chained AuditLogs and React HITL approval console',
    ],
    dependencies: 'Weeks 5–6 gRPC routing contract',
    exitCriteria: '100% of simulated unsafe routes blocked automatically; HITL round-trip audit complete.',
  },
  {
    id: 'w9-10',
    weeks: 'Weeks 9–10',
    phase: 'Offline Mesh & Edge Resilience',
    owner: 'Embedded / Rust Team',
    stackFocus: 'Rust 1.82 · Axum · SQLite WAL · LoRa',
    deliverables: [
      'ARM64 single-binary DTN store-and-forward edge relay daemon',
      'Compact CBOR/Protobuf LoRa serialization (< 180 bytes per distress frame)',
      'Vector clock CRDT LWW merge engine reconciling against central PostGIS',
      'IndexedDB offline read/queue mode for HITL mission control PWA',
    ],
    dependencies: 'Weeks 7–8 Orchestrator idempotency keys',
    exitCriteria: 'Zero packet loss across 4-hour simulated uplink blackout and 1,000-message burst replay.',
  },
  {
    id: 'w11-12',
    weeks: 'Weeks 11–12',
    phase: 'Simulation, Field Testing & Hardening',
    owner: 'SRE + Humanitarian Ops',
    stackFocus: 'k6 · Chaos Mesh · Grafana · RBAC',
    deliverables: [
      'Synthetic disaster chaos drills (burst intake, dead relays, sudden bridge collapse)',
      'mTLS service mesh, JWT RBAC (Commander / Dispatcher / Field Observer)',
      'Grafana SLO dashboards, paging alerts, and operator recovery runbooks',
      'Pilot NGO field deployment checklist & signed security review',
    ],
    dependencies: 'Weeks 1–10 integrated stack',
    exitCriteria: 'Full 48-hour soak test passes all SLO targets; field operators sign off on pilot readiness.',
  },
];

export interface SloMetric {
  metric: string;
  target: string;
  measurement: string;
  guardrail: string;
}

export const SLO_METRICS: SloMetric[] = [
  {
    metric: 'Text Intake & Triage Latency (P95)',
    target: '≤ 1.8 s',
    measurement: 'HTTP POST /v1/intake/signal to NATS publish',
    guardrail: 'Bypass optional LLM enrichment under surge; deterministic scorer keeps queue draining.',
  },
  {
    metric: 'Voice Audio Transcription (15s clip, P95)',
    target: '≤ 4.5 s',
    measurement: 'Audio upload to faster-whisper transcript complete',
    guardrail: 'Auto-downgrade Whisper model from small → base INT8 if queue depth > 40.',
  },
  {
    metric: 'P0 Triage Recall',
    target: '≥ 98.5 %',
    measurement: 'Labeled multilingual evaluation set (en/es/fr/hi)',
    guardrail: 'Conservative vulnerability tie-breaking; ambiguous P1s with medical flags promote to HITL.',
  },
  {
    metric: 'CVRPTW Re-Route Latency (100 stops)',
    target: '≤ 2.5 s',
    measurement: 'gRPC OptimizeRoutes wall time',
    guardrail: 'Strict 3s LNS cutoff returns best incumbent feasible solution with optimality gap tag.',
  },
  {
    metric: 'Routing Optimality Gap',
    target: '≤ 3.5 %',
    measurement: 'Live GLS cost vs 60s offline exact benchmark',
    guardrail: 'Log gap drift > 5% and warm-start matrix cache to stabilize route churn.',
  },
  {
    metric: 'Risk Policy Verdict Latency (P95)',
    target: '≤ 180 ms',
    measurement: 'gRPC EvaluateRisk including PostGIS polygon query',
    guardrail: 'Fail-closed: evaluator timeout forces HITL commander review, never silent release.',
  },
  {
    metric: 'Offline Mesh Recovery Sync Time',
    target: '≤ 30 s per 500 frames',
    measurement: 'Link restoration to 100% WAL backlog acknowledged',
    guardrail: 'Idempotent UUID + vector clock upsert guarantees zero duplicates during retries.',
  },
  {
    metric: 'HITL Safety Coverage (High/Critical)',
    target: '100 %',
    measurement: 'Fraction of flagged dispatches with signed human approval',
    guardrail: 'Enforced in PostgreSQL CHECK + Go Orchestrator policy gate before dispatch emit.',
  },
];

export interface FailureMode {
  scenario: string;
  impact: string;
  detection: string;
  mitigation: string;
  ownerService: string;
}

export const FAILURE_MODES: FailureMode[] = [
  {
    scenario: 'Total WAN / Cellular Blackout',
    impact: 'Field reports cannot reach central PostGIS cluster.',
    detection: 'Edge heartbeat missed > 15s; HTTP uplink 5xx/timeout streak.',
    mitigation: 'Rust DTN daemon buffers CBOR packets in SQLite WAL, relays over LoRa mesh hops, and flushes with vector clock merge on reconnect.',
    ownerService: 'Rust DTN Edge Relay',
  },
  {
    scenario: 'Sudden Bridge / Corridor Collapse',
    impact: 'In-flight ground convoys risk stranding or hazard exposure.',
    detection: 'Road closure feed or field beacon updates road_segments.blocked=true.',
    mitigation: 'Go Orchestrator triggers immediate Java OR-Tools re-solve, assigns high-ground detour or cargo drone, and pauses unapproved legs.',
    ownerService: 'Java OR-Tools + Go Orchestrator',
  },
  {
    scenario: 'Duplicate / Spoofed Distress Storm',
    impact: 'Hundreds of overlapping reports exhaust vehicle capacity on one site.',
    detection: 'Spike in PostGIS ST_DWithin(800m) cluster density or low-confidence texts.',
    mitigation: 'Triage agent collapses duplicates into single cluster_id and requires human verification before releasing > 1 vehicle per cluster.',
    ownerService: 'Python Triage Agent',
  },
  {
    scenario: 'Risk Service Crash or Stale Weather Feed',
    impact: 'Unchecked routes could enter flood or landslide polygons.',
    detection: 'gRPC deadline exceeded > 400ms or hazard expires_at older than 30 min.',
    mitigation: 'Fail-closed policy routes every dispatch into pending_hitl with explicit stale-feed warning banner.',
    ownerService: 'TypeScript Risk Guard',
  },
  {
    scenario: 'Depot Stock Exhaustion / Split-Brain Allocation',
    impact: 'Two convoys dispatched to pick up the same remaining medical kits.',
    detection: 'PostgreSQL CHECK (balance_after >= 0) violation or threshold < 15%.',
    mitigation: 'Transactional row-level lock on inventory_ledger plus Go Orchestrator P0 preemption and reserve rationing.',
    ownerService: 'PostGIS Ledger + Go Orchestrator',
  },
  {
    scenario: 'Whisper Edge CPU Saturation',
    impact: 'Radio voice backlog delays urgent P0 triage.',
    detection: 'Audio consumer lag > 40 items or P95 > 4.5s.',
    mitigation: 'Auto-switch from small INT8 to base INT8 model and prioritize shortest SOS clips (< 15s) first.',
    ownerService: 'Python Whisper Worker',
  },
];
