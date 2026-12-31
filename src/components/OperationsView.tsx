import { useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudOff, RefreshCw, Send, ShieldAlert, Wifi } from 'lucide-react';
import type {
  AuditEntry,
  Depot,
  DtnQueueItem,
  HazardZone,
  Incident,
  IntakeChannel,
  RoadSegment,
  RoutingResult,
  VulnerabilityFlag,
} from '../types';
import { TacticalMap } from './TacticalMap';

interface OperationsViewProps {
  depots: Depot[];
  incidents: Incident[];
  hazards: HazardZone[];
  roads: RoadSegment[];
  routing: RoutingResult;
  dtnQueue: DtnQueueItem[];
  auditLogs: AuditEntry[];
  offlineMode: boolean;
  onToggleOffline: () => void;
  onSyncOffline: () => void;
  onToggleRoad: (id: string) => void;
  onToggleHazard: (id: string) => void;
  onSubmitIntake: (payload: {
    rawText: string;
    landmark: string;
    language: string;
    sourceChannel: IntakeChannel;
    vulnerabilities: VulnerabilityFlag[];
  }) => void;
  onApproveHitl: (incidentId: string) => void;
  onResolveIncident: (incidentId: string) => void;
}

const CHANNEL_OPTIONS: Array<{ value: IntakeChannel; label: string }> = [
  { value: 'voice_radio', label: 'Voice / Radio' },
  { value: 'sms', label: 'SMS Gateway' },
  { value: 'lora_mesh', label: 'LoRa / Meshtastic' },
  { value: 'citizen_app', label: 'Citizen Report' },
];

const TIER_TEXT_COLOR: Record<string, string> = {
  P0: 'text-[#B91C1C] font-semibold',
  P1: 'text-[#B45309] font-semibold',
  P2: 'text-[#0F766E] font-medium',
  P3: 'text-slate-600 font-medium',
};

const RISK_TEXT_COLOR: Record<string, string> = {
  critical: 'text-[#B91C1C] font-semibold',
  high: 'text-[#B45309] font-semibold',
  moderate: 'text-[#0F4C81] font-medium',
  low: 'text-[#15803D] font-medium',
};

