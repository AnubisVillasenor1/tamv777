import { useState } from 'react';
import { Menu, RefreshCw, X } from 'lucide-react';

export type LiveNavSection = 'ecosistema' | 'hypercore' | 'gobernanza' | 'isabella' | 'rdm' | 'federacion' | 'drive' | 'archivo' | 'auditoria';

interface TopBarProps {
  activeSection: LiveNavSection;
  onNavigate: (section: LiveNavSection) => void;
  onSync: () => void;
  syncing: boolean;
}

const NAV_ITEMS: { id: LiveNavSection; label: string }[] = [
  { id: 'ecosistema', label: 'Ecosistema' },
  { id: 'hypercore', label: 'HyperCore' },
  { id: 'gobernanza', label: 'Gobernanza' },
  { id: 'isabella', label: 'Isabella IA' },
  { id: 'rdm', label: 'RDM-TOS' },
  { id: 'federacion', label: 'Federación' },
  { id: 'drive', label: 'Drive' },
  { id: 'archivo', label: 'Archivo' },
  { id: 'auditoria', label: 'Auditoría GitHub' },
];

export function TopBar({ activeSection, onNavigate, onSync, syncing }: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: LiveNavSection) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-hairline bg-obsidian/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleSelect('ecosistema')}
          className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer hover:text-gold transition-colors"
        >
          TAMV OS
        </button>

        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-3.5 lg:gap-5">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-gold transition-opacity duration-200 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-gold-soft disabled:opacity-60 disabled:cursor-wait"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Sincronizando...' : 'Sincronizar GitHub'}</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-md border border-border-hairline text-ink hover:border-border-strong cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Navegación móvil" className="md:hidden border-t border-border-hairline bg-surface px-4 py-3">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`min-h-[44px] rounded-md px-3 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-surface-elevated text-gold'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-elevated/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
