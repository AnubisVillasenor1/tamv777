import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Languages,
  Loader2,
  Mic,
  MicOff,
  PauseCircle,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  tamvAiApi,
  type AiSuiteStatus,
  type DecisionPreset,
  type DecisionResponse,
  type DocAnalysisResponse,
  type GroundedSearchResponse,
  type SemanticSearchResponse,
  type TranscribeResponse,
} from '../lib/tamvAiApi';
import type { LiveKernelState } from '../lib/runtimeApi';

interface TamvAiSuiteViewProps {
  kernel: LiveKernelState;
}

type SuiteTab = 'resumen' | 'decisiones' | 'docs_web' | 'semantica' | 'audio_live';
type LiveMode = 'voice' | 'translate' | 'transcribe';

function floatToBase64Pcm16(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i += 1) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',').pop()! : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

const DECISION_SAMPLES: Record<DecisionPreset, string> = {
  propuesta_hitl:
    'Crear un expediente comunitario en Real del Monte para documentar la ruta patrimonial de la Mina La Dificultad y vincularlo al archivo público UTAMV con revisión humana.',
  claim_cientifico:
    'El identificador ORCID 0009-0008-5050-1539 agrupa 33 registros académicos y se complementa con los proyectos OSF t3wmy y rd47q.',
  alerta_territorial:
    'Reporte de neblina densa y cierre parcial en el acceso norte del centro histórico de Real del Monte con visibilidad reducida a menos de 15 metros.',
};

