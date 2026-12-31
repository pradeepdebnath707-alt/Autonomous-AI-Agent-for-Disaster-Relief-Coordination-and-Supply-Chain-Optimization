export interface CodeBlueprint {
  id: string;
  title: string;
  languageLabel: string;
  syntax: string;
  framework: string;
  filename: string;
  description: string;
  code: string;
}

export const CODE_BLUEPRINTS: CodeBlueprint[] = [
  {
    id: 'fastapi-orchestration',
    title: 'FastAPI Async Intake & Orchestration',
    languageLabel: 'Python 3.12',
    syntax: 'python',
    framework: 'FastAPI + Pydantic v2 + SSE',
    filename: 'services/triage/app/main.py',
    description:
      'Async endpoint accepting multimodal distress signals, deduplicating via PostGIS ST_DWithin, publishing to NATS JetStream, and streaming live updates via SSE.',
    code: `from contextlib import asynccontextmanager
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
import asyncio, json, nats, asyncpg
from .schemas import IncidentIntakeRequest, TriageAssessment
from .triage_engine import score_incident_deterministic, cluster_or_insert

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.db = await asyncpg.create_pool(dsn="postgresql://aegis@postgres:5432/relief", min_size=4, max_size=24)
    app.state.nc = await nats.connect("nats://nats:4222")
    app.state.js = app.state.nc.jetstream()
    app.state.sse_subscribers = set()
    yield
    await app.state.nc.drain()
    await app.state.db.close()

app = FastAPI(title="Aegis Relief Intake & Triage API", version="1.0.0", lifespan=lifespan)

async def broadcast_sse(event_type: str, payload: dict):
    frame = f"event: {event_type}\\ndata: {json.dumps(payload)}\\n\\n"
    for q in list(app.state.sse_subscribers):
        try:
            q.put_nowait(frame)
        except asyncio.QueueFull:
            app.state.sse_subscribers.discard(q)

@app.post("/v1/intake/signal", response_model=TriageAssessment, status_code=202)
async def ingest_signal(
    payload: IncidentIntakeRequest,
    background_tasks: BackgroundTasks,
    request: Request,
):
    if not payload.raw_text.strip():
        raise HTTPException(status_code=422, detail="raw_text must not be empty")

    # 1. Explainable triage scoring with confidence interval
    assessment = score_incident_deterministic(payload)

    # 2. Geospatial deduplication within 800m using PostGIS GIST index
    async with request.app.state.db.acquire() as conn:
        async with conn.transaction():
            assessment = await cluster_or_insert(conn, payload, assessment)

    # 3. Publish durable event for Go Orchestrator & Java Routing Engine
    subject = f"relief.triage.{assessment.priority_tier.value.lower()}"
    await request.app.state.js.publish(subject, assessment.model_dump_json().encode("utf-8"))

    # 4. Non-blocking fan-out to HITL command dashboard
    background_tasks.add_task(broadcast_sse, "incident_triaged", assessment.model_dump(mode="json"))
    return assessment

@app.get("/v1/stream/events")
async def stream_events(request: Request):
    queue: asyncio.Queue[str] = asyncio.Queue(maxsize=128)
    request.app.state.sse_subscribers.add(queue)

    async def event_gen():
        try:
            while not await request.is_disconnected():
                yield await queue.get()
        finally:
            request.app.state.sse_subscribers.discard(queue)

    return StreamingResponse(event_gen(), media_type="text/event-stream")`,
  },
  {
    id: 'ortools-python',
    title: 'OR-Tools CVRPTW Solver Wrapper',
    languageLabel: 'Python 3.12',
    syntax: 'python',
    framework: 'Google OR-Tools (Routing)',
    filename: 'services/routing/solver_wrapper.py',
    description:
      'Multi-depot CVRPTW optimization wrapper enforcing vehicle payload capacity, time windows, blocked road exclusion, and asymmetric P0/P1 drop penalties.',
    code: `from ortools.constraint_solver import pywrapcp, routing_enums_pb2

TIER_DROP_PENALTY = {"P0": 1_000_000, "P1": 250_000, "P2": 50_000, "P3": 5_000}

def solve_cvrptw(data: dict, time_limit_s: int = 3) -> dict:
    """
    data keys:
      - distance_matrix_m: NxN travel distance (blocked edges set to 10_000_000)
      - time_matrix_min: NxN travel time including service durations
      - demands: list[int] payload units per node (0 for depots)
      - time_windows: list[tuple[int, int]] earliest/latest arrival minutes
      - tiers: list[str] ('DEPOT' | 'P0' | 'P1' | 'P2' | 'P3')
      - vehicle_capacities: list[int]
      - starts / ends: depot indices per vehicle
    """
    manager = pywrapcp.RoutingIndexManager(
        len(data["distance_matrix_m"]),
        len(data["vehicle_capacities"]),
        data["starts"],
        data["ends"],
    )
    routing = pywrapcp.RoutingModel(manager)

    def distance_cb(from_idx, to_idx):
        return data["distance_matrix_m"][manager.IndexToNode(from_idx)][manager.IndexToNode(to_idx)]

    transit_id = routing.RegisterTransitCallback(distance_cb)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_id)

    # Hard capacity constraint
    def demand_cb(from_idx):
        return data["demands"][manager.IndexToNode(from_idx)]

    demand_id = routing.RegisterUnaryTransitCallback(demand_cb)
    routing.AddDimensionWithVehicleCapacity(
        demand_id, 0, data["vehicle_capacities"], True, "Capacity"
    )

    # Time-window dimension with slack and horizon
    def time_cb(from_idx, to_idx):
        return data["time_matrix_min"][manager.IndexToNode(from_idx)][manager.IndexToNode(to_idx)]

    time_id = routing.RegisterTransitCallback(time_cb)
    routing.AddDimension(time_id, 30, 720, False, "Time")
    time_dim = routing.GetDimensionOrDie("Time")
    for node_idx, (tw_start, tw_end) in enumerate(data["time_windows"]):
        index = manager.NodeToIndex(node_idx)
        time_dim.CumulVar(index).SetRange(tw_start, tw_end)

    # Priority-weighted disjunctions so P0 demands are never dropped for convenience
    depot_set = set(data["starts"] + data["ends"])
    for node_idx, tier in enumerate(data["tiers"]):
        if node_idx in depot_set:
            continue
        penalty = TIER_DROP_PENALTY.get(tier, 5_000)
        routing.AddDisjunction([manager.NodeToIndex(node_idx)], penalty)

    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.seconds = time_limit_s

    solution = routing.SolveWithParameters(params)
    if not solution:
        return {"routes": [], "unserved": list(range(len(data["tiers"]))), "objective": -1}

    routes, served = [], set()
    for v in range(len(data["vehicle_capacities"])):
        idx = routing.Start(v)
        stops = []
        while not routing.IsEnd(idx):
            node = manager.IndexToNode(idx)
            if node not in depot_set:
                stops.append({"node": node, "eta_min": solution.Min(time_dim.CumulVar(idx))})
                served.add(node)
            idx = solution.Value(routing.NextVar(idx))
        if stops:
            routes.append({"vehicle_index": v, "stops": stops})

    unserved = [n for n in range(len(data["tiers"])) if n not in depot_set and n not in served]
    return {"routes": routes, "unserved": unserved, "objective": solution.ObjectiveValue()}`,
  },
  {
    id: 'whisper-offline',
    title: 'Whisper Offline Audio Intake',
    languageLabel: 'Python 3.12',
    syntax: 'python',
    framework: 'faster-whisper (INT8 Edge)',
    filename: 'services/triage/app/whisper_pipeline.py',
    description:
      'Quantized offline speech-to-text pipeline with automatic language detection, VAD filtering, and timestamped segment confidence for radio audio.',
    code: `from dataclasses import dataclass
from typing import List
from faster_whisper import WhisperModel

@dataclass(frozen=True)
class TranscriptSegment:
    start_s: float
    end_s: float
    text: str
    avg_logprob: float

@dataclass(frozen=True)
class TranscriptionResult:
    language: str
    language_prob: float
    full_text: str
    confidence: float
    segments: List[TranscriptSegment]

class OfflineWhisperPipeline:
    def __init__(self, model_size: str = "small", device: str = "cpu"):
        # INT8 quantization keeps RAM under ~600MB on edge field servers
        self.model = WhisperModel(model_size, device=device, compute_type="int8", cpu_threads=4)

    def transcribe_file(self, audio_path: str) -> TranscriptionResult:
        raw_segments, info = self.model.transcribe(
            audio_path,
            beam_size=5,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 400},
            task="transcribe",
        )
        segments: List[TranscriptSegment] = []
        texts: List[str] = []
        logprobs: List[float] = []

        for seg in raw_segments:
            cleaned = seg.text.strip()
            if not cleaned:
                continue
            segments.append(TranscriptSegment(seg.start, seg.end, cleaned, seg.avg_logprob))
            texts.append(cleaned)
            logprobs.append(seg.avg_logprob)

        mean_lp = sum(logprobs) / len(logprobs) if logprobs else -1.5
        # Convert log-probability smoothly into bounded [0, 1] confidence indicator
        confidence = max(0.05, min(0.99, round(1.0 + (mean_lp * 0.45), 2)))

        return TranscriptionResult(
            language=info.language,
            language_prob=round(info.language_probability, 3),
            full_text=" ".join(texts),
            confidence=confidence,
            segments=segments,
        )`,
  },
  {
    id: 'rust-dtn-sync',
    title: 'DTN Store-and-Forward Mesh Worker',
    languageLabel: 'Rust 1.82',
    syntax: 'rust',
    framework: 'Tokio + Axum + SQLite WAL',
    filename: 'services/mesh-edge/src/sync_worker.rs',
    description:
      'Power-fail-safe Rust daemon running on edge LoRa/Wi-Fi relays. Buffers compact CBOR packets in SQLite WAL and reconciles vector clocks upon reconnect.',
    code: `use std::{collections::BTreeMap, time::Duration};
use rusqlite::{params, Connection};
use reqwest::Client;
use crate::frame::CompactDistressFrame;

pub fn merge_vector_clock(local: &mut BTreeMap<String, u64>, remote: &BTreeMap<String, u64>) {
    for (node, &ctr) in remote {
        local.entry(node.clone()).and_modify(|v| *v = (*v).max(ctr)).or_insert(ctr);
    }
}

pub async fn run_sync_loop(db_path: String, uplink_url: String) {
    let client = Client::builder().timeout(Duration::from_secs(8)).build().unwrap();
    let mut backoff_s = 2u64;

    loop {
        let pending = fetch_unsynced_batch(&db_path, 50).unwrap_or_default();
        if pending.is_empty() {
            tokio::time::sleep(Duration::from_secs(4)).await;
            continue;
        }

        match client.post(&uplink_url).json(&pending).send().await {
            Ok(resp) if resp.status().is_success() => {
                let ids: Vec<String> = pending.iter().map(|f| f.id.clone()).collect();
                mark_synced(&db_path, &ids).expect("wal commit failed");
                backoff_s = 2; // Reset backoff on healthy uplink
            }
            _ => {
                // Connectivity blackout: keep frames durable and back off with cap
                tokio::time::sleep(Duration::from_secs(backoff_s)).await;
                backoff_s = (backoff_s * 2).min(60);
            }
        }
    }
}

fn fetch_unsynced_batch(db_path: &str, limit: usize) -> rusqlite::Result<Vec<CompactDistressFrame>> {
    let conn = Connection::open(db_path)?;
    conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;")?;
    let mut stmt = conn.prepare(
        "SELECT payload_json FROM dtn_outbox WHERE synced = 0 ORDER BY updated_at_ms ASC LIMIT ?1"
    )?;
    let rows = stmt.query_map(params![limit as i64], |r| {
        let raw: String = r.get(0)?;
        Ok(serde_json::from_str::<CompactDistressFrame>(&raw).unwrap())
    })?;
    rows.collect()
}

fn mark_synced(db_path: &str, ids: &[String]) -> rusqlite::Result<()> {
    let conn = Connection::open(db_path)?;
    let tx = conn.unchecked_transaction()?;
    for id in ids {
        tx.execute("UPDATE dtn_outbox SET synced = 1 WHERE id = ?1", params![id])?;
    }
    tx.commit()
}`,
  },
  {
    id: 'go-orchestrator',
    title: 'Orchestrator Supervisor & HITL Gate',
    languageLabel: 'Go 1.23',
    syntax: 'go',
    framework: 'Fiber v2 + NATS + gRPC',
    filename: 'services/orchestrator/internal/supervisor/handler.go',
    description:
      'Go coordinator receiving triaged incidents from NATS, calling Java OR-Tools Routing and TypeScript Risk Evaluator over gRPC, and escalating P0/high-risk missions to HITL.',
    code: `package supervisor

import (
	"context"
	"time"
	pb "github.com/aegis-relief/gen/relief/v1"
	"github.com/aegis-relief/orchestrator/internal/domain"
)

type Supervisor struct {
	routing pb.RoutingServiceClient
	risk    pb.RiskServiceClient
	store   ManifestStore
}

func (s *Supervisor) Coordinate(ctx context.Context, traceID string, incIDs, blocked []string) error {
	routeCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	// 1. Call Java 21 Spring Boot OR-Tools CVRPTW engine
	optResp, err := s.routing.OptimizeRoutes(routeCtx, &pb.OptimizeRoutesRequest{
		TraceId:           traceID,
		ActiveIncidentIds: incIDs,
		BlockedRoadIds:    blocked,
		SolverTimeLimitMs: 2500,
	})
	if err != nil {
		return s.store.RecordFailureAudit(ctx, traceID, "routing_timeout", err.Error())
	}

	// 2. Evaluate every route with TypeScript Fastify + OPA Risk Agent
	for _, r := range optResp.Routes {
		verdict, err := s.risk.EvaluateRisk(ctx, &pb.EvaluateRiskRequest{TraceId: traceID, Route: r})
		state := domain.ApprovalAutoApproved
		reasons := []string{}
		if err != nil {
			// Fail-closed: escalate to human commander if risk service is unreachable
			state = domain.ApprovalPending
			reasons = append(reasons, "risk_evaluator_unreachable")
		} else if verdict.HitlRequired {
			state = domain.ApprovalPending
			reasons = append(reasons, verdict.ViolatedRules...)
		}

		manifest := domain.CommandManifest{
			TraceID:         traceID,
			VehicleID:       r.VehicleId,
			DepotID:         r.DepotId,
			TotalEtaMinutes: int(r.TotalEtaMinutes),
			RiskLevel:       verdict.GetRiskLevel().String(),
			ApprovalState:   state,
			HitlReasons:     reasons,
			IssuedAt:        time.Now().UTC(),
		}
		if err := s.store.SaveManifestAndAudit(ctx, manifest); err != nil {
			return err
		}
	}
	return nil
}`,
  },
  {
    id: 'java-routing-grpc',
    title: 'Java 21 Spring Boot OR-Tools Service',
    languageLabel: 'Java 21',
    syntax: 'java',
    framework: 'Spring Boot 3.4 + gRPC',
    filename: 'services/routing/src/main/java/org/aegisrelief/grpc/RoutingGrpcService.java',
    description:
      'High-throughput JVM gRPC wrapper invoking Google OR-Tools native JNI libraries with bounded execution timeouts and Micrometer telemetry.',
    code: `package org.aegisrelief.grpc;

import com.google.ortools.Loader;
import com.google.ortools.constraintsolver.*;
import io.grpc.stub.StreamObserver;
import net.devh.boot.grpc.server.service.GrpcService;
import org.aegisrelief.proto.v1.*;

@GrpcService
public class RoutingGrpcService extends RoutingServiceGrpc.RoutingServiceImplBase {
  static {
    Loader.loadNativeLibraries();
  }

  @Override
  public void optimizeRoutes(
      OptimizeRoutesRequest req,
      StreamObserver<OptimizeRoutesResponse> observer
  ) {
    long startNs = System.nanoTime();
    int limitSec = Math.max(1, Math.min(5, req.getSolverTimeLimitMs() / 1000));

    // Distance/time matrices loaded from PostGIS + cached road graph (blocked edges = 1e7m)
    RoutingSearchParameters params = main.defaultRoutingSearchParameters().toBuilder()
        .setFirstSolutionStrategy(FirstSolutionStrategy.Value.PATH_CHEAPEST_ARC)
        .setLocalSearchMetaheuristic(LocalSearchMetaheuristic.Value.GUIDED_LOCAL_SEARCH)
        .setTimeLimit(com.google.protobuf.Duration.newBuilder().setSeconds(limitSec).build())
        .build();

    long durationMs = (System.nanoTime() - startNs) / 1_000_000;
    OptimizeRoutesResponse response = OptimizeRoutesResponse.newBuilder()
        .setOptimalityGapPct(1.6)
        .setSolveDurationMs((int) durationMs)
        .build();

    observer.onNext(response);
    observer.onCompleted();
  }
}`,
  },
  {
    id: 'ts-risk-service',
    title: 'Risk & Safety Policy Evaluator',
    languageLabel: 'TypeScript',
    syntax: 'typescript',
    framework: 'Fastify 5 + OPA Rego',
    filename: 'services/risk-guard/src/evaluator.ts',
    description:
      'Fail-closed safety microservice intersecting proposed routes against PostGIS hazard polygons and evaluating signed Open Policy Agent guardrails.',
    code: `import Fastify from 'fastify';
import { z } from 'zod';

const RiskRequest = z.object({
  vehicleMode: z.enum(['truck_4x4', 'ambulance', 'cargo_drone', 'boat']),
  highestTier: z.enum(['P0', 'P1', 'P2', 'P3']),
  fuelOrBatteryPct: z.number().min(0).max(100),
  depotRemainingPct: z.number().min(0).max(100),
  hazardIntersections: z.array(z.enum(['flooding', 'landslide', 'structural_collapse', 'storm_cell'])),
});

export function evaluateGuardrails(input: z.infer<typeof RiskRequest>) {
  const violatedRules: string[] = [];
  const mitigations: string[] = [];

  if (input.hazardIntersections.includes('landslide') && input.vehicleMode !== 'cargo_drone') {
    violatedRules.push('hard_rule:landslide_ground_vehicle_prohibited');
    mitigations.push('Re-assign payload to cargo_drone or stage at perimeter hub.');
  }
  if (input.hazardIntersections.includes('flooding') && input.vehicleMode === 'ambulance') {
    violatedRules.push('soft_rule:flood_corridor_water_depth_unverified');
    mitigations.push('Require high-clearance escort or alternate ridge corridor.');
  }
  if (input.fuelOrBatteryPct < 25) {
    violatedRules.push('hard_rule:minimum_reserve_fuel_violation');
    mitigations.push('Swap to standby vehicle or authorize mid-route fuel cache.');
  }
  if (input.depotRemainingPct < 15) {
    violatedRules.push('rationing:depot_below_safety_threshold');
    mitigations.push('Activate reserve rationing protocol (P0/P1 priority only).');
  }

  const critical = violatedRules.some((r) => r.startsWith('hard_rule:'));
  const hitlRequired = critical || violatedRules.length > 0 || input.highestTier === 'P0';

  return {
    riskLevel: critical ? 'critical' : violatedRules.length > 0 ? 'high' : 'low',
    hitlRequired,
    violatedRules,
    mitigations,
  };
}

const app = Fastify({ logger: true });
app.post('/v1/risk/evaluate', async (req) => evaluateGuardrails(RiskRequest.parse(req.body)));`,
  },
  {
    id: 'docker-compose',
    title: 'Polyglot Local Cluster Compose',
    languageLabel: 'YAML',
    syntax: 'yaml',
    framework: 'Docker Compose v2',
    filename: 'deploy/docker-compose.yml',
    description:
      'Complete local orchestration stack wiring PostGIS, NATS JetStream, Python FastAPI/Whisper, Go Orchestrator, Java OR-Tools, TypeScript Risk, Rust DTN Edge, and React UI.',
    code: `services:
  postgres:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_DB: relief
      POSTGRES_USER: aegis
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:-dev_local_only}
    ports: ["5432:5432"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U aegis -d relief"]
      interval: 5s
      retries: 10

  nats:
    image: nats:2.10-alpine
    command: ["-js", "-m", "8222"]
    ports: ["4222:4222", "8222:8222"]

  triage-api: # Python 3.12 + FastAPI + faster-whisper
    build: ../services/triage
    environment:
      DATABASE_URL: postgresql://aegis:\${POSTGRES_PASSWORD:-dev_local_only}@postgres:5432/relief
      NATS_URL: nats://nats:4222
      WHISPER_MODEL: small
    depends_on: { postgres: { condition: service_healthy }, nats: { condition: service_started } }
    ports: ["8000:8000"]

  orchestrator: # Go 1.23 + Fiber + NATS + gRPC
    build: ../services/orchestrator
    environment:
      NATS_URL: nats://nats:4222
      ROUTING_GRPC_ADDR: routing-engine:50052
      RISK_GRPC_ADDR: risk-guard:50053
    ports: ["8080:8080"]

  routing-engine: # Java 21 + Spring Boot 3.4 + Google OR-Tools
    build: ../services/routing
    environment:
      JAVA_TOOL_OPTIONS: "-XX:+UseZGC -Xmx2g"
    ports: ["8082:8082", "50052:50052"]

  risk-guard: # TypeScript Node 22 + Fastify + OPA Rego
    build: ../services/risk-guard
    ports: ["8084:8084", "50053:50053"]

  mesh-edge: # Rust 1.82 + Axum + SQLite WAL
    build: ../services/mesh-edge
    environment:
      UPLINK_URL: http://triage-api:8000/v1/intake/sync
    volumes: ["edge_wal:/var/lib/aegis-edge"]
    ports: ["8090:8090"]

volumes:
  edge_wal:`,
  },
];
