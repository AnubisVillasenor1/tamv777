import { useState } from 'react';
import { Activity, AlertCircle, ArrowUpRight, CheckCircle2, Clock3, GitFork, RefreshCw, ShieldCheck, Star, Users } from 'lucide-react';
import { analyzeGitHubProfile, type GitHubProfilePayload, type GitHubRepositoryPayload, type ProfileAuditResult } from '../lib/analisisPerfil';

const QUICK_USERS = ['AnubisVillasenor1', 'OsoPanda1'];

async function fetchGitHubJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal,
    cache: 'no-store',
  });
  if (response.status === 404) throw new Error('No se encontró ese perfil público.');
  if (response.status === 403 || response.status === 429) throw new Error('GitHub limitó temporalmente las consultas públicas. Espera y vuelve a intentarlo.');
  if (!response.ok) throw new Error(`GitHub respondió con HTTP ${response.status}.`);
  return response.json() as Promise<T>;
}

function fmt(value: number) {
  return new Intl.NumberFormat('es-MX').format(value);
}
function fmtDate(value: string | null) {
  return value ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : 'Sin datos';
}

export function ProfileAuditView() {
  const [username, setUsername] = useState('AnubisVillasenor1');
  const [result, setResult] = useState<ProfileAuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function analyze(loginValue = username) {
    const login = loginValue.trim();
    if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) {
      setError('El usuario no cumple el formato válido de GitHub.');
      setResult(null);
      return;
    }
    setUsername(login);
    setLoading(true);
    setError(null);
    setResult(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const encoded = encodeURIComponent(login);
      const [profile, repositories] = await Promise.all([
        fetchGitHubJson<GitHubProfilePayload>(`https://api.github.com/users/${encoded}`, controller.signal),
        fetchGitHubJson<GitHubRepositoryPayload[]>(`https://api.github.com/users/${encoded}/repos?per_page=100&sort=updated&type=owner`, controller.signal),
      ]);
      if (!Array.isArray(repositories)) throw new Error('GitHub devolvió un formato de repositorios inesperado.');
      setResult(analyzeGitHubProfile(profile, repositories.slice(0, 100)));
    } catch (cause) {
      setError(cause instanceof Error && cause.name === 'AbortError'
        ? 'La consulta excedió el límite de 8 segundos. Intenta de nuevo.'
        : cause instanceof Error ? cause.message : 'No se pudo consultar GitHub.');
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-border-hairline pb-7">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-teal">
          <ShieldCheck className="h-4 w-4" /> Auditoría pública · Motor determinista
        </div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Análisis de perfil GitHub</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink-muted">
          Evalúa señales públicas de presentación, documentación, descubribilidad y mantenimiento. No requiere token y no modifica repositorios ni perfiles.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
        <div className="h-fit rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
          <label htmlFor="profile-audit-user" className="text-xs font-mono uppercase tracking-wider text-ink-muted">Usuario de GitHub</label>
          <form className="mt-2 flex gap-2" onSubmit={event => { event.preventDefault(); void analyze(); }}>
            <input id="profile-audit-user" value={username} onChange={event => setUsername(event.target.value)}
              maxLength={39} autoComplete="off" spellCheck={false} placeholder="octocat"
              className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-obsidian px-3 font-mono text-sm text-ink outline-none focus:border-teal" />
            <button type="submit" disabled={loading}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-gold px-4 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:cursor-wait disabled:opacity-60">
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
              {loading ? 'Analizando' : 'Analizar'}
            </button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_USERS.map(login => <button key={login} type="button" disabled={loading} onClick={() => { setUsername(login); void analyze(login); }}
              className="rounded-md border border-border-hairline px-3 py-2 font-mono text-[11px] text-ink-muted hover:border-teal hover:text-teal disabled:opacity-50">@{login}</button>)}
          </div>
          <div className="mt-5 border-l-2 border-gold/70 pl-3 text-xs leading-5 text-ink-subtle">
            La API pública de GitHub tiene límites por IP. Esta vista consulta como máximo 100 repositorios por análisis; no equivale a una auditoría de seguridad.
          </div>
          {error && <div role="alert" className="mt-5 rounded-md border border-crimson/40 bg-crimson/10 p-4 text-sm text-[#FCA5A5]">
            <div className="flex items-center gap-2 font-semibold"><AlertCircle className="h-4 w-4" /> No se completó el análisis</div>
            <p className="mt-2 leading-5">{error}</p>
            <button type="button" onClick={() => void analyze()} className="mt-3 underline underline-offset-4">Reintentar</button>
          </div>}
        </div>

        <div className="min-w-0">
          {loading && <div role="status" className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-border-hairline bg-surface p-8 text-center">
            <RefreshCw className="h-7 w-7 animate-spin text-gold" />
            <p className="mt-4 font-mono text-xs uppercase tracking-wider text-ink-muted">Consultando API pública de GitHub</p>
            <p className="mt-2 text-xs text-ink-subtle">Tiempo máximo: 8 segundos</p>
          </div>}
          {!loading && !result && !error && <div className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface/40 p-8 text-center">
            <Activity className="h-8 w-8 text-ink-subtle" />
            <h2 className="mt-4 font-display text-xl font-semibold">Informe en vivo</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">Introduce un usuario y ejecuta el análisis para generar métricas y recomendaciones basadas en datos públicos.</p>
          </div>}
          {result && !loading && <div className="overflow-hidden rounded-lg border border-border-hairline bg-surface">
            <div className="flex flex-col gap-5 border-b border-border-hairline p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider text-teal">Informe calculado · {fmtDate(result.generatedAt)}</div>
                <h2 className="mt-2 truncate font-display text-2xl font-semibold text-ink">{result.profile.name || result.profile.login}</h2>
                <a href={result.profile.htmlUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-mono text-ink-muted underline underline-offset-4 hover:text-gold">@{result.profile.login}<ArrowUpRight className="h-3 w-3" /></a>
                {result.profile.bio && <p className="mt-3 max-w-xl text-sm leading-5 text-ink-muted">{result.profile.bio}</p>}
              </div>
              <div className="flex items-center gap-4">
                <div className="relative grid h-24 w-24 shrink-0 place-items-center rounded-full border-4 border-border-strong">
                  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="7" />
                    <circle cx="50" cy="50" r="43" fill="none" stroke="#2DD4BF" strokeWidth="7" strokeDasharray={2 * Math.PI * 43} strokeDashoffset={2 * Math.PI * 43 * (1 - result.score.value / 100)} strokeLinecap="round" />
                  </svg>
                  <span className="font-mono text-2xl font-semibold text-ink">{result.score.value}</span>
                </div>
                <div><div className="text-xs font-mono uppercase tracking-wider text-ink-muted">Índice público / 100</div><div className="mt-2 text-sm text-ink">{result.score.passedChecks} de {result.score.totalChecks} controles</div></div>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-border-hairline sm:grid-cols-4">
              {[
                { label: 'Repos propios', value: result.metrics.ownedNonForkNonArchivedRepositories, icon: Activity },
                { label: 'Estrellas', value: result.metrics.starsAcrossAnalyzedRepositories, icon: Star },
                { label: 'Seguidores', value: result.profile.followers, icon: Users },
                { label: 'Forks', value: result.metrics.forksAcrossAnalyzedRepositories, icon: GitFork },
              ].map(metric => <div key={metric.label} className="border-b border-r border-border-hairline p-4 last:border-r-0 sm:border-b-0">
                <metric.icon className="h-4 w-4 text-gold" /><div className="mt-3 text-xs text-ink-subtle">{metric.label}</div><div className="mt-1 font-mono text-2xl tabular-nums text-ink">{fmt(metric.value)}</div>
              </div>)}
            </div>

            <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
              <div>
                <h3 className="font-display text-lg font-semibold">Señales observadas</h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div><dt className="text-xs text-ink-subtle">Lenguajes</dt><dd className="mt-1 flex flex-wrap gap-1.5">{result.metrics.languages.length ? result.metrics.languages.map(language => <span key={language} className="rounded border border-border-hairline px-2 py-1 text-xs text-ink-muted">{language}</span>) : <span className="text-ink-muted">Sin datos</span>}</dd></div>
                  <div><dt className="text-xs text-ink-subtle">Último push</dt><dd className="mt-1 flex items-center gap-2 text-ink-muted"><Clock3 className="h-3.5 w-3.5" />{fmtDate(result.metrics.lastPushAt)}</dd></div>
                  <div><dt className="text-xs text-ink-subtle">Cuenta creada</dt><dd className="mt-1 text-ink-muted">{fmtDate(result.profile.createdAt)}{result.profile.accountAgeDays !== null ? ` · ${fmt(result.profile.accountAgeDays)} días` : ''}</dd></div>
                  <div><dt className="text-xs text-ink-subtle">Repositorios reportados / analizados</dt><dd className="mt-1 text-ink-muted">{fmt(result.profile.publicRepositoriesReported)} / {fmt(result.metrics.repositoriesAnalyzed)}</dd></div>
                </dl>
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold">Recomendaciones prioritarias</h3>
                <ul className="mt-4 space-y-3">{result.recommendations.slice(0, 4).map(item => <li key={item.id} className="border-l-2 border-border-strong pl-3">
                  <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-ink">{item.label}</p><span className="shrink-0 font-mono text-[10px] text-ink-subtle">+{item.impact} pt</span></div>
                  <p className="mt-1 text-xs leading-5 text-ink-muted">{item.advice}</p>
                </li>)}{result.recommendations.length === 0 && <li className="flex items-center gap-2 text-sm text-teal"><CheckCircle2 className="h-4 w-4" />Todos los controles de esta rúbrica se cumplen.</li>}</ul>
              </div>
            </div>

            <details className="border-t border-border-hairline">
              <summary className="cursor-pointer px-5 py-4 text-xs font-mono uppercase tracking-wider text-ink-muted hover:text-gold">Desglose de los 13 controles</summary>
              <ul className="divide-y divide-border-hairline px-5 pb-2">{result.score.checks.map(check => <li key={check.id} className="flex items-start gap-3 py-3">
                {check.passed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />}
                <div className="min-w-0 flex-1"><p className="text-sm text-ink">{check.label}</p>{!check.passed && <p className="mt-1 text-xs leading-5 text-ink-muted">{check.advice}</p>}</div>
                <span className="shrink-0 font-mono text-xs text-ink-subtle">{check.weight} pt</span>
              </li>)}</ul>
            </details>
            <p className="border-t border-border-hairline px-5 py-4 text-xs leading-5 text-ink-subtle">{result.evidenceBoundary} Los datos corresponden a los primeros 100 repositorios devueltos por GitHub; las cifras de adopción no certifican calidad ni seguridad.</p>
          </div>}
        </div>
      </div>
    </section>
  );
}
