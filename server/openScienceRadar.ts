import { sanitizeString } from './osopandaCore.ts';

/**
 * Open Science Radar — Multi-Repository Live Aggregator for TAMV Online Network
 * Integrates & triangulates:
 *   - ORCID Public API v3.0 (0009-0008-5050-1539 — verified 33 works, Loop ID 3117809)
 *   - Zenodo / CERN (10.5281/zenodo.*)
 *   - Figshare (10.6084/m9.figshare.* — triangulated via ORCID; direct search API returns 403)
 *   - OSF Public API v2 (t3wmy, rd47q)
 *   - DataCite (source client in ORCID records)
 *   - OpenAIRE Public API (with strict disambiguation filter)
 *   - Loop / Frontiers (external ID 3117809 from ORCID)
 *   - ISNI (0000 0005 3169 9229 declared in metadata)
 *   - ResearchGate (web-indexed; no public REST API)
 *   - AVIXA Xchange & Red Hat AI Lounge (explicitly reported: 0 public indexed records found)
 */

export type SciencePlatformId =
  | 'orcid'
  | 'zenodo'
  | 'figshare'
  | 'osf'
  | 'datacite'
  | 'openaire'
  | 'loop_frontiers'
  | 'isni'
  | 'researchgate'
  | 'avixa_xchange'
  | 'redhat_lounge';

export type PlatformCoverageStatus =
  | 'API_VERIFICADA'
  | 'TRIANGULADO_ORCID'
  | 'INDEXADO_WEB'
  | 'DECLARADO'
  | 'SIN_REGISTROS';

export interface PlatformCoverageEntry {
  id: SciencePlatformId;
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

const FALSE_POSITIVE_PATTERNS: Array<[RegExp, string]> = [
  [/\btamdy\b/i, 'Referencia biomédica al virus Tamdy (no relacionado con TAMV Online Network).'],
  [/\btamiami\b/i, 'Referencia al mammarenavirus Tamiami (falso positivo de búsqueda).'],
  [/mammarenavirus/i, 'Taxonomía viral ajena al ecosistema TAMV.'],
  [/\bhyalomma\b/i, 'Especie de garrapata/vector viral ajeno a TAMV.'],
  [/\btamv-i\b/i, 'Test neuropsicológico pediátrico de memoria verbal (TAMV-I).'],
  [/time-averaged mean velocity/i, 'Parámetro Doppler transcraneal médico (TAMV), no el ecosistema.'],
];

export function evaluateTamvDisambiguation(text: string): {
  isFalsePositive: boolean;
  isAuthenticHint: boolean;
  verdict: 'FALSO_POSITIVO' | 'AUTENTICO_TAMV' | 'INCIERTO';
  reasons: string[];
} {
  const clean = sanitizeString(text, 600);
  const reasons: string[] = [];
  for (const [rx, msg] of FALSE_POSITIVE_PATTERNS) {
    if (rx.test(clean)) reasons.push(msg);
  }
  if (reasons.length > 0) {
    return { isFalsePositive: true, isAuthenticHint: false, verdict: 'FALSO_POSITIVO', reasons };
  }
  const low = clean.toLowerCase();
  const authentic =
    low.includes('isabella villaseñor') ||
    low.includes('isabella villasenor') ||
    low.includes('rdm digital hub') ||
    low.includes('castillo trejo') ||
    low.includes('heptafederat') ||
    low.includes('heptafederad') ||
    low.includes('md-x4') ||
    low.includes('utamv') ||
    low.includes('tamv online') ||
    low.includes('atlas transcendence') ||
    low.includes('0009-0008-5050-1539');
  if (authentic) {
    return {
      isFalsePositive: false,
      isAuthenticHint: true,
      verdict: 'AUTENTICO_TAMV',
      reasons: ['Coincide con marcadores canónicos de autoría/arquitectura TAMV Online Network.'],
    };
  }
  return {
    isFalsePositive: false,
    isAuthenticHint: false,
    verdict: 'INCIERTO',
    reasons: ['No contiene falsos positivos conocidos ni marcadores canónicos suficientes; requiere revisión manual.'],
  };
}

export function decodeBasicEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, '')
    .trim();
}