export function TamvAiSuiteView({ kernel }: TamvAiSuiteViewProps) {
  const [tab, setTab] = useState<SuiteTab>('resumen');
  const [status, setStatus] = useState<AiSuiteStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Decisions state
  const [decisionPreset, setDecisionPreset] = useState<DecisionPreset>('propuesta_hitl');
  const [decisionInput, setDecisionInput] = useState(DECISION_SAMPLES.propuesta_hitl);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionResult, setDecisionResult] = useState<DecisionResponse | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  // Docs & Grounded Search state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docInstruction, setDocInstruction] = useState(
    'Extrae los puntos clave verificables, riesgos detectados y acciones recomendadas para revisión humana.'
  );
  const [docBusy, setDocBusy] = useState(false);
  const [docResult, setDocResult] = useState<DocAnalysisResponse | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const [webQuery, setWebQuery] = useState(
    '¿Qué estándares actuales usa OpenAIRE y DataCite para enlazar registros ORCID y DOI en ciencia abierta?'
  );
  const [webBusy, setWebBusy] = useState(false);
  const [webResult, setWebResult] = useState<GroundedSearchResponse | null>(null);
  const [webError, setWebError] = useState<string | null>(null);

  // Semantic Search state
  const [semQuery, setSemQuery] = useState('verificación criptográfica de recibos y consentimiento ML');
  const [semCustom, setSemCustom] = useState('');
  const [semBusy, setSemBusy] = useState(false);
  const [semResult, setSemResult] = useState<SemanticSearchResponse | null>(null);
  const [semError, setSemError] = useState<string | null>(null);

  // Static Audio Transcribe state
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioLangHint, setAudioLangHint] = useState('es');
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioResult, setAudioResult] = useState<TranscribeResponse | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Live API WebSocket state
  const [liveMode, setLiveMode] = useState<LiveMode>('voice');
  const [liveTargetLang, setLiveTargetLang] = useState('en');
  const [liveVoice, setLiveVoice] = useState('Zephyr');
  const [liveActive, setLiveActive] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState('Desconectado');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ role: 'entrada' | 'salida' | 'parcial'; text: string }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await tamvAiApi.getStatus();
        if (!cancelled) setStatus(res);
      } catch (err) {
        if (!cancelled) setGlobalError(err instanceof Error ? err.message : 'No se pudo cargar el estado de Suite IA.');
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kernel.consentimientoGlobalML]);

  const stopLiveSession = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    });
    activeSourcesRef.current = [];
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setLiveActive(false);
    setLiveStatusText('Desconectado');
  };

  useEffect(() => () => stopLiveSession(), []);

  const startLiveSession = async () => {
    if (!kernel.consentimientoGlobalML) {
      setLiveError('Activa el consentimiento global ML en Ecosistema antes de iniciar sesiones en vivo.');
      return;
    }
    stopLiveSession();
    setLiveError(null);
    setLiveTranscripts([]);
    setLiveStatusText('Conectando...');

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        mode: liveMode,
        lang: liveTargetLang,
        voice: liveVoice,
      });
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/ai/v1/live?${params.toString()}`);
      wsRef.current = ws;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            status?: string;
            error?: string;
            audio?: string;
            interrupted?: boolean;
            inputTranscript?: string;
            outputTranscript?: string;
            transcript?: string;
            interimTranscript?: string;
          };
          if (msg.error) {
            setLiveError(msg.error);
            stopLiveSession();
            return;
          }
          if (msg.status === 'ready') {
            setLiveActive(true);
            setLiveStatusText(
              liveMode === 'voice'
                ? `En vivo · Voz (${liveVoice})`
                : liveMode === 'translate'
                  ? `En vivo · Traduciendo → ${liveTargetLang}`
                  : 'En vivo · Transcribiendo'
            );
          }
          if (msg.status === 'closed') {
            stopLiveSession();
            return;
          }
          if (msg.interrupted) {
            activeSourcesRef.current.forEach((src) => {
              try {
                src.stop();
              } catch {
                // ignore
              }
            });
            activeSourcesRef.current = [];
            if (outputCtxRef.current) {
              nextStartTimeRef.current = outputCtxRef.current.currentTime;
            }
          }
          if (msg.audio && outputCtxRef.current) {
            const ctx = outputCtxRef.current;
            const samples = base64Pcm16ToFloat32(msg.audio);
            const buffer = ctx.createBuffer(1, samples.length, 24000);
            buffer.copyToChannel(samples, 0);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime);
            source.start(startAt);
            nextStartTimeRef.current = startAt + buffer.duration;
            activeSourcesRef.current.push(source);
            source.onended = () => {
              activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
            };
          }
          if (msg.inputTranscript) {
            setLiveTranscripts((prev) => [...prev.slice(-30), { role: 'entrada', text: msg.inputTranscript! }]);
          }
          if (msg.outputTranscript) {
            setLiveTranscripts((prev) => [...prev.slice(-30), { role: 'salida', text: msg.outputTranscript! }]);
          }
          if (msg.transcript) {
            setLiveTranscripts((prev) => [
              ...prev.filter((item) => item.role !== 'parcial').slice(-30),
              { role: 'entrada', text: msg.transcript! },
            ]);
          }
          if (msg.interimTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.filter((item) => item.role !== 'parcial'),
              { role: 'parcial', text: msg.interimTranscript! },
            ]);
          }
        } catch {
          // ignore malformed server frame
        }
      };

      ws.onerror = () => {
        setLiveError('No se pudo establecer el túnel WebSocket de audio en vivo.');
        stopLiveSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopLiveSession();
        }
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      source.connect(processor);
      processor.connect(inputCtx.destination);
      processor.onaudioprocess = (e) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const base64 = floatToBase64Pcm16(e.inputBuffer.getChannelData(0));
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        }
      };
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : 'No se pudo iniciar la captura de micrófono o la sesión Live.'
      );
      stopLiveSession();
    }
  };

  const handleRunDecision = async () => {
    setDecisionBusy(true);
    setDecisionError(null);
    setDecisionResult(null);
    try {
      const res = await tamvAiApi.decide({ input: decisionInput, preset: decisionPreset });
      setDecisionResult(res);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Error al evaluar con gemini-decision-2.');
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleAnalyzeDoc = async () => {
    if (!docFile) return;
    setDocBusy(true);
    setDocError(null);
    setDocResult(null);
    try {
      const base64Data = await fileToBase64(docFile);
      const res = await tamvAiApi.analyzeDoc({
        fileName: docFile.name,
        mimeType: docFile.type || 'application/octet-stream',
        base64Data,
        instruction: docInstruction,
      });
      setDocResult(res);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Error al analizar documento.');
    } finally {
      setDocBusy(false);
    }
  };

  const handleGroundedSearch = async () => {
    setWebBusy(true);
    setWebError(null);
    setWebResult(null);
    try {
      const res = await tamvAiApi.searchGrounded(webQuery);
      setWebResult(res);
    } catch (err) {
      setWebError(err instanceof Error ? err.message : 'Error en búsqueda fundamentada.');
    } finally {
      setWebBusy(false);
    }
  };

  const handleSemanticSearch = async () => {
    setSemBusy(true);
    setSemError(null);
    setSemResult(null);
    try {
      const customTexts = semCustom
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const res = await tamvAiApi.semanticSearch({ query: semQuery, customTexts, topK: 8 });
      setSemResult(res);
    } catch (err) {
      setSemError(err instanceof Error ? err.message : 'Error en búsqueda semántica.');
    } finally {
      setSemBusy(false);
    }
  };

  const handleTranscribeFile = async () => {
    if (!audioFile) return;
    setAudioBusy(true);
    setAudioError(null);
    setAudioResult(null);
    try {
      const base64Data = await fileToBase64(audioFile);
      const res = await tamvAiApi.transcribeAudio({
        base64Data,
        mimeType: audioFile.type || 'audio/mpeg',
        languageHint: audioLangHint,
      });
      setAudioResult(res);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Error al transcribir audio.');
    } finally {
      setAudioBusy(false);
    }
  };

  const activeCount = status?.capabilities.filter((c) => c.estado === 'activa').length ?? 0;
  const integratedCount = status?.capabilities.filter((c) => c.estado === 'integrada').length ?? 0;
  const pausedCount = status?.capabilities.filter((c) => c.estado === 'requiere_clave_pago').length ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8 pb-20">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-border-hairline pb-8">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-mono text-gold">
            Suite IA TAMV · Consentimiento ML · Redacción PII · Recibos BookPI
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Capacidades IA bajo gobernanza TAMV
          </h1>
          <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
            Integración real del lado del servidor para decisiones calibradas, análisis documental, búsqueda web con citas, similitud semántica, transcripción y voz en vivo. Las capacidades que requieren clave de pago permanecen en pausa transparente sin resultados simulados.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start">
          {(
            [
              { id: 'resumen', label: 'Capacidades', icon: Sparkles },
              { id: 'decisiones', label: 'Decisiones', icon: Scale },
              { id: 'docs_web', label: 'Docs y Web', icon: FileText },
              { id: 'semantica', label: 'Semántica', icon: Search },
              { id: 'audio_live', label: 'Audio y Vivo', icon: Mic },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium cursor-pointer transition-colors border ${
                  selected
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

      {!kernel.consentimientoGlobalML && (
        <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#F87171]">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            El consentimiento global ML está desactivado (fail-closed). Actívalo desde «Ecosistema» para ejecutar consultas reales en la Suite IA.
          </span>
        </div>
      )}

      {globalError && (
        <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#F87171]">
          {globalError}
        </div>
      )}

      {/* TAB 1: CAPABILITIES MATRIX */}
      {tab === 'resumen' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-xs font-mono text-teal">Activas en servidor</div>
              <div className="mt-1 font-display text-3xl font-semibold text-ink">{activeCount}</div>
              <p className="mt-1 text-xs text-ink-subtle">Con validación PII, consentimiento ML y recibo BookPI.</p>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-xs font-mono text-gold">Ya integradas en el Atlas</div>
              <div className="mt-1 font-display text-3xl font-semibold text-ink">{integratedCount}</div>
              <p className="mt-1 text-xs text-ink-subtle">Topología Three.js 3D y persistencia Firebase Auth/Firestore.</p>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-xs font-mono text-ink-subtle">En pausa (clave de pago)</div>
              <div className="mt-1 font-display text-3xl font-semibold text-ink">{pausedCount}</div>
              <p className="mt-1 text-xs text-ink-subtle">Sin llamadas ni simulaciones tras declinar clave de pago.</p>
            </div>
          </div>

          {loadingStatus ? (
            <div className="flex items-center gap-2 text-xs font-mono text-ink-subtle py-6">
              <Loader2 className="h-4 w-4 animate-spin text-gold" />
              <span>Consultando estado de capacidades...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {status?.capabilities.map((cap) => (
                <article
                  key={cap.id}
                  className="rounded-lg border border-border-hairline bg-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-base font-semibold text-ink leading-snug">{cap.nombre}</h2>
                      {cap.estado === 'activa' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-teal mt-0.5" />
                      ) : cap.estado === 'integrada' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-gold mt-0.5" />
                      ) : (
                        <PauseCircle className="h-4 w-4 shrink-0 text-ink-subtle mt-0.5" />
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-gold/90">{cap.modelo}</div>
                    <p className="text-xs text-ink-muted leading-relaxed">{cap.detalle}</p>
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    {cap.estado === 'activa'
                      ? 'Operativa bajo TAMV'
                      : cap.estado === 'integrada'
                        ? 'Activa en arquitectura'
                        : 'Requiere clave API de pago'}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DECISIONS API (gemini-decision-2) */}
      {tab === 'decisiones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div>
              <div className="text-xs font-mono text-gold">gemini-decision-2 · v1beta · 0 tokens de salida</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Evaluación calibrada</h2>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-ink-subtle">Escenario de gobernanza</label>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    { id: 'propuesta_hitl', label: 'Propuesta HITL (listo / federación / riesgo)' },
                    { id: 'claim_cientifico', label: 'Claim científico (verificable / riesgo / evidencia)' },
                    { id: 'alerta_territorial', label: 'Alerta territorial (urgencia / prioridad / severidad)' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setDecisionPreset(p.id);
                      setDecisionInput(DECISION_SAMPLES[p.id]);
                      setDecisionResult(null);
                    }}
                    className={`text-left rounded-md border px-3 py-2 text-xs cursor-pointer transition-colors ${
                      decisionPreset === p.id
                        ? 'border-gold bg-surface-elevated text-gold'
                        : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="dec-input" className="block text-xs text-ink-subtle mb-1">
                Texto a evaluar (PII mexicana se redacta automáticamente)
              </label>
              <textarea
                id="dec-input"
                rows={5}
                value={decisionInput}
                onChange={(e) => setDecisionInput(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-sm text-ink focus:border-gold focus:outline-none"
              />
            </div>

            {decisionError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">
                {decisionError}
              </div>
            )}

            <button
              type="button"
              disabled={decisionBusy || !kernel.consentimientoGlobalML || decisionInput.trim().length < 8}
              onClick={() => void handleRunDecision()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
            >
              {decisionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
              <span>{decisionBusy ? 'Evaluando probabilidades...' : 'Ejecutar decisión calibrada'}</span>
            </button>
          </section>

          <section className="lg:col-span-7 space-y-4">
            {!decisionResult ? (
              <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center text-sm text-ink-muted">
                Ejecuta una evaluación para inspeccionar probabilidades calibradas (noul, choice y score).
              </div>
            ) : (
              <div className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3 font-mono text-xs">
                  <span className="text-gold">{decisionResult.model} · {decisionResult.preset}</span>
                  <span className="text-teal">Recibo BookPI: {decisionResult.receiptId}</span>
                </div>

                <div className="space-y-4">
                  {Object.entries(decisionResult.answers).map(([key, ans]) => (
                    <div key={key} className="rounded-md border border-border-hairline bg-obsidian p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-xs">
                        <span className="text-ink font-semibold">{key}</span>
                        <span className="text-ink-subtle">tipo: {ans.type} · conf: {(ans.confidence * 100).toFixed(1)}%</span>
                      </div>

                      {ans.type === 'noul' && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs text-ink-muted">
                            <span>Probabilidad de SÍ</span>
                            <span className="font-mono text-teal">{(ans.noul * 100).toFixed(1)}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-surface-elevated overflow-hidden">
                            <div className="h-full bg-teal" style={{ width: `${Math.round(ans.noul * 100)}%` }} />
                          </div>
                        </div>
                      )}

                      {ans.type === 'choice' && (
                        <div className="space-y-2">
                          <div className="text-xs text-gold font-mono">Selección: {ans.choice}</div>
                          {Object.entries(ans.probabilities)
                            .sort(([, a], [, b]) => b - a)
                            .map(([opt, prob]) => (
                              <div key={opt} className="space-y-1">
                                <div className="flex justify-between text-xs text-ink-muted font-mono">
                                  <span>{opt}</span>
                                  <span>{(prob * 100).toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
                                  <div
                                    className={`h-full ${opt === ans.choice ? 'bg-gold' : 'bg-ink-subtle/40'}`}
                                    style={{ width: `${Math.round(prob * 100)}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                      {ans.type === 'score' && (
                        <div className="space-y-2">
                          <div className="text-xs text-gold font-mono">
                            Puntaje esperado: {ans.score.toFixed(2)} / {Math.max(1, Object.keys(ans.legend).length - 1)}
                          </div>
                          {Object.entries(ans.legend).map(([idx, label]) => {
                            const prob = ans.probabilities[idx] ?? 0;
                            return (
                              <div key={idx} className="space-y-1">
                                <div className="flex justify-between gap-3 text-xs text-ink-muted">
                                  <span>
                                    <span className="font-mono text-ink-subtle mr-1.5">[{idx}]</span>
                                    {label}
                                  </span>
                                  <span className="font-mono shrink-0">{(prob * 100).toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
                                  <div className="h-full bg-teal" style={{ width: `${Math.round(prob * 100)}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: DOCS & GOOGLE SEARCH GROUNDING */}
      {tab === 'docs_web' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <section className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div>
              <div className="text-xs font-mono text-gold">gemini-helium · PDF, DOCX, XLSX, PPTX, TXT, PNG/JPG</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Análisis gobernado de documentos</h2>
            </div>

            <label className="block rounded-md border border-dashed border-border-strong bg-obsidian p-5 text-center cursor-pointer hover:border-gold/60 transition-colors">
              <input
                type="file"
                className="hidden"
                accept=".pdf,.txt,.csv,.md,.json,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
                onChange={(e) => {
                  setDocFile(e.target.files?.[0] || null);
                  setDocResult(null);
                  setDocError(null);
                }}
              />
              <Upload className="h-5 w-5 mx-auto text-gold mb-2" />
              <div className="text-xs text-ink">
                {docFile ? `${docFile.name} (${Math.round(docFile.size / 1024)} KB)` : 'Selecciona un documento o imagen (máx. 12 MB)'}
              </div>
            </label>

            <div>
              <label htmlFor="doc-inst" className="block text-xs text-ink-subtle mb-1">Instrucción de análisis</label>
              <textarea
                id="doc-inst"
                rows={3}
                value={docInstruction}
                onChange={(e) => setDocInstruction(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-xs text-ink focus:border-gold focus:outline-none"
              />
            </div>

            {docError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">{docError}</div>
            )}

            <button
              type="button"
              disabled={docBusy || !docFile || !kernel.consentimientoGlobalML}
              onClick={() => void handleAnalyzeDoc()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
            >
              {docBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              <span>{docBusy ? 'Analizando archivo...' : 'Analizar documento'}</span>
            </button>

            {docResult && (
              <div className="rounded-md border border-border-hairline bg-obsidian p-4 space-y-2.5">
                <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] text-teal">
                  <span>{docResult.fileName}</span>
                  <span>Recibo {docResult.receiptId}</span>
                </div>
                <p className="text-xs leading-relaxed text-ink whitespace-pre-line">{docResult.analysis}</p>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div>
              <div className="text-xs font-mono text-gold">gemini-helium + google_search</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Búsqueda web fundamentada</h2>
            </div>

            <div>
              <label htmlFor="web-q" className="block text-xs text-ink-subtle mb-1">Consulta verificable</label>
              <textarea
                id="web-q"
                rows={4}
                value={webQuery}
                onChange={(e) => setWebQuery(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-sm text-ink focus:border-gold focus:outline-none"
              />
            </div>

            {webError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">{webError}</div>
            )}

            <button
              type="button"
              disabled={webBusy || !kernel.consentimientoGlobalML || webQuery.trim().length < 4}
              onClick={() => void handleGroundedSearch()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
            >
              {webBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              <span>{webBusy ? 'Consultando Google Search...' : 'Buscar con citas web'}</span>
            </button>

            {webResult && (
              <div className="rounded-md border border-border-hairline bg-obsidian p-4 space-y-3">
                <div className="flex justify-between gap-2 font-mono text-[11px] text-teal">
                  <span>{webResult.citations.length} fuentes verificadas</span>
                  <span>Recibo {webResult.receiptId}</span>
                </div>
                <p className="text-xs leading-relaxed text-ink whitespace-pre-line">{webResult.answer}</p>
                {webResult.citations.length > 0 && (
                  <div className="border-t border-border-hairline pt-2.5 space-y-1.5">
                    {webResult.citations.map((c) => (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 text-[11px] text-gold hover:underline break-all"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span>{c.title || c.url}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SEMANTIC SEARCH (gemini-embedding-2) */}
      {tab === 'semantica' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <div>
              <div className="text-xs font-mono text-gold">gemini-embedding-2 · similitud coseno</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Búsqueda y emparejamiento</h2>
            </div>

            <div>
              <label htmlFor="sem-q" className="block text-xs text-ink-subtle mb-1">Consulta semántica</label>
              <input
                id="sem-q"
                type="text"
                value={semQuery}
                onChange={(e) => setSemQuery(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sem-extra" className="block text-xs text-ink-subtle mb-1">
                Fragmentos adicionales (opcional, uno por línea)
              </label>
              <textarea
                id="sem-extra"
                rows={4}
                value={semCustom}
                onChange={(e) => setSemCustom(e.target.value)}
                placeholder="Pega aquí notas o títulos adicionales para compararlos contra tu consulta..."
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-xs text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
              />
            </div>

            {semError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">{semError}</div>
            )}

            <button
              type="button"
              disabled={semBusy || !kernel.consentimientoGlobalML || semQuery.trim().length < 3}
              onClick={() => void handleSemanticSearch()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
            >
              {semBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{semBusy ? 'Calculando vectores...' : 'Emparejar por similitud'}</span>
            </button>
          </section>

          <section className="lg:col-span-7 space-y-3">
            {!semResult ? (
              <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center text-sm text-ink-muted">
                Busca sobre los {status?.corpusCount ?? 12} módulos y registros reales de TAMV, UTAMV, LITLE, ATLAS y Ciencia Abierta.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-ink-subtle px-1">
                  <span>{semResult.model} · {semResult.dimensiones} dimensiones · {semResult.totalIndexados} elementos</span>
                  <span className="text-teal">Recibo {semResult.receiptId}</span>
                </div>
                {semResult.matches.map((m) => (
                  <article key={m.id} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-[10px] text-ink-subtle">
                          {m.id} · {m.categoria} · {m.referencia}
                        </div>
                        <h3 className="font-display text-base font-semibold text-ink">{m.titulo}</h3>
                      </div>
                      <span className="font-mono text-xs font-semibold text-gold shrink-0">
                        {(m.similitud * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{m.resumen}</p>
                    <div className="h-1.5 rounded-full bg-obsidian overflow-hidden">
                      <div
                        className="h-full bg-gold"
                        style={{ width: `${Math.max(0, Math.min(100, Math.round(m.similitud * 100)))}%` }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: AUDIO TRANSCRIPTION & LIVE API */}
      {tab === 'audio_live' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Static file transcription */}
          <section className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div>
              <div className="text-xs font-mono text-gold">gemini-3.5-transcribe · v1beta</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Transcribir archivo de audio</h2>
            </div>

            <label className="block rounded-md border border-dashed border-border-strong bg-obsidian p-5 text-center cursor-pointer hover:border-gold/60 transition-colors">
              <input
                type="file"
                className="hidden"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/webm,audio/ogg,audio/mp4,audio/m4a"
                onChange={(e) => {
                  setAudioFile(e.target.files?.[0] || null);
                  setAudioResult(null);
                  setAudioError(null);
                }}
              />
              <Volume2 className="h-5 w-5 mx-auto text-gold mb-2" />
              <div className="text-xs text-ink">
                {audioFile ? `${audioFile.name} (${Math.round(audioFile.size / 1024)} KB)` : 'Selecciona un audio MP3, WAV, WebM, OGG o M4A (máx. 12 MB)'}
              </div>
            </label>

            <div>
              <label htmlFor="aud-lang" className="block text-xs text-ink-subtle mb-1">Idioma sugerido (opcional)</label>
              <input
                id="aud-lang"
                type="text"
                value={audioLangHint}
                onChange={(e) => setAudioLangHint(e.target.value)}
                placeholder="es, en, fr..."
                className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
              />
            </div>

            {audioError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">{audioError}</div>
            )}

            <button
              type="button"
              disabled={audioBusy || !audioFile || !kernel.consentimientoGlobalML}
              onClick={() => void handleTranscribeFile()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
            >
              {audioBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
              <span>{audioBusy ? 'Transcribiendo audio...' : 'Transcribir archivo'}</span>
            </button>

            {audioResult && (
              <div className="rounded-md border border-border-hairline bg-obsidian p-4 space-y-2">
                <div className="flex justify-between font-mono text-[11px] text-teal">
                  <span>{audioResult.mimeType}</span>
                  <span>Recibo {audioResult.receiptId}</span>
                </div>
                <p className="text-xs leading-relaxed text-ink whitespace-pre-line">{audioResult.transcript}</p>
              </div>
            )}
          </section>

          {/* Live WebSocket Session */}
          <section className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div>
              <div className="text-xs font-mono text-gold">Live API WebSocket · v1beta · PCM 16 kHz / 24 kHz</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Sesiones en tiempo real</h2>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'voice', label: 'Voz en vivo', icon: Mic },
                  { id: 'translate', label: 'Traducción', icon: Languages },
                  { id: 'transcribe', label: 'Subtítulos', icon: FileText },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={liveActive}
                    onClick={() => setLiveMode(m.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs cursor-pointer disabled:opacity-60 ${
                      liveMode === m.id
                        ? 'border-gold bg-surface-elevated text-gold font-semibold'
                        : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {liveMode === 'voice' && (
              <div>
                <label htmlFor="live-voice" className="block text-xs text-ink-subtle mb-1">Voz predefinida (gemini-4-live)</label>
                <select
                  id="live-voice"
                  disabled={liveActive}
                  value={liveVoice}
                  onChange={(e) => setLiveVoice(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
                >
                  {['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Fola'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
            )}

            {liveMode === 'translate' && (
              <div>
                <label htmlFor="live-lang" className="block text-xs text-ink-subtle mb-1">Idioma destino (gemini-4-live-translate)</label>
                <select
                  id="live-lang"
                  disabled={liveActive}
                  value={liveTargetLang}
                  onChange={(e) => setLiveTargetLang(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
                >
                  <option value="en">Inglés (en)</option>
                  <option value="es">Español (es)</option>
                  <option value="fr">Francés (fr)</option>
                  <option value="pt">Portugués (pt)</option>
                  <option value="de">Alemán (de)</option>
                  <option value="ja">Japonés (ja)</option>
                </select>
              </div>
            )}

            {liveError && (
              <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">{liveError}</div>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-xs text-ink-muted">{liveStatusText}</span>
              {liveActive ? (
                <button
                  type="button"
                  onClick={stopLiveSession}
                  className="inline-flex items-center gap-2 rounded-md border border-[#DC2626]/60 px-4 py-2 text-xs font-semibold text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
                >
                  <MicOff className="h-3.5 w-3.5" />
                  <span>Detener</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!kernel.consentimientoGlobalML}
                  onClick={() => void startLiveSession()}
                  className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Iniciar sesión</span>
                </button>
              )}
            </div>

            <div className="h-52 overflow-y-auto rounded-md border border-border-hairline bg-obsidian p-3.5 space-y-2 text-xs">
              {liveTranscripts.length === 0 ? (
                <div className="h-full flex items-center justify-center text-ink-subtle text-center">
                  Inicia el micrófono para recibir transcripción y respuesta de audio en tiempo real.
                </div>
              ) : (
                liveTranscripts.map((t, idx) => (
                  <div
                    key={idx}
                    className={
                      t.role === 'salida'
                        ? 'text-gold'
                        : t.role === 'parcial'
                          ? 'text-ink-subtle italic'
                          : 'text-ink'
                    }
                  >
                    <span className="font-mono text-[10px] mr-2 text-ink-subtle">
                      {t.role === 'salida' ? 'IA' : t.role === 'parcial' ? '...' : 'TÚ'}
                    </span>
                    {t.text}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
