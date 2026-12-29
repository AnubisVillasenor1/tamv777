export interface UlaSourceRepo {
  pillar: 'UTAMV' | 'LITLE' | 'ATLAS';
  name: string;
  url: string;
  status: 'INTEGRADO';
  contribution: string;
}

export interface UtamvModule {
  id: string;
  order: number;
  track: 'campus_4l' | 'academic_core' | 'access_academy' | 'musica_ia';
  title: string;
  category: string;
  desc: string;
  estimatedHours: number;
  keyAsset: string;
  sourceRepo: string;
}

export interface UtamvCertificate {
  certId: string;
  csv: string;
  holderName: string;
  level: string;
  completedModuleIds: string[];
  issuedAt: string;
  sha256: string;
  boundaryNote: string;
}

export interface LitleIdRecord {
  litleId: string;
  workType: string;
  title: string;
  aiAssisted: boolean;
  hasEvidenceChain: boolean;
  sha256: string;
  createdAt: string;
}

export interface AtlasFreezeCriteria {
  classified: boolean;
  integration_contract_defined: boolean;
  tests_documented: boolean;
  critical_blockers_closed: boolean;
  closure_review_approved: boolean;
}

export interface UlaSnapshot {
  sourceRepos: UlaSourceRepo[];
  utamv: {
    layers4L: Array<{ num: number; title: string; desc: string }>;
    apex: Array<{ letter: string; label: string; desc: string }>;
    tracks: Array<{ id: string; title: string; outcome: string }>;
    levels: Array<{ level: string; minModules: number; desc: string }>;
    modules: UtamvModule[];
    completedModuleIds: string[];
    currentLevel: string;
    progressPct: number;
    certificates: UtamvCertificate[];
    scholarlyEndpoints: Array<{ name: string; url: string; secretEnv: string }>;
  };
  litle: {
    workTypes: Array<{ code: string; label: string }>;
    rfcs: Array<{ id: string; title: string; status: string; category: string; abstract: string }>;
    sanctions: Array<{ id: string; nombre: string; gravedad: string; apelable: boolean; procedimiento: string }>;
    citemeshDomains: Array<{ id: string; title: string; source: string }>;
    identifiers: LitleIdRecord[];
    constitutionId: string;
  };
  atlas: {
    readiness: Record<string, number>;
    decisionPolicy: {
      executeIfConfidenceGte: number;
      humanReviewBetween: [number, number];
      blockIfConfidenceLt: number;
      shannonEntropyThreshold: number;
      federations: string[];
    };
    entities: Array<{
      id: string;
      canonicalId: string;
      type: string;
      federation: string;
      description: string;
      dependencies: string[];
      sourceRefs: string[];
      hash: string;
      canonical: boolean;
    }>;
    edges: Array<{ from: string; to: string; kind: string }>;
    freezeModules: Array<{
      repo: string;
      federation: string;
      moduleState: 'open' | 'frozen';
      criteria: AtlasFreezeCriteria;
    }>;
    anubisReference: { version: string; orcid: string; doi: string; rules: string[] };
  };
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string })?.error || `HTTP ${res.status}`);
  return data as T;
}

export const ulaApi = {
  getState: () => req<UlaSnapshot>('/api/ula/v1/state'),
  toggleModule: (moduleId: string) =>
    req<{ completedIds: string[]; level: string; state: UlaSnapshot }>('/api/ula/v1/utamv/progress', {
      method: 'POST',
      body: JSON.stringify({ moduleId }),
    }),
  issueCert: (holderName: string) =>
    req<{ certificate: UtamvCertificate; state: UlaSnapshot }>('/api/ula/v1/utamv/certificate/issue', {
      method: 'POST',
      body: JSON.stringify({ holderName }),
    }),
  verifyCert: (csv: string) =>
    req<{ valid: boolean; certificate?: UtamvCertificate; error?: string }>('/api/ula/v1/utamv/certificate/verify', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    }),
  generateLitleId: (payload: { title: string; workType: string; aiAssisted: boolean; hasEvidenceChain: boolean }) =>
    req<{ record: LitleIdRecord; state: UlaSnapshot }>('/api/ula/v1/litle/id/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleFreeze: (repo: string, criterion: keyof AtlasFreezeCriteria) =>
    req<{ module: { repo: string; moduleState: 'open' | 'frozen' }; state: UlaSnapshot }>('/api/ula/v1/atlas/freeze/toggle', {
      method: 'POST',
      body: JSON.stringify({ repo, criterion }),
    }),
  evaluateAtlasPolicy: (confidence: number, shannonEntropy: number) =>
    req<{
      confidence: number;
      shannonEntropy: number;
      entropyFlag: boolean;
      decision: 'EXECUTE' | 'HUMAN_REVIEW' | 'BLOCK';
      reason: string;
    }>('/api/ula/v1/atlas/policy/evaluate', {
      method: 'POST',
      body: JSON.stringify({ confidence, shannonEntropy }),
    }),
  registerAtlasEntity: (payload: {
    canonicalId: string;
    type: string;
    federation: string;
    description: string;
    dependsOn?: string;
  }) =>
    req<{ entity: { id: string }; state: UlaSnapshot }>('/api/ula/v1/atlas/entity', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
