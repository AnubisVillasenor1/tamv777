import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Send,
  X,
  Zap,
} from 'lucide-react';
import { hypercoreApi, type HaalSnapshot } from '../../lib/hypercoreApi';
import { kernelApi, type LiveKernelState, type LivePipelineRun } from '../../lib/runtimeApi';
import type { LiveNavSection } from '../TopBar';
import { createTopologyScene, type TopologySceneController } from './buildTopologyScene';
import { CAMERA_PRESETS, FALLBACK_SUBSYSTEMS_24 } from './topologyData';
import type {
  CameraPresetId,
  LayerFilter,
  ProjectedLabel,
  SelectedTopologyEntity,
  TopologyNodeSpec,
  TrkiTopologySnapshot,
} from './topologyTypes';

interface Heptafederation3DProps {
  kernel: LiveKernelState;
  activeRun: LivePipelineRun | null;
  running: boolean;
  nowMs: number;
  repoCount?: number;
  onNavigate: (section: LiveNavSection) => void;
  onKernelUpdate?: (next: LiveKernelState) => void;
  compact?: boolean;
}

const LAYER_FILTERS: { id: LayerFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'causal', label: 'Causal' },
  { id: 'federations', label: 'F1–F7' },
  { id: 'runtimes', label: '14 Runtimes' },
  { id: 'subsystems', label: '24 TRKI' },
  { id: 'external', label: 'Externos' },
];

const SPEEDS = [0.5, 1, 2] as const;

