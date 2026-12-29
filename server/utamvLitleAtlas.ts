import { createHash, randomUUID } from 'node:crypto';
import { sanitizeString } from './osopandaCore.ts';

/**
 * UTAMV · LITLE · ATLAS Consolidated Engine
 * Extracted & implemented from OsoPanda1 public GitHub repositories:
 *
 * UTAMV (6 repos):
 *   - utamv-campus          (10 marketing/strategy modules, scholarly Open Science endpoints, certificate CSV flow)
 *   - utamv-academic-core   (utamv_courses.json: Docker Nodo Cero & Kotlin Campus Android)
 *   - utamv-elite-masterclass (institutional architecture & Método 4L cases)
 *   - metodo4l              (4 Layers, A.P.E.X. methodology, 4 formative tracks, 4 certification levels)
 *   - access-academy        (6 modules: Mindset IA, GEO Pro, Landing, Email IA, Social, Analytics)
 *   - curso-musica-tamvonline / interfaz-curso-musica-ai-18 / m-sica-con-ia-ac2c1993
 *
 * LITLE (2 repos):
 *   - litle-trust-fabric    (RFC-0001/0002 LITLE-ID, 19 RFC index, MCF Constitutional Model & SAN-001..005)
 *   - citemesh-roots        (WikiTAMV knowledge domains & Open Science citation roots)
 *
 * ATLAS (3 repos):
 *   - tamv-core-atlas       (atlas-kernel-spec.json readiness & 7-fed decision_policy, CSP-α 9 entities + 12 edges)
 *   - tamv-atlas            (module-freeze-index.json 5-criteria freeze governance, Anubis policy)
 *   - TRASCENDENCE-ATLAS    (canonical Isabella kernel documentation reference)
 */

// ═══════════════════════════════════════════════════════════════════════════
// SOURCE REPOSITORIES CATALOG (13 matched across OsoPanda1)
// ═══════════════════════════════════════════════════════════════════════════

export interface SourceRepoEntry {
  pillar: 'UTAMV' | 'LITLE' | 'ATLAS';
  name: string;
  url: string;
  status: 'INTEGRADO';
  contribution: string;
}

export const ULA_SOURCE_REPOS: SourceRepoEntry[] = [
  { pillar: 'UTAMV', name: 'metodo4l', url: 'https://github.com/OsoPanda1/metodo4l', status: 'INTEGRADO', contribution: '4 capas 4L, metodología A.P.E.X., 4 rutas formativas y niveles I–IV.' },
  { pillar: 'UTAMV', name: 'utamv-campus', url: 'https://github.com/OsoPanda1/utamv-campus', status: 'INTEGRADO', contribution: '10 módulos curriculares, exámenes y catálogo de endpoints académicos.' },
  { pillar: 'UTAMV', name: 'utamv-academic-core', url: 'https://github.com/OsoPanda1/utamv-academic-core', status: 'INTEGRADO', contribution: 'Cursos técnicos: Docker para Nodo Cero y Kotlin Android Campus.' },
  { pillar: 'UTAMV', name: 'utamv-elite-masterclass', url: 'https://github.com/OsoPanda1/utamv-elite-masterclass', status: 'INTEGRADO', contribution: 'Casos canónicos y arquitectura de certificación local.' },
  { pillar: 'UTAMV', name: 'access-academy', url: 'https://github.com/OsoPanda1/access-academy', status: 'INTEGRADO', contribution: '6 módulos de autoridad IA, GEO Pro, conversión y analítica.' },
  { pillar: 'UTAMV', name: 'curso-musica-tamvonline', url: 'https://github.com/OsoPanda1/curso-musica-tamvonline', status: 'INTEGRADO', contribution: 'Ruta creativa de producción musical con IA catalogada en UTAMV.' },
  { pillar: 'UTAMV', name: 'interfaz-curso-musica-ai-18', url: 'https://github.com/OsoPanda1/interfaz-curso-musica-ai-18', status: 'INTEGRADO', contribution: 'Referencia interactiva Play & Go del estudio generativo.' },
  { pillar: 'UTAMV', name: 'm-sica-con-ia-ac2c1993', url: 'https://github.com/OsoPanda1/m-sica-con-ia-ac2c1993', status: 'INTEGRADO', contribution: 'Iteración histórica de música con IA vinculada al campus.' },
  { pillar: 'LITLE', name: 'litle-trust-fabric', url: 'https://github.com/OsoPanda1/litle-trust-fabric', status: 'INTEGRADO', contribution: 'LITLE-ID (RFC-0001/0002), 19 RFCs, MCF constitucional y sanciones.' },
  { pillar: 'LITLE', name: 'citemesh-roots', url: 'https://github.com/OsoPanda1/citemesh-roots', status: 'INTEGRADO', contribution: 'Dominios WikiTAMV, trazabilidad de citas y raíces Open Science.' },
  { pillar: 'ATLAS', name: 'tamv-core-atlas', url: 'https://github.com/OsoPanda1/tamv-core-atlas', status: 'INTEGRADO', contribution: 'Spec del kernel, matriz de madurez, 9 entidades y 12 relaciones CSP-α.' },
  { pillar: 'ATLAS', name: 'tamv-atlas', url: 'https://github.com/OsoPanda1/tamv-atlas', status: 'INTEGRADO', contribution: 'Gobernanza de Freeze modular (5 criterios) y política Anubis.' },
  { pillar: 'ATLAS', name: 'TRASCENDENCE-ATLAS', url: 'https://github.com/OsoPanda1/TRASCENDENCE-ATLAS', status: 'INTEGRADO', contribution: 'Referencia documental canónica de Isabella Villaseñor AI.' },
];

