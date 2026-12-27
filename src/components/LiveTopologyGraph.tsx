import { useState } from 'react';
import type { LiveFederationNode, LiveKernelState, LivePipelineRun } from '../lib/runtimeApi';
import type { LiveNavSection } from './TopBar';
import { Heptafederation3D } from './topology3d/Heptafederation3D';

interface LiveTopologyGraphProps {
  kernel: LiveKernelState;
  nodes: LiveFederationNode[];
  activeRun: LivePipelineRun | null;
  running: boolean;
  nowMs: number;
  repoCount?: number;
  onNavigate: (section: LiveNavSection) => void;
  onKernelUpdate?: (next: LiveKernelState) => void;
}

const PIPELINE_STAGES: {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  target: LiveNavSection;
}[] = [
  { id: 'Territorio', label: 'Territorio', sub: 'Señal + PII MX', x: 96, y: 84, target: 'rdm' },
  { id: 'Isabella AI', label: 'Isabella IA', sub: 'gemini-helium', x: 288, y: 84, target: 'isabella' },
  { id: 'MD-X4', label: 'MD-X4', sub: 'Router F1–F7', x: 480, y: 84, target: 'federacion' },
  { id: 'RDM-TOS', label: 'RDM-TOS', sub: 'Expediente', x: 672, y: 84, target: 'rdm' },
  { id: 'MSR / BookPI', label: 'BookPI', sub: 'SHA-256 + HMAC', x: 864, y: 84, target: 'ecosistema' },
];

