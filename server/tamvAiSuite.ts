import type http from 'node:http';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';
import { detectPromptInjection, redactMexicanPii } from './kernel.ts';

// ── Dedicated module-scope clients (SDK >= 3.0 defaults to v1; Decisions, Audio & Live require v1beta) ──
const USER_AGENT_HEADERS = { 'User-Agent': 'aistudio-build' };

const generalAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: USER_AGENT_HEADERS },
});

const decisionsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: USER_AGENT_HEADERS },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: USER_AGENT_HEADERS },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: USER_AGENT_HEADERS },
});

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB decoded cap

export const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
]);

export const ALLOWED_CHAT_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'] as const;
export type AllowedChatModel = (typeof ALLOWED_CHAT_MODELS)[number];

export interface UrlCitation {
  url: string;
  title?: string;
}

export interface GovernanceCheckResult {
  ok: boolean;
  status?: number;
  error?: string;
  redactedText: string;
  piiFindings: { type: string; count: number }[];
}

export interface TamvKnowledgeItem {
  id: string;
  titulo: string;
  categoria: 'Gobernanza' | 'Federación' | 'UTAMV' | 'LITLE' | 'ATLAS' | 'Ciencia Abierta' | 'Seguridad';
  referencia: string;
  resumen: string;
}

export interface CapabilityDescriptor {
  id: string;
  nombre: string;
  modelo: string;
  estado: 'activa' | 'integrada' | 'requiere_clave_pago';
  detalle: string;
}

export function getTamvCapabilitiesCatalog(): CapabilityDescriptor[] {
  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  return [
    {
      id: 'decisions',
      nombre: 'Clasificar, puntuar y decidir',
      modelo: 'gemini-decision-2',
      estado: hasKey ? 'activa' : 'requiere_clave_pago',
      detalle: hasKey
        ? 'Decisiones calibradas (sí/no, opción múltiple y rúbrica) sin tokens de salida vía v1beta.'
        : 'Requiere GEMINI_API_KEY configurada en el servidor.',
    },
    {
      id: 'docs',
      nombre: 'Análisis de documentos',
      modelo: 'gemini-helium',
      estado: 'activa',
      detalle: 'Lectura gobernada de PDF, DOCX, XLSX, PPTX, CSV, TXT e imágenes con redacción PII previa.',
    },
    {
      id: 'embeddings',
      nombre: 'Búsqueda semántica',
      modelo: 'gemini-embedding-2',
      estado: 'activa',
      detalle: 'Vectores y similitud coseno sobre corpus TAMV, UTAMV, LITLE, ATLAS y Ciencia Abierta.',
    },
    {
      id: 'search_grounding',
      nombre: 'Búsqueda web fundamentada',
      modelo: 'gemini-helium + google_search',
      estado: 'activa',
      detalle: 'Respuestas conectadas a Google Search con citas URL verificables.',
    },
    {
      id: 'chat',
      nombre: 'Chat gobernado Isabella',
      modelo: 'gemini-helium / gemini-3.5-flash-lite',
      estado: 'activa',
      detalle: 'Selector de modelo, herramientas de borrador HITL y opción de citas web.',
    },
    {
      id: 'transcribe_file',
      nombre: 'Transcripción de audio',
      modelo: 'gemini-3.5-transcribe',
      estado: 'activa',
      detalle: 'Transcripción de archivos de audio (MP3, WAV, WebM, OGG, M4A) vía v1beta.',
    },
    {
      id: 'live_voice',
      nombre: 'Conversación por voz en vivo',
      modelo: 'gemini-4-live',
      estado: 'activa',
      detalle: 'Audio bidireccional WebSocket (16 kHz entrada / 24 kHz salida) con voces predefinidas.',
    },
    {
      id: 'live_translate',
      nombre: 'Traducción en vivo',
      modelo: 'gemini-4-live-translate',
      estado: 'activa',
      detalle: 'Intérprete voz a voz en tiempo real entre idiomas con transcripción de entrada y salida.',
    },
    {
      id: 'live_transcribe',
      nombre: 'Transcripción en vivo',
      modelo: 'gemini-3.5-transcribe-live',
      estado: 'activa',
      detalle: 'Streaming de micrófono a texto en tiempo real con detección automática de idioma.',
    },
    {
      id: 'threejs',
      nombre: 'Escenas 3D Three.js',
      modelo: 'Three.js (local)',
      estado: 'integrada',
      detalle: 'Ya integrada en la topología viva heptafederada con iluminación PBR de estudio.',
    },
    {
      id: 'firebase',
      nombre: 'Base de datos y autenticación',
      modelo: 'Firebase Auth + Firestore',
      estado: 'integrada',
      detalle: 'Ya integrada para sesiones de usuario y sincronización persistente en la nube.',
    },
    {
      id: 'svg_layers',
      nombre: 'Capas SVG editables',
      modelo: 'gemini-nano-banana-3',
      estado: 'requiere_clave_pago',
      detalle: 'En pausa: requiere clave API de pago (configuración rechazada en esta sesión).',
    },
    {
      id: 'genie4',
      nombre: 'Mundos interactivos',
      modelo: 'genie-4',
      estado: 'requiere_clave_pago',
      detalle: 'En pausa: requiere clave API de pago (configuración rechazada en esta sesión).',
    },
    {
      id: 'deep_research',
      nombre: 'Agente de investigación profunda',
      modelo: 'deep-research-preview-04-2026',
      estado: 'requiere_clave_pago',
      detalle: 'En pausa: requiere clave API de pago (configuración rechazada en esta sesión).',
    },
    {
      id: 'omni_video',
      nombre: 'Animación imagen a video',
      modelo: 'gemini-omni-1.2-flash',
      estado: 'requiere_clave_pago',
      detalle: 'En pausa: requiere clave API de pago (configuración rechazada en esta sesión).',
    },
    {
      id: 'flagship_chat',
      nombre: 'Modelos insignia de chat',
      modelo: 'gemini-4-carbon / gemini-4-neon',
      estado: 'requiere_clave_pago',
      detalle: 'En pausa: requiere clave API de pago (configuración rechazada en esta sesión).',
    },
  ];
}

