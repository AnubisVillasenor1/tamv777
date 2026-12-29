export type PlatformCoverageStatus =
  | 'API_VERIFICADA'
  | 'TRIANGULADO_ORCID'
  | 'INDEXADO_WEB'
  | 'DECLARADO'
  | 'SIN_REGISTROS';

export interface PlatformCoverageEntry {
  id: string;
  name: string;
  organization: string;
  status: PlatformCoverageStatus;
  recordsFound: number;
  url: string;
  note: string;
  checkedAt: string;
}

export interface ScholarlyWork {
  id: string;
  title: string;
  type: string;
  year: string;
  doi: string | null;
  url: string;
  platform: 'zenodo' | 'figshare' | 'osf' | 'orcid';
  sourceClient: string;
  topicTag: 'isabella' | 'rdm' | 'tamv_kernel' | 'utamv' | 'atlas' | 'gobernanza' | 'general';
}

export interface OpenScienceSnapshot {
  fetchedAt: string;
  fromCache: boolean;
  liveSyncAttempted: boolean;
  author: {
    creditName: string;
    alias: string;
    orcid: string;
    orcidUrl: string;
    isniDeclared: string;
    loopId: string;
    loopUrl: string;
    location: string;
    researcherUrls: Array<{ name: string; url: string }>;
  };
  platforms: PlatformCoverageEntry[];
  countsByPlatform: Record<'zenodo' | 'figshare' | 'osf' | 'orcid', number>;
  countsByTopic: Record<ScholarlyWork['topicTag'], number>;
  works: ScholarlyWork[];
  osfNodes: Array<{ id: string; title: string; createdAt: string; url: string }>;
  falsePositiveRules: string[];
  honestBoundary: string;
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

export const openScienceApi = {
  getState: (refresh = false) =>
    req<OpenScienceSnapshot>(`/api/openscience/v1/state${refresh ? '?refresh=1' : ''}`),
  getCitation: (workId: string, format: 'apa' | 'bibtex' | 'ris') =>
    req<{ citation: string; format: string }>(
      `/api/openscience/v1/citation?id=${encodeURIComponent(workId)}&format=${encodeURIComponent(format)}`
    ),
  checkDisambiguation: (text: string) =>
    req<{
      isFalsePositive: boolean;
      isAuthenticHint: boolean;
      verdict: 'FALSO_POSITIVO' | 'AUTENTICO_TAMV' | 'INCIERTO';
      reasons: string[];
    }>('/api/openscience/v1/disambiguate', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
};
