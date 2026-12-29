import crypto from 'node:crypto';

// ── 1. RFC 6962-style Merkle Transparency Log & Inclusion Proofs ──
export function leafDigest(data: string): string {
  return crypto
    .createHash('sha256')
    .update(Buffer.concat([Buffer.from([0x00]), Buffer.from(data, 'utf8')]))
    .digest('hex');
}

export function nodeDigest(leftHex: string, rightHex: string): string {
  return crypto
    .createHash('sha256')
    .update(Buffer.concat([Buffer.from([0x01]), Buffer.from(leftHex, 'hex'), Buffer.from(rightHex, 'hex')]))
    .digest('hex');
}

export interface MerkleProofStep {
  position: 'left' | 'right';
  hash: string;
}

export interface TransparencyEntry {
  index: number;
  label: string;
  actor: string;
  timestamp: string;
  payloadSha256: string;
  leafHash: string;
  rootAfter: string;
  signatureEd25519: string;
}

export interface ProvenanceSeal {
  sealId: string;
  spec: 'C2PA-style-2.x + Hybrid-Seal-Spec';
  cryptographicMode: 'REAL_ED25519 + SHA256_SHA512_COMMITMENT';
  note: string;
  creator: string;
  action: string;
  aiGenerated: boolean;
  timestamp: string;
  contentSha256: string;
  contentSha512: string;
  manifestHash: string;
  signatureEd25519: string;
  publicKeyPem: string;
  transparencyIndex: number;
  merkleRoot: string;
  quantumCommitmentSha3_512: string;
}

export interface PqcOverheadReport {
  algorithm: string;
  nistStandard: string;
  role: string;
  publicKeyBytes: number;
  signatureBytes: number;
  expansionVsEd25519: number;
  recommendedMode: string;
}

// ── 2. Adaptive Circuit Breaker & Antifragility Engine ──
export interface AdaptiveTelemetryInput {
  errorRatePct: number; // 0..100
  tokenVelocityRatio: number; // current / baseline (1.0 = normal, 3.0 = 300% spike)
  semanticDriftScore: number; // 0..1
  latencyP95Ms: number;
  sloTargetPct: number; // e.g. 99.5
  budgetWindowCalls: number;
  budgetWindowErrors: number;
}

export interface AdaptiveDecision {
  errorBudgetTotal: number;
  errorBudgetRemainingPct: number;
  burnRate: number;
  action: 'NORMAL' | 'DEGRADE_MODEL' | 'TRIP_BREAKER' | 'ISOLATE_NODE';
  reasons: string[];
  recommendedRouting: string;
  convexityScore: number;
  hardeningLevel: number;
}

export interface StressCycleRecord {
  cycle: number;
  ts: string;
  scenario: string;
  inputErrorPct: number;
  inputTokenRatio: number;
  actionTaken: AdaptiveDecision['action'];
  hardeningLevelAfter: number;
  convexityDelta: number;
}

// ── 3. OpenTelemetry GenAI Semantic Conventions + W3C Trace Context ──
export interface OtelGenAiSpan {
  traceparent: string;
  traceId: string;
  spanId: string;
  name: string;
  startTimeUnixMs: number;
  durationMs: number;
  status: 'OK' | 'ERROR';
  attributes: {
    'gen_ai.operation.name': string;
    'gen_ai.system': string;
    'gen_ai.request.model': string;
    'gen_ai.usage.input_tokens': number;
    'gen_ai.usage.output_tokens': number;
    'gen_ai.agent.name'?: string;
    'mcp.server.name'?: string;
    'ebpf.hook.layer': string;
    'tamv.governance.consent': boolean;
  };
}

// ── 4. GraphRAG Local Knowledge Graph ──
export interface GraphEntity {
  id: string;
  label: string;
  domain: 'Blockchain' | 'Criptografía' | 'Antifragilidad' | 'Observabilidad' | 'ML' | 'Agentes' | 'TAMV';
  summary: string;
  keywords: string[];
}

export interface GraphEdge {
  from: string;
  to: string;
  relation: 'SELLA' | 'VERIFICA' | 'MITIGA' | 'OBSERVA' | 'ORQUESTA' | 'POTENCIA';
}

export interface GraphRagResult {
  query: string;
  hops: number;
  matchedEntities: Array<GraphEntity & { score: number; depth: number }>;
  traversedPaths: Array<{ from: string; relation: string; to: string }>;
  synthesis: string;
}

