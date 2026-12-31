import { useMemo, useState } from 'react';
import {
  Activity,
  CalendarRange,
  Code2,
  Database,
  Download,
  FileJson2,
  Menu,
  Network,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { CodeBlueprintsView } from './components/CodeBlueprintsView';
import { ContractsView } from './components/ContractsView';
import { GuardrailsView } from './components/GuardrailsView';
import { OperationsView } from './components/OperationsView';
import { RoadmapView } from './components/RoadmapView';
import { SchemasView } from './components/SchemasView';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_DEPOTS,
  INITIAL_HAZARDS,
  INITIAL_INCIDENTS,
  INITIAL_ROADS,
  INITIAL_VEHICLES,
} from './data/seed';
import { buildBlueprintMarkdown, downloadTextFile } from './lib/blueprintExport';
import {
  estimateCompactLoraBytes,
  fnv1aChecksum,
  incrementClock,
  resolveCrdtConflict,
} from './lib/dtn';
import { solveCvrptw } from './lib/routing';
import { findDuplicateCluster, scoreIncident } from './lib/triage';
import type {
  AppSection,
  AuditEntry,
  DtnQueueItem,
  HazardZone,
  Incident,
  IntakeChannel,
  RoadSegment,
  VulnerabilityFlag,
} from './types';

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: typeof Activity }> = [
  { id: 'operations', label: 'Operations', icon: Activity },
  { id: 'architecture', label: 'Architecture', icon: Network },
  { id: 'schemas', label: 'Schemas & DDL', icon: Database },
  { id: 'contracts', label: 'Agent Contracts', icon: FileJson2 },
  { id: 'code', label: 'Service Code', icon: Code2 },
  { id: 'roadmap', label: '12-Week Roadmap', icon: CalendarRange },
  { id: 'guardrails', label: 'Guardrails & SLOs', icon: ShieldCheck },
];

function nowTimeStr(): string {
  return new Date().toISOString().slice(11, 19);
}

