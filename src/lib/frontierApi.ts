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
  spec: string;
  cryptographicMode: string;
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

export interface OtelGenAiSpan {
  traceparent: string;
  traceId: string;
  spanId: string;
  name: string;
  startTimeUnixMs: number;
  durationMs: number;
  status: 'OK' | 'ERROR';
  attributes: Record<string, string | number | boolean>;
}

export interface GraphEntity {
  id: string;
  label: string;
  domain: string;
  summary: string;
  keywords: string[];
}

export interface GraphRagResult {
  query: string;
  hops: number;
  matchedEntities: Array<GraphEntity & { score: number; depth: number }>;
  traversedPaths: Array<{ from: string; relation: string; to: string }>;
  synthesis: string;
}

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

export interface FrontierSnapshot {
  merkleRoot: string;
  transparencyCount: number;
  entries: TransparencyEntry[];
  seals: ProvenanceSeal[];
  publicKeyPem: string;
  pqcOverheadMatrix: PqcOverheadReport[];
  hardeningLevel: number;
  convexityScore: number;
  stressHistory: StressCycleRecord[];
  spans: OtelGenAiSpan[];
  entities: GraphEntity[];
  edges: Array<{ from: string; to: string; relation: string }>;
  openSourceAgents: OpenSourceAgentEntry[];
  mcpTools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
  agentCard: Record<string, unknown>;
}

async function frontierJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export const frontierApi = {
  getState: () => frontierJson<FrontierSnapshot>('/api/frontier/v1/state'),

  createSeal: (params: { creator: string; action: string; content: string; aiGenerated: boolean }) =>
    frontierJson<{ seal: ProvenanceSeal; verified: boolean; state: FrontierSnapshot }>('/api/frontier/v1/seal', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  verifyMerkle: (index: number) =>
    frontierJson<{
      ok: boolean;
      index: number;
      leafHash: string;
      merkleRoot: string;
      proof: Array<{ position: 'left' | 'right'; hash: string }>;
      signatureValid: boolean;
      inclusionValid: boolean;
    }>(`/api/frontier/v1/merkle/verify/${index}`),

  calcBlobEconomics: (params: { payloadKb: number; compressionRatio: number }) =>
    frontierJson<{
      blobCapacityKb: number;
      maxBlobsPerBlock: number;
      compressedKb: number;
      blobsNeeded: number;
      utilizationPct: number;
      calldataRelativeUnits: number;
      blobRelativeUnits: number;
      savingsPct: number;
      fitsSingleBlock: boolean;
    }>('/api/frontier/v1/blockchain/blob-calc', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  evalAntifragile: (params: {
    errorRatePct: number;
    tokenVelocityRatio: number;
    semanticDriftScore: number;
    latencyP95Ms: number;
    recordStress?: boolean;
  }) =>
    frontierJson<{ decision: AdaptiveDecision; state: FrontierSnapshot }>('/api/frontier/v1/antifragile/eval', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  runGraphRag: (params: { query: string; hops: number }) =>
    frontierJson<{ result: GraphRagResult; state: FrontierSnapshot }>('/api/frontier/v1/ml/graphrag', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  calcMoeVram: (params: { totalParamsB: number; activeParamsB: number; quantBits: 4 | 8 | 16; contextTokens: number }) =>
    frontierJson<{
      weightsGb: number;
      kvCacheGb: number;
      overheadGb: number;
      totalVramGb: number;
      activationSavingsPct: number;
      fitsConsumer16Gb: boolean;
      fitsWorkstation24Gb: boolean;
    }>('/api/frontier/v1/ml/moe-vram', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  callMcp: (method: 'tools/list' | 'tools/call', params?: Record<string, unknown>) =>
    frontierJson<{ jsonrpc: string; id: unknown; result?: unknown; error?: { code: number; message: string } }>(
      '/api/frontier/v1/mcp',
      {
        method: 'POST',
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      }
    ),

  getOtelExportUrl: () => '/api/frontier/v1/otel/export',
};