export function getTamvKnowledgeCorpus(): TamvKnowledgeItem[] {
  return [
    {
      id: 'DOC-BOOKPI',
      titulo: 'Libro mayor BookPI / MSR con cadena SHA-256 y HMAC',
      categoria: 'Gobernanza',
      referencia: 'server/kernel.ts',
      resumen: 'Cada acción relevante de gobernanza, Isabella, RDM-TOS y Suite IA genera un recibo encadenado y verificable con raíz Merkle.',
    },
    {
      id: 'DOC-CONSENT',
      titulo: 'Fail-Closed: consentimiento global ML y cola HITL',
      categoria: 'Gobernanza',
      referencia: 'server/governanceEngine.ts',
      resumen: 'Ningún modelo procesa datos si el consentimiento ML está desactivado; los borradores de IA requieren aprobación humana explícita.',
    },
    {
      id: 'DOC-HEPTAFED',
      titulo: 'Heptafederación F1–F7 con circuit breakers y Modo Isla',
      categoria: 'Federación',
      referencia: 'server/haal.ts',
      resumen: 'Topología de siete federaciones (Núcleo, Gobernanza, Identidad, IA, Territorio, Evidencia y Ciencia Abierta) tolerante a fallos.',
    },
    {
      id: 'DOC-LITLE-FILTER',
      titulo: 'Filtro epistémico LITLE de 8 dimensiones',
      categoria: 'LITLE',
      referencia: 'OsoPanda1/litle-trust-fabric',
      resumen: 'Evaluación ponderada de afirmaciones con RFC-0001/0002, LITLE-ID y sanciones MCF (SAN-001 a SAN-005).',
    },
    {
      id: 'DOC-CLAIM-RADAR',
      titulo: 'Isabella Claim Radar (recuperación ≠ prueba)',
      categoria: 'Seguridad',
      referencia: 'server/osopandaCore.ts',
      resumen: 'Detección de dominios de alto riesgo y advertencias epistémicas cuando una afirmación recuperada carece de verificación primaria.',
    },
    {
      id: 'DOC-KILLSWITCH',
      titulo: 'Kill-Switch Nodo Cero de 10 pasos',
      categoria: 'Seguridad',
      referencia: 'server/osopandaCore.ts',
      resumen: 'Procedimiento de parada de emergencia con compuertas humanas obligatorias en los pasos 4, 7 y 9.',
    },
    {
      id: 'DOC-UTAMV-4L',
      titulo: 'Campus UTAMV Método 4L / A.P.E.X.',
      categoria: 'UTAMV',
      referencia: 'OsoPanda1/metodo4l · utamv-campus',
      resumen: 'Currículo de 19 módulos interactivos con emisión y verificación local de certificados SHA-256 en CSV/JSON.',
    },
    {
      id: 'DOC-ATLAS-FREEZE',
      titulo: 'Matriz de madurez y criterios Freeze ATLAS',
      categoria: 'ATLAS',
      referencia: 'OsoPanda1/tamv-core-atlas · TRASCENDENCE-ATLAS',
      resumen: 'Evaluación de políticas de 7 federaciones, 9 entidades CSP-α y 5 criterios formales de congelación.',
    },
    {
      id: 'DOC-OPENSCIENCE',
      titulo: 'Radar de Ciencia Abierta multiplataforma (11 plataformas)',
      categoria: 'Ciencia Abierta',
      referencia: 'server/openScienceRadar.ts',
      resumen: 'Auditoría verificada en ORCID (0009-0008-5050-1539, 33 obras), OSF (t3wmy, rd47q), Zenodo/CERN, Figshare, DataCite, OpenAIRE y Loop.',
    },
    {
      id: 'DOC-CITATIONS',
      titulo: 'Exportación APA, BibTeX, RIS y Schema.org JSON-LD',
      categoria: 'Ciencia Abierta',
      referencia: 'server/openScienceRadar.ts',
      resumen: 'Generación determinista de citas académicas y grafos de conocimiento con guarda anti-falsos-positivos para TAMV.',
    },
    {
      id: 'DOC-PII',
      titulo: 'Redacción automática de PII mexicana y aislamiento de prompts',
      categoria: 'Seguridad',
      referencia: 'server/kernel.ts',
      resumen: 'Enmascara CURP, RFC, CLABE, correos y teléfonos antes de enviar texto a modelos externos o registrar trazas BookPI.',
    },
    {
      id: 'DOC-TOIP',
      titulo: 'Protocolo TOIP-RPR 0.4 con Ed25519 y Merkle',
      categoria: 'Seguridad',
      referencia: 'server/toipEngine.ts',
      resumen: 'Empaquetado criptográfico de evidencia PNSAO con SHA-256/512, firmas Ed25519 y recibos verificables.',
    },
  ];
}

