export interface MicroserviceSpec {
  id: string;
  name: string;
  agentRole: string;
  language: string;
  framework: string;
  runtime: string;
  protocol: string;
  storage: string;
  port: string;
  slo: string;
  whyChosen: string;
  responsibilities: string[];
  failureStrategy: string;
  scaling: string;
  layer: 'edge' | 'intake' | 'orchestration' | 'optimization' | 'safety' | 'ui';
}

export const MICROSERVICES: MicroserviceSpec[] = [
  {
    id: 'mesh-edge',
    name: 'DTN Edge Relay Daemon',
    agentRole: 'Offline Mesh & Sync Worker',
    language: 'Rust 1.82',
    framework: 'Axum + Tokio',
    runtime: 'Single static binary (ARM64 / x86)',
    protocol: 'LoRa / CBOR · HTTPS delta sync',
    storage: 'SQLite WAL + Vector Clocks',
    port: '8090 / serial',
    slo: '< 180B LoRa frame · < 30s reconnect flush',
    whyChosen:
      'Memory safety without a garbage collector allows 24 MB RSS deployment on Raspberry Pi / solar relay nodes surviving brownouts.',
    responsibilities: [
      'Ingests Meshtastic/LoRa frames and local Wi-Fi mesh distress packets',
      'Persists durable store-and-forward queue in SQLite with WAL fsync',
      'Maintains per-node vector clocks and CRDT LWW merge metadata',
      'Compresses payloads via Protobuf/CBOR with FNV-1a integrity checksums',
    ],
    failureStrategy:
      'Power-loss-safe SQLite WAL commits; exponential jittered backoff on uplink recovery; quarantine corrupt frames for operator review.',
    scaling: 'Horizontally deployed as autonomous per-sector edge relays (1 node per 8–12 km²).',
    layer: 'edge',
  },
  {
    id: 'triage-api',
    name: 'Intake & Triage Service',
    agentRole: 'Triage Agent + API Gateway',
    language: 'Python 3.12',
    framework: 'FastAPI + Pydantic v2',
    runtime: 'Uvicorn + faster-whisper (INT8 CTranslate2)',
    protocol: 'REST · SSE · gRPC client',
    storage: 'PostgreSQL 16 + PostGIS 3.4',
    port: '8000',
    slo: 'P95 < 1.8s text · < 4.5s 15s audio',
    whyChosen:
      'Best-in-class ML ecosystem for quantized local Whisper speech-to-text, multilingual NLP extraction, and strict Pydantic v2 contracts.',
    responsibilities: [
      'Transcribes radio/voice distress audio with automatic language detection',
      'Extracts incident type, coordinates, affected headcount, and vulnerability flags',
      'Deduplicates nearby reports via PostGIS ST_DWithin + token Jaccard clustering',
      'Computes explainable P0–P3 Priority Score with confidence intervals',
    ],
    failureStrategy:
      'Audio transcription falls back to tiny.en/base quantized model under CPU saturation; deterministic rule scorer backs up LLM entity extraction.',
    scaling: 'Stateless API replicas behind Envoy; dedicated GPU/INT8 Whisper worker pool consuming NATS JetStream.',
    layer: 'intake',
  },
  {
    id: 'orchestrator',
    name: 'Mission Control Orchestrator',
    agentRole: 'Orchestrator Agent (Supervisor)',
    language: 'Go 1.23',
    framework: 'Fiber v2 + Temporal SDK + NATS',
    runtime: 'Distroless container (~19 MB)',
    protocol: 'gRPC / Protobuf · NATS JetStream',
    storage: 'PostgreSQL + Event Outbox',
    port: '8080 / 50051',
    slo: 'P99 < 120ms handoff · Zero lost events',
    whyChosen:
      'Deterministic goroutine concurrency, low tail latency, and Temporal durable workflows guarantee crash-safe state transitions across long-running approvals.',
    responsibilities: [
      'Owns global incident state machine and multi-agent task handoffs',
      'Resolves competing depot stock requests via priority preemption',
      'Enforces human-in-the-loop (HITL) escalation timers and quorum rules',
      'Publishes immutable JSON command manifests, SitReps, and AuditLogs',
    ],
    failureStrategy:
      'Transactional outbox prevents dual-write drift; Temporal replays pending HITL approvals cleanly after node crashes.',
    scaling: '3-node active leader-elected cluster with partitioned NATS consumer groups.',
    layer: 'orchestration',
  },
  {
    id: 'routing-engine',
    name: 'Routing & Supply Engine',
    agentRole: 'Dynamic Routing & Supply Chain Agent',
    language: 'Java 21',
    framework: 'Spring Boot 3.4 + Google OR-Tools',
    runtime: 'JVM 21 ZGC (JNI native OR-Tools)',
    protocol: 'gRPC / Protobuf · Actuator metrics',
    storage: 'PostGIS road graph + Redis matrix cache',
    port: '8082 / 50052',
    slo: 'P95 < 2.2s solve · < 3.5% optimality gap',
    whyChosen:
      'Native JNI bindings to Google OR-Tools C++ solver deliver fast CVRPTW optimization with predictable ZGC pauses and strong enterprise observability.',
    responsibilities: [
      'Solves multi-depot CVRPTW with time windows, vehicle payload, and range limits',
      'Applies asymmetric drop penalties prioritizing P0/P1 over P2/P3 incidents',
      'Re-routes dynamically on road closures, stock depletion, or new P0 arrivals',
      'Generates turn-by-turn dispatch manifests, load lists, ETAs, and fallback paths',
    ],
    failureStrategy:
      'Bounded 3-second LNS solver time limit with guided fallback heuristic if optimal proof exceeds SLA; caches last valid matrix per corridor.',
    scaling: 'CPU-pinned solver workers autoscaled on solve queue depth; OSRM/Valhalla matrix shards.',
    layer: 'optimization',
  },
  {
    id: 'risk-guard',
    name: 'Risk & Safety Evaluator',
    agentRole: 'Risk & Safety Assessment Agent',
    language: 'TypeScript (Node 22)',
    framework: 'Fastify 5 + Open Policy Agent (Rego)',
    runtime: 'Alpine Node 22 + WASM Rego bundle',
    protocol: 'gRPC / HTTP2 · NATS subscriber',
    storage: 'PostGIS hazard polygons · Policy store',
    port: '8084',
    slo: 'P95 < 180ms policy verdict',
    whyChosen:
      'Sub-millisecond WASM Rego policy evaluation paired with strict TypeScript GeoJSON validation enables auditable, zero-ambiguity safety gates.',
    responsibilities: [
      'Intersects every candidate route against flood, landslide, and collapse polygons',
      'Scores operational exposure, fuel reserves, and depot exhaustion thresholds',
      'Enforces hard safety vetoes and mandatory HITL sign-off rules',
      'Emits concrete mitigation plans (staging hubs, drone switch, rationing)',
    ],
    failureStrategy:
      'Fail-closed policy design: if hazard feeds are stale or evaluator times out, dispatches escalate automatically to HITL review.',
    scaling: 'Horizontally stateless; hot-reloads signed Rego safety bundles without downtime.',
    layer: 'safety',
  },
  {
    id: 'hitl-ui',
    name: 'Mission Control Console',
    agentRole: 'HITL Approval Dashboard',
    language: 'TypeScript + React 19',
    framework: 'Vite + Tailwind CSS v4',
    runtime: 'Static PWA + Service Worker cache',
    protocol: 'SSE live stream · REST mutations',
    storage: 'IndexedDB offline snapshot cache',
    port: '3000 / 443',
    slo: 'TBT < 150ms · Offline-read resilient',
    whyChosen:
      'Installable PWA with IndexedDB caching allows incident commanders to inspect manifests and stage approvals even over flaky satellite links.',
    responsibilities: [
      'Displays live geospatial incident clusters, road closures, and depot stock',
      'Exposes transparent P0–P3 scoring breakdowns and confidence bands',
      'Captures signed operator approve/reject/override actions for HITL queues',
      'Shows DTN edge relay backlog and vector clock sync status per sector',
    ],
    failureStrategy:
      'Optimistic signed mutation queue persists locally in IndexedDB during transient WAN drops and replays with idempotency keys.',
    scaling: 'Served via CDN + local LAN mirror inside regional command posts.',
    layer: 'ui',
  },
];