// ── 5. Free / Open-Source Agent Catalog & MCP Types ──
export interface OpenSourceAgentEntry {
  id: string;
  name: string;
  license: string;
  runtime: string;
  protocol: string;
  bestFor: string;
  tamvRole: string;
  localZeroCost: boolean;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const FRONTIER_ENTITIES: GraphEntity[] = [
  { id: 'fips-203', label: 'NIST FIPS 203 (ML-KEM)', domain: 'Criptografía', summary: 'Mecanismo de encapsulación de claves basado en retículos (Kyber) para transporte resistente a computación cuántica.', keywords: ['fips', '203', 'ml-kem', 'kyber', 'tls', 'cuantico', 'post-quantum'] },
  { id: 'fips-204', label: 'NIST FIPS 204 (ML-DSA)', domain: 'Criptografía', summary: 'Estándar de firma digital poscuántica principal (Dilithium) con firmas ~45x más grandes que Ed25519.', keywords: ['fips', '204', 'ml-dsa', 'dilithium', 'firma', 'sello', 'cuantico'] },
  { id: 'fips-205', label: 'NIST FIPS 205 (SLH-DSA)', domain: 'Criptografía', summary: 'Firmas sin estado basadas en funciones hash (SPHINCS+) como respaldo matemáticamente diverso.', keywords: ['fips', '205', 'slh-dsa', 'sphincs', 'hash', 'respaldo'] },
  { id: 'c2pa', label: 'C2PA 2.x Manifests', domain: 'Criptografía', summary: 'Estándar de procedencia de contenido y sellos criptográficos contra deepfakes y manipulación.', keywords: ['c2pa', 'procedencia', 'sello', 'manifest', 'media', 'deepfake'] },
  { id: 'rekor', label: 'Sigstore / Rekor v2', domain: 'Blockchain', summary: 'Registro de transparencia append-only basado en árboles de Merkle RFC 6962 con pruebas de inclusión.', keywords: ['sigstore', 'rekor', 'merkle', 'transparencia', 'log', 'inclusion', 'auditoria'] },
  { id: 'zk-stark', label: 'ZK-STARKs / zkVMs', domain: 'Blockchain', summary: 'Pruebas transparentes sin trusted setup y resistentes a cuántica para verificación de cómputo e IA.', keywords: ['zk', 'stark', 'zkvm', 'prueba', 'rollup', 'blockchain', 'cuantico'] },
  { id: 'eip-4844', label: 'EIP-4844 Blobs / Rollups Modulares', domain: 'Blockchain', summary: 'Transacciones Type-03 con blobs temporales de 128 KB para disponibilidad de datos L2 ultraeconómica.', keywords: ['eip-4844', 'blob', 'l2', 'rollup', 'modular', 'celestia', 'ethereum'] },
  { id: 'otel-genai', label: 'OpenTelemetry GenAI Conventions', domain: 'Observabilidad', summary: 'Atributos estándar para operaciones LLM, uso de tokens, agentes y llamadas MCP con W3C Trace Context.', keywords: ['opentelemetry', 'otel', 'genai', 'trace', 'tokens', 'observabilidad', 'w3c'] },
  { id: 'ebpf', label: 'eBPF Zero-Instrumentation', domain: 'Observabilidad', summary: 'Trazado a nivel de kernel (kprobes/uprobes) que observa tráfico TLS y LLM sin modificar el código.', keywords: ['ebpf', 'kernel', 'observabilidad', 'tls', 'zero-instrumentation', 'latencia'] },
  { id: 'adaptive-cb', label: 'Adaptive Circuit Breakers & Error Budgets', domain: 'Antifragilidad', summary: 'Disyuntores multisignal (velocidad de tokens, deriva semántica y burn rate) que degradan o aíslan automáticamente.', keywords: ['circuit', 'breaker', 'error', 'budget', 'antifragilidad', 'slo', 'burn', 'resiliencia'] },
  { id: 'graphrag', label: 'GraphRAG (Vector + Grafo)', domain: 'ML', summary: 'Recuperación híbrida sobre entidades y relaciones para responder consultas sistémicas y multihop.', keywords: ['graphrag', 'rag', 'grafo', 'ml', 'vector', 'recuperacion', 'conocimiento'] },
  { id: 'moe-quant', label: 'MoE + Cuantización (GGUF/AWQ)', domain: 'ML', summary: 'Modelos Mixture-of-Experts cuantizados a 4/8 bits para inferencia local de bajo costo ($0 API).', keywords: ['moe', 'cuantizacion', 'gguf', 'awq', 'ollama', 'vllm', 'local', 'gratis'] },
  { id: 'mcp', label: 'MCP (Model Context Protocol)', domain: 'Agentes', summary: 'Estándar abierto (Linux Foundation) JSON-RPC para conectar agentes a herramientas y bases de datos.', keywords: ['mcp', 'protocolo', 'herramientas', 'json-rpc', 'agentes', 'gratis', 'open-source'] },
  { id: 'a2a', label: 'A2A (Agent-to-Agent Protocol)', domain: 'Agentes', summary: 'Protocolo para descubrimiento mediante Agent Cards y delegación segura entre agentes heterogéneos.', keywords: ['a2a', 'agent', 'card', 'delegacion', 'multiagente', 'protocolo'] },
  { id: 'tamv-bookpi', label: 'TAMV BookPI / Heptafederación', domain: 'TAMV', summary: 'Libro mayor encadenado SHA-256/HMAC, consentimiento fail-closed y nodos F1–F7 de TAMV Atlas Soberano.', keywords: ['tamv', 'bookpi', 'heptafederacion', 'f1', 'f7', 'gobernanza', 'isabella'] },
];

const FRONTIER_EDGES: GraphEdge[] = [
  { from: 'fips-204', to: 'c2pa', relation: 'SELLA' },
  { from: 'fips-205', to: 'c2pa', relation: 'SELLA' },
  { from: 'fips-204', to: 'rekor', relation: 'VERIFICA' },
  { from: 'rekor', to: 'tamv-bookpi', relation: 'POTENCIA' },
  { from: 'zk-stark', to: 'eip-4844', relation: 'POTENCIA' },
  { from: 'zk-stark', to: 'rekor', relation: 'VERIFICA' },
  { from: 'fips-203', to: 'ebpf', relation: 'SELLA' },
  { from: 'ebpf', to: 'otel-genai', relation: 'OBSERVA' },
  { from: 'otel-genai', to: 'adaptive-cb', relation: 'POTENCIA' },
  { from: 'adaptive-cb', to: 'tamv-bookpi', relation: 'MITIGA' },
  { from: 'graphrag', to: 'tamv-bookpi', relation: 'POTENCIA' },
  { from: 'moe-quant', to: 'graphrag', relation: 'POTENCIA' },
  { from: 'mcp', to: 'graphrag', relation: 'ORQUESTA' },
  { from: 'mcp', to: 'a2a', relation: 'POTENCIA' },
  { from: 'a2a', to: 'tamv-bookpi', relation: 'ORQUESTA' },
  { from: 'otel-genai', to: 'mcp', relation: 'OBSERVA' },
  { from: 'c2pa', to: 'tamv-bookpi', relation: 'SELLA' },
];

export const PQC_OVERHEAD_MATRIX: PqcOverheadReport[] = [
  {
    algorithm: 'Ed25519 (Clásico actual)',
    nistStandard: 'RFC 8032',
    role: 'Firma digital activa en TAMV',
    publicKeyBytes: 32,
    signatureBytes: 64,
    expansionVsEd25519: 1,
    recommendedMode: 'Activo hoy en runtime Node crypto',
  },
  {
    algorithm: 'ML-KEM-768 (Kyber)',
    nistStandard: 'FIPS 203',
    role: 'Intercambio de claves (TLS/sesión)',
    publicKeyBytes: 1184,
    signatureBytes: 1088, // ciphertext bytes
    expansionVsEd25519: 17,
    recommendedMode: 'Híbrido X25519 + ML-KEM-768',
  },
  {
    algorithm: 'ML-DSA-65 (Dilithium)',
    nistStandard: 'FIPS 204',
    role: 'Sellos C2PA y transparencia Rekor',
    publicKeyBytes: 1952,
    signatureBytes: 3309,
    expansionVsEd25519: 51.7,
    recommendedMode: 'Híbrido Ed25519 + ML-DSA-65',
  },
  {
    algorithm: 'SLH-DSA-SHA2-128s (SPHINCS+)',
    nistStandard: 'FIPS 205',
    role: 'Respaldo conservador basado en hash',
    publicKeyBytes: 32,
    signatureBytes: 7856,
    expansionVsEd25519: 122.8,
    recommendedMode: 'Archivo histórico / raíz de confianza',
  },
];

export const FREE_OPEN_SOURCE_AGENTS: OpenSourceAgentEntry[] = [
  {
    id: 'langgraph',
    name: 'LangGraph',
    license: 'MIT',
    runtime: 'Python / TypeScript',
    protocol: 'MCP + HITL checkpoints',
    bestFor: 'Flujos cíclicos con estado persistente y aprobación humana.',
    tamvRole: 'Orquestación gobernada con compuertas HITL.',
    localZeroCost: true,
  },
  {
    id: 'ms-agent',
    name: 'Microsoft Agent Framework',
    license: 'MIT',
    runtime: '.NET / Python / Go',
    protocol: 'MCP + OpenTelemetry nativo',
    bestFor: 'Sistemas empresariales unificando sesiones y trazabilidad OTel.',
    tamvRole: 'Puente con convenciones GenAI OTel.',
    localZeroCost: true,
  },
  {
    id: 'crewai',
    name: 'CrewAI',
    license: 'MIT',
    runtime: 'Python',
    protocol: 'Delegación por roles / A2A',
    bestFor: 'Equipos multiagente especializados con metas declarativas.',
    tamvRole: 'Coordinación entre F4 (IA) y F7 (Ciencia Abierta).',
    localZeroCost: true,
  },
  {
    id: 'smolagents',
    name: 'smolagents (Hugging Face)',
    license: 'Apache-2.0',
    runtime: 'Python',
    protocol: 'Ejecución sandbox + MCP',
    bestFor: 'Agentes ligeros que ejecutan código con bajo consumo de tokens.',
    tamvRole: 'Automatización local de análisis reproducibles.',
    localZeroCost: true,
  },
  {
    id: 'mastra',
    name: 'Mastra',
    license: 'Apache-2.0',
    runtime: 'TypeScript',
    protocol: 'MCP + Workflows + Evals',
    bestFor: 'Aplicaciones web full-stack en TypeScript.',
    tamvRole: 'Integración directa con stack Node/Vite de TAMV.',
    localZeroCost: true,
  },
  {
    id: 'ollama-vllm',
    name: 'Ollama / llama.cpp / vLLM',
    license: 'MIT / Apache-2.0',
    runtime: 'Local GPU/CPU',
    protocol: 'API compatible OpenAI ($0 token)',
    bestFor: 'Inferencia privada de modelos cuantizados GGUF/AWQ y MoE.',
    tamvRole: 'Respaldo soberano en Modo Isla sin APIs externas.',
    localZeroCost: true,
  },
];

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'tamv_seal_manifest',
    description: 'Genera un sello de procedencia estilo C2PA 2.x firmado con Ed25519 real y lo ancla en el log Merkle RFC 6962.',
    inputSchema: {
      type: 'object',
      properties: {
        creator: { type: 'string' },
        action: { type: 'string' },
        content: { type: 'string' },
        aiGenerated: { type: 'boolean' },
      },
      required: ['creator', 'content'],
    },
  },
  {
    name: 'tamv_verify_merkle',
    description: 'Verifica criptográficamente la inclusión de una hoja en el log de transparencia RFC 6962.',
    inputSchema: {
      type: 'object',
      properties: {
        index: { type: 'number' },
      },
      required: ['index'],
    },
  },
  {
    name: 'tamv_graphrag_query',
    description: 'Ejecuta recuperación híbrida GraphRAG multihop sobre el grafo TAMV + Fronteras 2025–2026.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        hops: { type: 'number' },
      },
      required: ['query'],
    },
  },
  {
    name: 'tamv_eval_error_budget',
    description: 'Evalúa presupuesto de error SRE, velocidad de tokens y deriva semántica para decidir routing adaptativo.',
    inputSchema: {
      type: 'object',
      properties: {
        errorRatePct: { type: 'number' },
        tokenVelocityRatio: { type: 'number' },
        semanticDriftScore: { type: 'number' },
        latencyP95Ms: { type: 'number' },
      },
      required: ['errorRatePct'],
    },
  },
];

