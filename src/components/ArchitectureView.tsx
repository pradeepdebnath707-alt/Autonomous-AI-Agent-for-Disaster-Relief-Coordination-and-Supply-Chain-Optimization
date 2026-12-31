import { useState } from 'react';
import { DATA_INFRA_ITEMS, MERMAID_ARCHITECTURE, MICROSERVICES } from '../data/architecture';
import { CodeBlock } from './CodeBlock';

export function ArchitectureView() {
  const [selectedId, setSelectedId] = useState<string>('orchestrator');
  const [showMermaid, setShowMermaid] = useState(false);

  const selected = MICROSERVICES.find((s) => s.id === selectedId) ?? MICROSERVICES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Polyglot Microservice Architecture
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Each bounded agent context uses the language and runtime best matched to its workload—Rust for power-loss-safe edge relays, Python for Whisper &amp; triage ML, Go for durable orchestration, Java 21 for native OR-Tools CVRPTW solving, and TypeScript/OPA for fail-closed safety guardrails.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowMermaid((prev) => !prev)}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          {showMermaid ? 'Hide Mermaid Spec' : 'View Mermaid Spec'}
        </button>
      </div>

      {/* Interactive Polyglot Topology Flow */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Service Topology &amp; Data Flow
            </h2>
            <span className="text-xs text-slate-500">Select any service to inspect contracts</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {MICROSERVICES.map((svc) => {
              const active = svc.id === selectedId;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedId(svc.id)}
                  className={`text-left p-4 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
                    active
                      ? 'bg-[#F0F6FB] border-[#0F4C81]'
                      : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[#0F4C81] tabular-nums">
                    {svc.language} · {svc.framework.split('+')[0].trim()}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-1">{svc.name}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{svc.agentRole}</div>
                  <div className="text-[11px] font-mono text-slate-500 mt-3 pt-2.5 border-t border-slate-200/80 truncate">
                    {svc.protocol}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Shared Data Backbone Strip */}
          <div className="mt-5 pt-4 border-t border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-3">
              Shared Infrastructure &amp; Communication Backbone
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DATA_INFRA_ITEMS.map((item) => (
                <div key={item.name} className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                  <div className="text-xs font-semibold text-slate-900">{item.name}</div>
                  <div className="text-[11px] text-[#0F4C81] mt-0.5">{item.role}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Inspector panel */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-[#0F4C81]">
              {selected.language} · Port {selected.port}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">{selected.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{selected.agentRole}</p>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 whitespace-nowrap shrink-0">Framework</dt>
              <dd className="text-slate-900 font-medium text-right">{selected.framework}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 whitespace-nowrap shrink-0">Runtime</dt>
              <dd className="text-slate-900 font-medium text-right">{selected.runtime}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 whitespace-nowrap shrink-0">Storage</dt>
              <dd className="text-slate-900 font-medium text-right">{selected.storage}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 whitespace-nowrap shrink-0">Target SLO</dt>
              <dd className="text-slate-900 font-mono font-medium text-right tabular-nums">
                {selected.slo}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Why This Stack</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{selected.whyChosen}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Core Responsibilities</h3>
            <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
              {selected.responsibilities.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Failure Handling &amp; Scaling</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{selected.failureStrategy}</p>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{selected.scaling}</p>
          </div>
        </aside>
      </div>

      {showMermaid && (
        <CodeBlock
          filename="docs/architecture.mmd"
          languageLabel="Mermaid Flowchart"
          code={MERMAID_ARCHITECTURE}
          maxHeightClass="max-h-[420px]"
        />
      )}

      {/* Compact comparison matrix */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Language &amp; Framework Allocation Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Service</th>
                <th className="py-2.5 px-4 font-semibold">Language</th>
                <th className="py-2.5 px-4 font-semibold">Framework</th>
                <th className="py-2.5 px-4 font-semibold">Wire Protocol</th>
                <th className="py-2.5 px-4 font-semibold text-right">Target SLO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MICROSERVICES.map((svc) => (
                <tr
                  key={svc.id}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => setSelectedId(svc.id)}
                >
                  <td className="py-2.5 px-4 font-medium text-slate-900">{svc.name}</td>
                  <td className="py-2.5 px-4 text-slate-700">{svc.language}</td>
                  <td className="py-2.5 px-4 text-slate-600">{svc.framework}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{svc.protocol}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-700 text-right tabular-nums">
                    {svc.slo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