export function checkAiGovernance(
  rawText: string,
  consentimientoGlobalML: boolean,
  options: { requireText?: boolean; minLength?: number } = {}
): GovernanceCheckResult {
  if (!consentimientoGlobalML) {
    return {
      ok: false,
      status: 403,
      error:
        'Consentimiento ML desactivado: la gobernanza TAMV bloquea llamadas a modelos IA hasta autorizarlo en Ecosistema.',
      redactedText: '',
      piiFindings: [],
    };
  }
  const text = String(rawText ?? '').trim();
  const minLen = options.minLength ?? 2;
  if (options.requireText !== false && text.length < minLen) {
    return {
      ok: false,
      status: 400,
      error: `El texto debe contener al menos ${minLen} caracteres.`,
      redactedText: '',
      piiFindings: [],
    };
  }
  if (text.length > 0) {
    const injection = detectPromptInjection(text);
    if (injection) {
      return {
        ok: false,
        status: 400,
        error: `Aislamiento de prompt activado: ${injection}.`,
        redactedText: '',
        piiFindings: [],
      };
    }
  }
  const sanitized = redactMexicanPii(text);
  return {
    ok: true,
    redactedText: sanitized.redactedText,
    piiFindings: sanitized.findings,
  };
}

export function normalizeAudioMime(rawMime: string): string {
  const clean = String(rawMime || '').trim().toLowerCase().split(';')[0];
  if (clean === 'audio/mp3') return 'audio/mpeg';
  if (clean === 'audio/x-wav' || clean === 'audio/wave') return 'audio/wav';
  if (clean === 'audio/x-m4a' || clean === 'audio/m4a') return 'audio/mp4';
  return clean;
}

