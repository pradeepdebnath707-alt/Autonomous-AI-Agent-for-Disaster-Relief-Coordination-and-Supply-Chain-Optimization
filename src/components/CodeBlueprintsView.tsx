import { useState } from 'react';
import { CODE_BLUEPRINTS } from '../data/codeBlueprints';
import { CodeBlock } from './CodeBlock';

export function CodeBlueprintsView() {
  const [selectedId, setSelectedId] = useState(CODE_BLUEPRINTS[0].id);
  const current = CODE_BLUEPRINTS.find((b) => b.id === selectedId) ?? CODE_BLUEPRINTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Reference Implementation Blueprints
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Production-oriented starter implementations across Python, Rust, Go, Java 21, TypeScript, and Docker Compose—ready to copy or download directly into your polyglot monorepo.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
          {CODE_BLUEPRINTS.map((bp) => {
            const active = bp.id === selectedId;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setSelectedId(bp.id)}
                className={`w-full text-left px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0F4C81] ${
                  active ? 'bg-[#F0F6FB]' : 'hover:bg-slate-50'
                }`}
              >
                <div className="text-[11px] font-medium text-[#0F4C81]">
                  {bp.languageLabel} · {bp.framework}
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">{bp.title}</div>
                <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                  {bp.filename}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-[#0F4C81]">
              {current.languageLabel} · {current.framework}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">{current.title}</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{current.description}</p>
          </div>

          <CodeBlock
            filename={current.filename}
            languageLabel={current.languageLabel}
            code={current.code}
            maxHeightClass="max-h-[600px]"
          />
        </div>
      </div>
    </div>
  );
}