// ═══════════════════════════════════════════════════════════════════════════
// 1. UTAMV · MÉTODO 4L · A.P.E.X. · CERTIFICACIONES LOCALES
// ═══════════════════════════════════════════════════════════════════════════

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

export const METODO_4L_LAYERS = [
  { num: 1, title: 'Lectura del sistema', desc: 'Entender contexto, actores, datos, procesos, riesgos y oportunidades.' },
  { num: 2, title: 'Lógica de diseño', desc: 'Traducir problemas reales en arquitecturas, flujos, criterios y decisiones.' },
  { num: 3, title: 'Laboratorio aplicado', desc: 'Construir evidencias funcionales mediante prácticas, prototipos y automatizaciones.' },
  { num: 4, title: 'Legado digital', desc: 'Documentar, publicar y custodiar activos reutilizables: repos, manuales, sistemas y agentes.' },
] as const;

export const APEX_METHODOLOGY = [
  { letter: 'A', label: 'Aprendizaje conceptual', desc: 'Fundamentos claros, lenguaje directo y pensamiento estructural.' },
  { letter: 'P', label: 'Práctica inmediata', desc: 'Cada módulo produce una evidencia usable.' },
  { letter: 'E', label: 'Evidencia', desc: 'Todo avance deja rastros verificables: repos, métricas, reportes o bitácoras.' },
  { letter: 'X', label: 'Expansión', desc: 'Lo aprendido se reutiliza en otros contextos, proyectos y territorios.' },
] as const;

export const UTAMV_TRACKS = [
  { id: 'ia-soberana', title: 'IA Soberana', outcome: 'Agente inteligente funcional aplicado a un reto real.' },
  { id: 'marketing-civilizatorio', title: 'Marketing Civilizatorio', outcome: 'Sistema completo de posicionamiento para un proyecto real.' },
  { id: 'community-5d', title: 'Community Manager 5D', outcome: 'Operación documentada de comunidad con protocolos y métricas.' },
  { id: 'python-nervioso', title: 'Python como Sistema Nervioso', outcome: 'Microsistema conectado a datos, APIs o flujos automatizados.' },
] as const;

export const UTAMV_CERT_LEVELS = [
  { level: 'Nivel I — Operador', minModules: 1, desc: 'Comprende el sistema y lo usa con criterio.' },
  { level: 'Nivel II — Diseñador', minModules: 5, desc: 'Construye y modifica piezas dentro del sistema.' },
  { level: 'Nivel III — Arquitecto', minModules: 10, desc: 'Diseña estructuras completas, flujos y reglas.' },
  { level: 'Nivel IV — Centinela', minModules: 15, desc: 'Audita, gobierna y mejora sistemas con visión ética y estratégica.' },
] as const;