export function computeMerkleLevels(leafHashes: string[]): string[][] {
  if (leafHashes.length === 0) {
    return [[crypto.createHash('sha256').update('').digest('hex')]];
  }
  const levels: string[][] = [leafHashes.slice()];
  while (levels[levels.length - 1].length > 1) {
    const prev = levels[levels.length - 1];
    const next: string[] = [];
    for (let i = 0; i < prev.length; i += 2) {
      if (i + 1 < prev.length) {
        next.push(nodeDigest(prev[i], prev[i + 1]));
      } else {
        next.push(prev[i]);
      }
    }
    levels.push(next);
  }
  return levels;
}

export function buildInclusionProof(leafHashes: string[], targetIndex: number): MerkleProofStep[] {
  if (targetIndex < 0 || targetIndex >= leafHashes.length) return [];
  const levels = computeMerkleLevels(leafHashes);
  const proof: MerkleProofStep[] = [];
  let idx = targetIndex;
  for (let level = 0; level < levels.length - 1; level += 1) {
    const current = levels[level];
    const isRight = idx % 2 === 1;
    const siblingIdx = isRight ? idx - 1 : idx + 1;
    if (siblingIdx < current.length) {
      proof.push({ position: isRight ? 'left' : 'right', hash: current[siblingIdx] });
    }
    idx = Math.floor(idx / 2);
  }
  return proof;
}