export function LiveTopologyGraph({
  kernel,
  nodes,
  activeRun,
  running,
  nowMs,
  repoCount = 163,
  onNavigate,
  onKernelUpdate,
}: LiveTopologyGraphProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const stepMap = new Map(activeRun?.traza.map((t) => [t.etapa, t.estado]) ?? []);

  const nodeColor = (state: LiveFederationNode['estado']) => {
    if (state === 'abierto') return '#F87171';
    if (state === 'semiabierto') return '#F59E0B';
    return '#2DD4BF';
  };

  const remainingSec = (n: LiveFederationNode) => {
    if (n.estado !== 'abierto' || !n.abiertoHasta) return null;
    return Math.max(0, Math.ceil((n.abiertoHasta - nowMs) / 1000));
  };

  const mdx = PIPELINE_STAGES[2];

  return (
    <div className="rounded-lg border border-border-hairline bg-surface p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-display text-sm font-semibold text-ink">
            Topología viva: cadena causal, Heptafederación y todos los sistemas
          </div>
          <div className="text-[11px] text-ink-subtle font-mono">
            5 etapas causales · 7 federaciones · 14 runtimes duales · 24 subsistemas TRKI · Drive · GitHub · TSLEP/1
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-subtle">
            <span>Teal: cerrado / ok</span>
            <span aria-hidden="true">·</span>
            <span>Ámbar: semiabierto</span>
            <span aria-hidden="true">·</span>
            <span>Rojo: abierto / bloqueado</span>
          </div>

          <div
            role="tablist"
            aria-label="Modo de visualización de topología"
            className="inline-flex items-center rounded-md border border-border-hairline bg-obsidian p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-gold text-obsidian'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              3D Interactivo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === '2d'
                  ? 'bg-gold text-obsidian'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              2D Esquemático
            </button>
          </div>
        </div>
      </div>

      {viewMode === '3d' ? (
        <Heptafederation3D
          kernel={kernel}
          activeRun={activeRun}
          running={running}
          nowMs={nowMs}
          repoCount={repoCount}
          onNavigate={onNavigate}
          onKernelUpdate={onKernelUpdate}
        />
      ) : (
      <div className="overflow-hidden rounded-md border border-border-hairline/70 bg-obsidian">
        <svg
          viewBox="0 0 960 310"
          className="w-full h-auto"
          role="img"
          aria-label="Topología animada de la cadena causal TAMV y los 7 nodos de Heptafederación"
        >
          <defs>
            <style>{`
              @keyframes tamvDashFlow {
                from { stroke-dashoffset: 24; }
                to { stroke-dashoffset: 0; }
              }
              @keyframes tamvPulseRing {
                0% { transform: scale(1); opacity: 0.7; }
                100% { transform: scale(1.65); opacity: 0; }
              }
              .tamv-flow {
                stroke-dasharray: 6 6;
                animation: tamvDashFlow 0.9s linear infinite;
              }
              .tamv-flow-slow {
                stroke-dasharray: 4 8;
                animation: tamvDashFlow 2.2s linear infinite;
              }
              .tamv-packet-fast {
                animation: tamvDashFlow 0.6s linear infinite;
              }
              @media (prefers-reduced-motion: reduce) {
                .tamv-flow, .tamv-flow-slow, .tamv-packet-fast {
                  animation: none;
                }
              }
            `}</style>
          </defs>

          {/* Subtle horizontal strata grid */}
          <line x1="28" y1="84" x2="932" y2="84" stroke="#18202B" strokeWidth="1" />
          <line x1="28" y1="242" x2="932" y2="242" stroke="#141B24" strokeWidth="1" strokeDasharray="3 6" />

          {/* Causal pipeline connectors + animated packet dots */}
          {PIPELINE_STAGES.slice(0, -1).map((stage, i) => {
            const next = PIPELINE_STAGES[i + 1];
            const fromState = stepMap.get(stage.id);
            const toState = stepMap.get(next.id);
            const hasFlow = running || (fromState === 'ok' && toState === 'ok');
            const isBlocked = toState === 'bloqueado' || toState === 'error';
            const lineColor = isBlocked ? '#DC2626' : hasFlow ? '#D4A853' : '#293444';
            const pathId = `causal-edge-${i}`;
            const d = `M ${stage.x + 62} ${stage.y} L ${next.x - 62} ${next.y}`;

            return (
              <g key={pathId}>
                <path
                  id={pathId}
                  d={d}
                  fill="none"
                  stroke={lineColor}
                  strokeWidth={hasFlow ? 2 : 1.5}
                  className={hasFlow && !isBlocked ? 'tamv-flow' : undefined}
                />
                {!isBlocked && (running || activeRun?.resultado === 'completada') && (
                  <circle r="3.5" fill={running ? '#E5C47B' : '#2DD4BF'}>
                    <animateMotion
                      dur={running ? '1.1s' : '2.4s'}
                      repeatCount="indefinite"
                      begin={`${i * 0.25}s`}
                    >
                      <mpath href={`#${pathId}`} />
                    </animateMotion>
                  </circle>
                )}
              </g>
            );
          })}

          {/* Feedback return arc: BookPI → Territorio */}
          <path
            id="feedback-arc"
            d="M 864 46 C 864 14, 96 14, 96 46"
            fill="none"
            stroke="#243040"
            strokeWidth="1"
            className="tamv-flow-slow"
          />
          <text x="480" y="20" textAnchor="middle" fill="#66758A" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
            Realimentación verificada: BookPI → MD-X4 → Territorio
          </text>

          {/* Federation branches from MD-X4 down to F1–F7 */}
          {nodes.map((n, i) => {
            const x = 96 + i * 128;
            const y = 242;
            const color = nodeColor(n.estado);
            const pathId = `fed-edge-${n.id}`;
            const d = `M ${mdx.x} ${mdx.y + 30} C ${mdx.x} 164, ${x} 164, ${x} ${y - 26}`;
            const active = n.estado === 'cerrado';
            return (
              <g key={n.id}>
                <path
                  id={pathId}
                  d={d}
                  fill="none"
                  stroke={n.estado === 'abierto' ? '#DC2626' : n.estado === 'semiabierto' ? '#D97706' : '#263545'}
                  strokeWidth={n.estado === 'abierto' ? 1.6 : 1.1}
                  className={active ? 'tamv-flow-slow' : undefined}
                />
                {active && (
                  <circle r="2.5" fill={color} opacity="0.85">
                    <animateMotion
                      dur={`${2.8 + (i % 3) * 0.6}s`}
                      repeatCount="indefinite"
                      begin={`${i * 0.35}s`}
                    >
                      <mpath href={`#${pathId}`} />
                    </animateMotion>
                  </circle>
                )}
              </g>
            );
          })}

          {/* Pipeline Stage Nodes */}
          {PIPELINE_STAGES.map((stage) => {
            const st = stepMap.get(stage.id);
            const border =
              st === 'ok'
                ? '#2DD4BF'
                : st === 'bloqueado' || st === 'error'
                ? '#DC2626'
                : running
                ? '#D4A853'
                : '#2E3A4A';
            return (
              <g
                key={stage.id}
                transform={`translate(${stage.x}, ${stage.y})`}
                onClick={() => onNavigate(stage.target)}
                className="cursor-pointer"
              >
                <rect
                  x={-62}
                  y={-30}
                  width={124}
                  height={60}
                  rx={8}
                  fill="#0F141B"
                  stroke={border}
                  strokeWidth={st ? 1.8 : 1.1}
                />
                <text
                  y={-4}
                  textAnchor="middle"
                  fill="#EEF2F6"
                  fontSize="12.5"
                  fontWeight="600"
                  fontFamily="Bricolage Grotesque, sans-serif"
                >
                  {stage.label}
                </text>
                <text
                  y={14}
                  textAnchor="middle"
                  fill="#93A1B3"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {stage.sub}
                </text>
              </g>
            );
          })}

          {/* 7 Federation Circuit Breaker Nodes */}
          {nodes.map((n, i) => {
            const x = 96 + i * 128;
            const y = 242;
            const color = nodeColor(n.estado);
            const secs = remainingSec(n);

            return (
              <g
                key={n.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onNavigate('federacion')}
                className="cursor-pointer"
              >
                <rect
                  x={-52}
                  y={-26}
                  width={104}
                  height={56}
                  rx={7}
                  fill="#0F141B"
                  stroke={color}
                  strokeOpacity={n.estado === 'cerrado' ? 0.5 : 0.95}
                  strokeWidth={n.estado === 'abierto' ? 1.8 : 1.1}
                />
                <text
                  y={-7}
                  textAnchor="middle"
                  fill="#D4A853"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {n.id}
                </text>
                <text
                  y={8}
                  textAnchor="middle"
                  fill="#EEF2F6"
                  fontSize="10.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {n.nombre}
                </text>
                <text
                  y={22}
                  textAnchor="middle"
                  fill={color}
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {secs !== null ? `abierto ${secs}s` : `${n.estado} · ${n.entregas}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      )}
    </div>
  );
}