export const UTAMV_MODULES: UtamvModule[] = [
  // 10 real modules from utamv-campus/data/modules.json
  { id: 'UC-01', order: 1, track: 'campus_4l', title: 'Fundamentos del Marketing Digital', category: 'Campus 4L', desc: 'Ecosistema digital, rol del estratega y canales principales en Latinoamérica.', estimatedHours: 6, keyAsset: 'Mapa de ecosistema digital', sourceRepo: 'utamv-campus' },
  { id: 'UC-02', order: 2, track: 'campus_4l', title: 'SEO, AEO y Optimización Web', category: 'Campus 4L', desc: 'Posicionamiento orgánico para buscadores y motores de respuesta por intención.', estimatedHours: 6, keyAsset: 'Auditoría SEO/AEO', sourceRepo: 'utamv-campus' },
  { id: 'UC-03', order: 3, track: 'campus_4l', title: 'Publicidad Digital y Paid Media', category: 'Campus 4L', desc: 'Diseño de campañas orientadas a performance y construcción de marca.', estimatedHours: 6, keyAsset: 'Estructura de campaña', sourceRepo: 'utamv-campus' },
  { id: 'UC-04', order: 4, track: 'campus_4l', title: 'Social Media y Estrategia de Contenidos', category: 'Campus 4L', desc: 'Estrategias para redes sociales con enfoque editorial y de comunidad.', estimatedHours: 5, keyAsset: 'Calendario editorial 5D', sourceRepo: 'utamv-campus' },
  { id: 'UC-05', order: 5, track: 'campus_4l', title: 'Email Marketing, Automatización y CRM', category: 'Campus 4L', desc: 'Flujos automatizados y estrategias de relación a largo plazo.', estimatedHours: 6, keyAsset: 'Diagrama de automatización', sourceRepo: 'utamv-campus' },
  { id: 'UC-06', order: 6, track: 'campus_4l', title: 'Analítica Digital, Data y Métricas', category: 'Campus 4L', desc: 'Sistemas de medición y lectura de datos para decisiones verificables.', estimatedHours: 7, keyAsset: 'Cuadro de mando UTAMV', sourceRepo: 'utamv-campus' },
  { id: 'UC-07', order: 7, track: 'campus_4l', title: 'UX, CRO y Experiencia de Usuario', category: 'Campus 4L', desc: 'Heurísticas de usabilidad, test A/B y optimización de conversión.', estimatedHours: 6, keyAsset: 'Checklist UX/CRO', sourceRepo: 'utamv-campus' },
  { id: 'UC-08', order: 8, track: 'campus_4l', title: 'Estrategia de Marca y Contenido Avanzado', category: 'Campus 4L', desc: 'Narrativa, tono y sistemas de contenido consistentes evergreen.', estimatedHours: 5, keyAsset: 'Guía de tono y narrativa', sourceRepo: 'utamv-campus' },
  { id: 'UC-09', order: 9, track: 'campus_4l', title: 'Inteligencia Artificial aplicada al Marketing', category: 'Campus 4L', desc: 'Investigación, creatividad, automatización, riesgos y ética en IA.', estimatedHours: 8, keyAsset: 'Playbook de prompts y ética', sourceRepo: 'utamv-campus' },
  { id: 'UC-10', order: 10, track: 'campus_4l', title: 'Plan Maestro y Proyecto Final UTAMV', category: 'Campus 4L', desc: 'Armado del caso UTAMV y defensa final auditable.', estimatedHours: 10, keyAsset: 'Plan maestro + defensa', sourceRepo: 'utamv-campus' },
  // 2 technical courses from utamv-academic-core/public/utamv_courses.json
  { id: 'AC-01', order: 11, track: 'academic_core', title: 'Docker y Contenedores para Nodo Cero', category: 'DevOps', desc: 'Docker Compose, empaquetado de Nodo Cero y despliegue reproducible.', estimatedHours: 24, keyAsset: 'Stack Docker Compose UTAMV', sourceRepo: 'utamv-academic-core' },
  { id: 'AC-02', order: 12, track: 'academic_core', title: 'Aplicaciones Android con Kotlin para Campus UTAMV', category: 'Mobile', desc: 'Apps Android en Kotlin consumiendo APIs UTAMV con telemetría académica.', estimatedHours: 30, keyAsset: 'App Android Campus UTAMV', sourceRepo: 'utamv-academic-core' },
  // 6 modules from access-academy/src/data/modules.ts
  { id: 'AA-01', order: 13, track: 'access_academy', title: 'Mindset IA y Autoridad', category: 'Access Academy', desc: 'Pensamiento de arquitecto de autoridad sobre generación superficial.', estimatedHours: 4, keyAsset: 'Marco de autoridad', sourceRepo: 'access-academy' },
  { id: 'AA-02', order: 14, track: 'access_academy', title: 'Arquitectura GEO Pro', category: 'Access Academy', desc: 'Ecosistemas diseñados para motores generativos y citación verificable.', estimatedHours: 5, keyAsset: 'Mapa GEO Pro', sourceRepo: 'access-academy' },
  { id: 'AA-03', order: 15, track: 'access_academy', title: 'Landing de Alta Conversión', category: 'Access Academy', desc: 'Construcción de landings claras con señales reales de confianza.', estimatedHours: 4, keyAsset: 'Prototipo landing', sourceRepo: 'access-academy' },
  { id: 'AA-04', order: 16, track: 'access_academy', title: 'Email Marketing con IA', category: 'Access Academy', desc: 'Secuencias automatizadas transparentes y medibles.', estimatedHours: 4, keyAsset: 'Secuencia base', sourceRepo: 'access-academy' },
  { id: 'AA-05', order: 17, track: 'access_academy', title: 'Automatización de Redes Sociales', category: 'Access Academy', desc: 'Orquestación editorial respetando políticas de plataforma.', estimatedHours: 4, keyAsset: 'Flujo editorial', sourceRepo: 'access-academy' },
  { id: 'AA-06', order: 18, track: 'access_academy', title: 'Analytics y Métricas (Access)', category: 'Access Academy', desc: 'Medición de cohortes y embudos sin métricas infladas.', estimatedHours: 4, keyAsset: 'Tablero de cohortes', sourceRepo: 'access-academy' },
  // Music AI track from curso-musica-tamvonline
  { id: 'MU-01', order: 19, track: 'musica_ia', title: 'Producción Musical con IA (Play & Go)', category: 'Música IA', desc: 'Estudio generativo, estructura sonora y autoría declarada.', estimatedHours: 12, keyAsset: 'Obra musical con procedencia IA', sourceRepo: 'curso-musica-tamvonline' },
];

export const SCHOLARLY_ENDPOINTS_CATALOG = [
  { name: 'ORCID Public API', url: 'https://pub.orcid.org/v3.0', secretEnv: 'ORCID_CLIENT_ID / ORCID_API_KEY' },
  { name: 'Zenodo Sandbox API', url: 'https://sandbox.zenodo.org/api', secretEnv: 'ZENODO_ACCESS_TOKEN' },
  { name: 'Figshare API v2', url: 'https://api.figshare.com/v2', secretEnv: 'FIGSHARE_TOKEN' },
  { name: 'ISNI Registry', url: 'https://isni.org/isni', secretEnv: 'ISNI_API_KEY' },
  { name: 'OpenAIRE API', url: 'https://api.openaire.eu', secretEnv: 'OPENAIRE_ACCESS_TOKEN' },
] as const;