export function verifyInclusionProof(
  targetLeafHash: string,
  proof: MerkleProofStep[],
  expectedRoot: string
): boolean {
  let acc = targetLeafHash;
  for (const step of proof) {
    acc = step.position === 'left' ? nodeDigest(step.hash, acc) : nodeDigest(acc, step.hash);
  }
  return acc === expectedRoot;
}

export function calculateBlobEconomics(params: {
  payloadKb: number;
  compressionRatio: number;
  calldataGweiCostPerKb?: number;
  blobGweiCostPerBlob?: number;
}) {
  const BLOB_CAPACITY_KB = 128;
  const MAX_BLOBS_PER_BLOCK = 6;
  const safePayload = Math.max(1, params.payloadKb);
  const safeCompression = Math.min(20, Math.max(1, params.compressionRatio));
  const compressedKb = safePayload / safeCompression;
  const blobsNeeded = Math.max(1, Math.ceil(compressedKb / BLOB_CAPACITY_KB));
  const utilizationPct = Number(((compressedKb / (blobsNeeded * BLOB_CAPACITY_KB)) * 100).toFixed(1));
  const calldataCost = Number((compressedKb * (params.calldataGweiCostPerKb ?? 160)).toFixed(2));
  const blobCost = Number((blobsNeeded * (params.blobGweiCostPerBlob ?? 220)).toFixed(2));
  const savingsPct = calldataCost > 0 ? Number((((calldataCost - blobCost) / calldataCost) * 100).toFixed(1)) : 0;
  return {
    blobCapacityKb: BLOB_CAPACITY_KB,
    maxBlobsPerBlock: MAX_BLOBS_PER_BLOCK,
    compressedKb: Number(compressedKb.toFixed(2)),
    blobsNeeded,
    utilizationPct,
    calldataRelativeUnits: calldataCost,
    blobRelativeUnits: blobCost,
    savingsPct,
    fitsSingleBlock: blobsNeeded <= MAX_BLOBS_PER_BLOCK,
  };
}