export const DATA_INFRA_ITEMS = [
  {
    name: 'PostgreSQL 16 + PostGIS 3.4',
    role: 'Primary System of Record & Geospatial Store',
    details:
      'GIST-indexed incident points, depot polygons, pgRouting road segments, double-entry inventory ledger, and append-only AuditLogs. Migrations via Alembic (core schema) and Flyway (routing tables).',
  },
  {
    name: 'NATS JetStream',
    role: 'Durable Event Bus & Command Backbone',
    details:
      'Subject hierarchy (relief.intake.*, relief.triage.*, relief.route.*, relief.risk.*, relief.hitl.*) with at-least-once delivery, dead-letter streams, and replayable audit retention.',
  },
  {
    name: 'Protobuf v3 / gRPC',
    role: 'Typed Polyglot Inter-Service Contracts',
    details:
      'Single source of truth generating Python, Go, Java, Rust, and TypeScript stubs with strict enum stability and backward-compatible field evolution.',
  },
  {
    name: 'OpenTelemetry + Prometheus',
    role: 'Distributed Tracing & SLO Telemetry',
    details:
      'W3C traceparent propagated from LoRa edge ingest through Whisper, Go Orchestrator, Java OR-Tools, and Risk evaluator into Grafana/Loki dashboards.',
  },
];

export const MERMAID_ARCHITECTURE = `flowchart LR
  subgraph Field["Field & Degraded Edge"]
    VR["Voice / Radio"]
    SMS["SMS / Citizen App"]
    LORA["LoRa / Meshtastic"]
    SAT["Satellite / Weather"]
  end

  subgraph Edge["Rust (Axum + Tokio)"]
    DTN["DTN Edge Relay\\nSQLite WAL + CRDT"]
  end

  subgraph Intake["Python 3.12 (FastAPI + Pydantic v2)"]
    WH["faster-whisper STT"]
    TR["Triage Agent\\nP0-P3 + Clustering"]
  end

  BUS[("NATS JetStream\\nEvent Bus")]
  PG[("PostgreSQL 16\\n+ PostGIS 3.4")]

  subgraph Core["Multi-Agent Core"]
    ORCH["Go 1.23 (Fiber + Temporal)\\nOrchestrator Agent"]
    ROUTE["Java 21 (Spring Boot)\\nOR-Tools CVRPTW Engine"]
    RISK["TypeScript (Fastify + OPA)\\nRisk & Safety Agent"]
  end

  UI["React 19 PWA\\nHITL Command Console"]

  VR --> WH
  SMS --> TR
  SAT --> RISK
  LORA --> DTN
  DTN -->|"Delta sync + Vector Clock"| TR
  WH --> TR
  TR --> BUS
  TR <--> PG
  BUS <--> ORCH
  ORCH <-->|"gRPC Protobuf"| ROUTE
  ORCH <-->|"gRPC Protobuf"| RISK
  ROUTE <--> PG
  RISK <--> PG
  ORCH -->|"SSE / WebSocket"| UI
  UI -->|"Signed HITL Approvals"| ORCH`;
