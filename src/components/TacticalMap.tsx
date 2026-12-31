import type {
  Depot,
  HazardZone,
  Incident,
  PlannedRoute,
  PriorityTier,
  RoadSegment,
} from '../types';

interface TacticalMapProps {
  depots: Depot[];
  incidents: Incident[];
  hazards: HazardZone[];
  roads: RoadSegment[];
  routes: PlannedRoute[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
  onToggleRoad: (id: string) => void;
}

const TIER_COLORS: Record<PriorityTier, string> = {
  P0: '#B91C1C',
  P1: '#B45309',
  P2: '#0F766E',
  P3: '#475569',
};

const ROUTE_COLORS = ['#0F4C81', '#0F766E', '#7C2D12', '#334155'];

export function TacticalMap({
  depots,
  incidents,
  hazards,
  roads,
  routes,
  selectedIncidentId,
  onSelectIncident,
  onToggleRoad,
}: TacticalMapProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Operational Area Schematic</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            24 × 24 km sector · Click corridors to toggle road closures or pins to inspect triage details
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 tabular-nums">
          <span className="whitespace-nowrap">P0 Critical</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">P1 Urgent</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">P2 Moderate</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">Square: Depot</span>
        </div>
      </div>

      <div className="relative bg-[#F1F5F9]">
        {(() => {
          const sx = (x: number) => 8 + x * 1.44;
          const sy = (y: number) => y;
          const halo = {
            paintOrder: 'stroke' as const,
            stroke: '#F1F5F9',
            strokeWidth: 1.1,
            strokeLinejoin: 'round' as const,
          };

          return (
            <svg
              viewBox="0 0 160 100"
              className="w-full aspect-[16/10] sm:aspect-auto sm:h-[430px] block select-none"
              role="img"
              aria-label="Disaster relief operational map showing depots, incidents, hazards, roads, and planned routes"
              data-testid="tactical-map"
            >
              <defs>
                <pattern id="ao-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#CBD5E1" strokeWidth="0.25" />
                </pattern>
                <pattern id="hazard-stripe" width="3" height="3" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="3" stroke="#B91C1C" strokeWidth="0.45" strokeOpacity="0.35" />
                </pattern>
              </defs>

              {/* Full-bleed coordinate grid */}
              <rect width="160" height="100" fill="url(#ao-grid)" />

              {/* Stylized river channel running across the valley */}
              <path
                d="M 0 46 Q 42 39 78 50 T 160 44"
                fill="none"
                stroke="#BFDBFE"
                strokeWidth="4.4"
                strokeLinecap="round"
              />

              {/* Hazard zones */}
              {hazards.map((hz) => {
                if (!hz.active) return null;
                const isCritical = hz.severity === 'critical';
                const cx = sx(hz.center.x);
                const cy = sy(hz.center.y);
                const labelY = isCritical ? cy - hz.radius - 2.2 : cy + hz.radius + 3.4;
                return (
                  <g key={hz.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={hz.radius}
                      fill={isCritical ? 'url(#hazard-stripe)' : '#FDE68A'}
                      fillOpacity={isCritical ? 0.9 : 0.35}
                      stroke={isCritical ? '#B91C1C' : '#B45309'}
                      strokeWidth="0.42"
                      strokeDasharray="1.8 1.3"
                    />
                    <text
                      x={cx}
                      y={labelY}
                      textAnchor="middle"
                      fill={isCritical ? '#7F1D1D' : '#78350F'}
                      fontSize="2.3"
                      fontWeight="600"
                      style={halo}
                    >
                      {hz.name}
                    </text>
                  </g>
                );
              })}

              {/* Road corridors (clickable) */}
              {roads.map((road) => {
                const x1 = sx(road.from.x);
                const y1 = sy(road.from.y);
                const x2 = sx(road.to.x);
                const y2 = sy(road.to.y);
                const labelX = road.id === 'RD-BRIDGE' ? (x1 + x2) / 2 - 12 : (x1 + x2) / 2;
                const labelY = road.id === 'RD-SOUTH' ? (y1 + y2) / 2 + 4.2 : (y1 + y2) / 2 - 2.2;
                return (
                  <g
                    key={road.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${road.name} (${road.blocked ? 'Blocked' : 'Open'}). Click to toggle status.`}
                    className="cursor-pointer focus:outline-none"
                    onClick={() => onToggleRoad(road.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onToggleRoad(road.id);
                      }
                    }}
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={road.blocked ? '#DC2626' : '#64748B'}
                      strokeWidth={road.blocked ? '1.25' : '0.85'}
                      strokeDasharray={road.blocked ? '2.2 1.5' : undefined}
                    />
                    {/* Wide hit area for easy clicking */}
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="4.8" />
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor="middle"
                      fill={road.blocked ? '#991B1B' : '#334155'}
                      fontSize="2.2"
                      fontWeight="600"
                      style={halo}
                    >
                      {road.name}{road.blocked ? ' [BLOCKED]' : ''}
                    </text>
                  </g>
                );
              })}

              {/* Computed CVRPTW routes */}
              {routes.map((route, idx) => {
                const pathData = route.waypoints
                  .map((pt, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${sx(pt.x)} ${sy(pt.y)}`)
                  .join(' ');
                const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
                const isDrone = route.mode === 'cargo_drone';
                return (
                  <path
                    key={route.vehicleId}
                    d={pathData}
                    fill="none"
                    stroke={color}
                    strokeWidth="0.95"
                    strokeDasharray={isDrone ? '1.7 1.3' : undefined}
                    strokeLinejoin="round"
                    strokeOpacity="0.9"
                  />
                );
              })}

              {/* Depots */}
              {depots.map((depot) => {
                const dx = sx(depot.location.x);
                const dy = sy(depot.location.y);
                return (
                  <g key={depot.id}>
                    <rect
                      x={dx - 2.7}
                      y={dy - 2.7}
                      width="5.4"
                      height="5.4"
                      rx="0.6"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth="0.6"
                    />
                    <text x={dx} y={dy + 0.9} textAnchor="middle" fill="#FFFFFF" fontSize="2.3" fontWeight="700">
                      D
                    </text>
                    <text
                      x={dx}
                      y={dy - 4.2}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="2.4"
                      fontWeight="700"
                      style={halo}
                    >
                      {depot.code}
                    </text>
                  </g>
                );
              })}

              {/* Incidents */}
              {incidents.map((inc) => {
                const ix = sx(inc.location.x);
                const iy = sy(inc.location.y);
                const isSelected = inc.id === selectedIncidentId;
                const color = inc.status === 'resolved' ? '#15803D' : TIER_COLORS[inc.priorityTier];
                const isOffline = inc.status === 'queued_offline';
                return (
                  <g
                    key={inc.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Incident ${inc.id}, ${inc.priorityTier}, ${inc.landmark}`}
                    className="cursor-pointer focus:outline-none"
                    onClick={() => onSelectIncident(inc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectIncident(inc.id);
                      }
                    }}
                  >
                    {isSelected && (
                      <circle cx={ix} cy={iy} r="4.3" fill="none" stroke="#0F4C81" strokeWidth="0.65" />
                    )}
                    <circle
                      cx={ix}
                      cy={iy}
                      r="2.5"
                      fill={isOffline ? '#64748B' : color}
                      stroke="#FFFFFF"
                      strokeWidth="0.55"
                    />
                    <text x={ix} y={iy + 0.85} textAnchor="middle" fill="#FFFFFF" fontSize="1.9" fontWeight="700">
                      {inc.priorityTier.replace('P', '')}
                    </text>
                    <text
                      x={ix}
                      y={iy + 5.2}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="2.15"
                      fontWeight={isSelected ? '700' : '600'}
                      style={halo}
                    >
                      {inc.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          );
        })()}
      </div>

      {/* Quick route legend strip */}
      <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
        {routes.map((route, idx) => (
          <div key={route.vehicleId} className="inline-flex items-center gap-2 tabular-nums">
            <span
              className="inline-block w-4 h-0.5 rounded"
              style={{
                backgroundColor: ROUTE_COLORS[idx % ROUTE_COLORS.length],
                borderTop: route.mode === 'cargo_drone' ? '2px dashed #7C2D12' : undefined,
              }}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-800">{route.callsign}</span>
            <span className="text-slate-500">
              {route.stops.length} stop{route.stops.length === 1 ? '' : 's'} · {route.totalDistanceKm} km · {route.totalEtaMinutes} min
            </span>
          </div>
        ))}
        {routes.length === 0 && (
          <span className="text-slate-500">No active vehicle routes assigned.</span>
        )}
      </div>
    </div>
  );
}
