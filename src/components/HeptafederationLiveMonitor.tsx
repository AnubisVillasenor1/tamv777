import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { kernelApi, type LiveFederationNode, type LiveKernelState } from '../lib/runtimeApi';

interface HeptafederationLiveMonitorProps {
  kernel: LiveKernelState;
  onKernelUpdate: (next: LiveKernelState) => void;
}

type AlertSeverity = 'critica' | 'atencion' | 'recuperada';
type AlertFilter = 'todas' | 'activas' | 'criticas' | 'recuperadas';

interface LiveMonitorAlert {
  id: string;
  ts: string;
  nodeId: string;
  nodeName: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  downstream: string[];
  acknowledged: boolean;
  resolved: boolean;
  rdmAlertId?: string;
}

interface TelemetryPoint {
  hora: string;
  disponibilidad: number;
  alertasActivas: number;
  latenciaMs: number;
}

const DOWNSTREAM_MAP: Record<string, string[]> = {
  F1: ['F2', 'F3', 'F4', 'F5', 'F6', 'F7'],
  F2: ['F3', 'F4', 'F5'],
  F3: ['F1', 'F2', 'F6'],
  F4: ['F5', 'F7'],
  F5: ['F6'],
  F6: ['F7'],
  F7: ['F6'],
};

function formatClock(date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

export function HeptafederationLiveMonitor({
  kernel,
  onKernelUpdate,
}: HeptafederationLiveMonitorProps) {
  const [monitoring, setMonitoring] = useState(true);
  const [intervalMs, setIntervalMs] = useState(2000);
  const [autoAlertsEnabled, setAutoAlertsEnabled] = useState(true);
  const [emitToRdm, setEmitToRdm] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('F1');
  const [stormActive, setStormActive] = useState(false);
  const [simBusy, setSimBusy] = useState(false);
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('todas');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [alerts, setAlerts] = useState<LiveMonitorAlert[]>([]);
  const [nodeLatencies, setNodeLatencies] = useState<Record<string, number>>(() =>
    Object.fromEntries(kernel.nodos.map((n, idx) => [n.id, 18 + idx * 7]))
  );
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>(() => {
    const initialAvail = Math.round(
      (kernel.nodos.filter((n) => n.estado === 'cerrado').length / Math.max(1, kernel.nodos.length)) * 100
    );
    return Array.from({ length: 12 }, (_, idx) => {
      const d = new Date(Date.now() - (11 - idx) * 2000);
      return {
        hora: formatClock(d),
        disponibilidad: initialAvail,
        alertasActivas: 0,
        latenciaMs: 28 + (idx % 4) * 5,
      };
    });
  });

  const prevStatesRef = useRef<Record<string, LiveFederationNode['estado']>>(
    Object.fromEntries(kernel.nodos.map((n) => [n.id, n.estado]))
  );
  const alertsRef = useRef<LiveMonitorAlert[]>(alerts);
  alertsRef.current = alerts;
  const latestKernelRef = useRef(kernel);
  latestKernelRef.current = kernel;

  const pushAutoAlert = useCallback(
    async (
      node: LiveFederationNode,
      severity: AlertSeverity,
      title: string,
      detail: string,
      persistRdm: boolean
    ) => {
      const alertId = `MON-${Date.now().toString(36).toUpperCase()}-${node.id}`;
      let rdmAlertId: string | undefined;

      if (persistRdm && severity === 'critica') {
        try {
          const res = await kernelApi.createAlert({
            rol: 'operador',
            titulo: `[Auto ${node.id}] ${title}`,
            nivel: 'critica',
            territorio: 'Real del Monte',
            descripcion: detail,
          });
          onKernelUpdate(res.state);
          rdmAlertId = res.alerta.id;
        } catch {
          // Keep local live monitor alert even if RDM-TOS persistence is unavailable
        }
      }

      setAlerts((prev) => {
        if (severity === 'recuperada') {
          const updated = prev.map((a) =>
            a.nodeId === node.id && !a.resolved ? { ...a, resolved: true } : a
          );
          return [
            {
              id: alertId,
              ts: formatClock(),
              nodeId: node.id,
              nodeName: node.nombre,
              severity,
              title,
              detail,
              downstream: [],
              acknowledged: true,
              resolved: true,
              rdmAlertId,
            },
            ...updated,
          ].slice(0, 60);
        }

        return [
          {
            id: alertId,
            ts: formatClock(),
            nodeId: node.id,
            nodeName: node.nombre,
            severity,
            title,
            detail,
            downstream: DOWNSTREAM_MAP[node.id] ?? [],
            acknowledged: false,
            resolved: false,
            rdmAlertId,
          },
          ...prev,
        ].slice(0, 60);
      });
    },
    [onKernelUpdate]
  );

  // Detect real state transitions (closed -> semiabierto/abierto -> closed)
  useEffect(() => {
    if (!autoAlertsEnabled) {
      prevStatesRef.current = Object.fromEntries(kernel.nodos.map((n) => [n.id, n.estado]));
      return;
    }

    for (const node of kernel.nodos) {
      const prev = prevStatesRef.current[node.id];
      if (prev && prev !== node.estado) {
        if (node.estado === 'abierto') {
          const affected = (DOWNSTREAM_MAP[node.id] ?? []).join(', ') || 'ninguno';
          void pushAutoAlert(
            node,
            'critica',
            `Desconexión detectada en ${node.nombre}`,
            `Circuit breaker abierto (${node.fallos}/${node.umbral} fallos). Tráfico aislado; federaciones impactadas: ${affected}.`,
            emitToRdm
          );
        } else if (node.estado === 'semiabierto') {
          void pushAutoAlert(
            node,
            'atencion',
            `Recuperación parcial en ${node.nombre}`,
            `El nodo pasó a modo semiabierto y está aceptando tráfico de sonda.`,
            false
          );
        } else if (node.estado === 'cerrado' && (prev === 'abierto' || prev === 'semiabierto')) {
          void pushAutoAlert(
            node,
            'recuperada',
            `Nodo reconectado: ${node.nombre}`,
            `El circuit breaker volvió a estado cerrado y el heartbeat se normalizó.`,
            false
          );
        }
      }
      prevStatesRef.current[node.id] = node.estado;
    }
  }, [kernel.nodos, autoAlertsEnabled, emitToRdm, pushAutoAlert]);

  // Continuous real-time heartbeat sampler
  useEffect(() => {
    if (!monitoring) return;

    const timer = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      const currentKernel = latestKernelRef.current;

      // Refresh from server if any open breaker cooldown expired
      const expired = currentKernel.nodos.some(
        (n) => n.estado === 'abierto' && n.abiertoHasta && currentNow >= n.abiertoHasta
      );
      if (expired) {
        void kernelApi.getState().then(onKernelUpdate).catch(() => {});
      }

      const nextLatencies: Record<string, number> = {};
      let sumLat = 0;
      let onlineCount = 0;
      for (const n of currentKernel.nodos) {
        if (n.estado === 'abierto') {
          nextLatencies[n.id] = 0;
        } else if (n.estado === 'semiabierto') {
          const lat = 140 + Math.floor(Math.random() * 110);
          nextLatencies[n.id] = lat;
          sumLat += lat;
          onlineCount += 0.5;
        } else {
          const lat = 16 + Math.floor(Math.random() * 28) + (n.fallos > 0 ? 45 : 0);
          nextLatencies[n.id] = lat;
          sumLat += lat;
          onlineCount += 1;
        }
      }
      setNodeLatencies(nextLatencies);

      const availability = Math.round((onlineCount / Math.max(1, currentKernel.nodos.length)) * 100);
      const avgLat = Math.round(sumLat / Math.max(1, currentKernel.nodos.filter((n) => n.estado !== 'abierto').length));
      const activeAlertCount = alertsRef.current.filter((a) => !a.resolved && a.severity !== 'recuperada').length;

      setTelemetry((prev) => [
        ...prev.slice(-23),
        {
          hora: formatClock(new Date(currentNow)),
          disponibilidad: availability,
          alertasActivas: activeAlertCount,
          latenciaMs: Number.isFinite(avgLat) ? avgLat : 0,
        },
      ]);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [monitoring, intervalMs, onKernelUpdate]);

  // Optional random intermittency storm simulation
  useEffect(() => {
    if (!stormActive) return;
    const stormTimer = window.setInterval(() => {
      const nodes = latestKernelRef.current.nodos;
      if (nodes.length === 0) return;
      const target = nodes[Math.floor(Math.random() * nodes.length)];
      if (target.estado === 'abierto') return;
      void kernelApi
        .transmitNode({
          federationId: target.id,
          mensaje: 'Sonda automática durante tormenta de intermitencia',
          simularFallo: true,
        })
        .then((res) => onKernelUpdate(res.state))
        .catch(() => {});
    }, 1800);
    return () => window.clearInterval(stormTimer);
  }, [stormActive, onKernelUpdate]);

  const disconnectNode = async (nodeId: string) => {
    setSimBusy(true);
    try {
      const target = latestKernelRef.current.nodos.find((n) => n.id === nodeId);
      const attempts = target ? Math.max(1, target.umbral - target.fallos) : 3;
      let latestState = latestKernelRef.current;
      for (let i = 0; i < attempts; i += 1) {
        const res = await kernelApi.transmitNode({
          federationId: nodeId,
          mensaje: `Simulación de desconexión automática (${i + 1}/${attempts})`,
          simularFallo: true,
        });
        latestState = res.state;
        onKernelUpdate(latestState);
        if (latestState.nodos.find((n) => n.id === nodeId)?.estado === 'abierto') {
          break;
        }
      }
    } finally {
      setSimBusy(false);
    }
  };

  const simulateCascadeOutage = async () => {
    setSimBusy(true);
    try {
      for (const nodeId of ['F1', 'F4', 'F5']) {
        await disconnectNode(nodeId);
        await new Promise((r) => setTimeout(r, 300));
      }
    } finally {
      setSimBusy(false);
    }
  };

  const reconnectAll = async () => {
    setStormActive(false);
    setSimBusy(true);
    try {
      const next = await kernelApi.resetNodes();
      onKernelUpdate(next);
    } finally {
      setSimBusy(false);
    }
  };

  const reconnectSingle = async (nodeId: string) => {
    setSimBusy(true);
    try {
      const next = await kernelApi.resetNodes(nodeId);
      onKernelUpdate(next);
    } finally {
      setSimBusy(false);
    }
  };

  const acknowledgeAlert = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
  };

  const clearResolvedAlerts = () => {
    setAlerts((prev) => prev.filter((a) => !a.resolved));
  };

  const stats = useMemo(() => {
    const total = Math.max(1, kernel.nodos.length);
    const online = kernel.nodos.filter((n) => n.estado === 'cerrado').length;
    const degraded = kernel.nodos.filter((n) => n.estado === 'semiabierto').length;
    const disconnected = kernel.nodos.filter((n) => n.estado === 'abierto').length;
    const activeAlerts = alerts.filter((a) => !a.resolved && a.severity !== 'recuperada').length;
    const unackAlerts = alerts.filter((a) => !a.acknowledged && !a.resolved).length;
    return {
      total,
      online,
      degraded,
      disconnected,
      availability: Math.round(((online + degraded * 0.5) / total) * 100),
      activeAlerts,
      unackAlerts,
    };
  }, [kernel.nodos, alerts]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (alertFilter === 'activas') return !a.resolved && a.severity !== 'recuperada';
      if (alertFilter === 'criticas') return a.severity === 'critica';
      if (alertFilter === 'recuperadas') return a.severity === 'recuperada';
      return true;
    });
  }, [alerts, alertFilter]);

  return (
    <section className="space-y-6 rounded-xl border border-border-hairline bg-surface p-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border-hairline pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-gold">
            <Activity className={`h-3.5 w-3.5 ${monitoring ? 'text-teal' : 'text-ink-subtle'}`} />
            <span>
              Monitoreo en tiempo real · {monitoring ? `pulso cada ${intervalMs / 1000}s` : 'en pausa'}
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Centro de alertas automáticas ante desconexiones
          </h2>
          <p className="text-xs text-ink-muted max-w-[68ch]">
            Supervisa el estado vivo de F1–F7, detecta transiciones a circuito abierto y dispara alertas automáticas con trazabilidad de federaciones afectadas y opción de emisión real en RDM-TOS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Intervalo de monitoreo"
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
            className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-xs font-mono text-ink focus:border-gold focus:outline-none"
          >
            <option value={1000}>Cada 1s</option>
            <option value={2000}>Cada 2s</option>
            <option value={4000}>Cada 4s</option>
          </select>

          <button
            type="button"
            onClick={() => setMonitoring((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-obsidian px-3 py-1.5 text-xs font-medium text-ink hover:border-gold cursor-pointer"
          >
            {monitoring ? <Pause className="h-3.5 w-3.5 text-gold" /> : <Play className="h-3.5 w-3.5 text-teal" />}
            <span>{monitoring ? 'Pausar' : 'Reanudar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoAlertsEnabled((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              autoAlertsEnabled
                ? 'border-teal/50 bg-teal/10 text-teal'
                : 'border-border-hairline bg-obsidian text-ink-subtle'
            }`}
          >
            {autoAlertsEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            <span>Alertas auto: {autoAlertsEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-border-hairline bg-obsidian p-4">
          <div className="text-[11px] font-mono text-ink-subtle">Disponibilidad</div>
          <div
            className={`mt-1 font-display text-3xl font-semibold tabular-nums ${
              stats.availability === 100
                ? 'text-teal'
                : stats.availability >= 65
                  ? 'text-gold'
                  : 'text-[#F87171]'
            }`}
          >
            {stats.availability}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-ink-subtle">
            {stats.online}/{stats.total} nodos en línea
          </div>
        </div>

        <div className="rounded-lg border border-border-hairline bg-obsidian p-4">
          <div className="text-[11px] font-mono text-ink-subtle">Desconectados</div>
          <div
            className={`mt-1 font-display text-3xl font-semibold tabular-nums ${
              stats.disconnected > 0 ? 'text-[#F87171]' : 'text-ink'
            }`}
          >
            {stats.disconnected}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-ink-subtle">
            {stats.degraded} en semiabierto
          </div>
        </div>

        <div className="rounded-lg border border-border-hairline bg-obsidian p-4">
          <div className="text-[11px] font-mono text-ink-subtle">Alertas activas</div>
          <div
            className={`mt-1 font-display text-3xl font-semibold tabular-nums ${
              stats.activeAlerts > 0 ? 'text-gold' : 'text-ink'
            }`}
          >
            {stats.activeAlerts}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-ink-subtle">
            {stats.unackAlerts} sin reconocer
          </div>
        </div>

        <div className="rounded-lg border border-border-hairline bg-obsidian p-4">
          <div className="text-[11px] font-mono text-ink-subtle">Tormenta de fallos</div>
          <div className="mt-1 font-display text-3xl font-semibold text-ink">
            {stormActive ? 'Activa' : 'Inactiva'}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-ink-subtle">
            RDM-TOS auto: {emitToRdm ? 'sí' : 'solo local'}
          </div>
        </div>
      </div>

      {/* Simulation Controls */}
      <div className="rounded-lg border border-border-hairline bg-obsidian p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Nodo objetivo para simulación"
            value={selectedNodeId}
            onChange={(e) => setSelectedNodeId(e.target.value)}
            className="rounded-md border border-border-hairline bg-surface px-2.5 py-1.5 text-xs font-mono text-ink focus:border-gold focus:outline-none"
          >
            {kernel.nodos.map((n) => (
              <option key={n.id} value={n.id}>
                {n.id} · {n.nombre}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={simBusy}
            onClick={() => void disconnectNode(selectedNodeId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/60 bg-[#DC2626]/10 px-3 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/20 disabled:opacity-50 cursor-pointer"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>Simular desconexión</span>
          </button>

          <button
            type="button"
            disabled={simBusy}
            onClick={() => void simulateCascadeOutage()}
            className="inline-flex items-center gap-1.5 rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold hover:bg-gold/20 disabled:opacity-50 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Cascada F1→F4→F5</span>
          </button>

          <button
            type="button"
            onClick={() => setStormActive((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              stormActive
                ? 'border-[#DC2626] bg-[#DC2626]/20 text-[#F87171]'
                : 'border-border-strong bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{stormActive ? 'Detener tormenta' : 'Intermitencia aleatoria'}</span>
          </button>

          <button
            type="button"
            disabled={simBusy}
            onClick={() => void reconnectAll()}
            className="inline-flex items-center gap-1.5 rounded-md border border-teal/50 bg-teal/10 px-3 py-1.5 text-xs font-medium text-teal hover:bg-teal/20 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reconectar todos</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
          <input
            type="checkbox"
            checked={emitToRdm}
            onChange={(e) => setEmitToRdm(e.target.checked)}
            className="accent-gold"
          />
          <span>Registrar alertas críticas también en RDM-TOS</span>
        </label>
      </div>

      {/* Main Split: Availability Chart + Live Alert Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-lg border border-border-hairline bg-obsidian p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-ink-muted">Evolución de disponibilidad (%) y alertas activas</span>
              <span className="text-teal">Últimas {telemetry.length} muestras</span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={telemetry} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="availGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="alertGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DC2626" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#DC2626" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                  <XAxis dataKey="hora" tick={{ fontSize: 10, fill: '#94A3B8' }} minTickGap={24} />
                  <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 10, fill: '#F87171' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F1117',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="disponibilidad"
                    name="Disponibilidad %"
                    stroke="#14B8A6"
                    strokeWidth={2}
                    fill="url(#availGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    yAxisId="right"
                    type="stepAfter"
                    dataKey="alertasActivas"
                    name="Alertas activas"
                    stroke="#F87171"
                    strokeWidth={1.5}
                    fill="url(#alertGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Compact Live Node Status Matrix */}
          <div className="rounded-lg border border-border-hairline bg-obsidian overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline bg-surface text-[11px] font-mono text-ink-subtle">
                  <tr>
                    <th className="px-3.5 py-2.5">Nodo</th>
                    <th className="px-3.5 py-2.5">Estado</th>
                    <th className="px-3.5 py-2.5 text-right">Latencia</th>
                    <th className="px-3.5 py-2.5 text-right">Fallos</th>
                    <th className="px-3.5 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline font-mono">
                  {kernel.nodos.map((n) => {
                    const isOpen = n.estado === 'abierto';
                    const isHalf = n.estado === 'semiabierto';
                    const lat = nodeLatencies[n.id] ?? 0;
                    const remSec =
                      isOpen && n.abiertoHasta ? Math.max(0, Math.ceil((n.abiertoHasta - nowMs) / 1000)) : 0;
                    return (
                      <tr key={n.id} className="hover:bg-surface/60">
                        <td className="px-3.5 py-2 text-ink">
                          <span className="text-gold font-semibold mr-1.5">{n.id}</span>
                          <span className="font-sans text-ink-muted">{n.nombre}</span>
                        </td>
                        <td className="px-3.5 py-2">
                          <span
                            className={`inline-flex items-center gap-1.5 ${
                              isOpen ? 'text-[#F87171]' : isHalf ? 'text-gold' : 'text-teal'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isOpen ? 'bg-[#F87171]' : isHalf ? 'bg-gold' : 'bg-teal'
                              }`}
                            />
                            {isOpen ? `desconectado (${remSec}s)` : isHalf ? 'semiabierto' : 'en línea'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-ink-muted">
                          {isOpen ? 'TIMEOUT' : `${lat} ms`}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-ink">
                          {n.fallos}/{n.umbral}
                        </td>
                        <td className="px-3.5 py-2 text-right">
                          {isOpen ? (
                            <button
                              type="button"
                              disabled={simBusy}
                              onClick={() => void reconnectSingle(n.id)}
                              className="text-[11px] text-teal hover:underline cursor-pointer"
                            >
                              Reconectar
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={simBusy}
                              onClick={() => void disconnectNode(n.id)}
                              className="text-[11px] text-[#F87171] hover:underline cursor-pointer"
                            >
                              Desconectar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Live Automatic Alert Stream */}
        <div className="lg:col-span-5 rounded-lg border border-border-hairline bg-obsidian flex flex-col h-[476px]">
          <div className="border-b border-border-hairline p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'activas', label: 'Activas' },
                  { id: 'criticas', label: 'Críticas' },
                  { id: 'recuperadas', label: 'Recuperadas' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAlertFilter(f.id)}
                  className={`rounded px-2 py-1 text-[11px] font-mono cursor-pointer ${
                    alertFilter === f.id
                      ? 'bg-gold text-obsidian font-semibold'
                      : 'text-ink-muted hover:text-ink bg-surface'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {alerts.some((a) => a.resolved) && (
              <button
                type="button"
                onClick={clearResolvedAlerts}
                className="text-[11px] text-ink-subtle hover:text-ink cursor-pointer"
              >
                Limpiar resueltas
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {filteredAlerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-ink-subtle px-4">
                <CheckCircle2 className="h-6 w-6 text-teal/70" />
                <p className="text-xs">Sin alertas registradas en este filtro.</p>
                <p className="text-[11px]">
                  Pulsa «Simular desconexión» o «Cascada F1→F4→F5» para ver cómo se disparan alertas automáticas en vivo.
                </p>
              </div>
            ) : (
              filteredAlerts.map((a) => {
                const badgeClass =
                  a.severity === 'critica'
                    ? 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
                    : a.severity === 'atencion'
                      ? 'border-gold/50 bg-gold/10 text-gold'
                      : 'border-teal/40 bg-teal/10 text-teal';
                return (
                  <article
                    key={a.id}
                    className={`rounded-md border p-3 space-y-1.5 ${
                      a.resolved
                        ? 'border-border-hairline bg-surface/50 opacity-80'
                        : a.severity === 'critica'
                          ? 'border-[#DC2626]/40 bg-surface'
                          : 'border-border-hairline bg-surface'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span className={`rounded border px-1.5 py-0.5 uppercase ${badgeClass}`}>
                          {a.severity}
                        </span>
                        <span className="text-gold">{a.nodeId}</span>
                        <span className="text-ink-subtle">{a.ts}</span>
                      </div>
                      {a.rdmAlertId && (
                        <span className="font-mono text-[10px] text-teal">RDM {a.rdmAlertId}</span>
                      )}
                    </div>

                    <div className="flex items-start gap-2">
                      {a.severity === 'critica' ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#F87171] shrink-0 mt-0.5" />
                      ) : a.severity === 'recuperada' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal shrink-0 mt-0.5" />
                      ) : (
                        <Activity className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-xs font-semibold text-ink">{a.title}</h3>
                        <p className="text-[11px] leading-relaxed text-ink-muted">{a.detail}</p>
                      </div>
                    </div>

                    {!a.resolved && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border-hairline text-[11px]">
                        <div className="flex items-center gap-2">
                          {!a.acknowledged && (
                            <button
                              type="button"
                              onClick={() => acknowledgeAlert(a.id)}
                              className="text-gold hover:underline cursor-pointer"
                            >
                              Reconocer
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={simBusy}
                            onClick={() => void reconnectSingle(a.nodeId)}
                            className="text-teal hover:underline cursor-pointer"
                          >
                            Reconectar {a.nodeId}
                          </button>
                        </div>
                        {a.acknowledged && (
                          <span className="font-mono text-[10px] text-ink-subtle">reconocida</span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
