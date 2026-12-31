import { useEffect, useState } from 'react';
import { ROADMAP_MILESTONES } from '../data/roadmap';

const STORAGE_KEY = 'aegis-relief-roadmap-done-v1';

export function RoadmapView() {
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [phaseFilter, setPhaseFilter] = useState<string>('all');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedIds]);

  const toggleMilestone = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const visibleMilestones =
    phaseFilter === 'all'
      ? ROADMAP_MILESTONES
      : ROADMAP_MILESTONES.filter((m) => m.id === phaseFilter);

  const completionPct = Math.round((completedIds.length / ROADMAP_MILESTONES.length) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Twelve-Week Implementation Roadmap
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Milestone-driven execution schedule across platform, ML, logistics optimization, distributed systems, embedded edge, and humanitarian operations. Progress persists locally.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md px-4 py-2 text-right">
          <div className="text-[11px] text-slate-500">Milestones Completed</div>
          <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums" data-testid="roadmap-progress">
            {completedIds.length}/{ROADMAP_MILESTONES.length} ({completionPct}%)
          </div>
        </div>
      </div>

      {/* Horizontal Gantt overview bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">Delivery Timeline (Weeks 1–12)</h2>
          <button
            type="button"
            onClick={() => setPhaseFilter('all')}
            className="text-xs font-medium text-[#0F4C81] hover:underline"
          >
            {phaseFilter === 'all' ? 'Showing all phases' : 'Clear phase filter'}
          </button>
        </div>

        <div className="space-y-2.5">
          {ROADMAP_MILESTONES.map((ms, idx) => {
            const done = completedIds.includes(ms.id);
            const active = phaseFilter === ms.id;
            const leftPct = (idx * 100) / ROADMAP_MILESTONES.length;
            const widthPct = 100 / ROADMAP_MILESTONES.length;
            return (
              <div key={ms.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-5 sm:col-span-4 truncate">
                  <button
                    type="button"
                    onClick={() => setPhaseFilter(active ? 'all' : ms.id)}
                    className={`text-left hover:text-[#0F4C81] truncate ${
                      active ? 'font-semibold text-[#0F4C81]' : 'text-slate-700'
                    }`}
                  >
                    {ms.weeks}: {ms.phase}
                  </button>
                </div>
                <div className="col-span-7 sm:col-span-8 relative h-6 bg-slate-100 rounded overflow-hidden">
                  <div
                    className={`absolute top-1 bottom-1 rounded transition-colors ${
                      done ? 'bg-[#15803D]' : active ? 'bg-[#0F4C81]' : 'bg-[#0F4C81]/75'
                    }`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    title={`${ms.weeks} — ${ms.phase}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Milestone Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold w-10">Done</th>
                <th className="py-3 px-4 font-semibold">Week / Phase</th>
                <th className="py-3 px-4 font-semibold">Key Deliverables</th>
                <th className="py-3 px-4 font-semibold">Owner &amp; Stack</th>
                <th className="py-3 px-4 font-semibold">Exit Criteria</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {visibleMilestones.map((ms) => {
                const done = completedIds.includes(ms.id);
                return (
                  <tr key={ms.id} className={done ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'}>
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleMilestone(ms.id)}
                        aria-label={`Mark ${ms.phase} (${ms.weeks}) complete`}
                        className="w-4 h-4 accent-[#0F4C81] rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4 min-w-[160px]">
                      <div className="font-mono text-[11px] text-[#0F4C81] font-medium">
                        {ms.weeks}
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">{ms.phase}</div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Dep: {ms.dependencies}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 min-w-[260px]">
                      <ul className="space-y-1 text-slate-700 list-disc pl-4">
                        {ms.deliverables.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-3.5 px-4 min-w-[170px]">
                      <div className="font-medium text-slate-900">{ms.owner}</div>
                      <div className="text-[11px] text-slate-500 mt-1 font-mono">{ms.stackFocus}</div>
                    </td>
                    <td className="py-3.5 px-4 min-w-[210px] text-slate-700 leading-relaxed">
                      {ms.exitCriteria}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