export function Heptafederation3D({
  kernel,
  activeRun,
  running,
  nowMs,
  repoCount = 163,
  onNavigate,
  onKernelUpdate,
  compact = false,
}: Heptafederation3DProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<TopologySceneController | null>(null);

  const [haal, setHaal] = useState<HaalSnapshot | null>(null);
  const [trki, setTrki] = useState<TrkiTopologySnapshot | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [stats, setStats] = useState({
    activePackets: 0,
    activeEdges: 0,
    blockedEdges: 0,
    isSoftwareGl: false,
  });

  const [filter, setFilter] = useState<LayerFilter>('all');
  const [preset, setPreset] = useState<CameraPresetId>('orbital');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [showLabels, setShowLabels] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<TopologyNodeSpec | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sendingReal, setSendingReal] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const subsystems = trki?.ssac?.subsystems24 ?? FALLBACK_SUBSYSTEMS_24;

  // Hydrate HAAL + TRKI/SSAC live state
  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      try {
        const [haalRes, trkiRes] = await Promise.all([
          hypercoreApi.getState().catch(() => null),
          fetch('/api/trki/v1/state')
            .then((r) => (r.ok ? (r.json() as Promise<TrkiTopologySnapshot>) : null))
            .catch(() => null),
        ]);
        if (!active) return;
        if (haalRes) setHaal(haalRes);
        if (trkiRes) setTrki(trkiRes);
      } catch {
        // Keep scene live with kernel data even if secondary telemetry is offline
      }
    };
    void fetchAll();
    return () => {
      active = false;
    };
  }, [kernel.ledger.length]);

  // Mount Three.js scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    let ctrl: TopologySceneController | null = null;
    try {
      ctrl = createTopologyScene({
        container: mount,
        subsystems: FALLBACK_SUBSYSTEMS_24,
        repoCount,
        onSelectNode: (node) => {
          setSelectedNode(node);
          setActionMsg(null);
        },
        onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
        onStats: (nextStats) => setStats(nextStats),
        onContextLost: () => {
          setWebglError('Se perdió el contexto WebGL. Cambia a la vista 2D o recarga la sección.');
        },
      });
      controllerRef.current = ctrl;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? `No se pudo inicializar WebGL 3D (${err.message}).`
          : 'No se pudo inicializar WebGL 3D en este navegador.'
      );
    }

    return () => {
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, [repoCount]);

  // Push live state updates into the 3D scene without recreating WebGL
  useEffect(() => {
    controllerRef.current?.updateLiveState({
      kernel,
      activeRun,
      running,
      haal,
      trki,
      repoCount,
      nowMs,
    });
  }, [kernel, activeRun, running, haal, trki, repoCount, nowMs]);

  useEffect(() => {
    controllerRef.current?.setFilter(filter);
  }, [filter]);

  useEffect(() => {
    controllerRef.current?.setCameraPreset(preset);
  }, [preset]);

  useEffect(() => {
    controllerRef.current?.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    controllerRef.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => {
    controllerRef.current?.setShowLabels(showLabels);
  }, [showLabels]);

  useEffect(() => {
    controllerRef.current?.setSelectedId(selectedNode?.id ?? null);
  }, [selectedNode]);

  // Keyboard shortcut H to toggle bottom control dock, Escape to close inspector
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      } else if (e.key === 'Escape' && selectedNode) {
        setSelectedNode(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNode]);

  // Sync React fullscreen state with browser fullscreen API fallback
  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(document.fullscreenElement === wrapperRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setFullscreen((prev) => !prev);
      }
    } catch {
      setFullscreen((prev) => !prev);
    }
  };

  const selectedEntity = useMemo<SelectedTopologyEntity | null>(() => {
    if (!selectedNode) return null;
    const fedNode = selectedNode.federationId
      ? kernel.nodos.find((n) => n.id === selectedNode.federationId)
      : undefined;
    const runtime =
      selectedNode.kind === 'runtime'
        ? haal?.runtimes.find((r) => r.id === selectedNode.id)
        : undefined;
    const ssacState =
      selectedNode.kind === 'runtime' ? trki?.ssac?.states?.[selectedNode.id] : undefined;
    const ssacLeaseId =
      selectedNode.kind === 'runtime' ? trki?.ssac?.leases?.[selectedNode.id]?.leaseId : undefined;
    const subsystem =
      selectedNode.kind === 'subsystem'
        ? subsystems.find((s) => s.id === selectedNode.id)
        : undefined;
    const step =
      selectedNode.kind === 'causal' && selectedNode.stageKey
        ? activeRun?.traza.find((t) => t.etapa === selectedNode.stageKey)?.estado ?? 'idle'
        : undefined;

    return {
      spec: selectedNode,
      fedNode,
      runtime,
      ssacState,
      ssacLeaseId,
      subsystem,
      stageStatus: step,
    };
  }, [selectedNode, kernel.nodos, haal, trki, subsystems, activeRun]);

  const handleSendRealPacket = async (fedId: string) => {
    setSendingReal(true);
    setActionMsg(null);
    try {
      const res = await kernelApi.transmitNode({
        federationId: fedId,
        mensaje: `Pulso 3D interactivo hacia ${fedId}`,
        simularFallo: false,
      });
      onKernelUpdate?.(res.state);
      controllerRef.current?.fireBurst(fedId, res.outcome.ok ? 'normal' : 'fault');
      setActionMsg(res.outcome.detalle);
    } catch (err) {
      controllerRef.current?.fireBurst(fedId, 'fault');
      setActionMsg(err instanceof Error ? err.message : 'Error al transmitir paquete real.');
    } finally {
      setSendingReal(false);
    }
  };

  const containerHeightClass = fullscreen
    ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-0'
    : compact
    ? 'relative h-[480px] sm:h-[540px] w-full rounded-md border border-border-hairline/80'
    : 'relative h-[600px] sm:h-[680px] w-full rounded-md border border-border-hairline/80';

  if (webglError) {
    return (
      <div className="rounded-md border border-border-hairline bg-obsidian p-8 text-center space-y-3">
        <p className="font-display text-base font-semibold text-ink">
          Vista 3D no disponible en este entorno
        </p>
        <p className="text-xs text-ink-muted max-w-md mx-auto">{webglError}</p>
        <button
          type="button"
          onClick={() => setWebglError(null)}
          className="rounded-md border border-border-strong px-3.5 py-2 text-xs text-gold hover:border-gold cursor-pointer"
        >
          Reintentar carga WebGL
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={`${containerHeightClass} overflow-hidden bg-[#090C10] select-none`}>
      {/* Dedicated WebGL Mount Container (isolated from React HUD siblings) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Projected 2D Semantic Labels (toggleable, clickable, non-blocking) */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {labels.map((lbl) => {
            if (!lbl.visible) return null;
            const isSelected = selectedNode?.id === lbl.id;
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => {
                  const found = controllerRef.current?.getNodes().find((n) => n.id === lbl.id);
                  if (found) {
                    setSelectedNode(found);
                    setActionMsg(null);
                    controllerRef.current?.fireBurst(found.id, 'normal');
                  }
                }}
                style={{
                  transform: `translate(-50%, -100%) translate(${lbl.x}px, ${lbl.y}px)`,
                }}
                className={`pointer-events-auto absolute top-0 left-0 flex flex-col items-center cursor-pointer transition-opacity ${
                  lbl.dimmed ? 'opacity-20 hover:opacity-95' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <span
                  className={`block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap ${
                    isSelected
                      ? 'border-gold/80 bg-[#0b1220]/90 text-gold'
                      : 'border-white/12 bg-[#0b1220]/72 text-ink'
                  }`}
                >
                  {lbl.label}
                </span>
                {lbl.sub && lbl.kind !== 'subsystem' && (
                  <span
                    className="mt-0.5 block text-[9px] text-ink-muted whitespace-nowrap"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
                  >
                    {lbl.sub}
                  </span>
                )}
                <span
                  className="mt-0.5 block h-2 w-px"
                  style={{ backgroundColor: lbl.color, opacity: 0.7 }}
                />
                <span
                  className="block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: lbl.color }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Top-Left HUD Badge (zero backdrop-blur over WebGL, zero pills) */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-[#212A36] bg-[#090C10]/88 px-3 py-2 space-y-0.5 max-w-[min(360px,80vw)]">
        <div className="font-display text-xs font-semibold text-ink">
          Heptafederación TAMV · Flujo 3D en tiempo real
        </div>
        <div className="font-mono text-[10px] text-ink-subtle tabular-nums">
          {stats.activePackets} paquetes · {stats.activeEdges} enlaces activos
          {stats.blockedEdges > 0 ? ` · ${stats.blockedEdges} bloqueados` : ''}
          {haal && haal.emergencyPlan !== 'NORMAL' ? ` · ${haal.emergencyPlan}` : ''}
        </div>
        <div className="text-[10px] text-ink-subtle">
          Arrastra para rotar · Rueda para acercar · Clic en un nodo para inspeccionar
        </div>
      </div>

      {/* Top-Right Compact Fullscreen Button */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#212A36] bg-[#090C10]/88 text-ink-muted hover:text-gold hover:border-gold/60 cursor-pointer transition-colors"
        >
          {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Click-Triggered Node Inspector (Bottom-Left above dock, zero occlusion when idle) */}
      {selectedEntity && (
        <div className="absolute left-3 bottom-20 z-30 w-[min(340px,90vw)] rounded-md border border-border-strong bg-[#0F141B]/95 p-3.5 space-y-2.5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] text-gold">
                {selectedEntity.spec.kind.toUpperCase()}
                {selectedEntity.spec.federationId ? ` · ${selectedEntity.spec.federationId}` : ''}
                {selectedEntity.fedNode ? ` · ${selectedEntity.fedNode.estado}` : ''}
                {selectedEntity.ssacState ? ` · ${selectedEntity.ssacState}` : ''}
              </div>
              <h3 className="font-display text-sm font-semibold text-ink leading-snug">
                {selectedEntity.spec.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              aria-label="Cerrar inspector"
              className="rounded p-1 text-ink-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            {selectedEntity.spec.description}
          </p>

          {(selectedEntity.fedNode || selectedEntity.runtime || selectedEntity.subsystem) && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-border-hairline pt-2 font-mono text-[10px] tabular-nums">
              {selectedEntity.fedNode && (
                <>
                  <div>
                    <dt className="text-ink-subtle">Entregas / Fallos</dt>
                    <dd className="text-ink">
                      {selectedEntity.fedNode.entregas} / {selectedEntity.fedNode.fallos} ({selectedEntity.fedNode.umbral})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Zona</dt>
                    <dd className="text-ink">{selectedEntity.fedNode.zona}</dd>
                  </div>
                </>
              )}
              {selectedEntity.runtime && (
                <>
                  <div>
                    <dt className="text-ink-subtle">Dualidad / Slots</dt>
                    <dd className="text-teal">
                      {selectedEntity.runtime.dualityMode} · {selectedEntity.runtime.activeSlots}/{selectedEntity.runtime.maxConcurrency}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Aislamiento</dt>
                    <dd className="text-ink">{selectedEntity.runtime.isolation}</dd>
                  </div>
                </>
              )}
              {selectedEntity.ssacLeaseId && (
                <div className="col-span-2">
                  <dt className="text-ink-subtle">Lease SCL Ed25519</dt>
                  <dd className="text-gold truncate">{selectedEntity.ssacLeaseId}</dd>
                </div>
              )}
              {selectedEntity.subsystem && (
                <div className="col-span-2">
                  <dt className="text-ink-subtle">Estado real</dt>
                  <dd className="text-ink">{selectedEntity.subsystem.status}</dd>
                </div>
              )}
            </dl>
          )}

          {actionMsg && (
            <div className="rounded border border-border-hairline bg-[#090C10] px-2.5 py-1.5 font-mono text-[10px] text-teal">
              {actionMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {selectedEntity.spec.federationId && selectedEntity.spec.kind === 'federation' && onKernelUpdate ? (
              <button
                type="button"
                disabled={sendingReal}
                onClick={() => void handleSendRealPacket(selectedEntity.spec.federationId!)}
                className="inline-flex items-center gap-1 rounded bg-teal/15 border border-teal/40 px-2.5 py-1.5 text-[11px] font-medium text-teal hover:bg-teal/25 cursor-pointer disabled:opacity-60"
              >
                <Send className="h-3 w-3" />
                <span>{sendingReal ? 'Enviando...' : 'Transmitir real'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => controllerRef.current?.fireBurst(selectedEntity.spec.id, 'normal')}
                className="inline-flex items-center gap-1 rounded bg-gold/15 border border-gold/40 px-2.5 py-1.5 text-[11px] font-medium text-gold hover:bg-gold/25 cursor-pointer"
              >
                <Zap className="h-3 w-3" />
                <span>Enviar pulso 3D</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(selectedEntity.spec.targetSection)}
              className="inline-flex items-center gap-1 rounded border border-border-strong px-2.5 py-1.5 text-[11px] text-ink hover:border-gold hover:text-gold cursor-pointer"
            >
              <span>Abrir módulo</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[min(940px,96vw)] w-auto">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-[#212A36] bg-[#0F141B]/92 px-3 py-1 font-mono text-[10px] text-ink-muted hover:text-gold cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          <span>{dockOpen ? 'Ocultar controles (H)' : 'Mostrar controles (H)'}</span>
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-md border border-[#212A36] bg-[#0F141B]/92 px-3 py-2">
            {/* Layer Filters */}
            <div className="flex items-center gap-1 flex-wrap justify-center">
              {LAYER_FILTERS.map((lf) => (
                <button
                  key={lf.id}
                  type="button"
                  onClick={() => setFilter(lf.id)}
                  className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    filter === lf.id
                      ? 'bg-gold text-obsidian'
                      : 'text-ink-muted hover:text-ink hover:bg-[#151C25]'
                  }`}
                >
                  {lf.label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-[#212A36]" />

            {/* Camera Presets */}
            <div className="flex items-center gap-1 flex-wrap justify-center">
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => setPreset(cp.id)}
                  className={`rounded px-2 py-1 text-[11px] font-mono whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    preset === cp.id
                      ? 'bg-teal/20 text-teal border border-teal/40'
                      : 'text-ink-subtle hover:text-ink border border-transparent'
                  }`}
                >
                  {cp.label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-[#212A36]" />

            {/* Playback & Burst Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded border border-[#2E3A4A] px-2 py-1 text-[11px] text-ink hover:border-gold hover:text-gold cursor-pointer whitespace-nowrap"
              >
                {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{playing ? 'Pausa' : 'Reanudar'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
                  setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
                }}
                className="rounded border border-[#2E3A4A] px-2 py-1 font-mono text-[11px] tabular-nums text-ink-muted hover:text-ink hover:border-gold cursor-pointer whitespace-nowrap"
                title="Cambiar velocidad de flujo"
              >
                {speed}×
              </button>

              <button
                type="button"
                onClick={() => controllerRef.current?.fireBurst(undefined, 'causal')}
                className="inline-flex items-center gap-1 rounded border border-teal/40 bg-teal/10 px-2 py-1 text-[11px] font-medium text-teal hover:bg-teal/20 cursor-pointer whitespace-nowrap"
              >
                <Zap className="h-3 w-3" />
                <span>Ráfaga</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLabels((s) => !s)}
                aria-label={showLabels ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}
                title={showLabels ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}
                className="inline-flex items-center justify-center rounded border border-[#2E3A4A] p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