export function calculateMoeQuantVram(params: {
  totalParamsB: number;
  activeParamsB: number;
  quantBits: 4 | 8 | 16;
  contextTokens: number;
}) {
  const bytesPerParam = params.quantBits / 8;
  const weightsGb = params.totalParamsB * bytesPerParam;
  const kvCacheGb = (params.contextTokens / 1000) * (params.activeParamsB * 0.045);
  const overheadGb = 1.2;
  const totalVramGb = weightsGb + kvCacheGb + overheadGb;
  const activationSavingsPct =
    params.totalParamsB > 0
      ? Number((((params.totalParamsB - params.activeParamsB) / params.totalParamsB) * 100).toFixed(1))
      : 0;
  return {
    weightsGb: Number(weightsGb.toFixed(2)),
    kvCacheGb: Number(kvCacheGb.toFixed(2)),
    overheadGb,
    totalVramGb: Number(totalVramGb.toFixed(2)),
    activationSavingsPct,
    fitsConsumer16Gb: totalVramGb <= 16,
    fitsWorkstation24Gb: totalVramGb <= 24,
  };
}

export function makeTraceparent(): { traceparent: string; traceId: string; spanId: string } {
  const traceId = crypto.randomBytes(16).toString('hex');
  const spanId = crypto.randomBytes(8).toString('hex');
  return { traceparent: `00-${traceId}-${spanId}-01`, traceId, spanId };
}

export function isValidTraceparent(tp: string): boolean {
  return /^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/.test(tp);
}

