import { useState } from 'react';
import { AGENT_CONTRACTS } from '../data/roadmap';
import { CodeBlock } from './CodeBlock';

export function ContractsView() {
  const [activeId, setActiveId] = useState(AGENT_CONTRACTS[0].id);
  const current = AGENT_CONTRACTS.find((c) => c.id === activeId) ?? AGENT_CONTRACTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Agent Prompt Contracts &amp; JSON I/O
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Explicit system invariants, escalation boundaries, and validated JSON envelopes for all four specialized agents communicating across NATS JetStream and gRPC.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {AGENT_CONTRACTS.map((contract) => (
          <button
            key={contract.id}
            type="button"
            onClick={() => setActiveId(contract.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              contract.id === activeId
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {contract.name}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[#0F4C81]">{current.serviceTech}</div>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">{current.name}</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{current.purpose}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 max-w-sm">
            <div className="text-[11px] font-semibold text-slate-900">Escalation / Safety Gate</div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{current.escalationRule}</p>
          </div>
        </div>

        <CodeBlock
          filename={`prompts/${current.id}_system.txt`}
          languageLabel="System Contract"
          code={current.systemPrompt}
          maxHeightClass="max-h-[300px]"
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CodeBlock
            filename={`contracts/${current.id}_input.json`}
            languageLabel="JSON Input"
            code={current.inputJson}
            maxHeightClass="max-h-[360px]"
          />
          <CodeBlock
            filename={`contracts/${current.id}_output.json`}
            languageLabel="JSON Output"
            code={current.outputJson}
            maxHeightClass="max-h-[360px]"
          />
        </div>
      </div>
    </div>
  );
}