export default function App() {
  const [section, setSection] = useState<AppSection>('operations');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [roads, setRoads] = useState<RoadSegment[]>(INITIAL_ROADS);
  const [hazards, setHazards] = useState<HazardZone[]>(INITIAL_HAZARDS);
  const [dtnQueue, setDtnQueue] = useState<DtnQueueItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>(INITIAL_AUDIT_LOGS);
  const [offlineMode, setOfflineMode] = useState(false);
  const [incidentSeq, setIncidentSeq] = useState(1046);

  const routing = useMemo(
    () =>
      solveCvrptw({
        incidents,
        depots: INITIAL_DEPOTS,
        vehicles: INITIAL_VEHICLES,
        hazards,
        roads,
      }),
    [incidents, hazards, roads]
  );

  const pushAudit = (
    actor: AuditEntry['actor'],
    action: string,
    detail: string,
    severity: AuditEntry['severity'] = 'info'
  ) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestamp: nowTimeStr(),
        actor,
        action,
        detail,
        severity,
      },
      ...prev.slice(0, 39),
    ]);
  };

  const handleToggleRoad = (roadId: string) => {
    setRoads((prev) =>
      prev.map((r) => {
        if (r.id !== roadId) return r;
        const nextBlocked = !r.blocked;
        pushAudit(
          'Routing',
          nextBlocked ? 'Corridor blocked' : 'Corridor reopened',
          `${r.name} marked ${nextBlocked ? 'impassable' : 'open'}; Java OR-Tools engine re-solved active fleet routes.`,
          nextBlocked ? 'warning' : 'info'
        );
        return { ...r, blocked: nextBlocked };
      })
    );
  };

  const handleToggleHazard = (hazardId: string) => {
    setHazards((prev) =>
      prev.map((h) => {
        if (h.id !== hazardId) return h;
        const nextActive = !h.active;
        pushAudit(
          'Risk',
          nextActive ? 'Hazard activated' : 'Hazard cleared',
          `${h.name} (${h.type}) set to ${nextActive ? 'active' : 'cleared'}; route risk verdicts updated.`,
          nextActive ? 'warning' : 'info'
        );
        return { ...h, active: nextActive };
      })
    );
  };

  const handleSubmitIntake = (payload: {
    rawText: string;
    landmark: string;
    language: string;
    sourceChannel: IntakeChannel;
    vulnerabilities: VulnerabilityFlag[];
  }) => {
    const id = `INC-${incidentSeq}`;
    setIncidentSeq((n) => n + 1);

    // Place deterministic tactical position based on sequence index so markers don't pile up
    const x = 22 + ((incidentSeq * 19) % 58);
    const y = 26 + ((incidentSeq * 23) % 50);
    const lat = Number((14.66 - y * 0.0009).toFixed(4));
    const lon = Number((121.0 + x * 0.0012).toFixed(4));

    const triage = scoreIncident({
      rawText: payload.rawText,
      language: payload.language,
      sourceChannel: payload.sourceChannel,
      vulnerabilities: payload.vulnerabilities,
      landmark: payload.landmark,
      lat,
      lon,
    });

    const dup = findDuplicateCluster({ rawText: payload.rawText, lat, lon }, incidents);
    const originNodeId = offlineMode ? 'lora-edge-04' : 'core-api';
    const nextClock = incrementClock({ [originNodeId]: 1 }, originNodeId);

    const newIncident: Incident = {
      id,
      clusterId: dup ? dup.clusterId : `CLU-${incidentSeq - 1040}`,
      duplicateOfId: dup?.id,
      sourceChannel: payload.sourceChannel,
      language: payload.language,
      rawText: payload.rawText,
      landmark: payload.landmark,
      location: { x, y, lat, lon },
      incidentType: triage.incidentType,
      affectedCount: triage.affectedCount,
      vulnerabilities: triage.vulnerabilities,
      requestedSupplies: triage.requestedSupplies,
      hoursUntilCritical: triage.hoursUntilCritical,
      priorityScore: triage.priorityScore,
      priorityTier: triage.priorityTier,
      confidenceLow: triage.confidenceLow,
      confidenceHigh: triage.confidenceHigh,
      scoreBreakdown: triage.scoreBreakdown,
      status: offlineMode ? 'queued_offline' : triage.hitlRequired ? 'pending_hitl' : 'triaged',
      riskLevel: triage.priorityTier === 'P0' ? 'high' : 'moderate',
      riskReasons: triage.hitlRequired ? ['P0/vulnerability HITL verification gate'] : [],
      hitlRequired: triage.hitlRequired,
      reportedAt: `${nowTimeStr().slice(0, 5)} UTC`,
      updatedAtMs: Date.now(),
      originNodeId,
      vectorClock: nextClock,
    };

    setIncidents((prev) => [newIncident, ...prev]);

    if (offlineMode) {
      const compactBytes = estimateCompactLoraBytes({
        id,
        lat,
        lon,
        tier: triage.priorityTier,
        affected: triage.affectedCount,
        text: payload.rawText,
      });
      setDtnQueue((prev) => [
        {
          id: `DTN-${id}`,
          incidentId: id,
          originNodeId,
          vectorClock: nextClock,
          updatedAtMs: newIncident.updatedAtMs,
          compactBytes,
          checksum: fnv1aChecksum(payload.rawText),
          status: 'buffered',
          summary: `${triage.priorityTier} · ${payload.landmark}`,
        },
        ...prev,
      ]);
      pushAudit(
        'MeshSync',
        'Buffered in DTN WAL',
        `${id} (${compactBytes}B CBOR, checksum ${fnv1aChecksum(payload.rawText)}) queued offline on ${originNodeId}.`,
        'warning'
      );
    } else {
      pushAudit(
        'Triage',
        `${id} scored ${triage.priorityTier} (${triage.priorityScore})`,
        dup
          ? `Clustered as duplicate of ${dup.id} (${dup.clusterId}).`
          : `Interval [${triage.confidenceLow}–${triage.confidenceHigh}], ${triage.hitlRequired ? 'escalated to HITL queue' : 'auto-routed'}.`,
        triage.priorityTier === 'P0' ? 'critical' : 'info'
      );
    }
  };

  const handleToggleOffline = () => {
    setOfflineMode((prev) => {
      const next = !prev;
      pushAudit(
        'MeshSync',
        next ? 'Uplink blackout simulated' : 'Uplink restored',
        next
          ? 'New field reports will commit locally to SQLite WAL / DTN store-and-forward queue.'
          : 'Central PostgreSQL/PostGIS link available for delta reconciliation.',
        next ? 'warning' : 'info'
      );
      return next;
    });
  };

  const handleSyncOffline = () => {
    const buffered = dtnQueue.filter((item) => item.status === 'buffered');
    if (buffered.length === 0) return;

    const mergedCount = buffered.length;
    setIncidents((prev) =>
      prev.map((inc) => {
        const queued = buffered.find((b) => b.incidentId === inc.id);
        if (!queued) return inc;
        const { winner } = resolveCrdtConflict(
          {
            id: inc.id,
            updatedAtMs: inc.updatedAtMs - 1000,
            originNodeId: 'core-api',
            vectorClock: { 'core-api': 1 },
            payload: inc,
          },
          {
            id: inc.id,
            updatedAtMs: queued.updatedAtMs,
            originNodeId: queued.originNodeId,
            vectorClock: queued.vectorClock,
            payload: inc,
          }
        );
        return {
          ...winner.payload,
          status: inc.hitlRequired ? 'pending_hitl' : 'triaged',
        };
      })
    );
    setDtnQueue((prev) => prev.map((item) => ({ ...item, status: 'synced' })));
    setOfflineMode(false);
    pushAudit(
      'MeshSync',
      `Synced ${mergedCount} buffered frame${mergedCount === 1 ? '' : 's'}`,
      'Vector clocks reconciled via CRDT LWW merge into central incident state.',
      'info'
    );
  };

  const handleApproveHitl = (incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: 'dispatched',
              vectorClock: incrementClock(inc.vectorClock, 'core-api'),
              updatedAtMs: Date.now(),
            }
          : inc
      )
    );
    pushAudit(
      'Operator',
      `HITL approved ${incidentId}`,
      'Commander signed off high-priority manifest; dispatch released to vehicle terminal.',
      'info'
    );
  };

  const handleResolveIncident = (incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) => (inc.id === incidentId ? { ...inc, status: 'resolved' } : inc))
    );
    pushAudit('Orchestrator', `${incidentId} marked resolved`, 'Delivery confirmed and closed in audit log.', 'info');
  };

  const handleExportBlueprint = () => {
    downloadTextFile('aegis-relief-architecture-blueprint.md', buildBlueprintMarkdown());
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === section) ?? NAV_ITEMS[0];

  const handleSelectSection = (next: AppSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-14 flex items-center px-5 border-b border-slate-200">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Aegis Relief
          </span>
        </div>
        <nav aria-label="Primary sections" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === section;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap text-left ${
                  active
                    ? 'bg-[#F0F6FB] text-[#0F4C81] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
          Polyglot multi-agent reference architecture: Go · Python · Java · Rust · TypeScript
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-900/40"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col h-full">
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200">
              <span className="font-display text-base font-bold text-slate-900">Aegis Relief</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close menu"
                className="p-1.5 text-slate-600 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile sections" className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === section;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-md whitespace-nowrap text-left ${
                      active
                        ? 'bg-[#F0F6FB] text-[#0F4C81] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between gap-4 px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="hidden sm:inline text-slate-500">Aegis Relief</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{currentNav.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportBlueprint}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Blueprint</span>
          </button>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {section === 'operations' && (
            <OperationsView
              depots={INITIAL_DEPOTS}
              incidents={incidents}
              hazards={hazards}
              roads={roads}
              routing={routing}
              dtnQueue={dtnQueue}
              auditLogs={auditLogs}
              offlineMode={offlineMode}
              onToggleOffline={handleToggleOffline}
              onSyncOffline={handleSyncOffline}
              onToggleRoad={handleToggleRoad}
              onToggleHazard={handleToggleHazard}
              onSubmitIntake={handleSubmitIntake}
              onApproveHitl={handleApproveHitl}
              onResolveIncident={handleResolveIncident}
            />
          )}
          {section === 'architecture' && <ArchitectureView />}
          {section === 'schemas' && <SchemasView />}
          {section === 'contracts' && <ContractsView />}
          {section === 'code' && <CodeBlueprintsView />}
          {section === 'roadmap' && <RoadmapView />}
          {section === 'guardrails' && <GuardrailsView />}
        </main>
      </div>
    </div>
  );
}