export function queryGraphRag(rawQuery: string, hops = 2): GraphRagResult {
  const cleanQuery = String(rawQuery || '').trim().toLowerCase();
  const tokens = cleanQuery
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const scored = FRONTIER_ENTITIES.map((entity) => {
    const haystack = `${entity.label} ${entity.domain} ${entity.summary} ${entity.keywords.join(' ')}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    let score = 0;
    for (const tok of tokens) {
      if (entity.keywords.some((k) => k.includes(tok) || tok.includes(k))) score += 3;
      else if (haystack.includes(tok)) score += 1;
    }
    return { entity, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const seeds = scored.length > 0 ? scored : [{ entity: FRONTIER_ENTITIES[FRONTIER_ENTITIES.length - 1], score: 1 }];
  const visited = new Map<string, { entity: GraphEntity; score: number; depth: number }>();
  const queue: Array<{ id: string; depth: number; parentScore: number }> = [];

  for (const s of seeds) {
    visited.set(s.entity.id, { entity: s.entity, score: s.score, depth: 0 });
    queue.push({ id: s.entity.id, depth: 0, parentScore: s.score });
  }

  const maxHops = Math.min(Math.max(Math.trunc(hops), 1), 3);
  const traversedPaths: Array<{ from: string; relation: string; to: string }> = [];
  const seenEdges = new Set<string>();

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.depth >= maxHops) continue;
    for (const edge of FRONTIER_EDGES) {
      let nextId: string | null = null;
      if (edge.from === cur.id) nextId = edge.to;
      else if (edge.to === cur.id) nextId = edge.from;
      if (!nextId) continue;

      const edgeKey = `${edge.from}-${edge.relation}-${edge.to}`;
      if (!seenEdges.has(edgeKey)) {
        seenEdges.add(edgeKey);
        traversedPaths.push({ from: edge.from, relation: edge.relation, to: edge.to });
      }
      if (!visited.has(nextId)) {
        const nextEntity = FRONTIER_ENTITIES.find((e) => e.id === nextId);
        if (nextEntity) {
          const nextScore = Number((cur.parentScore * 0.65).toFixed(2));
          visited.set(nextId, { entity: nextEntity, score: nextScore, depth: cur.depth + 1 });
          queue.push({ id: nextId, depth: cur.depth + 1, parentScore: nextScore });
        }
      }
    }
  }

  const matchedEntities = Array.from(visited.values())
    .sort((a, b) => a.depth - b.depth || b.score - a.score)
    .map((v) => ({ ...v.entity, score: v.score, depth: v.depth }));

  const seedLabels = seeds.map((s) => s.entity.label).join(', ');
  const relSummary = traversedPaths
    .slice(0, 4)
    .map((p) => `${p.from} —${p.relation}→ ${p.to}`)
    .join(' · ');

  return {
    query: rawQuery,
    hops: maxHops,
    matchedEntities,
    traversedPaths,
    synthesis: `Semillas principales: ${seedLabels}. Se recorrieron ${traversedPaths.length} relaciones (${maxHops} saltos): ${relSummary || 'sin aristas adicionales'}.`,
  };
}

export class FrontierCoreEngine {
  private readonly keyPair: crypto.KeyPairKeyObjectResult;
  private readonly publicKeyPem: string;
  private entries: TransparencyEntry[] = [];
  private seals: ProvenanceSeal[] = [];
  private spans: OtelGenAiSpan[] = [];
  private stressHistory: StressCycleRecord[] = [];
  private hardeningLevel = 1.0;
  private convexityScore = 0.5;

  constructor() {
    this.keyPair = crypto.generateKeyPairSync('ed25519');
    this.publicKeyPem = this.keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString();

    // Seed genesis transparency entry & initial OTel span
    this.appendEntry('genesis-frontier-root', 'tamv-kernel', JSON.stringify({ spec: 'RFC-6962 + C2PA-2.x + OTel-GenAI' }));
    this.recordSpan({
      operation: 'system.bootstrap',
      system: 'tamv-frontier',
      model: 'local-ed25519-graphrag',
      inputTokens: 0,
      outputTokens: 0,
      durationMs: 4,
      consent: true,
      agentName: 'tamv-frontier-core',
      mcpServer: 'tamv-mcp-local',
    });
  }

  private signPayload(payload: string): string {
    return crypto.sign(null, Buffer.from(payload, 'utf8'), this.keyPair.privateKey).toString('base64');
  }

  public getLeafHashes(): string[] {
    return this.entries.map((e) => e.leafHash);
  }

  public getCurrentMerkleRoot(): string {
    const levels = computeMerkleLevels(this.getLeafHashes());
    return levels[levels.length - 1][0];
  }

  public appendEntry(label: string, actor: string, rawPayload: string): TransparencyEntry {
    const safeLabel = String(label || 'entry').slice(0, 100);
    const safeActor = String(actor || 'operator').slice(0, 80);
    const payloadSha256 = crypto.createHash('sha256').update(rawPayload, 'utf8').digest('hex');
    const timestamp = new Date().toISOString();
    const index = this.entries.length;
    const leafMaterial = `${index}|${safeLabel}|${safeActor}|${timestamp}|${payloadSha256}`;
    const leafHash = leafDigest(leafMaterial);

    const nextLeaves = [...this.getLeafHashes(), leafHash];
    const levels = computeMerkleLevels(nextLeaves);
    const rootAfter = levels[levels.length - 1][0];
    const signatureEd25519 = this.signPayload(`${leafHash}:${rootAfter}`);

    const entry: TransparencyEntry = {
      index,
      label: safeLabel,
      actor: safeActor,
      timestamp,
      payloadSha256,
      leafHash,
      rootAfter,
      signatureEd25519,
    };
    this.entries.push(entry);
    return entry;
  }

  public createProvenanceSeal(input: {
    creator: string;
    action: string;
    content: string;
    aiGenerated?: boolean;
  }): ProvenanceSeal {
    const creator = String(input.creator || 'TAMV Operator').slice(0, 120);
    const action = String(input.action || 'c2pa.created').slice(0, 80);
    const content = String(input.content || '');
    const aiGenerated = Boolean(input.aiGenerated);
    const timestamp = new Date().toISOString();

    const contentSha256 = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
    const contentSha512 = crypto.createHash('sha512').update(content, 'utf8').digest('hex');
    const quantumCommitmentSha3_512 = crypto.createHash('sha3-512').update(`${creator}|${action}|${contentSha512}`).digest('hex');

    const manifestPayload = JSON.stringify({
      creator,
      action,
      aiGenerated,
      timestamp,
      contentSha256,
      contentSha512,
      quantumCommitmentSha3_512,
    });
    const manifestHash = crypto.createHash('sha256').update(manifestPayload, 'utf8').digest('hex');
    const signatureEd25519 = this.signPayload(manifestHash);
    const entry = this.appendEntry(`seal:${action}`, creator, manifestPayload);

    const seal: ProvenanceSeal = {
      sealId: `SEAL-${entry.index}-${manifestHash.slice(0, 8)}`,
      spec: 'C2PA-style-2.x + Hybrid-Seal-Spec',
      cryptographicMode: 'REAL_ED25519 + SHA256_SHA512_COMMITMENT',
      note: 'Firma Ed25519 real + compromiso SHA3-512 para preparación híbrida poscuántica (sin emular ML-DSA nativo).',
      creator,
      action,
      aiGenerated,
      timestamp,
      contentSha256,
      contentSha512,
      manifestHash,
      signatureEd25519,
      publicKeyPem: this.publicKeyPem,
      transparencyIndex: entry.index,
      merkleRoot: entry.rootAfter,
      quantumCommitmentSha3_512,
    };
    this.seals.unshift(seal);
    if (this.seals.length > 40) this.seals.pop();

    this.recordSpan({
      operation: 'seal.create',
      system: 'tamv-c2pa-ed25519',
      model: 'ed25519+sha3-512',
      inputTokens: Math.ceil(content.length / 4),
      outputTokens: 64,
      durationMs: 2,
      consent: true,
      agentName: 'tamv-seal-engine',
    });
    return seal;
  }

  public verifySealSignature(seal: Pick<ProvenanceSeal, 'manifestHash' | 'signatureEd25519' | 'publicKeyPem'>): boolean {
    try {
      return crypto.verify(
        null,
        Buffer.from(seal.manifestHash, 'utf8'),
        crypto.createPublicKey(seal.publicKeyPem),
        Buffer.from(seal.signatureEd25519, 'base64')
      );
    } catch {
      return false;
    }
  }

  public verifyTransparencyIndex(index: number) {
    const entry = this.entries[index];
    if (!entry) {
      return { ok: false, error: `Índice ${index} fuera de rango (0..${Math.max(0, this.entries.length - 1)}).` };
    }
    const leaves = this.getLeafHashes();
    const proof = buildInclusionProof(leaves, index);
    const root = this.getCurrentMerkleRoot();
    const valid = verifyInclusionProof(entry.leafHash, proof, root);
    const sigValid = crypto.verify(
      null,
      Buffer.from(`${entry.leafHash}:${entry.rootAfter}`, 'utf8'),
      this.keyPair.publicKey,
      Buffer.from(entry.signatureEd25519, 'base64')
    );
    return { ok: valid && sigValid, index, leafHash: entry.leafHash, merkleRoot: root, proof, signatureValid: sigValid, inclusionValid: valid };
  }

  public evaluateAdaptiveResilience(input: AdaptiveTelemetryInput, recordStress = false): AdaptiveDecision {
    const total = Math.max(1, input.budgetWindowCalls || 1000);
    const allowedErrorRate = Math.max(0.05, 100 - (input.sloTargetPct || 99.5));
    const errorBudgetTotal = Math.max(1, Math.round((total * allowedErrorRate) / 100));
    const observedErrors = Math.max(0, input.budgetWindowErrors ?? Math.round((total * input.errorRatePct) / 100));
    const errorBudgetRemainingPct = Number(
      Math.max(0, Math.min(100, ((errorBudgetTotal - observedErrors) / errorBudgetTotal) * 100)).toFixed(1)
    );
    const burnRate = Number((input.errorRatePct / allowedErrorRate).toFixed(2));
    const reasons: string[] = [];

    const effectiveErrorThreshold = Math.max(1.5, 5 / this.hardeningLevel);
    const effectiveTokenThreshold = Math.max(1.6, 2.8 / Math.sqrt(this.hardeningLevel));
    const effectiveDriftThreshold = Math.max(0.35, 0.72 / Math.sqrt(this.hardeningLevel));

    let action: AdaptiveDecision['action'] = 'NORMAL';
    let recommendedRouting = 'Ruta principal (gemini-helium / herramientas gobernadas)';

    if (input.errorRatePct >= effectiveErrorThreshold * 3 || input.tokenVelocityRatio >= effectiveTokenThreshold * 1.6) {
      action = 'ISOLATE_NODE';
      reasons.push(`Burn rate crítico (${burnRate}x) o pico de tokens (${input.tokenVelocityRatio.toFixed(1)}x)`);
      recommendedRouting = 'Modo Isla soberano + respaldo local (Ollama/GGUF) + alerta humana';
    } else if (input.errorRatePct >= effectiveErrorThreshold * 1.5 || input.semanticDriftScore >= effectiveDriftThreshold) {
      action = 'TRIP_BREAKER';
      reasons.push(
        input.semanticDriftScore >= effectiveDriftThreshold
          ? `Deriva semántica elevada (${input.semanticDriftScore.toFixed(2)} >= ${effectiveDriftThreshold.toFixed(2)})`
          : `Tasa de error sobre umbral adaptativo (${input.errorRatePct.toFixed(1)}% >= ${effectiveErrorThreshold.toFixed(1)}%)`
      );
      recommendedRouting = 'Circuito abierto temporal + compuerta HITL obligatoria';
    } else if (input.tokenVelocityRatio >= effectiveTokenThreshold || errorBudgetRemainingPct < 35 || input.latencyP95Ms > 2500) {
      action = 'DEGRADE_MODEL';
      reasons.push(`Presupuesto de error al ${errorBudgetRemainingPct}% o latencia/tokens elevados`);
      recommendedRouting = 'Degradar automáticamente a gemini-3.5-flash-lite / GraphRAG local';
    } else {
      reasons.push('Todos los indicadores dentro de presupuesto SLO adaptativo');
    }

    if (recordStress) {
      const prevHardening = this.hardeningLevel;
      if (action !== 'NORMAL') {
        this.hardeningLevel = Number(Math.min(2.4, this.hardeningLevel + 0.14).toFixed(2));
        this.convexityScore = Number(Math.min(0.98, this.convexityScore + 0.06).toFixed(2));
      } else {
        this.convexityScore = Number(Math.min(0.98, this.convexityScore + 0.01).toFixed(2));
      }
      this.stressHistory.unshift({
        cycle: this.stressHistory.length + 1,
        ts: new Date().toISOString(),
        scenario: action === 'NORMAL' ? 'Carga nominal' : `Estrés (${input.errorRatePct}% err · ${input.tokenVelocityRatio}x tok)`,
        inputErrorPct: input.errorRatePct,
        inputTokenRatio: input.tokenVelocityRatio,
        actionTaken: action,
        hardeningLevelAfter: this.hardeningLevel,
        convexityDelta: Number((this.hardeningLevel - prevHardening).toFixed(2)),
      });
      if (this.stressHistory.length > 20) this.stressHistory.pop();
    }

    return {
      errorBudgetTotal,
      errorBudgetRemainingPct,
      burnRate,
      action,
      reasons,
      recommendedRouting,
      convexityScore: this.convexityScore,
      hardeningLevel: this.hardeningLevel,
    };
  }

  public recordSpan(params: {
    operation: string;
    system: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
    consent: boolean;
    status?: 'OK' | 'ERROR';
    agentName?: string;
    mcpServer?: string;
  }): OtelGenAiSpan {
    const tp = makeTraceparent();
    const span: OtelGenAiSpan = {
      traceparent: tp.traceparent,
      traceId: tp.traceId,
      spanId: tp.spanId,
      name: `${params.operation} ${params.model}`,
      startTimeUnixMs: Date.now(),
      durationMs: Math.max(1, Math.round(params.durationMs)),
      status: params.status ?? 'OK',
      attributes: {
        'gen_ai.operation.name': params.operation,
        'gen_ai.system': params.system,
        'gen_ai.request.model': params.model,
        'gen_ai.usage.input_tokens': Math.max(0, Math.round(params.inputTokens)),
        'gen_ai.usage.output_tokens': Math.max(0, Math.round(params.outputTokens)),
        ...(params.agentName ? { 'gen_ai.agent.name': params.agentName } : {}),
        ...(params.mcpServer ? { 'mcp.server.name': params.mcpServer } : {}),
        'ebpf.hook.layer': 'node-http-express-proxy',
        'tamv.governance.consent': params.consent,
      },
    };
    this.spans.unshift(span);
    if (this.spans.length > 50) this.spans.pop();
    return span;
  }

  public getAgentCard() {
    return {
      protocol: 'A2A/1.0-preview',
      name: 'TAMV Atlas Soberano Agent',
      description: 'Agente soberano de gobernanza, sellado criptográfico, transparencia Merkle y recuperación GraphRAG multihop.',
      version: '1.0.0',
      authentication: { schemes: ['consentimientoGlobalML', 'HITL'] },
      capabilities: {
        streaming: false,
        mcpServer: '/api/frontier/v1/mcp',
        zeroCostTools: true,
        bookPiAudit: true,
      },
      skills: MCP_TOOLS.map((t) => ({ id: t.name, name: t.name, description: t.description })),
    };
  }

  public handleMcpJsonRpc(body: { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> }) {
    const id = body?.id ?? null;
    if (body?.method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
    }
    if (body?.method === 'tools/call') {
      const name = String(body.params?.name || '');
      const args = (body.params?.arguments ?? {}) as Record<string, unknown>;
      if (name === 'tamv_seal_manifest') {
        const seal = this.createProvenanceSeal({
          creator: String(args.creator || 'mcp-client'),
          action: String(args.action || 'mcp.seal'),
          content: String(args.content || ''),
          aiGenerated: Boolean(args.aiGenerated),
        });
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(seal) }] } };
      }
      if (name === 'tamv_verify_merkle') {
        const verification = this.verifyTransparencyIndex(Number(args.index ?? 0));
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(verification) }] } };
      }
      if (name === 'tamv_graphrag_query') {
        const rag = queryGraphRag(String(args.query || ''), Number(args.hops || 2));
        this.recordSpan({
          operation: 'graphrag.query',
          system: 'tamv-local-graphrag',
          model: 'bfs-tfidf-local',
          inputTokens: Math.ceil(String(args.query || '').length / 4),
          outputTokens: rag.matchedEntities.length * 16,
          durationMs: 3,
          consent: true,
          mcpServer: 'tamv-mcp-local',
        });
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(rag) }] } };
      }
      if (name === 'tamv_eval_error_budget') {
        const evalOut = this.evaluateAdaptiveResilience(
          {
            errorRatePct: Number(args.errorRatePct ?? 1),
            tokenVelocityRatio: Number(args.tokenVelocityRatio ?? 1),
            semanticDriftScore: Number(args.semanticDriftScore ?? 0.1),
            latencyP95Ms: Number(args.latencyP95Ms ?? 450),
            sloTargetPct: 99.5,
            budgetWindowCalls: 1000,
            budgetWindowErrors: Math.round(Number(args.errorRatePct ?? 1) * 10),
          },
          false
        );
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(evalOut) }] } };
      }
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Herramienta MCP no encontrada: ${name}` } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Método MCP no soportado: ${String(body?.method || '')}` } };
  }

  public getSnapshot() {
    return {
      merkleRoot: this.getCurrentMerkleRoot(),
      transparencyCount: this.entries.length,
      entries: this.entries.slice().reverse().slice(0, 20),
      seals: this.seals.slice(0, 12),
      publicKeyPem: this.publicKeyPem,
      pqcOverheadMatrix: PQC_OVERHEAD_MATRIX,
      hardeningLevel: this.hardeningLevel,
      convexityScore: this.convexityScore,
      stressHistory: this.stressHistory,
      spans: this.spans.slice(0, 25),
      entities: FRONTIER_ENTITIES,
      edges: FRONTIER_EDGES,
      openSourceAgents: FREE_OPEN_SOURCE_AGENTS,
      mcpTools: MCP_TOOLS,
      agentCard: this.getAgentCard(),
    };
  }
}