export function validateBase64Upload(
  rawBase64: string,
  mimeType: string,
  allowedMimes: Set<string>,
  maxBytes = MAX_UPLOAD_BYTES
): { ok: true; data: string; mimeType: string; bytes: number } | { ok: false; error: string } {
  const normalizedMime = allowedMimes === ALLOWED_AUDIO_MIMES
    ? normalizeAudioMime(mimeType)
    : String(mimeType || '').trim().toLowerCase().split(';')[0];

  if (!allowedMimes.has(normalizedMime)) {
    return { ok: false, error: `Tipo de archivo no permitido: ${normalizedMime || 'desconocido'}.` };
  }
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return { ok: false, error: 'El contenido base64 del archivo está vacío.' };
  }
  const stripped = rawBase64.includes(',') ? rawBase64.split(',').pop()!.trim() : rawBase64.trim();
  const estimatedBytes = Math.floor((stripped.length * 3) / 4);
  if (estimatedBytes === 0) {
    return { ok: false, error: 'El archivo no contiene bytes válidos.' };
  }
  if (estimatedBytes > maxBytes) {
    return {
      ok: false,
      error: `El archivo excede el límite permitido de ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(stripped)) {
    return { ok: false, error: 'Codificación base64 inválida.' };
  }
  return { ok: true, data: stripped.replace(/\s+/g, ''), mimeType: normalizedMime, bytes: estimatedBytes };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function rankByCosineSimilarity<T>(
  queryVec: number[],
  entries: Array<{ item: T; vector: number[] }>,
  topK = 6
): Array<{ item: T; score: number }> {
  return entries
    .map(({ item, vector }) => ({ item, score: cosineSimilarity(queryVec, vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function extractUrlCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): UrlCitation[] {
  const seen = new Set<string>();
  const citations: UrlCitation[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block.type !== 'text') continue;
      for (const ann of block.annotations ?? []) {
        if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
          try {
            const parsed = new URL(ann.url);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
              seen.add(ann.url);
              citations.push({ url: ann.url, title: ann.title });
            }
          } catch {
            // Skip malformed citation URLs
          }
        }
      }
    }
  }
  return citations;
}

function ensureApiKey(): void {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
}

// ── 1. Decisions API (gemini-decision-2 on v1beta, bare model ID) ──
export async function runTamvDecision(params: {
  redactedInput: string;
  preset: 'propuesta_hitl' | 'claim_cientifico' | 'alerta_territorial';
}) {
  ensureApiKey();

  const questions: Parameters<typeof decisionsAi.decisions.create>[0]['questions'] =
    params.preset === 'claim_cientifico'
      ? {
          verificable_externamente: {
            type: 'noul' as const,
            instructions: '¿El texto presenta una afirmación verificable mediante fuentes primarias o DOI?',
            criteria: {
              true_description: 'Contiene datos, métricas, citas o hechos contrastables.',
              false_description: 'Es pura opinión, saludo o expresión subjetiva.',
            },
          },
          dominio_riesgo: {
            type: 'choice' as const,
            instructions: '¿Qué nivel de cautela epistémica corresponde a esta afirmación?',
            criteria: {
              bajo: 'Información descriptiva general sin impacto crítico.',
              medio: 'Requiere contrastar con fuentes documentales antes de publicar.',
              alto: 'Temas legales, médicos, financieros, identidad o atribución pública.',
              otro: 'Fuera de estas categorías.',
            },
          },
          solidez_evidencia: {
            type: 'score' as const,
            instructions: 'Evalúa la solidez de la evidencia mostrada en el texto.',
            criteria: [
              'Sin respaldo ni referencia verificable.',
              'Mención vaga a fuentes o terceros.',
              'Referencia concreta pero incompleta.',
              'Evidencia estructurada con identificador verificable (DOI/ORCID/hash).',
            ],
          },
        }
      : params.preset === 'alerta_territorial'
        ? {
            requiere_atencion_inmediata: {
              type: 'noul' as const,
              instructions: '¿El reporte describe un incidente que requiere atención operativa inmediata?',
              criteria: {
                true_description: 'Riesgo físico, falla de servicio esencial, emergencia o daño patrimonial.',
                false_description: 'Aviso informativo, solicitud rutinaria o consulta general.',
              },
            },
            prioridad: {
              type: 'choice' as const,
              instructions: '¿Qué nivel de alerta territorial RDM-TOS corresponde?',
              criteria: {
                info: 'Informativa sin urgencia.',
                atencion: 'Preventiva con seguimiento recomendado.',
                critica: 'Requiere escalamiento inmediato a operador humano.',
                otro: 'No clasificable.',
              },
            },
            severidad: {
              type: 'score' as const,
              instructions: 'Califica la severidad potencial para la comunidad o infraestructura.',
              criteria: [
                'Sin afectación visible.',
                'Afectación menor o localizada.',
                'Afectación moderada con alternativa disponible.',
                'Afectación alta sin alternativa inmediata.',
              ],
            },
          }
        : {
            listo_para_hitl: {
              type: 'noul' as const,
              instructions: '¿La propuesta tiene suficiente claridad y alcance para entrar a revisión humana HITL?',
              criteria: {
                true_description: 'Describe objetivo, territorio o acción revisable.',
                false_description: 'Texto incompleto, ambiguo o sin acción concreta.',
              },
            },
            federacion: {
              type: 'choice' as const,
              instructions: '¿A qué federación TAMV corresponde principalmente esta propuesta?',
              criteria: {
                F1_nucleo: 'Kernel, BookPI o infraestructura central.',
                F2_gobernanza: 'Políticas, contratos, consentimiento o Dignity.',
                F3_identidad: 'DID, LITLE-ID, acceso o roles.',
                F4_inteligencia: 'Isabella IA, modelos o prompts.',
                F5_territorio: 'Real del Monte, expedientes, alertas o economía local.',
                F6_evidencia: 'Auditoría, TOIP-RPR, criptografía o pruebas.',
                F7_ciencia_abierta: 'UTAMV, ORCID, Zenodo, OSF o publicaciones.',
              },
            },
            riesgo_operativo: {
              type: 'score' as const,
              instructions: 'Califica el nivel de riesgo operativo para supervisión humana.',
              criteria: [
                'Riesgo bajo: consulta o registro informativo.',
                'Riesgo moderado: cambio en flujo comunitario o documental.',
                'Riesgo alto: impacto financiero, de seguridad o reputacional.',
                'Riesgo crítico: requiere congelación o comité de gobernanza.',
              ],
            },
          };

  const result = await decisionsAi.decisions.create({
    model: 'gemini-decision-2',
    input: params.redactedInput,
    questions,
  });

  if (!result.answers) {
    const feedback = result.prompt_feedback ? JSON.stringify(result.prompt_feedback) : 'sin detalle';
    throw new Error(`La API de decisiones no devolvió respuestas (${feedback}).`);
  }

  return {
    model: 'gemini-decision-2',
    preset: params.preset,
    answers: result.answers,
    usage: result.usage ?? null,
  };
}

// ── 2. Document Analysis (gemini-helium) ──
export async function analyzeDocumentWithGemini(params: {
  instruction: string;
  fileData: string;
  mimeType: string;
  fileName: string;
}) {
  ensureApiKey();
  const safeFileName = params.fileName.replace(/[^A-Za-z0-9._\- ]/g, '_').slice(0, 120);
  const blockType = params.mimeType.startsWith('image/') ? 'image' : 'document';

  const interaction = await generalAi.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'Eres Isabella Analista Documental dentro de TAMV Atlas Soberano. ' +
      'Resume hechos verificables del documento en español claro, distingue evidencia explícita de inferencias y no inventes cifras ni fechas ausentes.',
    input: [
      {
        type: blockType,
        data: params.fileData,
        mime_type: params.mimeType,
      },
      {
        type: 'text',
        text: `Archivo: ${safeFileName}\nTarea solicitada:\n${params.instruction}`,
      },
    ],
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('gemini-helium no devolvió análisis para el archivo proporcionado.');
  }
  return { model: 'gemini-helium', fileName: safeFileName, mimeType: params.mimeType, analysis: text };
}

// ── 3. Google Search Grounding (gemini-helium + google_search) ──
export async function runSearchGroundedQuery(redactedQuery: string) {
  ensureApiKey();
  const interaction = await generalAi.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'Eres un investigador verificado de TAMV Atlas Soberano. Responde en español conciso usando exclusivamente hechos sustentados por los resultados web encontrados y menciona incertidumbres cuando falten fuentes primarias.',
    input: redactedQuery,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('La búsqueda fundamentada no devolvió texto.');
  }
  const citations = extractUrlCitations(interaction as unknown as Parameters<typeof extractUrlCitations>[0]);
  return { model: 'gemini-helium', answer: text, citations };
}

// ── 4. Smart Semantic Search & Match (gemini-embedding-2) ──
let cachedCorpusVectors: { item: TamvKnowledgeItem; vector: number[] }[] | null = null;

export async function runSemanticSearch(params: {
  redactedQuery: string;
  customTexts?: string[];
  topK?: number;
}) {
  ensureApiKey();

  const corpus = getTamvKnowledgeCorpus();
  const customItems: TamvKnowledgeItem[] = (params.customTexts ?? [])
    .map((t) => redactMexicanPii(String(t).trim()).redactedText)
    .filter((t) => t.length >= 4)
    .slice(0, 12)
    .map((text, idx) => ({
      id: `USR-${idx + 1}`,
      titulo: text.slice(0, 64),
      categoria: 'Gobernanza' as const,
      referencia: 'entrada-usuario',
      resumen: text,
    }));

  if (!cachedCorpusVectors) {
    const corpusTexts = corpus.map((c) => `${c.titulo}. ${c.categoria}. ${c.resumen}`);
    const corpusEmbed = await generalAi.models.embedContent({
      model: 'gemini-embedding-2',
      contents: corpusTexts,
    });
    const embeddings = corpusEmbed.embeddings ?? [];
    if (embeddings.length !== corpus.length) {
      throw new Error('gemini-embedding-2 no devolvió los vectores esperados para el corpus.');
    }
    cachedCorpusVectors = corpus.map((item, idx) => ({
      item,
      vector: embeddings[idx].values ?? [],
    }));
  }

  const extraVectors: { item: TamvKnowledgeItem; vector: number[] }[] = [];
  if (customItems.length > 0) {
    const customEmbed = await generalAi.models.embedContent({
      model: 'gemini-embedding-2',
      contents: customItems.map((c) => c.resumen),
    });
    const vecs = customEmbed.embeddings ?? [];
    customItems.forEach((item, idx) => {
      if (vecs[idx]?.values) {
        extraVectors.push({ item, vector: vecs[idx].values! });
      }
    });
  }

  const queryEmbed = await generalAi.models.embedContent({
    model: 'gemini-embedding-2',
    contents: [params.redactedQuery],
  });
  const queryVec = queryEmbed.embeddings?.[0]?.values;
  if (!queryVec || queryVec.length === 0) {
    throw new Error('No se pudo calcular el vector semántico de la consulta.');
  }

  const matches = rankByCosineSimilarity(
    queryVec,
    [...cachedCorpusVectors, ...extraVectors],
    Math.min(Math.max(params.topK ?? 6, 1), 15)
  ).map((m) => ({
    ...m.item,
    similitud: Number(m.score.toFixed(4)),
  }));

  return {
    model: 'gemini-embedding-2',
    dimensiones: queryVec.length,
    totalIndexados: cachedCorpusVectors.length + extraVectors.length,
    matches,
  };
}

// ── 5. Audio Transcription (gemini-3.5-transcribe on v1beta) ──
export async function transcribeAudioFile(params: {
  audioData: string;
  mimeType: string;
  languageHint?: string;
}) {
  ensureApiKey();
  const prompt = params.languageHint
    ? `Transcribe fielmente este audio (idioma sugerido: ${params.languageHint}). Devuelve solo la transcripción clara con puntuación natural.`
    : 'Transcribe fielmente este audio en su idioma original. Devuelve solo la transcripción clara con puntuación natural.';

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: params.audioData,
        mime_type: params.mimeType,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    store: false,
  });

  const transcript = interaction.output_text?.trim();
  if (!transcript) {
    throw new Error('gemini-3.5-transcribe no devolvió texto transcrito.');
  }
  return {
    model: 'gemini-3.5-transcribe',
    mimeType: params.mimeType,
    transcript,
  };
}

// ── 6. Live API WebSocket Bridge (voice, translate, live transcribe) ──
const ALLOWED_LIVE_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Fola']);

export function attachTamvLiveWebSocketServer(
  server: http.Server,
  deps: {
    getConsent: () => boolean;
    onSessionStart: (mode: string, detail: string) => void;
  }
): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/api/ai/v1/live' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const originHeader = String(req.headers.origin || '').trim();
    if (originHeader && hostHeader) {
      try {
        const originHost = new URL(originHeader).host;
        if (originHost !== hostHeader) {
          clientWs.send(JSON.stringify({ error: 'Origen WebSocket no autorizado.' }));
          clientWs.close(1008, 'Origin mismatch');
          return;
        }
      } catch {
        clientWs.close(1008, 'Invalid origin');
        return;
      }
    }

    if (!deps.getConsent()) {
      clientWs.send(
        JSON.stringify({
          error: 'Consentimiento ML desactivado: activa el permiso en Ecosistema antes de iniciar sesiones en vivo.',
        })
      );
      clientWs.close(1008, 'Consent required');
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(JSON.stringify({ error: 'GEMINI_API_KEY no está configurada en el servidor.' }));
      clientWs.close(1011, 'Missing API key');
      return;
    }

    let mode: 'voice' | 'translate' | 'transcribe' = 'voice';
    let targetLang = 'es';
    let voiceName = 'Zephyr';

    try {
      const parsed = new URL(req.url || '/api/ai/v1/live', `http://${hostHeader || 'localhost'}`);
      const rawMode = parsed.searchParams.get('mode');
      if (rawMode === 'translate' || rawMode === 'transcribe' || rawMode === 'voice') {
        mode = rawMode;
      }
      const rawLang = parsed.searchParams.get('lang') || 'es';
      if (/^[a-z]{2,3}(-[A-Z]{2})?$/.test(rawLang)) {
        targetLang = rawLang;
      }
      const rawVoice = parsed.searchParams.get('voice') || 'Zephyr';
      if (ALLOWED_LIVE_VOICES.has(rawVoice)) {
        voiceName = rawVoice;
      }
    } catch {
      // keep safe defaults
    }

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      if (mode === 'translate') {
        liveSession = await liveAi.live.connect({
          model: 'gemini-4-live-translate',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode: targetLang,
              echoTargetLanguage: false,
            },
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({ inputTranscript: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                safeSend({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                safeSend({ interrupted: true });
              }
            },
            onerror: (err) => {
              safeSend({ error: `Error en traducción en vivo: ${err?.message || 'conexión interrumpida'}` });
            },
            onclose: () => {
              if (!closed) {
                safeSend({ status: 'closed' });
              }
            },
          },
        });
        deps.onSessionStart('live_translate', `Traducción en vivo iniciada → ${targetLang}`);
      } else if (mode === 'transcribe') {
        liveSession = await liveAi.live.connect({
          model: 'gemini-3.5-transcribe-live',
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: [],
            },
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interimInputTranscription?.text) {
                safeSend({ interimTranscript: content.interimInputTranscription.text });
              }
              if (content?.inputTranscription?.text) {
                safeSend({ transcript: content.inputTranscription.text });
              }
            },
            onerror: (err) => {
              safeSend({ error: `Error en transcripción en vivo: ${err?.message || 'conexión interrumpida'}` });
            },
            onclose: () => {
              if (!closed) {
                safeSend({ status: 'closed' });
              }
            },
          },
        });
        deps.onSessionStart('live_transcribe', 'Transcripción en vivo iniciada (detección automática)');
      } else {
        liveSession = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
            systemInstruction:
              'Eres Isabella Villaseñor AI, asistente de voz gobernada del ecosistema TAMV ONLINE NETWORK (Real del Monte, Hidalgo). ' +
              'Responde siempre en español natural, breve y preciso. Principio constitucional: tú propones, la persona decide.',
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({ inputTranscript: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                safeSend({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                safeSend({ interrupted: true });
              }
            },
            onerror: (err) => {
              safeSend({ error: `Error en sesión de voz: ${err?.message || 'conexión interrumpida'}` });
            },
            onclose: () => {
              if (!closed) {
                safeSend({ status: 'closed' });
              }
            },
          },
        });
        deps.onSessionStart('live_voice', `Conversación por voz iniciada (voz ${voiceName})`);
      }

      safeSend({ status: 'ready', mode, targetLang, voiceName });
    } catch (err) {
      safeSend({
        error: err instanceof Error ? err.message : 'No se pudo iniciar la sesión Live API.',
      });
      clientWs.close(1011, 'Live connect failed');
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (typeof msg.audio === 'string' && msg.audio.length > 0 && msg.audio.length < 250_000) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (mode === 'voice' && typeof msg.text === 'string' && msg.text.trim().length > 0) {
          const check = checkAiGovernance(msg.text, deps.getConsent(), { minLength: 1 });
          if (check.ok) {
            liveSession.sendRealtimeInput({ text: check.redactedText });
          } else {
            safeSend({ error: check.error || 'Mensaje bloqueado por gobernanza.' });
          }
        }
      } catch {
        // Ignore malformed frame
      }
    });

    const cleanup = () => {
      closed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  return wss;
}