export function OperationsView({
  depots,
  incidents,
  hazards,
  roads,
  routing,
  dtnQueue,
  auditLogs,
  offlineMode,
  onToggleOffline,
  onSyncOffline,
  onToggleRoad,
  onToggleHazard,
  onSubmitIntake,
  onApproveHitl,
  onResolveIncident,
}: OperationsViewProps) {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    incidents[0]?.id ?? null
  );
  const [rawText, setRawText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [language, setLanguage] = useState('en');
  const [sourceChannel, setSourceChannel] = useState<IntakeChannel>('voice_radio');
  const [vulnerabilities, setVulnerabilities] = useState<VulnerabilityFlag[]>(['medical']);
  const [formError, setFormError] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'P0' | 'P1' | 'pending_hitl'>('all');

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) ?? null;
  const pendingHitlCount = incidents.filter((i) => i.status === 'pending_hitl').length;
  const bufferedCount = dtnQueue.filter((q) => q.status === 'buffered').length;

  const filteredIncidents = incidents.filter((i) => {
    if (tierFilter === 'all') return true;
    if (tierFilter === 'pending_hitl') return i.status === 'pending_hitl';
    return i.priorityTier === tierFilter;
  });

  const handleToggleVuln = (flag: VulnerabilityFlag) => {
    setVulnerabilities((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleIntakeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rawText.trim().length < 10) {
      setFormError('Enter at least 10 characters describing the distress signal.');
      return;
    }
    if (landmark.trim().length < 2) {
      setFormError('Provide a landmark or sector reference for geolocation.');
      return;
    }
    setFormError('');
    onSubmitIntake({
      rawText: rawText.trim(),
      landmark: landmark.trim(),
      language,
      sourceChannel,
      vulnerabilities,
    });
    setRawText('');
    setLandmark('');
  };

  const loadSampleReport = () => {
    setRawText('Bridge washed out, 16 elderly residents trapped with no drinking water and 2 need insulin within 3 hours.');
    setLandmark('East Creek Shelter');
    setLanguage('en');
    setSourceChannel('lora_mesh');
    setVulnerabilities(['trapped', 'elderly', 'medical']);
    setFormError('');
  };

  return (
    <div className="space-y-6">
      {/* Header row + link state controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations &amp; Coordination Simulator
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Interactive execution of Triage scoring, CVRPTW dynamic routing, Risk guardrails, HITL sign-off, and DTN mesh store-and-forward sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleOffline}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              offlineMode
                ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2]'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {offlineMode ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            <span>{offlineMode ? 'Blackout Active (DTN Mode)' : 'Simulate Blackout'}</span>
          </button>

          {bufferedCount > 0 && (
            <button
              type="button"
              onClick={onSyncOffline}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md bg-[#0F4C81] text-white hover:bg-[#0D3F6B] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync {bufferedCount} Buffered</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-column unboxed KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-r lg:border-b-0 border-slate-200">
          <div className="text-xs text-slate-500">P0 Demand Coverage</div>
          <div
            className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums"
            data-testid="metric-p0-coverage"
          >
            {routing.p0CoveragePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {routing.routes.length} active vehicles · {routing.unservedIncidentIds.length} unserved
          </div>
        </div>
        <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="text-xs text-slate-500">Pending HITL Approvals</div>
          <div
            className={`text-2xl font-semibold mt-1 tabular-nums ${
              pendingHitlCount > 0 ? 'text-[#B45309]' : 'text-slate-900'
            }`}
            data-testid="metric-hitl-count"
          >
            {pendingHitlCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Mandatory for P0 / high hazard
          </div>
        </div>
        <div className="p-4 border-r border-slate-200">
          <div className="text-xs text-slate-500">Est. Optimality Gap</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {routing.optimalityGapEstimatePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Solved in {routing.solveDurationMs} ms · target &le; 3.5%
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">DTN Offline Queue</div>
          <div
            className={`text-2xl font-semibold mt-1 tabular-nums ${
              bufferedCount > 0 ? 'text-[#B91C1C]' : 'text-slate-900'
            }`}
            data-testid="metric-dtn-count"
          >
            {bufferedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {offlineMode ? 'Buffering in local WAL' : 'Uplink nominal · CRDT synced'}
          </div>
        </div>
      </div>

      {/* Main 2-column split: Tactical map + Intake/Triage composer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          <TacticalMap
            depots={depots}
            incidents={incidents}
            hazards={hazards}
            roads={roads}
            routes={routing.routes}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={setSelectedIncidentId}
            onToggleRoad={onToggleRoad}
          />

          {/* Corridor & Hazard quick controls */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-slate-900">
                Road Closures &amp; Active Hazard Zones
              </h3>
              <span className="text-[11px] text-slate-500">
                Toggling triggers live OR-Tools-style re-routing
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {roads.map((road) => (
                <button
                  key={road.id}
                  type="button"
                  onClick={() => onToggleRoad(road.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    road.blocked
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {road.name}: {road.blocked ? 'Blocked' : 'Open'}
                </button>
              ))}
              {hazards.map((hz) => (
                <button
                  key={hz.id}
                  type="button"
                  onClick={() => onToggleHazard(hz.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    hz.active
                      ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {hz.name}: {hz.active ? 'Active' : 'Cleared'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right rail: Multimodal Intake & Triage Simulator */}
        <div className="xl:col-span-4 space-y-4">
          <form
            onSubmit={handleIntakeSubmit}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Inject Distress Signal
              </h2>
              <button
                type="button"
                onClick={loadSampleReport}
                className="text-xs font-medium text-[#0F4C81] hover:underline whitespace-nowrap shrink-0"
              >
                Load sample
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="intake-channel" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Channel
                </label>
                <select
                  id="intake-channel"
                  value={sourceChannel}
                  onChange={(e) => setSourceChannel(e.target.value as IntakeChannel)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#0F4C81]"
                >
                  {CHANNEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="intake-lang" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Language
                </label>
                <select
                  id="intake-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#0F4C81]"
                >
                  <option value="en">English (en)</option>
                  <option value="es">Spanish (es)</option>
                  <option value="fr">French (fr)</option>
                  <option value="hi">Hindi (hi)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="intake-landmark" className="block text-[11px] font-medium text-slate-600 mb-1">
                Landmark / Location
              </label>
              <input
                id="intake-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., East Creek Elementary"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#0F4C81]"
              />
            </div>

            <div>
              <label htmlFor="intake-text" className="block text-[11px] font-medium text-slate-600 mb-1">
                Raw Transcript / Message
              </label>
              <textarea
                id="intake-text"
                rows={3}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Describe people affected, hazards, and supplies needed..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-[#0F4C81] resize-none"
              />
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-600 mb-1.5">Vulnerability flags</div>
              <div className="flex flex-wrap gap-1.5">
                {(['medical', 'children', 'elderly', 'trapped'] as VulnerabilityFlag[]).map((flag) => {
                  const active = vulnerabilities.includes(flag);
                  return (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => handleToggleVuln(flag)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded border capitalize transition-colors ${
                        active
                          ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {flag}
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded-md transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{offlineMode ? 'Queue Offline (DTN WAL)' : 'Run Triage & Re-Route'}</span>
            </button>
          </form>

          {/* Selected Incident Explainability Card */}
          {selectedIncident && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    {selectedIncident.id} · {selectedIncident.sourceChannel} · {selectedIncident.language}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    {selectedIncident.landmark}
                  </h3>
                </div>
                <span className={`text-sm font-mono tabular-nums ${TIER_TEXT_COLOR[selectedIncident.priorityTier]}`}>
                  {selectedIncident.priorityTier} ({selectedIncident.priorityScore})
                </span>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{selectedIncident.rawText}</p>

              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                Confidence interval: [{selectedIncident.confidenceLow}–{selectedIncident.confidenceHigh}] · {selectedIncident.affectedCount} affected · Clock {JSON.stringify(selectedIncident.vectorClock)}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-800 mb-1">
                  Score Explanation
                </div>
                <ul className="space-y-1 text-[11px] text-slate-600 list-disc pl-4">
                  {selectedIncident.scoreBreakdown.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Incident & HITL Queue Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Triaged Incidents &amp; HITL Dispatch Queue
          </h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'P0', label: 'P0 Critical' },
                { id: 'P1', label: 'P1 Urgent' },
                { id: 'pending_hitl', label: 'Needs Approval' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  tierFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Incident</th>
                <th className="py-2.5 px-4 font-semibold">Tier / Score</th>
                <th className="py-2.5 px-4 font-semibold">Type &amp; Demand</th>
                <th className="py-2.5 px-4 font-semibold">Risk</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIncidents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                    No incidents match this filter.
                  </td>
                </tr>
              ) : (
                filteredIncidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className={`cursor-pointer transition-colors ${
                      inc.id === selectedIncidentId ? 'bg-[#F0F6FB]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{inc.landmark}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {inc.id} · {inc.affectedCount} ppl · {inc.reportedAt}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">
                      <span className={TIER_TEXT_COLOR[inc.priorityTier]}>
                        {inc.priorityTier} · {inc.priorityScore}
                      </span>
                      <div className="text-[11px] text-slate-500">
                        [{inc.confidenceLow}–{inc.confidenceHigh}]
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      <div>{inc.incidentType}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {Object.entries(inc.requestedSupplies)
                          .map(([k, v]) => `${k.replace('_', ' ')}: ${v}`)
                          .join(' · ')}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`capitalize ${RISK_TEXT_COLOR[inc.riskLevel ?? 'low']}`}>
                        {inc.riskLevel ?? 'low'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 capitalize">
                      {inc.status === 'pending_hitl' ? (
                        <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Pending HITL</span>
                        </span>
                      ) : inc.status === 'dispatched' ? (
                        <span className="inline-flex items-center gap-1 text-[#0F4C81] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Dispatched</span>
                        </span>
                      ) : inc.status === 'queued_offline' ? (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Offline WAL</span>
                        </span>
                      ) : (
                        inc.status.replace('_', ' ')
                      )}
                    </td>
                    <td
                      className="py-2.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {inc.status === 'pending_hitl' && (
                        <button
                          type="button"
                          onClick={() => onApproveHitl(inc.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded transition-colors whitespace-nowrap"
                        >
                          Approve Dispatch
                        </button>
                      )}
                      {inc.status === 'dispatched' && (
                        <button
                          type="button"
                          onClick={() => onResolveIncident(inc.id)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
                        >
                          Mark Resolved
                        </button>
                      )}
                      {(inc.status === 'triaged' || inc.status === 'resolved' || inc.status === 'queued_offline') && (
                        <span className="text-[11px] text-slate-400">
                          {inc.status === 'resolved' ? 'Closed' : inc.status === 'queued_offline' ? 'Awaiting sync' : 'Auto-routed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom split: Route manifests & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Active Dispatch Manifests</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {routing.routes.map((route) => (
              <div key={route.vehicleId} className="p-4 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    {route.callsign}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      · {route.mode.replace('_', ' ')} · from {route.depotName}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-700 tabular-nums">
                    {route.loadUnits}/{route.capacityUnits} units · {route.totalDistanceKm} km ·{' '}
                    <span className={RISK_TEXT_COLOR[route.routeRiskLevel]}>
                      {route.routeRiskLevel} risk
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-600">
                  Stops:{' '}
                  {route.stops
                    .map((s) => `${s.incidentId} (${s.priorityTier}, ETA ${s.etaMinutes}m)`)
                    .join(' → ')}
                </div>
                <div className="text-[11px] text-slate-500">{route.mitigationNote}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Event &amp; Audit Trail</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto clean-scroll">
            {auditLogs.map((entry) => (
              <div key={entry.id} className="px-4 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {entry.actor} · {entry.action}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {entry.timestamp}
                  </span>
                </div>
                <p className="text-slate-600 mt-0.5 leading-relaxed">{entry.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
