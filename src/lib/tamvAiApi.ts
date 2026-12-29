export interface AiCapability {
  id: string;
  nombre: string;
  modelo: string;
  estado: 'activa' | 'integrada' | 'requiere_clave_pago';
  detalle: string;
}

export interface AiSuiteStatus {
  geminiConfigurado: boolean;
  consentimientoGlobalML: boolean;
  capabilities: AiCapability[];
  corpusCount: number;
}

export type DecisionPreset = 'propuesta_hitl' | 'claim_cientifico' | 'alerta_territorial';

export interface DecisionAnswerNoul {
  type: 'noul';
  noul: number;
  confidence: number;
}

export interface DecisionAnswerChoice {
  type: 'choice';
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface DecisionAnswerScore {
  type: 'score';
  score: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
  confidence: number;
}

export type DecisionAnswer = DecisionAnswerNoul | DecisionAnswerChoice | DecisionAnswerScore;

export interface DecisionResponse {
  model: string;
  preset: DecisionPreset;
  answers: Record<string, DecisionAnswer>;
  piiRedactada: { type: string; count: number }[];
  receiptId: string;
}

export interface DocAnalysisResponse {
  model: string;
  fileName: string;
  mimeType: string;
  analysis: string;
  piiRedactada: { type: string; count: number }[];
  receiptId: string;
}

export interface GroundedSearchResponse {
  model: string;
  answer: string;
  citations: { url: string; title?: string }[];
  piiRedactada: { type: string; count: number }[];
  receiptId: string;
}

export interface SemanticSearchMatch {
  id: string;
  titulo: string;
  categoria: string;
  referencia: string;
  resumen: string;
  similitud: number;
}

export interface SemanticSearchResponse {
  model: string;
  dimensiones: number;
  totalIndexados: number;
  matches: SemanticSearchMatch[];
  piiRedactada: { type: string; count: number }[];
  receiptId: string;
}

export interface TranscribeResponse {
  model: string;
  mimeType: string;
  transcript: string;
  receiptId: string;
}

async function aiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export const tamvAiApi = {
  getStatus: () => aiJson<AiSuiteStatus>('/api/ai/v1/status'),

  decide: (params: { input: string; preset: DecisionPreset }) =>
    aiJson<DecisionResponse>('/api/ai/v1/decide', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  analyzeDoc: (params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    instruction: string;
  }) =>
    aiJson<DocAnalysisResponse>('/api/ai/v1/docs/analyze', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  searchGrounded: (query: string) =>
    aiJson<GroundedSearchResponse>('/api/ai/v1/search/grounded', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  semanticSearch: (params: { query: string; customTexts?: string[]; topK?: number }) =>
    aiJson<SemanticSearchResponse>('/api/ai/v1/embeddings/search', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  transcribeAudio: (params: {
    base64Data: string;
    mimeType: string;
    languageHint?: string;
  }) =>
    aiJson<TranscribeResponse>('/api/ai/v1/audio/transcribe', {
      method: 'POST',
      body: JSON.stringify(params),
    }),
};