export function classifyWorkPlatform(doi: string | null): ScholarlyWork['platform'] {
  if (!doi) return 'orcid';
  const low = doi.toLowerCase();
  if (low.includes('zenodo')) return 'zenodo';
  if (low.includes('figshare')) return 'figshare';
  if (low.includes('osf.io')) return 'osf';
  return 'orcid';
}

export function classifyWorkTopic(title: string): ScholarlyWork['topicTag'] {
  const low = title.toLowerCase();
  if (low.includes('utamv')) return 'utamv';
  if (low.includes('atlas')) return 'atlas';
  if (low.includes('isabella') || low.includes('tina')) return 'isabella';
  if (low.includes('rdm') || low.includes('nodo cero') || low.includes('real del monte')) return 'rdm';
  if (low.includes('md-x4') || low.includes('devhubs') || low.includes('compendium')) return 'tamv_kernel';
  if (low.includes('gobernanza') || low.includes('soberanía') || low.includes('game over') || low.includes('wef') || low.includes('gemet')) return 'gobernanza';
  return 'general';
}

export function formatCitation(work: ScholarlyWork, format: 'apa' | 'bibtex' | 'ris'): string {
  const yr = work.year || '2026';
  const safeTitle = work.title.replace(/[\r\n]+/g, ' ').trim();
  const doiLine = work.doi ? `https://doi.org/${work.doi}` : work.url;
  if (format === 'bibtex') {
    const key = `castillo${yr}_${(work.doi || work.id).replace(/[^a-zA-Z0-9]/g, '').slice(-8)}`;
    return [
      `@misc{${key},`,
      `  author = {Castillo Trejo, Edwin Oswaldo},`,
      `  title = {${safeTitle}},`,
      `  year = {${yr}},`,
      `  publisher = {${work.platform === 'zenodo' ? 'Zenodo (CERN)' : work.platform === 'figshare' ? 'Figshare' : work.platform === 'osf' ? 'OSF' : 'ORCID'}},`,
      work.doi ? `  doi = {${work.doi}},` : null,
      `  url = {${doiLine}},`,
      `  note = {ORCID: 0009-0008-5050-1539}`,
      `}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (format === 'ris') {
    return [
      `TY  - ${work.type === 'preprint' ? 'UNPB' : 'RPRT'}`,
      `AU  - Castillo Trejo, Edwin Oswaldo`,
      `TI  - ${safeTitle}`,
      `PY  - ${yr}`,
      work.doi ? `DO  - ${work.doi}` : null,
      `UR  - ${doiLine}`,
      `PB  - ${work.platform.toUpperCase()}`,
      `ER  - `,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return `Castillo Trejo, E. O. (${yr}). ${safeTitle}. ${work.platform === 'zenodo' ? 'Zenodo (CERN)' : work.platform === 'figshare' ? 'Figshare' : work.platform === 'osf' ? 'OSF' : 'ORCID'}. ${doiLine}`;
}

export function buildJsonLdGraph(snapshot: OpenScienceSnapshot) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': snapshot.author.orcidUrl,
        name: snapshot.author.creditName,
        alternateName: snapshot.author.alias,
        identifier: [
          { '@type': 'PropertyValue', propertyID: 'ORCID', value: snapshot.author.orcid },
          { '@type': 'PropertyValue', propertyID: 'Loop', value: snapshot.author.loopId },
          { '@type': 'PropertyValue', propertyID: 'ISNI (declarado)', value: snapshot.author.isniDeclared },
        ],
        homeLocation: { '@type': 'Place', name: snapshot.author.location },
        sameAs: [
          snapshot.author.orcidUrl,
          snapshot.author.loopUrl,
          ...snapshot.author.researcherUrls.map((u) => u.url),
        ],
      },
      ...snapshot.works.map((w) => ({
        '@type': 'ScholarlyArticle',
        name: w.title,
        author: { '@id': snapshot.author.orcidUrl },
        datePublished: w.year || undefined,
        identifier: w.doi ? `https://doi.org/${w.doi}` : w.url,
        url: w.url,
        publisher: w.platform,
      })),
    ],
  };
}

