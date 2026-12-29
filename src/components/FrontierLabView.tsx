import { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  Lock,
  Network,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  frontierApi,
  type AdaptiveDecision,
  type FrontierSnapshot,
  type GraphRagResult,
  type ProvenanceSeal,
} from '../lib/frontierApi';

type FrontierTab = 'sellos' | 'antifragilidad' | 'observabilidad' | 'ml_graphrag' | 'agentes_mcp';

export function FrontierLabView() {
  const [tab, setTab] = useState<FrontierTab>('sellos');
  const [snap, setSnap] = useState<FrontierSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Seals & Merkle state
  const [creator, setCreator] = useState('Edwin O. Castillo Trejo');
  const [sealAction, setSealAction] = useState('c2pa.published');
  const [sealContent, setSealContent] = useState(
    'Informe de verificación soberana TAMV Atlas con anclaje RFC 6962, firma Ed25519 y compromiso SHA3-512.'
  );
  const [aiGenerated, setAiGenerated] = useState(false);
  const [lastSeal, setLastSeal] = useState<{ seal: ProvenanceSeal; verified: boolean } | null>(null);
  const [merkleVerifyMsg, setMerkleVerifyMsg] = useState<string | null>(null);

  // EIP-4844 Blob calculator state
  const [payloadKb, setPayloadKb] = useState(512);
  const [compressionRatio, setCompressionRatio] = useState(4);
  const [blobOut, setBlobOut] = useState<{
    compressedKb: number;
    blobsNeeded: number;
    utilizationPct: number;
    savingsPct: number;
    fitsSingleBlock: boolean;
  } | null>(null);

  // Antifragility state
  const [errRate, setErrRate] = useState(2.2);
  const [tokRatio, setTokRatio] = useState(1.8);
  const [driftScore, setDriftScore] = useState(0.35);
  const [latP95, setLatP95] = useState(650);
  const [adaptiveOut, setAdaptiveOut] = useState<AdaptiveDecision | null>(null);

  // GraphRAG state
  const [ragQuery, setRagQuery] = useState('Como sellan FIPS 204 y Rekor a TAMV con observabilidad OTel');
  const [ragHops, setRagHops] = useState(2);
  const [ragResult, setRagResult] = useState<GraphRagResult | null>(null);

  // MoE VRAM Calculator state
  const [totalParamsB, setTotalParamsB] = useState(32);
  const [activeParamsB, setActiveParamsB] = useState(8);
  const [quantBits, setQuantBits] = useState<4 | 8 | 16>(4);
  const [contextTokens, setContextTokens] = useState(16384);
  const [vramOut, setVramOut] = useState<{
    weightsGb: number;
    kvCacheGb: number;
    totalVramGb: number;
    activationSavingsPct: number;
    fitsConsumer16Gb: boolean;
    fitsWorkstation24Gb: boolean;
  } | null>(null);

  // MCP JSON-RPC Console state
  const [mcpTool, setMcpTool] = useState('tamv_graphrag_query');
  const [mcpArgsText, setMcpArgsText] = useState(
    JSON.stringify({ query: 'antifragilidad circuit breaker eBPF', hops: 2 }, null, 2)
  );
  const [mcpOutput, setMcpOutput] = useState<string | null>(null);

  useEffect(() => {
    void frontierApi
      .getState()
      .then(setSnap)
      .catch((e) => setError(e instanceof Error ? e.message : 'Error cargando Frontier Core'));
  }, []);

  const handleCreateSeal = async () => {
    setError(null);
    try {
      const res = await frontierApi.createSeal({ creator, action: sealAction, content: sealContent, aiGenerated });
      setLastSeal({ seal: res.seal, verified: res.verified });
      setSnap(res.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo generar el sello.');
    }
  };

  const handleVerifyMerkle = async (idx: number) => {
    setError(null);
    try {
      const res = await frontierApi.verifyMerkle(idx);
      setMerkleVerifyMsg(
        res.ok
          ? `Índice #${res.index} VERIFICADO · ${res.proof.length} pasos Merkle · firma Ed25519 válida.`
          : `Índice #${res.index} INVÁLIDO.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error verificando prueba Merkle.');
    }
  };

  const handleCalcBlob = async () => {
    try {
      setBlobOut(await frontierApi.calcBlobEconomics({ payloadKb, compressionRatio }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error en cálculo EIP-4844.');
    }
  };

  const handleEvalAntifragile = async (recordStress: boolean) => {
    setError(null);
    try {
      const res = await frontierApi.evalAntifragile({
        errorRatePct: errRate,
        tokenVelocityRatio: tokRatio,
        semanticDriftScore: driftScore,
        latencyP95Ms: latP95,
        recordStress,
      });
      setAdaptiveOut(res.decision);
      setSnap(res.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error evaluando antifragilidad.');
    }
  };

  const handleRunGraphRag = async () => {
    setError(null);
    try {
      const res = await frontierApi.runGraphRag({ query: ragQuery, hops: ragHops });
      setRagResult(res.result);
      setSnap(res.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error ejecutando GraphRAG.');
    }
  };

  const handleCalcMoe = async () => {
    try {
      setVramOut(await frontierApi.calcMoeVram({ totalParamsB, activeParamsB, quantBits, contextTokens }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error calculando VRAM.');
    }
  };

  const handleRunMcp = async (method: 'tools/list' | 'tools/call') => {
    setError(null);
    try {
      if (method === 'tools/list') {
        const res = await frontierApi.callMcp('tools/list');
        setMcpOutput(JSON.stringify(res, null, 2));
      } else {
        const parsed = JSON.parse(mcpArgsText) as Record<string, unknown>;
        const res = await frontierApi.callMcp('tools/call', { name: mcpTool, arguments: parsed });
        setMcpOutput(JSON.stringify(res, null, 2));
        setSnap(await frontierApi.getState());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error ejecutando llamada MCP.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8 pb-20">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-border-hairline pb-8">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-mono text-gold">
            Investigación global fusionada · RFC 6962 · C2PA 2.x · FIPS 203/204/205 · OTel GenAI · GraphRAG · MCP / A2A
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Núcleo Operativo de Frontera
          </h1>
          <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
            Implementación ejecutable y sin costos de API de los avances más recientes en blockchain modular, sellos criptográficos, antifragilidad adaptativa, observabilidad OpenTelemetry GenAI, GraphRAG local y protocolos de agentes gratuitos (MCP/A2A).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start">
          {(
            [
              { id: 'sellos', label: 'Blockchains y Sellos', icon: Lock },
              { id: 'antifragilidad', label: 'Antifragilidad', icon: ShieldCheck },
              { id: 'observabilidad', label: 'Observabilidad OTel', icon: Activity },
              { id: 'ml_graphrag', label: 'ML · GraphRAG · MoE', icon: Cpu },
              { id: 'agentes_mcp', label: 'Agentes MCP / A2A', icon: Bot },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-gold text-obsidian border-gold font-semibold'
                    : 'bg-surface text-ink-muted border-border-hairline hover:text-ink hover:border-border-strong'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {error && (
        <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#F87171]">
          {error}
        </div>
      )}

      {snap && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-border-hairline bg-surface p-4">
            <div className="text-[11px] font-mono text-ink-subtle">Log Merkle RFC 6962</div>
            <div className="mt-1 font-display text-2xl font-semibold text-teal tabular-nums">
              {snap.transparencyCount} entradas
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-ink-subtle truncate">
              raíz: {snap.merkleRoot.slice(0, 18)}...
            </div>
          </div>
          <div className="rounded-lg border border-border-hairline bg-surface p-4">
            <div className="text-[11px] font-mono text-ink-subtle">Endurecimiento adaptativo</div>
            <div className="mt-1 font-display text-2xl font-semibold text-gold tabular-nums">
              {snap.hardeningLevel.toFixed(2)}x
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-ink-subtle">
              convexidad: {(snap.convexityScore * 100).toFixed(0)}%
            </div>
          </div>
          <div className="rounded-lg border border-border-hairline bg-surface p-4">
            <div className="text-[11px] font-mono text-ink-subtle">Spans OTel GenAI</div>
            <div className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
              {snap.spans.length}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-ink-subtle">
              W3C Trace Context activo
            </div>
          </div>
          <div className="rounded-lg border border-border-hairline bg-surface p-4">
            <div className="text-[11px] font-mono text-ink-subtle">Grafo GraphRAG / MCP</div>
            <div className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
              {snap.entities.length} nodos · {snap.mcpTools.length} tools
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-ink-subtle">
              costo API: $0 (local)
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: BLOCKCHAINS, MERKLE LOG, C2PA SEALS & PQC */}
      {tab === 'sellos' && snap && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
              <div>
                <div className="text-xs font-mono text-gold">C2PA 2.x + Ed25519 real + Compromiso SHA3-512</div>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">Emitir sello de procedencia</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={creator}
                  onChange={(e) => setCreator(e.target.value)}
                  placeholder="Autor / titular"
                  className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <input
                  type="text"
                  value={sealAction}
                  onChange={(e) => setSealAction(e.target.value)}
                  placeholder="Acción (ej. c2pa.created)"
                  className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs font-mono text-ink"
                />
              </div>
              <textarea
                rows={3}
                value={sealContent}
                onChange={(e) => setSealContent(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-xs text-ink"
              />
              <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiGenerated}
                  onChange={(e) => setAiGenerated(e.target.checked)}
                  className="accent-gold"
                />
                <span>Declarar participación generativa de IA en el manifiesto</span>
              </label>
              <button
                type="button"
                onClick={() => void handleCreateSeal()}
                className="w-full rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                Firmar y anclar en log Merkle RFC 6962
              </button>
              {lastSeal && (
                <div className="rounded-md border border-teal/40 bg-obsidian p-3.5 space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between text-teal">
                    <span>{lastSeal.seal.sealId}</span>
                    <span>Ed25519: {lastSeal.verified ? 'VÁLIDO' : 'INVÁLIDO'}</span>
                  </div>
                  <div className="text-ink-subtle break-all">SHA-256: {lastSeal.seal.contentSha256.slice(0, 44)}...</div>
                  <div className="text-ink-subtle break-all">SHA3-512: {lastSeal.seal.quantumCommitmentSha3_512.slice(0, 44)}...</div>
                  <div className="text-gold">Índice transparencia: #{lastSeal.seal.transparencyIndex}</div>
                </div>
              )}
            </section>

            <section className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
              <div>
                <div className="text-xs font-mono text-gold">Sigstore / Rekor v2 · Pruebas de inclusión</div>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">Log de transparencia verificable</h2>
              </div>
              {merkleVerifyMsg && (
                <div className="rounded-md border border-teal/40 bg-teal/5 px-3 py-2 text-xs font-mono text-teal">
                  {merkleVerifyMsg}
                </div>
              )}
              <div className="max-h-64 overflow-y-auto divide-y divide-border-hairline rounded-md border border-border-hairline bg-obsidian">
                {snap.entries.map((entry) => (
                  <div key={entry.index} className="p-3 flex items-center justify-between gap-3 text-xs font-mono">
                    <div className="min-w-0">
                      <div className="text-ink truncate">
                        <span className="text-gold mr-2">#{entry.index}</span>
                        {entry.label}
                      </div>
                      <div className="text-[10px] text-ink-subtle truncate">hoja: {entry.leafHash.slice(0, 28)}...</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleVerifyMerkle(entry.index)}
                      className="rounded border border-teal/50 px-2 py-1 text-[10px] text-teal hover:bg-teal/10 shrink-0 cursor-pointer"
                    >
                      Verificar
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-6 space-y-3 overflow-x-auto">
              <div className="text-xs font-mono text-gold">NIST FIPS 203 / 204 / 205 · Impacto de tamaño</div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline font-mono text-[10px] text-ink-subtle">
                  <tr>
                    <th className="py-2 pr-3">Algoritmo</th>
                    <th className="py-2 pr-3">Estándar</th>
                    <th className="py-2 pr-3 text-right">Clave púb.</th>
                    <th className="py-2 pr-3 text-right">Firma/CT</th>
                    <th className="py-2 text-right">Factor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline font-mono">
                  {snap.pqcOverheadMatrix.map((row) => (
                    <tr key={row.algorithm}>
                      <td className="py-2.5 pr-3 font-sans text-ink">{row.algorithm}</td>
                      <td className="py-2.5 pr-3 text-gold">{row.nistStandard}</td>
                      <td className="py-2.5 pr-3 text-right text-ink-muted">{row.publicKeyBytes} B</td>
                      <td className="py-2.5 pr-3 text-right text-ink-muted">{row.signatureBytes} B</td>
                      <td className="py-2.5 text-right text-teal">{row.expansionVsEd25519}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
              <div className="text-xs font-mono text-gold">EIP-4844 Blobs · Rollups modulares</div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-ink-subtle">Payload (KB)</span>
                  <input
                    type="number"
                    min={1}
                    value={payloadKb}
                    onChange={(e) => setPayloadKb(Number(e.target.value))}
                    className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-subtle">Compresión (x)</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={compressionRatio}
                    onChange={(e) => setCompressionRatio(Number(e.target.value))}
                    className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink font-mono"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => void handleCalcBlob()}
                className="w-full rounded-md border border-gold/60 bg-gold/10 px-3 py-2 text-xs font-semibold text-gold hover:bg-gold/20 cursor-pointer"
              >
                Calcular economía de blobs
              </button>
              {blobOut && (
                <div className="rounded-md border border-border-hairline bg-obsidian p-3 text-xs font-mono space-y-1">
                  <div>Comprimido: <span className="text-ink">{blobOut.compressedKb} KB</span> · Blobs: <span className="text-gold">{blobOut.blobsNeeded}</span></div>
                  <div>Utilización: <span className="text-teal">{blobOut.utilizationPct}%</span> · Ahorro estimado: <span className="text-teal">{blobOut.savingsPct}%</span></div>
                  <div className="text-ink-subtle">{blobOut.fitsSingleBlock ? 'Cabe en un solo bloque (≤ 6 blobs).' : 'Requiere fragmentar en múltiples bloques.'}</div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ANTIFRAGILITY & ADAPTIVE CIRCUIT BREAKER */}
      {tab === 'antifragilidad' && snap && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <div className="text-xs font-mono text-gold">Error Budgets SRE + Disyuntor adaptativo</div>
            <h2 className="font-display text-xl font-semibold text-ink">Inyectar estrés y endurecer política</h2>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <div className="flex justify-between"><span>Tasa de error (%)</span><span className="font-mono text-gold">{errRate.toFixed(1)}%</span></div>
                <input type="range" min={0} max={25} step={0.5} value={errRate} onChange={(e) => setErrRate(Number(e.target.value))} className="w-full accent-gold" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between"><span>Velocidad de tokens (x baseline)</span><span className="font-mono text-gold">{tokRatio.toFixed(1)}x</span></div>
                <input type="range" min={0.5} max={6} step={0.1} value={tokRatio} onChange={(e) => setTokRatio(Number(e.target.value))} className="w-full accent-gold" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between"><span>Deriva semántica (0–1)</span><span className="font-mono text-gold">{driftScore.toFixed(2)}</span></div>
                <input type="range" min={0} max={1} step={0.05} value={driftScore} onChange={(e) => setDriftScore(Number(e.target.value))} className="w-full accent-gold" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between"><span>Latencia p95 (ms)</span><span className="font-mono text-gold">{latP95} ms</span></div>
                <input type="range" min={100} max={5000} step={50} value={latP95} onChange={(e) => setLatP95(Number(e.target.value))} className="w-full accent-gold" />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleEvalAntifragile(false)}
                className="flex-1 rounded-md border border-border-strong px-3 py-2 text-xs text-ink hover:border-gold cursor-pointer"
              >
                Evaluar
              </button>
              <button
                type="button"
                onClick={() => void handleEvalAntifragile(true)}
                className="flex-1 rounded-md bg-gold px-3 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                Aplicar ciclo de estrés
              </button>
            </div>
          </section>

          <section className="lg:col-span-7 space-y-4">
            {adaptiveOut && (
              <div className="rounded-lg border border-border-hairline bg-surface p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span
                    className={`font-bold ${
                      adaptiveOut.action === 'NORMAL'
                        ? 'text-teal'
                        : adaptiveOut.action === 'DEGRADE_MODEL'
                          ? 'text-gold'
                          : 'text-[#F87171]'
                    }`}
                  >
                    ACCIÓN: {adaptiveOut.action}
                  </span>
                  <span className="text-ink-muted">
                    Burn rate: {adaptiveOut.burnRate}x · Presupuesto: {adaptiveOut.errorBudgetRemainingPct}%
                  </span>
                </div>
                <p className="text-xs text-ink">{adaptiveOut.recommendedRouting}</p>
                <div className="text-[11px] font-mono text-ink-subtle">
                  {adaptiveOut.reasons.join(' · ')}
                </div>
              </div>
            )}

            <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-ink">Historial de endurecimiento antifrágil</h3>
              {snap.stressHistory.length === 0 ? (
                <p className="text-xs text-ink-subtle">Aplica un ciclo de estrés para registrar cómo se endurecen los umbrales automáticamente.</p>
              ) : (
                <div className="divide-y divide-border-hairline text-xs font-mono">
                  {snap.stressHistory.map((h) => (
                    <div key={h.cycle} className="py-2 flex flex-wrap justify-between gap-2">
                      <span className="text-ink">#{h.cycle} · {h.scenario}</span>
                      <span className="text-teal">{h.actionTaken} → {h.hardeningLevelAfter}x</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: OPENTELEMETRY GENAI OBSERVABILITY */}
      {tab === 'observabilidad' && snap && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-gold">OpenTelemetry GenAI Semantic Conventions + W3C traceparent</div>
              <h2 className="font-display text-xl font-semibold text-ink">Trazas en vivo del núcleo de frontera</h2>
            </div>
            <a
              href={frontierApi.getOtelExportUrl()}
              className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar OTLP JSON</span>
            </a>
          </div>
          <div className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-border-hairline text-[10px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-3">Operación</th>
                  <th className="px-4 py-3">Modelo / Sistema</th>
                  <th className="px-4 py-3">W3C traceparent</th>
                  <th className="px-4 py-3 text-right">Tokens in/out</th>
                  <th className="px-4 py-3 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {snap.spans.map((sp) => (
                  <tr key={sp.spanId}>
                    <td className="px-4 py-2.5 text-ink">{String(sp.attributes['gen_ai.operation.name'])}</td>
                    <td className="px-4 py-2.5 text-gold">{String(sp.attributes['gen_ai.request.model'])}</td>
                    <td className="px-4 py-2.5 text-[10px] text-ink-subtle">{sp.traceparent}</td>
                    <td className="px-4 py-2.5 text-right text-ink-muted">
                      {String(sp.attributes['gen_ai.usage.input_tokens'])}/{String(sp.attributes['gen_ai.usage.output_tokens'])}
                    </td>
                    <td className={`px-4 py-2.5 text-right ${sp.status === 'OK' ? 'text-teal' : 'text-[#F87171]'}`}>
                      {sp.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: NEXT-GEN ML (GRAPHRAG + MOE QUANTIZATION) */}
      {tab === 'ml_graphrag' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-gold">GraphRAG local ($0 API) · BFS + scoring léxico</div>
                <h2 className="font-display text-xl font-semibold text-ink">Consulta multihop sobre grafo</h2>
              </div>
              <Network className="h-5 w-5 text-teal" />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                className="flex-1 rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
              />
              <select
                value={ragHops}
                onChange={(e) => setRagHops(Number(e.target.value))}
                className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs font-mono text-ink"
              >
                <option value={1}>1 salto</option>
                <option value={2}>2 saltos</option>
                <option value={3}>3 saltos</option>
              </select>
              <button
                type="button"
                onClick={() => void handleRunGraphRag()}
                className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                Consultar
              </button>
            </div>

            {ragResult && (
              <div className="space-y-3">
                <div className="rounded-md border border-teal/40 bg-obsidian p-3 text-xs text-teal">
                  {ragResult.synthesis}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ragResult.matchedEntities.map((e) => (
                    <div key={e.id} className="rounded-md border border-border-hairline bg-obsidian p-3 space-y-1">
                      <div className="flex justify-between font-mono text-[10px]">
                        <span className="text-gold">{e.domain}</span>
                        <span className="text-ink-subtle">prof {e.depth} · score {e.score}</span>
                      </div>
                      <div className="text-xs font-semibold text-ink">{e.label}</div>
                      <p className="text-[11px] text-ink-muted leading-snug">{e.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <div className="text-xs font-mono text-gold">MoE + Cuantización (GGUF / AWQ / EXL2)</div>
            <h2 className="font-display text-xl font-semibold text-ink">Dimensionamiento VRAM local</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-ink-subtle">Parámetros totales (B)</span>
                <input type="number" value={totalParamsB} onChange={(e) => setTotalParamsB(Number(e.target.value))} className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 font-mono text-ink" />
              </label>
              <label className="space-y-1">
                <span className="text-ink-subtle">Activos / token (B)</span>
                <input type="number" value={activeParamsB} onChange={(e) => setActiveParamsB(Number(e.target.value))} className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 font-mono text-ink" />
              </label>
              <label className="space-y-1">
                <span className="text-ink-subtle">Cuantización</span>
                <select value={quantBits} onChange={(e) => setQuantBits(Number(e.target.value) as 4 | 8 | 16)} className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 font-mono text-ink">
                  <option value={4}>4-bit (Q4_K_M / AWQ)</option>
                  <option value={8}>8-bit (Q8_0)</option>
                  <option value={16}>16-bit (FP16)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-ink-subtle">Contexto (tokens)</span>
                <input type="number" step={1024} value={contextTokens} onChange={(e) => setContextTokens(Number(e.target.value))} className="w-full rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 font-mono text-ink" />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void handleCalcMoe()}
              className="w-full rounded-md border border-gold/60 bg-gold/10 px-3 py-2 text-xs font-semibold text-gold hover:bg-gold/20 cursor-pointer"
            >
              Calcular VRAM estimada
            </button>
            {vramOut && (
              <div className="rounded-md border border-border-hairline bg-obsidian p-3.5 text-xs font-mono space-y-1">
                <div>Total VRAM: <span className="text-gold">{vramOut.totalVramGb} GB</span> (pesos {vramOut.weightsGb} GB + KV {vramOut.kvCacheGb} GB)</div>
                <div>Ahorro MoE cómputo/token: <span className="text-teal">{vramOut.activationSavingsPct}%</span></div>
                <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                  <CheckCircle2 className={`h-3.5 w-3.5 ${vramOut.fitsConsumer16Gb ? 'text-teal' : 'text-ink-subtle'}`} />
                  <span>GPU 16 GB: {vramOut.fitsConsumer16Gb ? 'Sí' : 'No'} · GPU 24 GB: {vramOut.fitsWorkstation24Gb ? 'Sí' : 'No'}</span>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: FREE OPEN-SOURCE AGENTS, MCP & A2A */}
      {tab === 'agentes_mcp' && snap && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {snap.openSourceAgents.map((agent) => (
              <article key={agent.id} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-ink">{agent.name}</h3>
                  <span className="font-mono text-[10px] text-teal">{agent.license}</span>
                </div>
                <div className="font-mono text-[10px] text-gold">{agent.runtime} · {agent.protocol}</div>
                <p className="text-xs text-ink-muted leading-snug">{agent.bestFor}</p>
                <div className="pt-1.5 border-t border-border-hairline text-[11px] text-ink-subtle">
                  Rol TAMV: {agent.tamvRole}
                </div>
              </article>
            ))}
          </div>

          <section className="rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-gold">Despachador MCP JSON-RPC 2.0 + A2A Agent Card en vivo</div>
                <h2 className="font-display text-xl font-semibold text-ink">Consola MCP gratuita ($0 API)</h2>
              </div>
              <Terminal className="h-5 w-5 text-gold" />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={mcpTool}
                onChange={(e) => setMcpTool(e.target.value)}
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              >
                {snap.mcpTools.map((t) => (
                  <option key={t.name} value={t.name}>{t.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleRunMcp('tools/list')}
                className="rounded-md border border-border-strong px-3 py-2 text-xs text-ink hover:border-gold cursor-pointer"
              >
                tools/list
              </button>
              <button
                type="button"
                onClick={() => void handleRunMcp('tools/call')}
                className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                tools/call
              </button>
            </div>

            <textarea
              rows={4}
              value={mcpArgsText}
              onChange={(e) => setMcpArgsText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-md border border-border-hairline bg-obsidian p-3 font-mono text-xs text-ink"
            />

            {mcpOutput && (
              <pre className="max-h-72 overflow-auto rounded-md border border-border-hairline bg-obsidian p-4 font-mono text-[11px] text-teal">
                {mcpOutput}
              </pre>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
