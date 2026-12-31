import { useState } from 'react';
import { SCHEMA_ARTIFACTS } from '../data/schemas';
import { CodeBlock } from './CodeBlock';

export function SchemasView() {
  const [activeId, setActiveId] = useState(SCHEMA_ARTIFACTS[0].id);
  const current = SCHEMA_ARTIFACTS.find((a) => a.id === activeId) ?? SCHEMA_ARTIFACTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Core Data Models &amp; PostGIS Schema
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Canonical PostgreSQL 16 + PostGIS 3.4 relational schema with GIST spatial indexing, double-entry inventory ledgers, and hash-chained AuditLogs—paired with strongly typed cross-language wire contracts.
        </p>
      </div>

      {/* Tabbed language selector */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {SCHEMA_ARTIFACTS.map((artifact) => {
          const active = artifact.id === activeId;
          return (
            <button
              key={artifact.id}
              type="button"
              onClick={() => setActiveId(artifact.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {artifact.label}
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{current.label}</h2>
          <p className="text-xs text-slate-600 mt-1">{current.summary}</p>
        </div>

        <CodeBlock
          filename={current.filename}
          languageLabel={current.language.toUpperCase()}
          code={current.code}
          maxHeightClass="max-h-[600px]"
        />
      </div>

      {/* Key indexing & migration notes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-900">Migration Strategy</h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Alembic manages core operational tables (incidents, depots, audit_logs) inside the Python service; Flyway owns routing graph partitions in Java with backward-compatible expand/contract rollouts.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-900">Geospatial Clustering Query</h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed font-mono">
            ST_DWithin(geom, ST_MakePoint($lon,$lat)::geography, 800)
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Leverages GIST spatial index for sub-10ms deduplication lookups.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-900">Audit Tamper Evidence</h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Every row stores prev_hash and SHA-256 entry_hash so post-incident reviews can verify unmodified dispatch and HITL approval chronology.
          </p>
        </div>
      </div>
    </div>
  );
}
