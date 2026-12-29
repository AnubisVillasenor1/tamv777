import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  CheckCircle2,
  Copy,
  Download,
  Filter,
  Globe,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  openScienceApi,
  type OpenScienceSnapshot,
  type PlatformCoverageStatus,
  type ScholarlyWork,
} from '../lib/openScienceApi';

const PLATFORM_BADGE: Record<PlatformCoverageStatus, { label: string; cls: string }> = {
  API_VERIFICADA: { label: 'API verificada', cls: 'border-teal/40 bg-teal/10 text-teal' },
  TRIANGULADO_ORCID: { label: 'Triangulado ORCID', cls: 'border-gold/40 bg-gold/10 text-gold-soft' },
  INDEXADO_WEB: { label: 'Indexado web', cls: 'border-border-strong bg-obsidian text-ink-muted' },
  DECLARADO: { label: 'Declarado', cls: 'border-border-hairline bg-obsidian/70 text-ink-subtle' },
  SIN_REGISTROS: { label: 'Sin registros', cls: 'border-crimson/30 bg-crimson/10 text-[#FCA5A5]' },
};

const WORK_PLATFORM_LABEL: Record<ScholarlyWork['platform'], string> = {
  zenodo: 'Zenodo (CERN)',
  figshare: 'Figshare',
  osf: 'OSF',
  orcid: 'ORCID',
};

const TOPIC_LABELS: Record<ScholarlyWork['topicTag'], string> = {
  isabella: 'Isabella AI',
  rdm: 'RDM-TOS / Nodo Cero',
  tamv_kernel: 'TAMV / MD-X4',
  utamv: 'UTAMV',
  atlas: 'ATLAS',
  gobernanza: 'Gobernanza / Ética',
  general: 'General',
};