export function resolveUtamvLevel(completedCount: number): string {
  let chosen: string = UTAMV_CERT_LEVELS[0].level;
  for (const lvl of UTAMV_CERT_LEVELS) {
    if (completedCount >= lvl.minModules) chosen = lvl.level;
  }
  return chosen;
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. LITLE · TRUST FABRIC · RFCs · MCF CONSTITUCIÓN
// ═══════════════════════════════════════════════════════════════════════════

export const LITLE_WORK_TYPES = [
  { code: 'BK', label: 'Libro / Obra extensa' },
  { code: 'RQ', label: 'Requisito / Especificación' },
  { code: 'DS', label: 'Dataset / Conjunto de datos' },
  { code: 'PL', label: 'Política / Norma' },
  { code: 'AR', label: 'Artículo / Paper' },
  { code: 'MD', label: 'Modelo / Pesos / Arquitectura' },
  { code: 'SW', label: 'Software / Repositorio' },
  { code: 'EX', label: 'Experimento / Benchmark' },
  { code: 'DP', label: 'Despliegue / Artefacto' },
] as const;

export type LitleWorkType = (typeof LITLE_WORK_TYPES)[number]['code'];
const VALID_WORK_TYPES = new Set<string>(LITLE_WORK_TYPES.map((w) => w.code));
const LITLE_ID_REGEX = /^LTL-\d{4}-(BK|RQ|DS|PL|AR|MD|SW|EX|DP)-[A-Z0-9-]{3,40}-\d{4}$/;

export interface LitleIdentifierRecord {
  litleId: string;
  workType: LitleWorkType;
  title: string;
  aiAssisted: boolean;
  hasEvidenceChain: boolean;
  sha256: string;
  createdAt: string;
}

export function buildLitleId(workType: LitleWorkType, slugSource: string, seq: number, year = new Date().getUTCFullYear()): string {
  const safeType: LitleWorkType = VALID_WORK_TYPES.has(workType) ? workType : 'SW';
  const cleanSlug = sanitizeString(slugSource, 60)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'OBRA-TAMV';
  const safeSeq = String(Math.max(1, Math.min(9999, Math.trunc(seq)))).padStart(4, '0');
  return `LTL-${year}-${safeType}-${cleanSlug}-${safeSeq}`;
}

export function isValidLitleId(id: string): boolean {
  return LITLE_ID_REGEX.test(id);
}

export interface LitleRfcEntry {
  id: string;
  title: string;
  status: 'Implemented' | 'Accepted' | 'Proposed' | 'Draft';
  category: string;
  abstract: string;
}

export const LITLE_RFCS: LitleRfcEntry[] = [
  { id: 'RFC-0001', title: 'LITLE-ID — Durable Identifier for Preserved Knowledge', status: 'Implemented', category: 'Identity', abstract: 'Formato, codificación y rotación de identificadores durables.' },
  { id: 'RFC-0002', title: 'Extended WorkTypes — Beyond Books and Papers', status: 'Accepted', category: 'Identity', abstract: 'Extiende códigos LITLE-ID a 9 tipos: BK, RQ, DS, PL, AR, MD, SW, EX, DP.' },
  { id: 'RFC-0008', title: 'Evidence Chain — Provenance for AI-Assisted Research', status: 'Implemented', category: 'Evidence', abstract: 'Grafo Merkle-DAG para registrar fuentes, prompts y parámetros.' },
  { id: 'RFC-0009', title: 'Independent Archive — Preservation Beyond the Platform', status: 'Accepted', category: 'Preservation', abstract: '3 copias, 2 jurisdicciones y almacenamiento write-once.' },
  { id: 'RFC-0010', title: 'Federated Governance — Seven Federations & 5/7 Quorum', status: 'Proposed', category: 'Governance', abstract: 'Gobernanza de 7 federaciones con quórum 5/7 para LIPs.' },
  { id: 'RFC-0011', title: 'Standards Council — Governance of LITLE Specifications', status: 'Proposed', category: 'Governance', abstract: 'Ciclo Draft → Proposed → Accepted → Implemented → Stable.' },
  { id: 'RFC-0012', title: 'Trust Fabric — Decoupling Identity, Evidence and Storage', status: 'Accepted', category: 'Interop', abstract: 'Arquitectura kernel/adaptador desacoplada del proveedor.' },
  { id: 'RFC-0013', title: 'Observability Fabric — LITLE-ID as Primary Axis', status: 'Proposed', category: 'Observability', abstract: 'Unificación de telemetría indexada por LITLE-ID.' },
  { id: 'RFC-0014', title: 'Open Science Curation — Epistemic Filtering', status: 'Proposed', category: 'Preservation', abstract: 'Motor epistémico ponderado para conocimiento humano-máquina.' },
  { id: 'RFC-0015', title: 'Digital Academic Certificate — DAC Specification v2', status: 'Proposed', category: 'Preservation', abstract: 'Certificado con CSV, autoría verificada y cadena de evidencia.' },
  { id: 'RFC-0016', title: 'Quarantine Pipeline — Submission Triangulation', status: 'Proposed', category: 'Submission', abstract: 'Cuarentena de envíos con triangulación ORCID/DOI.' },
  { id: 'RFC-0017', title: 'Post-Quantum Cryptography — ML-DSA-87 & SHAKE256', status: 'Proposed', category: 'Cryptography', abstract: 'Hoja de ruta FIPS post-cuántica (aún especificación).' },
  { id: 'RFC-0018', title: 'Quantum Architecture — 48-Gate Identity & Double Zero Trust', status: 'Draft', category: 'Cryptography', abstract: 'Borrador conceptual de huella de identidad por capas.' },
  { id: 'RFC-0019', title: 'Institutional Constitution — Formal Constitutive Model', status: 'Proposed', category: 'Governance', abstract: 'Modelo Constitutivo Formal C = (A, Σ, R, D, E).' },
  { id: 'RFC-0020', title: 'Constitutional Amendments — Lifecycle & Quorum', status: 'Draft', category: 'Governance', abstract: 'Procedimiento auditable para enmiendas constitucionales.' },
  { id: 'RFC-0021', title: 'Constitutive Model Ontology — Normative Taxonomy', status: 'Draft', category: 'Standards', abstract: 'Taxonomía formal de elementos normativos y relaciones.' },
  { id: 'RFC-0022', title: 'Isabella Villaseñor AI™ — Sistema Operativo Cognitivo', status: 'Draft', category: 'Architecture', abstract: 'Especificación cognitiva distribuida Zero-Trust.' },
  { id: 'RFC-0023', title: 'Isabella.Library — Motor Bibliotecario AI', status: 'Draft', category: 'Architecture', abstract: 'Ingesta, organización y compilación documental.' },
  { id: 'RFC-0024', title: 'Isabella Personality Engine — Reglas 3S y Modos', status: 'Draft', category: 'Architecture', abstract: 'Reglas de claridad y modos cognitivos de Isabella.' },
];

export const LITLE_CONSTITUTION_SANCTIONS = [
  { id: 'SAN-001', nombre: 'Deprecación de obra', gravedad: 'grave', apelable: true, procedimiento: 'FED-5 emite resolución. 7 días para apelar. Deprecación irreversible tras confirmación.' },
  { id: 'SAN-002', nombre: 'Suspensión de autor', gravedad: 'critica', apelable: true, procedimiento: 'FED-7 evalúa, FED-5 ejecuta (90/180/365 días). Apelación al plenario de 7 federaciones.' },
  { id: 'SAN-003', nombre: 'Revocación de membresía de federación', gravedad: 'critica', apelable: false, procedimiento: 'Requiere quórum 6/7. Sin apelación. Registro permanente en DAG.' },
  { id: 'SAN-004', nombre: 'Marcaje de IA no declarada', gravedad: 'moderada', apelable: true, procedimiento: 'Automático tras verificación FED-3. Corrección en 14 días o escala a SAN-001.' },
  { id: 'SAN-005', nombre: 'Multa de reputación', gravedad: 'leve', apelable: true, procedimiento: 'Disminución temporal del score epistémico ante faltas menores.' },
] as const;

export const CITEMESH_DOMAINS = [
  { id: 'arquitectura', title: 'Arquitectura TAMV', source: 'citemesh-roots/src/pages/Arquitectura.tsx' },
  { id: 'blockchain-msr', title: 'Blockchain MSR & BookPI', source: 'citemesh-roots/src/pages/BlockchainMSR.tsx' },
  { id: 'economia-federada', title: 'Economía Federada', source: 'citemesh-roots/src/pages/EconomiaFederada.tsx' },
  { id: 'enciclopedia', title: 'Enciclopedia Universal', source: 'citemesh-roots/src/pages/EnciclopediaUniversal.tsx' },
  { id: 'filosofia', title: 'Filosofía y Ética', source: 'citemesh-roots/src/pages/Filosofia.tsx' },
  { id: 'gobernanza', title: 'Gobernanza y EOCT', source: 'citemesh-roots/src/pages/Gobernanza.tsx' },
  { id: 'rdm-tos', title: 'Guía Digital RDM-TOS', source: 'citemesh-roots/src/components/rdm/GuiaDigital.tsx' },
] as const;

// ═══════════════════════════════════════════════════════════════════════════
// 3. ATLAS · ONTOLOGÍA CSP-α · KERNEL SPEC · FREEZE GOVERNANCE
// ═══════════════════════════════════════════════════════════════════════════

export type AtlasCanonType = 'protocol' | 'service' | 'document' | 'ai' | 'ledger' | 'guardian' | 'doctrine' | 'module' | 'node';

export interface AtlasEntity {
  id: string;
  canonicalId: string;
  type: AtlasCanonType;
  federation: string;
  description: string;
  dependencies: string[];
  sourceRefs: string[];
  hash: string;
  canonical: boolean;
}

export interface AtlasEdge {
  from: string;
  to: string;
  kind: 'DEPENDS_ON' | 'VALIDATED_BY' | 'PERSISTS_TO' | 'PROTECTED_BY' | 'EXTENDS';
}

export interface AtlasFreezeCriteria {
  classified: boolean;
  integration_contract_defined: boolean;
  tests_documented: boolean;
  critical_blockers_closed: boolean;
  closure_review_approved: boolean;
}

export interface AtlasFreezeModule {
  repo: string;
  federation: string;
  moduleState: 'open' | 'frozen';
  criteria: AtlasFreezeCriteria;
}

export const ATLAS_READINESS = {
  ui_readiness: 0.68,
  atlas_pipeline_readiness: 0.82,
  semantic_runtime_readiness: 0.6,
  prediction_engine_readiness: 0.42,
  production_deploy_readiness: 0.55,
  security_maturity: 0.88,
  federation_coherence: 0.78,
  overall_realistic_readiness: 0.62,
} as const;

export const ATLAS_DECISION_POLICY = {
  executeIfConfidenceGte: 0.6,
  humanReviewBetween: [0.4, 0.6] as const,
  blockIfConfidenceLt: 0.4,
  shannonEntropyThreshold: 1.5,
  federations: ['Sociologica', 'Identidad', 'Gobernanza', 'Territorial', 'Educativa', 'Tecnologica', 'Economica'],
} as const;

export function evaluateAtlasPolicy(input: { confidence: number; shannonEntropy: number }) {
  const confidence = Number.isFinite(input.confidence) ? Math.max(0, Math.min(1, input.confidence)) : 0;
  const entropy = Number.isFinite(input.shannonEntropy) ? Math.max(0, input.shannonEntropy) : 0;
  const entropyFlag = entropy > ATLAS_DECISION_POLICY.shannonEntropyThreshold;

  let decision: 'EXECUTE' | 'HUMAN_REVIEW' | 'BLOCK';
  let reason: string;
  if (confidence < ATLAS_DECISION_POLICY.blockIfConfidenceLt) {
    decision = 'BLOCK';
    reason = `Confianza (${confidence.toFixed(2)}) por debajo del mínimo ATLAS (${ATLAS_DECISION_POLICY.blockIfConfidenceLt}).`;
  } else if (confidence < ATLAS_DECISION_POLICY.executeIfConfidenceGte || entropyFlag) {
    decision = 'HUMAN_REVIEW';
    reason = entropyFlag
      ? `Entropía de Shannon (${entropy.toFixed(2)}) supera el umbral (${ATLAS_DECISION_POLICY.shannonEntropyThreshold}). Requiere revisión humana.`
      : `Confianza (${confidence.toFixed(2)}) en banda gris [0.40, 0.60). Requiere supervisión humana.`;
  } else {
    decision = 'EXECUTE';
    reason = `Confianza (${confidence.toFixed(2)}) ≥ 0.60 y entropía (${entropy.toFixed(2)}) ≤ 1.50 dentro de política ATLAS.`;
  }
  return { confidence: Number(confidence.toFixed(2)), shannonEntropy: Number(entropy.toFixed(2)), entropyFlag, decision, reason };
}

const INITIAL_ATLAS_ENTITIES: AtlasEntity[] = [
  { id: 'TAMV.COG.AI.ISABELLA.V1', canonicalId: 'IsabellaAI', type: 'ai', federation: 'cognition', description: 'IA civilizatoria multisensorial XR-nativa. ADN Anubis, ética radical.', dependencies: ['TAMV.GOV.PROTO.EOCT.V1', 'TAMV.COG.DOC.KORIMA.V1'], sourceRefs: ['github://OsoPanda1/isabella-core', 'zenodo://10.5281/zenodo.19436662'], hash: '9a4f6c1e8b22', canonical: true },
  { id: 'TAMV.GOV.PROTO.EOCT.V1', canonicalId: 'EOCT', type: 'protocol', federation: 'governance', description: 'Constitutional Runtime: ABAC, motor de confianza y validación de mandato.', dependencies: [], sourceRefs: ['github://OsoPanda1/eoct-runtime'], hash: 'c1b87a3041ff', canonical: true },
  { id: 'TAMV.COG.DOC.KORIMA.V1', canonicalId: 'KorimaCodex', type: 'doctrine', federation: 'cognition', description: 'Validador ontológico y explorador léxico del canon TAMV.', dependencies: ['TAMV.GOV.PROTO.EOCT.V1'], sourceRefs: ['github://OsoPanda1/korima-codex'], hash: 'f0e2d8b4a019', canonical: true },
  { id: 'TAMV.ECO.LEDGER.BOOKPI.V1', canonicalId: 'BookPI', type: 'ledger', federation: 'economy', description: 'Ledger append-only de eventos canon con hash encadenado y traza.', dependencies: ['TAMV.GOV.PROTO.EOCT.V1'], sourceRefs: ['github://OsoPanda1/bookpi-ledger'], hash: '7d29ac51e604', canonical: true },
  { id: 'TAMV.DEF.GUARD.ANUBIS.V1', canonicalId: 'Anubis', type: 'guardian', federation: 'defense', description: 'Custodia ética y bloqueo de derivas semánticas.', dependencies: ['TAMV.ECO.LEDGER.BOOKPI.V1'], sourceRefs: ['github://OsoPanda1/anubis-sentinel'], hash: '44a91bf3c780', canonical: true },
  { id: 'TAMV.DEF.GUARD.HORUS.V1', canonicalId: 'Horus', type: 'guardian', federation: 'defense', description: 'Sentinel de integridad operativa y monitoreo de kernels.', dependencies: ['TAMV.ECO.LEDGER.BOOKPI.V1'], sourceRefs: ['github://OsoPanda1/horus-sentinel'], hash: '8b7c5d12af30', canonical: true },
  { id: 'TAMV.COG.MOD.MDX5.V1', canonicalId: 'MD-X5', type: 'module', federation: 'cognition', description: 'Runtime de pipelines, event sourcing, reintentos y recuperación.', dependencies: ['TAMV.ECO.LEDGER.BOOKPI.V1'], sourceRefs: ['github://OsoPanda1/mdx5-orchestrator'], hash: '23e8419bd5a1', canonical: true },
  { id: 'TAMV.INF.NODE.RDM.V1', canonicalId: 'RDMNodeZero', type: 'node', federation: 'infra', description: 'Piloto territorial Real del Monte. Nodo cero soberano.', dependencies: ['TAMV.COG.AI.ISABELLA.V1', 'TAMV.ECO.LEDGER.BOOKPI.V1', 'TAMV.DEF.GUARD.ANUBIS.V1'], sourceRefs: ['github://OsoPanda1/rdm-node-zero'], hash: '61aa37e0fbc9', canonical: true },
  { id: 'TAMV.IDN.SERV.ATLAS.V1', canonicalId: 'AtlasUI', type: 'service', federation: 'identity', description: 'Visualizador de grafo, ledger y estado del kernel.', dependencies: ['TAMV.ECO.LEDGER.BOOKPI.V1'], sourceRefs: ['github://OsoPanda1/tamv-core-atlas'], hash: '9c20b8775edd', canonical: true },
];

const INITIAL_ATLAS_EDGES: AtlasEdge[] = [
  { from: 'TAMV.COG.AI.ISABELLA.V1', to: 'TAMV.GOV.PROTO.EOCT.V1', kind: 'DEPENDS_ON' },
  { from: 'TAMV.COG.AI.ISABELLA.V1', to: 'TAMV.COG.DOC.KORIMA.V1', kind: 'VALIDATED_BY' },
  { from: 'TAMV.COG.AI.ISABELLA.V1', to: 'TAMV.DEF.GUARD.ANUBIS.V1', kind: 'PROTECTED_BY' },
  { from: 'TAMV.COG.AI.ISABELLA.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'PERSISTS_TO' },
  { from: 'TAMV.COG.DOC.KORIMA.V1', to: 'TAMV.GOV.PROTO.EOCT.V1', kind: 'DEPENDS_ON' },
  { from: 'TAMV.COG.MOD.MDX5.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'PERSISTS_TO' },
  { from: 'TAMV.DEF.GUARD.HORUS.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'PERSISTS_TO' },
  { from: 'TAMV.DEF.GUARD.ANUBIS.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'PERSISTS_TO' },
  { from: 'TAMV.INF.NODE.RDM.V1', to: 'TAMV.COG.AI.ISABELLA.V1', kind: 'DEPENDS_ON' },
  { from: 'TAMV.INF.NODE.RDM.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'DEPENDS_ON' },
  { from: 'TAMV.INF.NODE.RDM.V1', to: 'TAMV.DEF.GUARD.ANUBIS.V1', kind: 'PROTECTED_BY' },
  { from: 'TAMV.IDN.SERV.ATLAS.V1', to: 'TAMV.ECO.LEDGER.BOOKPI.V1', kind: 'DEPENDS_ON' },
];

export const INITIAL_FREEZE_MODULES: AtlasFreezeModule[] = [
  { repo: 'litle-trust-fabric', federation: 'governance', moduleState: 'frozen', criteria: { classified: true, integration_contract_defined: true, tests_documented: true, critical_blockers_closed: true, closure_review_approved: true } },
  { repo: 'isabella-mexa-rh', federation: 'cognition', moduleState: 'frozen', criteria: { classified: true, integration_contract_defined: true, tests_documented: true, critical_blockers_closed: true, closure_review_approved: true } },
  { repo: 'utamv-campus', federation: 'education', moduleState: 'open', criteria: { classified: true, integration_contract_defined: true, tests_documented: true, critical_blockers_closed: false, closure_review_approved: false } },
  { repo: 'tamv-core-atlas', federation: 'identity', moduleState: 'open', criteria: { classified: true, integration_contract_defined: true, tests_documented: true, critical_blockers_closed: true, closure_review_approved: false } },
  { repo: 'tamv-digital-nexus', federation: 'misc', moduleState: 'open', criteria: { classified: true, integration_contract_defined: false, tests_documented: false, critical_blockers_closed: false, closure_review_approved: false } },
];

// ═══════════════════════════════════════════════════════════════════════════
// 4. STATEFUL ENGINE FACADE
// ═══════════════════════════════════════════════════════════════════════════

export class UtamvLitleAtlasEngine {
  private completedModuleIds = new Set<string>(['UC-01', 'AC-01']);
  private certificates: UtamvCertificate[] = [];
  private litleIds: LitleIdentifierRecord[] = [];
  private atlasEntities: AtlasEntity[] = [...INITIAL_ATLAS_ENTITIES];
  private atlasEdges: AtlasEdge[] = [...INITIAL_ATLAS_EDGES];
  private freezeModules: AtlasFreezeModule[] = INITIAL_FREEZE_MODULES.map((m) => ({
    ...m,
    criteria: { ...m.criteria },
  }));
  private seqCounter = 2;

  constructor() {
    this.litleIds.push({
      litleId: 'LTL-2026-BK-CONSTITUCION-LITLE-0001',
      workType: 'BK',
      title: 'Constitución Institucional de LITLE (MCF)',
      aiAssisted: false,
      hasEvidenceChain: true,
      sha256: sha256Hex('LTL-2026-BK-CONSTITUCION-LITLE-0001').slice(0, 16),
      createdAt: '2026-07-21T00:00:00.000Z',
    });
  }

  toggleModuleProgress(moduleId: string): { ok: true; completedIds: string[]; level: string } | { ok: false; error: string } {
    if (!UTAMV_MODULES.some((m) => m.id === moduleId)) {
      return { ok: false, error: 'Módulo UTAMV no encontrado.' };
    }
    if (this.completedModuleIds.has(moduleId)) {
      this.completedModuleIds.delete(moduleId);
    } else {
      this.completedModuleIds.add(moduleId);
    }
    const list = [...this.completedModuleIds];
    return { ok: true, completedIds: list, level: resolveUtamvLevel(list.length) };
  }

  issueCertificate(holderName: string): { ok: true; certificate: UtamvCertificate } | { ok: false; error: string } {
    const cleanHolder = sanitizeString(holderName, 100);
    if (cleanHolder.length < 3) {
      return { ok: false, error: 'Indica el nombre completo de la persona titular (mínimo 3 caracteres).' };
    }
    if (this.completedModuleIds.size === 0) {
      return { ok: false, error: 'Completa al menos un módulo UTAMV antes de emitir un certificado local.' };
    }
    const completed = [...this.completedModuleIds].sort();
    const level = resolveUtamvLevel(completed.length);
    const issuedAt = new Date().toISOString();
    const certId = `UTAMV-CERT-${randomUUID().slice(0, 8).toUpperCase()}`;
    const digest = sha256Hex(`${certId}|${cleanHolder}|${level}|${completed.join(',')}|${issuedAt}`);
    const csv = `${certId.slice(-8)}-${digest.slice(0, 8).toUpperCase()}`;
    const certificate: UtamvCertificate = {
      certId,
      csv,
      holderName: cleanHolder,
      level,
      completedModuleIds: completed,
      issuedAt,
      sha256: digest,
      boundaryNote: 'Certificado verificable localmente mediante SHA-256/BookPI (no constituye título RVOE ni anclaje blockchain externo).',
    };
    this.certificates.unshift(certificate);
    return { ok: true, certificate };
  }

  verifyCertificate(csv: string) {
    const norm = sanitizeString(csv, 64).toUpperCase();
    const found = this.certificates.find((c) => c.csv.toUpperCase() === norm || c.certId.toUpperCase() === norm);
    if (!found) {
      return { valid: false, error: 'No se encontró ningún certificado local con ese código CSV/ID.' };
    }
    const recomputed = sha256Hex(
      `${found.certId}|${found.holderName}|${found.level}|${found.completedModuleIds.join(',')}|${found.issuedAt}`
    );
    return { valid: recomputed === found.sha256, certificate: found, hashMatches: recomputed === found.sha256 };
  }

  generateLitleId(input: { title: string; workType: string; aiAssisted?: boolean; hasEvidenceChain?: boolean }): LitleIdentifierRecord {
    const title = sanitizeString(input.title, 120) || 'Obra TAMV';
    const wt = (VALID_WORK_TYPES.has(input.workType) ? input.workType : 'SW') as LitleWorkType;
    const id = buildLitleId(wt, title, this.seqCounter++);
    const createdAt = new Date().toISOString();
    const record: LitleIdentifierRecord = {
      litleId: id,
      workType: wt,
      title,
      aiAssisted: Boolean(input.aiAssisted),
      hasEvidenceChain: Boolean(input.hasEvidenceChain),
      sha256: sha256Hex(`${id}|${title}|${createdAt}`).slice(0, 16),
      createdAt,
    };
    this.litleIds.unshift(record);
    return record;
  }

  toggleFreezeCriterion(repo: string, criterion: keyof AtlasFreezeCriteria) {
    const mod = this.freezeModules.find((m) => m.repo === repo);
    if (!mod) return { ok: false as const, error: 'Módulo no encontrado en índice Freeze.' };
    if (!(criterion in mod.criteria)) return { ok: false as const, error: 'Criterio inválido.' };
    mod.criteria[criterion] = !mod.criteria[criterion];
    const allMet = Object.values(mod.criteria).every(Boolean);
    mod.moduleState = allMet ? 'frozen' : 'open';
    return { ok: true as const, module: { ...mod, criteria: { ...mod.criteria } } };
  }

  registerAtlasEntity(input: {
    canonicalId: string;
    type: string;
    federation: string;
    description: string;
    dependsOn?: string;
  }) {
    const canonicalId = sanitizeString(input.canonicalId, 40).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!canonicalId) return { ok: false as const, error: 'canonicalId inválido.' };
    const allowedTypes: AtlasCanonType[] = ['protocol', 'service', 'document', 'ai', 'ledger', 'guardian', 'doctrine', 'module', 'node'];
    const type: AtlasCanonType = allowedTypes.includes(input.type as AtlasCanonType) ? (input.type as AtlasCanonType) : 'module';
    const fed = sanitizeString(input.federation || 'cognition', 24).toLowerCase().replace(/[^a-z]/g, '') || 'cognition';
    const id = `TAMV.${fed.slice(0, 3).toUpperCase()}.${type.slice(0, 4).toUpperCase()}.${canonicalId.toUpperCase()}.V1`;
    if (this.atlasEntities.some((e) => e.id === id)) {
      return { ok: false as const, error: `La entidad ${id} ya existe en ATLAS.` };
    }
    const deps = input.dependsOn && this.atlasEntities.some((e) => e.id === input.dependsOn) ? [input.dependsOn] : [];
    const entity: AtlasEntity = {
      id,
      canonicalId,
      type,
      federation: fed,
      description: sanitizeString(input.description || 'Entidad registrada localmente en ATLAS.', 200),
      dependencies: deps,
      sourceRefs: ['tamv-os://local-registry'],
      hash: sha256Hex(`${id}|${canonicalId}`).slice(0, 12),
      canonical: false,
    };
    this.atlasEntities.push(entity);
    if (deps.length > 0) {
      this.atlasEdges.push({ from: id, to: deps[0], kind: 'DEPENDS_ON' });
    }
    return { ok: true as const, entity };
  }

  getSnapshot() {
    const completedIds = [...this.completedModuleIds];
    return {
      sourceRepos: ULA_SOURCE_REPOS,
      utamv: {
        layers4L: METODO_4L_LAYERS,
        apex: APEX_METHODOLOGY,
        tracks: UTAMV_TRACKS,
        levels: UTAMV_CERT_LEVELS,
        modules: UTAMV_MODULES,
        completedModuleIds: completedIds,
        currentLevel: resolveUtamvLevel(completedIds.length),
        progressPct: Math.round((completedIds.length / UTAMV_MODULES.length) * 100),
        certificates: this.certificates.slice(0, 20),
        scholarlyEndpoints: SCHOLARLY_ENDPOINTS_CATALOG,
      },
      litle: {
        workTypes: LITLE_WORK_TYPES,
        rfcs: LITLE_RFCS,
        sanctions: LITLE_CONSTITUTION_SANCTIONS,
        citemeshDomains: CITEMESH_DOMAINS,
        identifiers: this.litleIds.slice(0, 30),
        constitutionId: 'LTL-2026-BK-CONSTITUCION-LITLE-0001',
      },
      atlas: {
        readiness: ATLAS_READINESS,
        decisionPolicy: ATLAS_DECISION_POLICY,
        entities: this.atlasEntities,
        edges: this.atlasEdges,
        freezeModules: this.freezeModules,
        anubisReference: {
          version: '5.0.0',
          orcid: '0009-0008-5050-1539',
          doi: '10.5281/zenodo.19436662',
          rules: ['payload-size', 'rapid-requests'],
        },
      },
    };
  }
}
