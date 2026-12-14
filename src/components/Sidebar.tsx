'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const links = [
  { href: '/dashboard', label: 'Painel', icon: 'grid' },
  { href: '/carregamentos', label: 'Histórico', icon: 'history' },
  { href: '/carregamentos/novo', label: 'Novo carregamento', icon: 'plus' },
  { href: '/cadastros/lotes', label: 'Lotes', icon: 'boxes' },
  { href: '/cadastros/clientes', label: 'Clientes', icon: 'users' },
  { href: '/cadastros/motoristas', label: 'Motoristas', icon: 'user' },
  { href: '/cadastros/caminhoes', label: 'Caminhões', icon: 'truck' },
];

function Icon({ name }: { name: string }) {
  const common = { width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></>,
    plus: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
    boxes: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.3 7.6 7.7 4.5 7.7-4.5M12 12v9M8 5.2l8 4.6"/></>,
    users: <><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7.5" r="3.5"/><path d="M17 4.2a3.5 3.5 0 0 1 0 6.7M21 20v-1.5a4 4 0 0 0-3-3.9"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="18.5" r="1.8"/><circle cx="17.5" cy="18.5" r="1.8"/></>,
    login: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    chevron: <path d="m14 5-7 7 7 7"/>,
  };
  return <svg {...common}>{paths[name] || paths.grid}</svg>;
}

const marcaSementes = "data:image/png;base64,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";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    const { error } = await createClient().auth.signOut();
    if (!error) {
      setSignedIn(false);
      setMobileOpen(false);
      router.replace('/login');
      router.refresh();
    }
  }
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname === '/login') return null;

  return <>
    <button className="mobile-menu-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}>{mobileOpen ? '×' : '☰'}</button>
    {mobileOpen && <button className="sidebar-backdrop" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div
        className="sidebar-brand"
        onClick={() => collapsed && setCollapsed(false)}
        role={collapsed ? 'button' : undefined}
        tabIndex={collapsed ? 0 : undefined}
        onKeyDown={e => { if (collapsed && (e.key === 'Enter' || e.key === ' ')) setCollapsed(false); }}
        aria-label={collapsed ? 'Expandir menu' : undefined}
        title={collapsed ? 'Expandir menu' : undefined}
      >
        <span className="sidebar-logo"><img src={marcaSementes} alt="Sementes Maná" /></span>
        {!collapsed && <span className="sidebar-brand-copy"><strong>CONTROLE</strong><small>GESTÃO DE CARGAS</small></span>}
      </div>
      <nav className="sidebar-nav" aria-label="Navegação principal">
        {links.map(item => {
          const active = pathname === item.href || (item.href === '/carregamentos' && pathname.startsWith('/carregamentos/') && pathname !== '/carregamentos/novo') || (item.href !== '/dashboard' && item.href !== '/carregamentos' && pathname.startsWith(item.href + '/'));
          return <Link key={item.href} href={item.href} className={active ? 'active' : ''} title={collapsed ? item.label : undefined} onClick={() => { setCollapsed(true); setMobileOpen(false); }}>
            <span className="sidebar-icon"><Icon name={item.icon}/></span><span className="sidebar-label">{item.label}</span>
          </Link>;
        })}
      </nav>
      <div className="sidebar-footer">
        {signedIn ? (
          <button type="button" title={collapsed ? 'Sair' : undefined} onClick={handleSignOut}>
            <span className="sidebar-icon"><Icon name="login"/></span><span className="sidebar-label">Sair</span>
          </button>
        ) : (
          <Link href="/login" title={collapsed ? 'Entrar' : undefined} onClick={() => { setCollapsed(true); setMobileOpen(false); }}>
            <span className="sidebar-icon"><Icon name="login"/></span><span className="sidebar-label">Entrar</span>
          </Link>
        )}
      </div>
    </aside>
  </>;
}
