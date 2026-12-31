import { useMemo, useState } from 'react';
import { FAILURE_MODES, SLO_METRICS } from '../data/roadmap';

export function GuardrailsView() {
  const [burstRpm, setBurstRpm] = useState(120);
  const [blackoutHours, setBlackoutHours] = useState(4);

  const projections = useMemo(() => {
    const queuedFrames = Math.round(burstRpm * 60 * blackoutHours * 0.14); // 14% of peak routed over DTN sector
    const syncSeconds = Math.max(8, Math.round((queuedFrames / 500) * 28));
    const p95TextLatency = Number((0.42 + (burstRpm / 600) * 1.15).toFixed(2));
    const whisperModel = burstRpm > 260 ? 'base INT8 (auto-degraded)' : 'small INT8 (nominal)';
    const solverCutoff = burstRpm > 300 ? '2.5s LNS cap (~3.1% gap)' : '2.5s LNS cap (~1.6% gap)';
    return { queuedFrames, syncSeconds, p95TextLatency, whisperModel, solverCutoff };
  }, [burstRpm, blackoutHours]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Failure Modes, Guardrails &amp; Evaluation Metrics
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Operational SLO targets, fail-closed safety policies, recovery runbooks, and an interactive stress-test estimator for burst intake and prolonged connectivity blackouts.
        </p>
      </div>

      {/* Interactive Stress-Test Estimator */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Burst Intake &amp; Blackout Recovery Estimator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust disaster load parameters to project DTN queue size, reconnect flush time, and fallback modes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="burst-rpm" className="font-medium text-slate-700">
                Sustained Distress Intake Rate
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {burstRpm} reports / min
              </span>
            </div>
            <input
              id="burst-rpm"
              type="range"
              min={20}
              max={500}
              step={10}
              value={burstRpm}
              onChange={(e) => setBurstRpm(Number(e.target.value))}
              className="w-full accent-[#0F4C81]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="blackout-hrs" className="font-medium text-slate-700">
                Sector Uplink Blackout Duration
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {blackoutHours} hour{blackoutHours === 1 ? '' : 's'}
              </span>
            </div>
            <input
              id="blackout-hrs"
              type="range"
              min={1}
              max={12}
              step={1}
              value={blackoutHours}
              onChange={(e) => setBlackoutHours(Number(e.target.value))}
              className="w-full accent-[#0F4C81]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200 pt-4 gap-4">
          <div>
            <div className="text-[11px] text-slate-500">Projected P95 Text Triage</div>
            <div
              className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                projections.p95TextLatency > 1.8 ? 'text-[#B91C1C]' : 'text-slate-900'
              }`}
            >
              {projections.p95TextLatency} s
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Edge WAL Buffered Frames</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {projections.queuedFrames.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Est. Reconnect Sync Flush</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {projections.syncSeconds} s
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Active Degradation Profile</div>
            <div className="text-xs font-medium text-slate-800 mt-1">
              {projections.whisperModel} · {projections.solverCutoff}
            </div>
          </div>
        </div>
      </div>

      {/* Evaluation Metrics Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Service Level Objectives &amp; Evaluation Targets
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Metric</th>
                <th className="py-2.5 px-4 font-semibold text-right">Target</th>
                <th className="py-2.5 px-4 font-semibold">Measurement Point</th>
                <th className="py-2.5 px-4 font-semibold">Automated Guardrail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SLO_METRICS.map((item) => (
                <tr key={item.metric} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900">{item.metric}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F4C81] text-right tabular-nums whitespace-nowrap">
                    {item.target}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{item.measurement}</td>
                  <td className="py-3 px-4 text-slate-700 leading-relaxed">{item.guardrail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Failure Modes Runbook Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Operational Failure Modes &amp; Recovery Runbooks
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Failure Scenario</th>
                <th className="py-2.5 px-4 font-semibold">Impact</th>
                <th className="py-2.5 px-4 font-semibold">Detection Signal</th>
                <th className="py-2.5 px-4 font-semibold">Mitigation &amp; Recovery</th>
                <th className="py-2.5 px-4 font-semibold">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {FAILURE_MODES.map((fm) => (
                <tr key={fm.scenario} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900 min-w-[160px]">
                    {fm.scenario}
                  </td>
                  <td className="py-3 px-4 text-slate-600 min-w-[170px]">{fm.impact}</td>
                  <td className="py-3 px-4 text-slate-600 font-mono text-[11px] min-w-[180px]">
                    {fm.detection}
                  </td>
                  <td className="py-3 px-4 text-slate-700 leading-relaxed min-w-[230px]">
                    {fm.mitigation}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{fm.ownerService}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
