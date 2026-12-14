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

const marcaSementes = "data:image/png;base64,DATA";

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