export function OpenScienceRadarView() {
  const [data, setData] = useState<OpenScienceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [platFilter, setPlatFilter] = useState<'todas' | ScholarlyWork['platform']>('todas');
  const [topicFilter, setTopicFilter] = useState<'todos' | ScholarlyWork['topicTag']>('todos');

  const [selectedCitation, setSelectedCitation] = useState<{
    workTitle: string;
    format: 'apa' | 'bibtex' | 'ris';
    citation: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [disText, setDisText] = useState('A novel circulating tamiami mammarenavirus shows potential for zoonotic spillover');
  const [disResult, setDisResult] = useState<{
    verdict: 'FALSO_POSITIVO' | 'AUTENTICO_TAMV' | 'INCIERTO';
    reasons: string[];
  } | null>(null);

  async function load(refresh = false) {
    if (refresh) setSyncing(true);
    else setLoading(true);
    setError(null);
    try {
      const snap = await openScienceApi.getState(refresh);
      setData(snap);
      if (refresh) {
        setStatusMsg(
          `Sincronización completada: ${snap.works.length} obras trianguladas y ${snap.osfNodes.length} nodos OSF activos.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar el Radar de Ciencia Abierta.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }

  useEffect(() => {
    void load(false);
  }, []);

  const filteredWorks = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.works.filter((w) => {
      if (platFilter !== 'todas' && w.platform !== platFilter) return false;
      if (topicFilter !== 'todos' && w.topicTag !== topicFilter) return false;
      if (!q) return true;
      return `${w.title} ${w.doi ?? ''} ${w.type} ${TOPIC_LABELS[w.topicTag]}`.toLowerCase().includes(q);
    });
  }, [data, query, platFilter, topicFilter]);

  async function handleCite(work: ScholarlyWork, format: 'apa' | 'bibtex' | 'ris') {
    setCopied(false);
    try {
      const res = await openScienceApi.getCitation(work.id, format);
      setSelectedCitation({ workTitle: work.title, format, citation: res.citation });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar la cita.');
    }
  }

  async function handleCopyCitation() {
    if (!selectedCitation) return;
    await navigator.clipboard?.writeText(selectedCitation.citation);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDisambiguate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await openScienceApi.checkDisambiguation(disText);
      setDisResult({ verdict: res.verdict, reasons: res.reasons });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al evaluar desambiguación.');
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 border-b border-border-hairline pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-teal">
              <Globe className="h-4 w-4" /> Ciencia Abierta · 11 plataformas auditadas
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Radar Científico TAMV Online Network
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-muted">
              Investigación y triangulación real en Zenodo (CERN), Figshare, OSF, DataCite, OpenAIRE, ORCID, Loop
              (Frontiers), ISNI, ResearchGate, AVIXA Xchange y Red Hat AI Lounge, con filtro anti-falsos positivos y
              exportación académica APA, BibTeX, RIS y JSON-LD.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/openscience/v1/jsonld"
              download="tamv-openscience-graph.jsonld"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3.5 text-xs font-medium text-ink-muted hover:border-teal hover:text-teal"
            >
              <Download className="h-3.5 w-3.5" /> JSON-LD
            </a>
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={syncing || loading}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-gold px-4 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Consultando APIs...' : 'Sincronizar en vivo'}
            </button>
          </div>
        </div>

        {/* Author Identity Bar */}
        {data && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">ORCID Canónico (verificado)</div>
              <a
                href={data.author.orcidUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 font-mono text-sm text-teal hover:underline"
              >
                {data.author.orcid} <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">Loop / Frontiers ID</div>
              <a
                href={data.author.loopUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 font-mono text-sm text-gold-soft hover:underline"
              >
                #{data.author.loopId} <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">ISNI (declarado en metadatos)</div>
              <div className="mt-1 font-mono text-sm text-ink">{data.author.isniDeclared}</div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">Obras reales catalogadas</div>
              <div className="mt-1 font-mono text-xl text-ink">
                {data.works.length}
                <span className="ml-2 text-xs text-ink-subtle">
                  ({data.countsByPlatform.zenodo} Zenodo · {data.countsByPlatform.figshare} Figshare · {data.osfNodes.length} OSF)
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-5 rounded-md border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="mb-5 flex items-center gap-2 rounded-md border border-teal/40 bg-teal/10 px-4 py-3 text-sm text-teal">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {statusMsg}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {/* 11-Platform Coverage Matrix */}
          <div className="rounded-lg border border-border-hairline bg-surface p-5">
            <h2 className="font-display text-xl font-semibold text-ink">Cobertura por plataforma (11 fuentes)</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.platforms.map((p) => (
                <div key={p.id} className="rounded-md border border-border-hairline bg-obsidian/55 p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-ink hover:text-gold"
                    >
                      {p.name} <ArrowUpRight className="h-3 w-3 text-ink-subtle" />
                    </a>
                    <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] ${PLATFORM_BADGE[p.status].cls}`}>
                      {PLATFORM_BADGE[p.status].label}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-subtle">
                    {p.organization} · {p.recordsFound} {p.recordsFound === 1 ? 'registro' : 'registros'}
                  </div>
                  <p className="mt-1.5 leading-4 text-ink-muted">{p.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Searchable Works Catalog + Citation Modal/Card */}
          <div className={`grid gap-6 ${selectedCitation ? 'xl:grid-cols-[1.35fr_0.65fr]' : ''}`}>
            <div className="overflow-hidden rounded-lg border border-border-hairline bg-surface">
              <div className="flex flex-col gap-3 border-b border-border-hairline p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por título, DOI o tema..."
                    className="h-9 w-full rounded border border-border-strong bg-obsidian pl-9 pr-3 text-xs text-ink outline-none focus:border-teal"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['todas', 'zenodo', 'figshare', 'osf', 'orcid'] as const).map((pl) => (
                    <button
                      key={pl}
                      type="button"
                      onClick={() => setPlatFilter(pl)}
                      className={`rounded border px-2.5 py-1 font-mono text-[10px] ${
                        platFilter === pl
                          ? 'border-teal bg-teal/15 text-teal'
                          : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink'
                      }`}
                    >
                      {pl === 'todas' ? 'Todas' : WORK_PLATFORM_LABEL[pl]}
                    </button>
                  ))}
                  <select
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value as 'todos' | ScholarlyWork['topicTag'])}
                    aria-label="Filtrar por tema"
                    className="h-7 rounded border border-border-strong bg-obsidian px-2 font-mono text-[10px] text-ink-muted"
                  >
                    <option value="todos">Todos los temas</option>
                    {Object.entries(TOPIC_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl} ({data.countsByTopic[k as ScholarlyWork['topicTag']]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="max-h-[540px] divide-y divide-border-hairline overflow-auto">
                {filteredWorks.map((w) => (
                  <div key={w.id} className="p-4 hover:bg-obsidian/35">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-teal">
                        {WORK_PLATFORM_LABEL[w.platform]} · {TOPIC_LABELS[w.topicTag]}
                        {w.year ? ` · ${w.year}` : ''}
                      </span>
                      <span className="text-ink-subtle">{w.type}</span>
                    </div>
                    <a
                      href={w.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-start gap-1 text-sm font-medium text-ink hover:text-gold"
                    >
                      <span>{w.title}</span>
                      <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-subtle" />
                    </a>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-ink-subtle">
                        {w.doi ? `DOI: ${w.doi}` : 'Registro directo en ORCID'}
                      </span>
                      <div className="flex gap-1.5">
                        {(['apa', 'bibtex', 'ris'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => void handleCite(w, fmt)}
                            className="rounded border border-border-strong bg-obsidian px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted hover:border-gold hover:text-gold-soft"
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
                {filteredWorks.length === 0 && (
                  <div className="p-10 text-center text-sm text-ink-muted">
                    No hay obras que coincidan con el filtro seleccionado.
                  </div>
                )}
              </div>
              <div className="border-t border-border-hairline px-4 py-2.5 text-xs text-ink-subtle">
                Mostrando {filteredWorks.length} de {data.works.length} obras reales verificadas
              </div>
            </div>

            {selectedCitation && (
              <div className="h-fit rounded-lg border border-gold/40 bg-surface p-5">
                <div className="flex items-center justify-between border-b border-border-hairline pb-3">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase text-gold-soft">
                    <BookMarked className="h-4 w-4" /> Cita {selectedCitation.format.toUpperCase()}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCitation(null)}
                    className="text-xs text-ink-subtle hover:text-ink"
                  >
                    Cerrar
                  </button>
                </div>
                <p className="mt-3 text-xs text-ink-muted">{selectedCitation.workTitle}</p>
                <pre className="mt-3 whitespace-pre-wrap break-all rounded border border-border-strong bg-obsidian p-3 font-mono text-[11px] leading-5 text-ink">
                  {selectedCitation.citation}
                </pre>
                <button
                  type="button"
                  onClick={() => void handleCopyCitation()}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded bg-gold text-xs font-semibold text-obsidian hover:bg-gold-soft"
                >
                  <Copy className="h-3.5 w-3.5" /> {copied ? 'Copiado al portapapeles' : 'Copiar cita'}
                </button>
              </div>
            )}
          </div>

          {/* Disambiguation Guard + OSF Live Nodes */}
          <div className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-soft">
                <Filter className="h-4 w-4" /> Filtro anti-falsos positivos (OpenAIRE / Zenodo)
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Verifica si un título o resumen corresponde realmente a TAMV Online Network o a acrónimos biomédicos
                ajenos (ej. virus Tamiami/Tamdy, test TAMV-I o Doppler TAMV).
              </p>
              <form onSubmit={(e) => void handleDisambiguate(e)} className="mt-3 space-y-2.5">
                <textarea
                  value={disText}
                  onChange={(e) => setDisText(e.target.value)}
                  rows={2}
                  className="w-full rounded border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink outline-none focus:border-teal"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-2 rounded border border-teal/50 bg-teal/10 px-4 text-xs font-medium text-teal hover:bg-teal/20"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Evaluar autenticidad
                </button>
              </form>
              {disResult && (
                <div
                  className={`mt-3 rounded border p-3 text-xs ${
                    disResult.verdict === 'FALSO_POSITIVO'
                      ? 'border-crimson/40 bg-crimson/10 text-[#FCA5A5]'
                      : disResult.verdict === 'AUTENTICO_TAMV'
                        ? 'border-teal/40 bg-teal/10 text-teal'
                        : 'border-gold/40 bg-gold/10 text-gold-soft'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono font-semibold">
                    {disResult.verdict === 'FALSO_POSITIVO' ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {disResult.verdict}
                  </div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px]">
                    {disResult.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-xs font-mono uppercase tracking-wider text-teal">Nodos públicos verificados en OSF</div>
              <ul className="mt-3 space-y-2.5">
                {data.osfNodes.map((n) => (
                  <li key={n.id} className="rounded border border-border-hairline bg-obsidian/55 p-3 text-xs">
                    <div className="flex items-center justify-between font-mono text-[10px] text-ink-subtle">
                      <span className="text-gold-soft">OSF:{n.id}</span>
                      <span>{n.createdAt}</span>
                    </div>
                    <a
                      href={n.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-start gap-1 text-ink hover:text-teal"
                    >
                      <span>{n.title}</span>
                      <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-subtle" />
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border-hairline pt-3 text-[11px] leading-4 text-ink-subtle">
                {data.honestBoundary}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
