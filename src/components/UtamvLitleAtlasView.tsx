import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Fingerprint,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Network,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { ulaApi, type AtlasFreezeCriteria, type UlaSnapshot } from '../lib/ulaApi';

type MainTab = 'utamv' | 'litle' | 'atlas' | 'repos';

const FREEZE_LABELS: Record<keyof AtlasFreezeCriteria, string> = {
  classified: 'Clasificado',
  integration_contract_defined: 'Contrato definido',
  tests_documented: 'Pruebas documentadas',
  critical_blockers_closed: 'Sin bloqueadores críticos',
  closure_review_approved: 'Revisión de cierre aprobada',
};

const RFC_BADGE: Record<string, string> = {
  Implemented: 'border-teal/40 bg-teal/10 text-teal',
  Accepted: 'border-gold/40 bg-gold/10 text-gold-soft',
  Proposed: 'border-border-strong bg-obsidian text-ink-muted',
  Draft: 'border-border-hairline bg-obsidian/60 text-ink-subtle',
};

export function UtamvLitleAtlasView() {
  const [tab, setTab] = useState<MainTab>('utamv');
  const [data, setData] = useState<UlaSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // UTAMV
  const [trackFilter, setTrackFilter] = useState<string>('todos');
  const [holderName, setHolderName] = useState('Titular TAMV');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; text: string } | null>(null);

  // LITLE
  const [litleTitle, setLitleTitle] = useState('');
  const [litleType, setLitleType] = useState('SW');
  const [litleAi, setLitleAi] = useState(false);
  const [litleChain, setLitleChain] = useState(true);
  const [rfcSearch, setRfcSearch] = useState('');

  // ATLAS
  const [atlasConf, setAtlasConf] = useState(0.68);
  const [atlasEnt, setAtlasEnt] = useState(1.2);
  const [policyOut, setPolicyOut] = useState<{ decision: string; reason: string } | null>(null);
  const [newEntName, setNewEntName] = useState('');
  const [newEntType, setNewEntType] = useState('module');
  const [newEntFed, setNewEntFed] = useState('cognition');
  const [newEntDesc, setNewEntDesc] = useState('');
  const [newEntDep, setNewEntDep] = useState('TAMV.ECO.LEDGER.BOOKPI.V1');

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      setData(await ulaApi.getState());
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo cargar UTAMV · LITLE · ATLAS.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const visibleModules = useMemo(() => {
    if (!data) return [];
    if (trackFilter === 'todos') return data.utamv.modules;
    return data.utamv.modules.filter((m) => m.track === trackFilter);
  }, [data, trackFilter]);

  const visibleRfcs = useMemo(() => {
    if (!data) return [];
    const q = rfcSearch.trim().toLowerCase();
    if (!q) return data.litle.rfcs;
    return data.litle.rfcs.filter((r) => `${r.id} ${r.title} ${r.category} ${r.status}`.toLowerCase().includes(q));
  }, [data, rfcSearch]);

  async function handleToggleMod(id: string) {
    setErr(null);
    try {
      const res = await ulaApi.toggleModule(id);
      setData(res.state);
      setMsg(`Progreso actualizado · Nivel actual: ${res.level}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al actualizar progreso.');
    }
  }

  async function handleIssueCert(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const res = await ulaApi.issueCert(holderName);
      setData(res.state);
      setVerifyCode(res.certificate.csv);
      setMsg(`Certificado local emitido: ${res.certificate.csv} (${res.certificate.level}).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al emitir certificado.');
    }
  }

  async function handleVerifyCert(e: React.FormEvent) {
    e.preventDefault();
    setVerifyResult(null);
    try {
      const res = await ulaApi.verifyCert(verifyCode);
      setVerifyResult(
        res.valid && res.certificate
          ? {
              valid: true,
              text: `Válido · ${res.certificate.holderName} · ${res.certificate.level} · ${res.certificate.completedModuleIds.length} módulos`,
            }
          : { valid: false, text: res.error || 'Código no encontrado o integridad inválida.' }
      );
    } catch (e) {
      setVerifyResult({ valid: false, text: e instanceof Error ? e.message : 'Error de verificación.' });
    }
  }

  async function handleGenLitleId(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const res = await ulaApi.generateLitleId({
        title: litleTitle,
        workType: litleType,
        aiAssisted: litleAi,
        hasEvidenceChain: litleChain,
      });
      setData(res.state);
      setLitleTitle('');
      setMsg(`Identificador registrado: ${res.record.litleId}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al generar LITLE-ID.');
    }
  }

  async function handleToggleFreeze(repo: string, criterion: keyof AtlasFreezeCriteria) {
    setErr(null);
    try {
      const res = await ulaApi.toggleFreeze(repo, criterion);
      setData(res.state);
      setMsg(`${repo}: estado actualizado a ${res.module.moduleState.toUpperCase()}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al actualizar criterio Freeze.');
    }
  }

  async function handleEvalPolicy() {
    setErr(null);
    try {
      const res = await ulaApi.evaluateAtlasPolicy(atlasConf, atlasEnt);
      setPolicyOut({ decision: res.decision, reason: res.reason });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al evaluar política ATLAS.');
    }
  }

  async function handleRegisterEntity(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const res = await ulaApi.registerAtlasEntity({
        canonicalId: newEntName,
        type: newEntType,
        federation: newEntFed,
        description: newEntDesc,
        dependsOn: newEntDep,
      });
      setData(res.state);
      setNewEntName('');
      setNewEntDesc('');
      setMsg(`Entidad registrada en ontología ATLAS: ${res.entity.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al registrar entidad.');
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 border-b border-border-hairline pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-gold-soft">
              <Layers className="h-4 w-4" /> Consolidación real de 13 repositorios OsoPanda1
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              UTAMV · LITLE · ATLAS
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-muted">
              Implementación unificada del campus formativo <strong className="text-ink">UTAMV (Método 4L)</strong>, la
              capa de confianza e identificadores <strong className="text-ink">LITLE Trust Fabric</strong> y el registro
              ontológico y Freeze modular de <strong className="text-ink">ATLAS</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3.5 text-xs font-mono text-ink-muted hover:border-teal hover:text-teal"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Recargar
          </button>
        </div>

        {/* Summary KPI Strip */}
        {data && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">UTAMV · Módulos</div>
              <div className="mt-1 font-mono text-xl text-ink">
                {data.utamv.completedModuleIds.length} / {data.utamv.modules.length}
                <span className="ml-2 text-xs text-teal">{data.utamv.progressPct}%</span>
              </div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">LITLE · Especificaciones</div>
              <div className="mt-1 font-mono text-xl text-ink">{data.litle.rfcs.length} RFCs</div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">ATLAS · Ontología CSP-α</div>
              <div className="mt-1 font-mono text-xl text-ink">
                {data.atlas.entities.length} <span className="text-xs text-ink-subtle">ent.</span> · {data.atlas.edges.length}{' '}
                <span className="text-xs text-ink-subtle">rel.</span>
              </div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-4 py-3">
              <div className="text-[11px] text-ink-subtle">Repos integrados</div>
              <div className="mt-1 font-mono text-xl text-gold-soft">{data.sourceRepos.length}</div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              { id: 'utamv', label: 'UTAMV · Método 4L', icon: GraduationCap },
              { id: 'litle', label: 'LITLE · Trust Fabric', icon: Fingerprint },
              { id: 'atlas', label: 'ATLAS · Ontología & Freeze', icon: Network },
              { id: 'repos', label: '13 Repos origen', icon: GitBranch },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setMsg(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-medium transition ${
                tab === t.id
                  ? 'border-gold bg-gold/15 text-gold-soft'
                  : 'border-border-hairline bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
              }`}
            >
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {err && (
        <div role="alert" className="mb-5 rounded-md border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm text-[#FCA5A5]">
          {err}
        </div>
      )}
      {msg && (
        <div role="status" className="mb-5 flex items-center gap-2 rounded-md border border-teal/40 bg-teal/10 px-4 py-3 text-sm text-teal">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-20 text-sm font-mono text-ink-muted">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin text-gold" /> Cargando UTAMV · LITLE · ATLAS...
        </div>
      )}

      {/* ─── TAB 1: UTAMV · MÉTODO 4L ─── */}
      {data && tab === 'utamv' && (
        <div className="space-y-6">
          {/* 4L + A.P.E.X. */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-teal">Método 4L (metodo4l)</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {data.utamv.layers4L.map((l) => (
                  <div key={l.num} className="rounded-md border border-border-hairline bg-obsidian/60 p-3">
                    <div className="font-mono text-xs text-gold-soft">0{l.num}. {l.title}</div>
                    <p className="mt-1 text-xs leading-5 text-ink-muted">{l.desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-gold-soft">Metodología A.P.E.X. & Rutas</div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {data.utamv.apex.map((a) => (
                  <div key={a.letter} className="rounded-md border border-border-hairline bg-obsidian/60 p-2.5 text-center">
                    <div className="font-display text-xl font-bold text-teal">{a.letter}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-ink">{a.label}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {data.utamv.tracks.map((tr) => (
                  <div key={tr.id} className="border-l-2 border-gold/60 pl-2.5 text-xs">
                    <div className="font-medium text-ink">{tr.title}</div>
                    <div className="text-[11px] text-ink-muted">{tr.outcome}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.45fr_0.55fr]">
            {/* Interactive Modules */}
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-ink">Malla curricular consolidada</h2>
                  <p className="text-xs text-ink-muted">Nivel actual: <span className="text-teal">{data.utamv.currentLevel}</span></p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'todos', label: 'Todos (19)' },
                    { id: 'campus_4l', label: 'Campus 4L (10)' },
                    { id: 'academic_core', label: 'Core (2)' },
                    { id: 'access_academy', label: 'Access (6)' },
                    { id: 'musica_ia', label: 'Música IA (1)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTrackFilter(f.id)}
                      className={`rounded border px-2.5 py-1 font-mono text-[10px] ${
                        trackFilter === f.id
                          ? 'border-teal bg-teal/15 text-teal'
                          : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 divide-y divide-border-hairline max-h-[520px] overflow-auto">
                {visibleModules.map((mod) => {
                  const done = data.utamv.completedModuleIds.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => void handleToggleMod(mod.id)}
                      className="flex w-full items-start gap-3 py-3 text-left transition hover:bg-obsidian/40 px-2 rounded"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          done ? 'border-teal bg-teal text-obsidian' : 'border-border-strong bg-obsidian'
                        }`}
                      >
                        {done && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] text-ink-subtle">{mod.id}</span>
                          <span className={`text-sm font-medium ${done ? 'text-teal' : 'text-ink'}`}>{mod.title}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted">{mod.desc}</p>
                        <div className="mt-1 flex flex-wrap gap-3 font-mono text-[10px] text-ink-subtle">
                          <span>Evidencia: {mod.keyAsset}</span>
                          <span>{mod.estimatedHours} h</span>
                          <span>Fuente: {mod.sourceRepo}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Certificates + Scholarly Endpoints */}
            <div className="space-y-5">
              <div className="rounded-lg border border-border-hairline bg-surface p-5">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-soft">
                  <Award className="h-4 w-4" /> Certificado local CSV / SHA-256
                </div>
                <form onSubmit={(e) => void handleIssueCert(e)} className="mt-3 space-y-2.5">
                  <input
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="Nombre del titular"
                    className="h-9 w-full rounded border border-border-strong bg-obsidian px-3 text-xs text-ink outline-none focus:border-gold"
                  />
                  <button
                    type="submit"
                    className="w-full h-9 rounded bg-gold text-xs font-semibold text-obsidian hover:bg-gold-soft"
                  >
                    Emitir certificado ({data.utamv.completedModuleIds.length} mód.)
                  </button>
                </form>

                <form onSubmit={(e) => void handleVerifyCert(e)} className="mt-4 space-y-2 border-t border-border-hairline pt-3">
                  <input
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value)}
                    placeholder="Código CSV o UTAMV-CERT-..."
                    className="h-9 w-full rounded border border-border-strong bg-obsidian px-3 font-mono text-xs text-ink outline-none focus:border-teal"
                  />
                  <button
                    type="submit"
                    className="w-full h-9 rounded border border-teal/50 bg-teal/10 text-xs font-medium text-teal hover:bg-teal/20"
                  >
                    Verificar integridad CSV
                  </button>
                  {verifyResult && (
                    <p className={`text-xs ${verifyResult.valid ? 'text-teal' : 'text-[#FCA5A5]'}`}>
                      {verifyResult.text}
                    </p>
                  )}
                </form>

                {data.utamv.certificates.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-border-hairline pt-3 text-[11px]">
                    {data.utamv.certificates.slice(0, 4).map((c) => (
                      <li key={c.certId} className="rounded border border-border-hairline bg-obsidian/60 p-2">
                        <div className="font-mono text-teal">{c.csv}</div>
                        <div className="text-ink-muted">{c.holderName} · {c.level}</div>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-[10px] leading-4 text-ink-subtle">
                  Verificación local con SHA-256 y BookPI; no representa título RVOE oficial.
                </p>
              </div>

              <div className="rounded-lg border border-border-hairline bg-surface p-5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-ink-subtle">
                  Endpoints Open Science (utamv-campus)
                </div>
                <ul className="mt-2.5 space-y-2 text-xs">
                  {data.utamv.scholarlyEndpoints.map((ep) => (
                    <li key={ep.name} className="border-b border-border-hairline/60 pb-2 last:border-0">
                      <div className="font-medium text-ink">{ep.name}</div>
                      <div className="font-mono text-[10px] text-ink-subtle truncate">{ep.url}</div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: LITLE · TRUST FABRIC ─── */}
      {data && tab === 'litle' && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
            {/* LITLE-ID Generator */}
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-teal">
                <Fingerprint className="h-4 w-4" /> Generador LITLE-ID (RFC-0001 / RFC-0002)
              </div>
              <form onSubmit={(e) => void handleGenLitleId(e)} className="mt-4 space-y-3">
                <input
                  value={litleTitle}
                  onChange={(e) => setLitleTitle(e.target.value)}
                  required
                  placeholder="Título de la obra, dataset o módulo..."
                  className="h-10 w-full rounded border border-border-strong bg-obsidian px-3 text-sm text-ink outline-none focus:border-teal"
                />
                <select
                  value={litleType}
                  onChange={(e) => setLitleType(e.target.value)}
                  className="h-10 w-full rounded border border-border-strong bg-obsidian px-2 text-sm text-ink outline-none focus:border-teal"
                >
                  {data.litle.workTypes.map((wt) => (
                    <option key={wt.code} value={wt.code}>
                      {wt.code} — {wt.label}
                    </option>
                  ))}
                </select>
                <div className="flex gap-4 text-xs text-ink-muted">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={litleAi} onChange={(e) => setLitleAi(e.target.checked)} />
                    Asistido por IA
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={litleChain} onChange={(e) => setLitleChain(e.target.checked)} />
                    Cadena de evidencia
                  </label>
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded bg-gold text-xs font-semibold text-obsidian hover:bg-gold-soft"
                >
                  <Plus className="h-3.5 w-3.5" /> Registrar identificador durable
                </button>
              </form>

              <ul className="mt-4 max-h-60 space-y-2 overflow-auto border-t border-border-hairline pt-4">
                {data.litle.identifiers.map((rec) => (
                  <li key={rec.litleId} className="rounded border border-border-hairline bg-obsidian/60 p-2.5 text-xs">
                    <div className="font-mono text-teal break-all">{rec.litleId}</div>
                    <div className="mt-0.5 text-ink">{rec.title}</div>
                    <div className="mt-1 font-mono text-[10px] text-ink-subtle">
                      SHA-256: {rec.sha256}… · IA: {rec.aiAssisted ? 'declarada' : 'no'}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Sanctions MCF + CiteMesh */}
            <div className="space-y-5">
              <div className="rounded-lg border border-border-hairline bg-surface p-5">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-soft">
                  <Scale className="h-4 w-4" /> Constitución MCF · Sanciones ({data.litle.constitutionId})
                </div>
                <div className="mt-3 divide-y divide-border-hairline">
                  {data.litle.sanctions.map((s) => (
                    <div key={s.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-ink">
                          {s.id} · {s.nombre}
                        </span>
                        <span className="font-mono text-[10px] text-ink-subtle">
                          {s.gravedad} · {s.apelable ? 'apelable' : 'sin apelación'}
                        </span>
                      </div>
                      <p className="mt-1 text-ink-muted">{s.procedimiento}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border-hairline bg-surface p-5">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-teal">
                  <BookOpen className="h-4 w-4" /> Dominios WikiTAMV (citemesh-roots)
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {data.litle.citemeshDomains.map((d) => (
                    <div key={d.id} className="rounded border border-border-hairline bg-obsidian/50 px-3 py-2 text-xs">
                      <div className="font-medium text-ink">{d.title}</div>
                      <div className="font-mono text-[10px] text-ink-subtle truncate">{d.source}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 19 RFC Index */}
          <div className="rounded-lg border border-border-hairline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
              <h2 className="font-display text-xl font-semibold text-ink">
                Índice de especificaciones LITLE (19 RFCs reales)
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
                <input
                  value={rfcSearch}
                  onChange={(e) => setRfcSearch(e.target.value)}
                  placeholder="Filtrar RFC, categoría o estado..."
                  className="h-9 w-full rounded border border-border-strong bg-obsidian pl-8 pr-3 text-xs text-ink outline-none focus:border-teal"
                />
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleRfcs.map((r) => (
                <div key={r.id} className="rounded-md border border-border-hairline bg-obsidian/50 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-ink">{r.id}</span>
                    <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${RFC_BADGE[r.status] ?? ''}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="mt-1.5 font-medium text-ink">{r.title}</div>
                  <p className="mt-1 text-[11px] leading-4 text-ink-muted">{r.abstract}</p>
                  <div className="mt-1.5 font-mono text-[10px] text-ink-subtle">{r.category}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 3: ATLAS · ONTOLOGÍA & FREEZE ─── */}
      {data && tab === 'atlas' && (
        <div className="space-y-6">
          {/* Readiness bars + Decision Policy */}
          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-teal">
                Madurez realista (tamv-core-atlas/docs/atlas-kernel-spec.json)
              </div>
              <div className="mt-4 space-y-2.5">
                {Object.entries(data.atlas.readiness).map(([k, val]) => (
                  <div key={k} className="text-xs">
                    <div className="flex justify-between font-mono">
                      <span className="text-ink-muted">{k.replace(/_/g, ' ')}</span>
                      <span className="text-ink">{Math.round(val * 100)}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded bg-obsidian">
                      <div
                        className={`h-full ${val >= 0.75 ? 'bg-teal' : val >= 0.55 ? 'bg-gold' : 'bg-[#F87171]'}`}
                        style={{ width: `${Math.round(val * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-soft">
                <ShieldCheck className="h-4 w-4" /> Evaluador Decision Policy ATLAS
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Umbrales: ejecutar si confianza ≥ 0.60 y entropía ≤ 1.50; revisión humana [0.40, 0.60); bloqueo &lt; 0.40.
              </p>
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <div className="flex justify-between font-mono">
                    <span className="text-ink-muted">Confianza epistémica</span>
                    <span className="text-teal">{atlasConf.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={atlasConf}
                    onChange={(e) => setAtlasConf(Number(e.target.value))}
                    className="mt-1 w-full accent-teal"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-mono">
                    <span className="text-ink-muted">Entropía de Shannon</span>
                    <span className="text-gold-soft">{atlasEnt.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.05}
                    value={atlasEnt}
                    onChange={(e) => setAtlasEnt(Number(e.target.value))}
                    className="mt-1 w-full accent-gold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleEvalPolicy()}
                  className="h-9 w-full rounded bg-gold text-xs font-semibold text-obsidian hover:bg-gold-soft"
                >
                  Evaluar decisión ATLAS
                </button>
                {policyOut && (
                  <div
                    className={`rounded border p-3 ${
                      policyOut.decision === 'EXECUTE'
                        ? 'border-teal/40 bg-teal/10 text-teal'
                        : policyOut.decision === 'BLOCK'
                          ? 'border-crimson/40 bg-crimson/10 text-[#FCA5A5]'
                          : 'border-gold/40 bg-gold/10 text-gold-soft'
                    }`}
                  >
                    <div className="font-mono font-semibold">{policyOut.decision}</div>
                    <p className="mt-1 text-[11px]">{policyOut.reason}</p>
                  </div>
                )}
              </div>
              <div className="mt-4 border-t border-border-hairline pt-3 font-mono text-[10px] text-ink-subtle">
                Anubis v{data.atlas.anubisReference.version} · ORCID {data.atlas.anubisReference.orcid} · DOI{' '}
                {data.atlas.anubisReference.doi}
              </div>
            </div>
          </div>

          {/* Freeze Governance Index */}
          <div className="rounded-lg border border-border-hairline bg-surface p-5">
            <h2 className="font-display text-xl font-semibold text-ink">
              Gobernanza de Freeze Modular (tamv-atlas · 5 criterios)
            </h2>
            <div className="mt-4 space-y-3">
              {data.atlas.freezeModules.map((fm) => (
                <div key={fm.repo} className="rounded-md border border-border-hairline bg-obsidian/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-semibold text-ink">{fm.repo}</span>
                      <span className="ml-2 font-mono text-[10px] text-ink-subtle">{fm.federation}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${
                        fm.moduleState === 'frozen'
                          ? 'border-teal/40 bg-teal/10 text-teal'
                          : 'border-gold/40 bg-gold/10 text-gold-soft'
                      }`}
                    >
                      {fm.moduleState === 'frozen' ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {fm.moduleState.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(Object.keys(FREEZE_LABELS) as Array<keyof AtlasFreezeCriteria>).map((k) => {
                      const active = fm.criteria[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => void handleToggleFreeze(fm.repo, k)}
                          className={`rounded border px-2.5 py-1 text-[11px] transition ${
                            active
                              ? 'border-teal/40 bg-teal/15 text-teal'
                              : 'border-border-strong bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {active ? '✓ ' : '○ '}
                          {FREEZE_LABELS[k]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ontology Entities + Register */}
          <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
            <div className="rounded-lg border border-border-hairline bg-surface p-5">
              <h2 className="font-display text-xl font-semibold text-ink">
                Entidades canónicas CSP-α ({data.atlas.entities.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {data.atlas.entities.map((ent) => (
                  <div key={ent.id} className="rounded-md border border-border-hairline bg-obsidian/50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-teal">{ent.canonicalId}</span>
                      <span className="font-mono text-[10px] text-ink-subtle">{ent.type} · {ent.federation}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-ink-subtle break-all">{ent.id}</div>
                    <p className="mt-1.5 text-ink-muted">{ent.description}</p>
                    <div className="mt-1.5 font-mono text-[10px] text-ink-subtle">hash: {ent.hash}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="h-fit rounded-lg border border-border-hairline bg-surface p-5">
              <h3 className="font-display text-lg font-semibold text-ink">Registrar entidad en ATLAS</h3>
              <form onSubmit={(e) => void handleRegisterEntity(e)} className="mt-3 space-y-3 text-xs">
                <input
                  value={newEntName}
                  onChange={(e) => setNewEntName(e.target.value)}
                  required
                  placeholder="canonicalId (ej. Metodo4LCore)"
                  className="h-9 w-full rounded border border-border-strong bg-obsidian px-3 font-mono text-ink outline-none focus:border-teal"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newEntType}
                    onChange={(e) => setNewEntType(e.target.value)}
                    className="h-9 rounded border border-border-strong bg-obsidian px-2 text-ink"
                  >
                    {['module', 'protocol', 'service', 'document', 'ai', 'ledger', 'guardian', 'doctrine', 'node'].map(
                      (t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      )
                    )}
                  </select>
                  <select
                    value={newEntFed}
                    onChange={(e) => setNewEntFed(e.target.value)}
                    className="h-9 rounded border border-border-strong bg-obsidian px-2 text-ink"
                  >
                    {['cognition', 'governance', 'economy', 'defense', 'infra', 'identity', 'education'].map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <select
                  value={newEntDep}
                  onChange={(e) => setNewEntDep(e.target.value)}
                  className="h-9 w-full rounded border border-border-strong bg-obsidian px-2 font-mono text-[11px] text-ink"
                >
                  <option value="">Sin dependencia</option>
                  {data.atlas.entities.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      Depende de: {ent.canonicalId}
                    </option>
                  ))}
                </select>
                <textarea
                  value={newEntDesc}
                  onChange={(e) => setNewEntDesc(e.target.value)}
                  rows={2}
                  placeholder="Descripción breve..."
                  className="w-full rounded border border-border-strong bg-obsidian px-3 py-2 text-ink outline-none focus:border-teal"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded bg-gold font-semibold text-obsidian hover:bg-gold-soft"
                >
                  <Plus className="h-3.5 w-3.5" /> Registrar entidad
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 4: 13 SOURCE REPOS ─── */}
      {data && tab === 'repos' && (
        <div className="overflow-hidden rounded-lg border border-border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border-hairline bg-obsidian font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
              <tr>
                <th className="px-4 py-3">Pilar</th>
                <th className="px-4 py-3">Repositorio OsoPanda1</th>
                <th className="px-4 py-3">Elementos implementados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {data.sourceRepos.map((sr) => (
                <tr key={sr.name} className="hover:bg-obsidian/40">
                  <td className="px-4 py-3 font-mono font-semibold text-gold-soft">{sr.pillar}</td>
                  <td className="px-4 py-3">
                    <a
                      href={sr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-teal hover:underline"
                    >
                      {sr.name} <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{sr.contribution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