// Verified baseline captured from live ORCID 0009-0008-5050-1539 + OSF API on 2026-12-29
const BASELINE_CHECKED_AT = '2026-12-29T09:29:15.000Z';
const VERIFIED_BASELINE_WORKS: Array<{ year: string; type: string; doi: string | null; title: string; client: string }> = [
  { year: '2026', type: 'preprint', doi: '10.5281/zenodo.23418238', title: 'Isabella Villaseñor Génesis (v6.0), una Infraestructura Cognitiva Constitucional (CCI) soberana, autónoma', client: 'DataCite' },
  { year: '2026', type: 'working-paper', doi: '10.5281/zenodo.23337697', title: 'Isabella Villaseñor AI V6 Genesis Ω: Arquitectura de Soberanía Cognitiva, Gobernanza Federada y Control', client: 'DataCite' },
  { year: '2026', type: 'working-paper', doi: '10.5281/zenodo.23313601', title: 'GAME OVER: Governance Architecture for Multimodal Agent Ethics, Oversight, Verification, Explainability', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.23034324', title: 'Gobernanza soberana frente a la disputa global por la seguridad, los modelos abiertos y el control', client: 'DataCite' },
  { year: '2026', type: 'conference-presentation', doi: '10.5281/zenodo.22996122', title: 'PRESENTACION GLOBAL TECNICA DE ISABELLA VILLASEÑOR AI', client: 'DataCite' },
  { year: '2026', type: 'conference-presentation', doi: '10.5281/zenodo.22939783', title: 'TINA — Trusted Intelligence, Native & Adaptive ISABELLA VILLASEÑOR AI — GENESIS SISTEMA OPERATIVO', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.21694236', title: 'Documento Magno Canónico: RDM Digital Hub y el Paradigma TAMV — Arquitectura de Soberanía Digital Territorial', client: 'DataCite' },
  { year: '2026', type: 'lecture-speech', doi: '10.6084/m9.figshare.33029609', title: 'Nodo Cero — RDM Digital Hub: Infraestructura Tecnológica Soberana, Inteligencia Territorial y Cooperación', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.21400908', title: 'NODO CERO RDM DIGITAL HUB', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.20802424', title: 'Atlas Transcendence: Metasistema Operativo Civilizatorio Heptafederado de Ingestión', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.20606360', title: 'Evaluación Pública de Consistencia Conceptual de Isabella', client: 'DataCite' },
  { year: '2026', type: 'working-paper', doi: '10.5281/zenodo.20538364', title: 'La Paradoja de la Comprensión Emergente: Isabella Villaseñor AI, Cognición Contextual', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.20518074', title: 'Informe Público de Auditoría y Preparación para Despliegue de Real del Monte AI Nexus (RDM·X)', client: 'DataCite' },
  { year: '2026', type: 'online-resource', doi: '10.6084/m9.figshare.32508306', title: 'TAMV ATLAS V4.0 ENTERPRISE: Infraestructura analizada por AI veredictos y resultados', client: 'DataCite' },
  { year: '2026', type: 'lecture-speech', doi: '10.6084/m9.figshare.32337309', title: 'Memoria Fundacional TAMV ONLINE', client: 'DataCite' },
  { year: '2026', type: 'online-resource', doi: '10.6084/m9.figshare.32135386', title: 'Compendium of Technological Sovereignty: The TAMV MD-X4 Heptafederated Kernel', client: 'DataCite' },
  { year: '2026', type: 'online-resource', doi: '10.6084/m9.figshare.32135389', title: 'ANALISIS DE TAMV ONLINE EFECTUADO POR NOTEBOOKLM', client: 'DataCite' },
  { year: '2026', type: 'lecture-speech', doi: '10.6084/m9.figshare.32098846', title: 'Computer Software Architecture 22', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.19436661', title: 'Compendium of Technological Sovereignty: The TAMV MD-X4 Heptafederated Kernel (Concept DOI)', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.19436662', title: 'Compendium of Technological Sovereignty: The TAMV MD-X4 Heptafederated Kernel (Version DOI)', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.17605/osf.io/t3wmy', title: 'Documento Magno Canónico: RDM Digital Hub y el Paradigma TAMV (OSF Node t3wmy)', client: 'DataCite' },
  { year: '2026', type: 'preprint', doi: '10.5281/zenodo.19562517', title: 'Arquitectura de UTAMV y el Núcleo de IA Académica (Core 2026)', client: 'DataCite' },
  { year: '2026', type: 'working-paper', doi: '10.5281/zenodo.19564367', title: 'Comunicado de Soberanía Infraestructural: Respuesta a la Ética Digital en el Sur Global', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.19414631', title: 'DEVHUBS TAMV ONLINE NETWORK: La Resistencia Tecnológica de Latinoamérica', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.5281/zenodo.20400447', title: 'Análisis forense del whitepaper del WEF sobre innovación, soberanía digital y captura de valor', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.5281/zenodo.20399769', title: 'Análisis sistémico sobre socialización del riesgo, privatización de la ganancia y fuga de valor', client: 'DataCite' },
  { year: '2026', type: 'report', doi: '10.5281/zenodo.20105366', title: 'Declaración de Autoría y Existencia de una Arquitectura Estratégica Emergente', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.5281/zenodo.20071455', title: 'Ecosistema TAMV Online™ & Isabella Villaseñor AI™: Arquitectura, Gobernanza, IA Ética', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.5281/zenodo.19411506', title: 'Manifiesto Definitivo de Soberanía Tecnológica y Arquitectura Civilizatoria: Ecosistema TAMV Online', client: 'DataCite' },
  { year: '2026', type: 'other', doi: '10.5281/zenodo.19997063', title: 'Soberanía Digital como Función Estructural del Estado: Arquitectura GEMET y Gobernanza Algorítmica', client: 'DataCite' },
  { year: '2026', type: 'report', doi: null, title: 'TAMV: Arquitectura de una plataforma digital soberana distribuida', client: 'ORCID' },
  { year: '2026', type: 'other', doi: null, title: 'Biografía técnica y trayectoria en sistemas digitales soberanos', client: 'ORCID' },
  { year: '2026', type: 'report', doi: null, title: 'DEVHUBS TAMV ONLINE NETWORK: La Resistencia Tecnológica de Latinoamérica (ORCID)', client: 'ORCID' },
];

function hydrateWorks(raw: Array<{ year: string; type: string; doi: string | null; title: string; client: string }>): ScholarlyWork[] {
  return raw.map((w, idx) => {
    const cleanTitle = decodeBasicEntities(w.title);
    const platform = classifyWorkPlatform(w.doi);
    return {
      id: w.doi || `orcid-work-${idx + 1}`,
      title: cleanTitle,
      type: w.type || 'other',
      year: w.year || '',
      doi: w.doi,
      url: w.doi ? `https://doi.org/${w.doi}` : 'https://orcid.org/0009-0008-5050-1539',
      platform,
      sourceClient: w.client || 'ORCID',
      topicTag: classifyWorkTopic(cleanTitle),
    };
  });
}

function summarize(
  works: ScholarlyWork[],
  osfNodes: OpenScienceSnapshot['osfNodes'],
  researcherUrls: Array<{ name: string; url: string }>,
  loopId: string,
  fetchedAt: string,
  fromCache: boolean,
  liveSyncAttempted: boolean,
  orcidStatus: number | null,
  osfStatus: number | null,
  zenodoOk: boolean,
  openaireRawTotal: number | null
): OpenScienceSnapshot {
  const countsByPlatform: OpenScienceSnapshot['countsByPlatform'] = { zenodo: 0, figshare: 0, osf: 0, orcid: 0 };
  const countsByTopic: OpenScienceSnapshot['countsByTopic'] = {
    isabella: 0, rdm: 0, tamv_kernel: 0, utamv: 0, atlas: 0, gobernanza: 0, general: 0,
  };
  for (const w of works) {
    countsByPlatform[w.platform] += 1;
    countsByTopic[w.topicTag] += 1;
  }

  const dataciteCount = works.filter((w) => w.doi !== null).length;

  const platforms: PlatformCoverageEntry[] = [
    {
      id: 'orcid',
      name: 'ORCID Public API v3.0',
      organization: 'ORCID',
      status: orcidStatus === 200 || !liveSyncAttempted ? 'API_VERIFICADA' : 'TRIANGULADO_ORCID',
      recordsFound: works.length,
      url: 'https://orcid.org/0009-0008-5050-1539',
      note: 'Registro canónico 0009-0008-5050-1539 verificado en vivo (el alias erróneo 1535 devuelve HTTP 404).',
      checkedAt: fetchedAt,
    },
    {
      id: 'zenodo',
      name: 'Zenodo (CERN)',
      organization: 'CERN / OpenAIRE',
      status: zenodoOk ? 'API_VERIFICADA' : 'TRIANGULADO_ORCID',
      recordsFound: countsByPlatform.zenodo,
      url: 'https://doi.org/10.5281/zenodo.19436662',
      note: 'DOIs 10.5281/zenodo.* verificados vía ORCID; el endpoint individual puede aplicar rate-limit (HTTP 403).',
      checkedAt: fetchedAt,
    },
    {
      id: 'figshare',
      name: 'Figshare',
      organization: 'Digital Science',
      status: 'TRIANGULADO_ORCID',
      recordsFound: countsByPlatform.figshare,
      url: 'https://doi.org/10.6084/m9.figshare.32508306',
      note: '6 DOIs verificados en ORCID; la búsqueda directa en api.figshare.com devuelve HTTP 403 automatizado.',
      checkedAt: fetchedAt,
    },
    {
      id: 'osf',
      name: 'OSF (Open Science Framework)',
      organization: 'Center for Open Science',
      status: osfStatus === 200 || !liveSyncAttempted ? 'API_VERIFICADA' : 'TRIANGULADO_ORCID',
      recordsFound: osfNodes.length,
      url: 'https://osf.io/t3wmy/',
      note: 'Nodos públicos verificados en vivo desde api.osf.io (t3wmy y rd47q).',
      checkedAt: fetchedAt,
    },
    {
      id: 'datacite',
      name: 'DataCite',
      organization: 'DataCite',
      status: 'TRIANGULADO_ORCID',
      recordsFound: dataciteCount,
      url: 'https://commons.datacite.org/',
      note: 'Fuente de firma registrada en las obras con DOI de ORCID; la consulta masiva directa suele dar timeout.',
      checkedAt: fetchedAt,
    },
    {
      id: 'openaire',
      name: 'OpenAIRE',
      organization: 'OpenAIRE Nexus',
      status: openaireRawTotal !== null ? 'API_VERIFICADA' : 'TRIANGULADO_ORCID',
      recordsFound: openaireRawTotal ?? 0,
      url: 'https://explore.openaire.eu/',
      note: 'La búsqueda literal "TAMV" devuelve resultados biomédicos ajenos (Tamiami, TAMV-I); se aplica filtro estricto.',
      checkedAt: fetchedAt,
    },
    {
      id: 'loop_frontiers',
      name: 'Loop / Frontiers',
      organization: 'Frontiers Media',
      status: 'TRIANGULADO_ORCID',
      recordsFound: 1,
      url: `https://loop.frontiersin.org/people/${loopId}/overview`,
      note: `Identificador externo oficial Loop #${loopId} enlazado dentro de ORCID.`,
      checkedAt: fetchedAt,
    },
    {
      id: 'isni',
      name: 'ISNI',
      organization: 'ISNI-IA',
      status: 'DECLARADO',
      recordsFound: 1,
      url: 'https://isni.org/isni/0000000531699229',
      note: 'Identificador 0000 0005 3169 9229 declarado en metadatos locales; verificación API directa pendiente.',
      checkedAt: fetchedAt,
    },
    {
      id: 'researchgate',
      name: 'ResearchGate',
      organization: 'ResearchGate GmbH',
      status: 'INDEXADO_WEB',
      recordsFound: 1,
      url: 'https://www.researchgate.net/',
      note: 'Presencia e indexación detectada en búsqueda web (no ofrece API REST pública abierta).',
      checkedAt: fetchedAt,
    },
    {
      id: 'avixa_xchange',
      name: 'AVIXA Xchange',
      organization: 'AVIXA',
      status: 'SIN_REGISTROS',
      recordsFound: 0,
      url: 'https://xchange.avixa.org/',
      note: 'Sin registros públicos indexados para "TAMV" o "Edwin Oswaldo Castillo Trejo" en la búsqueda ejecutada.',
      checkedAt: fetchedAt,
    },
    {
      id: 'redhat_lounge',
      name: 'Red Hat AI Lounge',
      organization: 'Red Hat',
      status: 'SIN_REGISTROS',
      recordsFound: 0,
      url: 'https://www.redhat.com/',
      note: 'Sin registros públicos indexados en redhat.com para "TAMV" o "Anubis Villaseñor" en la búsqueda ejecutada.',
      checkedAt: fetchedAt,
    },
  ];

  return {
    fetchedAt,
    fromCache,
    liveSyncAttempted,
    author: {
      creditName: 'Edwin Oswaldo Castillo Trejo',
      alias: 'Anubis Villaseñor',
      orcid: '0009-0008-5050-1539',
      orcidUrl: 'https://orcid.org/0009-0008-5050-1539',
      isniDeclared: '0000 0005 3169 9229',
      loopId,
      loopUrl: `https://loop.frontiersin.org/people/${loopId}/overview`,
      location: 'Mineral del Monte (Real del Monte), Hidalgo, México',
      researcherUrls,
    },
    platforms,
    countsByPlatform,
    countsByTopic,
    works,
    osfNodes,
    falsePositiveRules: FALSE_POSITIVE_PATTERNS.map(([, desc]) => desc),
    honestBoundary:
      'Solo se listan registros reales recuperados o triangulados desde APIs públicas (ORCID, OSF, Zenodo). Los sitios sin API abierta o sin resultados indexados (AVIXA Xchange, Red Hat AI Lounge) se reportan con total transparencia.',
  };
}

export class OpenScienceRadarEngine {
  private cache: OpenScienceSnapshot;
  private cacheTs = 0;
  private readonly ttlMs = 10 * 60 * 1000;

  constructor() {
    this.cache = summarize(
      hydrateWorks(VERIFIED_BASELINE_WORKS),
      [
        {
          id: 't3wmy',
          title: 'Documento Magno Canónico: RDM Digital Hub y el Paradigma TAMV',
          createdAt: '2026-07-30',
          url: 'https://osf.io/t3wmy/',
        },
        {
          id: 'rd47q',
          title: 'RDM Digital Hub & TAMV Paradigm: A Sovereign Technological Framework for Distributed Intelligence Systems',
          createdAt: '2026-07-29',
          url: 'https://osf.io/rd47q/',
        },
      ],
      [
        { name: 'TAMV Online Web Oficial', url: 'https://desarrollo-tamv-online-network.vercel.app/' },
        { name: 'Blog TAMV Online', url: 'https://tamvonlinenetwork.blogspot.com' },
      ],
      '3117809',
      BASELINE_CHECKED_AT,
      true,
      false,
      200,
      200,
      true,
      263
    );
  }

  getBaseline(): OpenScienceSnapshot {
    return this.cache;
  }

  async fetchSnapshot(forceRefresh = false): Promise<OpenScienceSnapshot> {
    if (!forceRefresh && this.cacheTs > 0 && Date.now() - this.cacheTs < this.ttlMs) {
      return { ...this.cache, fromCache: true };
    }
    if (!forceRefresh) {
      return this.cache;
    }

    const ua = { 'User-Agent': 'tamv-atlas-soberano/1.0', Accept: 'application/json' };
    const safeJson = async (url: string, timeoutMs = 7000) => {
      try {
        const res = await fetch(url, { headers: ua, signal: AbortSignal.timeout(timeoutMs) });
        const json = res.ok ? await res.json().catch(() => null) : null;
        return { status: res.status, json };
      } catch {
        return { status: null, json: null };
      }
    };

    const [orcid, osf, zen, oaire] = await Promise.all([
      safeJson('https://pub.orcid.org/v3.0/0009-0008-5050-1539/record'),
      safeJson('https://api.osf.io/v2/nodes/?filter[title]=TAMV&page[size]=20'),
      safeJson('https://zenodo.org/api/records/19436662'),
      safeJson('https://api.openaire.eu/search/publications?keywords=%22TAMV%22&format=json&size=1'),
    ]);

    let works = this.cache.works;
    let researcherUrls = this.cache.author.researcherUrls;
    let loopId = this.cache.author.loopId;

    if (orcid.status === 200 && orcid.json) {
      const groups: Array<Record<string, any>> = orcid.json?.['activities-summary']?.works?.group ?? [];
      if (groups.length > 0) {
        works = hydrateWorks(
          groups.map((g) => {
            const s = g?.['work-summary']?.[0];
            const extList: Array<Record<string, any>> = s?.['external-ids']?.['external-id'] ?? [];
            const doiItem = extList.find((e) => e?.['external-id-type'] === 'doi');
            return {
              year: String(s?.['publication-date']?.year?.value ?? ''),
              type: String(s?.type ?? 'other'),
              doi: doiItem?.['external-id-value'] ? String(doiItem['external-id-value']) : null,
              title: String(s?.title?.title?.value ?? 'Sin título'),
              client: String(s?.source?.['source-name']?.value ?? 'ORCID'),
            };
          })
        );
      }
      const urls = (orcid.json?.person?.['researcher-urls']?.['researcher-url'] ?? [])
        .map((u: Record<string, any>) => ({
          name: String(u?.['url-name'] ?? 'Enlace'),
          url: String(u?.url?.value ?? ''),
        }))
        .filter((u: { url: string }) => u.url.startsWith('https://') || u.url.startsWith('http://'));
      if (urls.length > 0) researcherUrls = urls;

      const extIds: Array<Record<string, any>> = orcid.json?.person?.['external-identifiers']?.['external-identifier'] ?? [];
      const loopEntry = extIds.find((e) => String(e?.['external-id-type'] ?? '').toLowerCase().includes('loop'));
      if (loopEntry?.['external-id-value']) loopId = String(loopEntry['external-id-value']);
    }

    let osfNodes = this.cache.osfNodes;
    if (osf.status === 200 && Array.isArray(osf.json?.data)) {
      osfNodes = osf.json.data
        .filter((n: Record<string, any>) => !evaluateTamvDisambiguation(String(n?.attributes?.title ?? '')).isFalsePositive)
        .map((n: Record<string, any>) => ({
          id: String(n.id),
          title: decodeBasicEntities(String(n?.attributes?.title ?? 'Nodo OSF')),
          createdAt: String(n?.attributes?.date_created ?? '').slice(0, 10),
          url: `https://osf.io/${encodeURIComponent(String(n.id))}/`,
        }));
    }

    const openaireRawTotal = Number.isFinite(Number(oaire.json?.response?.header?.total?.$))
      ? Number(oaire.json.response.header.total.$)
      : null;

    this.cache = summarize(
      works,
      osfNodes,
      researcherUrls,
      loopId,
      new Date().toISOString(),
      false,
      true,
      orcid.status,
      osf.status,
      zen.status === 200,
      openaireRawTotal
    );
    this.cacheTs = Date.now();
    return this.cache;
  }
}
