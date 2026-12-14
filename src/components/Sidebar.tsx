'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const links = [
  { href: '/dashboard', label: 'Painel', icon: 'grid' },
  { href: '/auditoria', label: 'Auditoria', icon: 'shield' },
  { href: '/carregamentos', label: 'Histórico', icon: 'history' },
  { href: '/carregamentos/novo', label: 'Novo carregamento', icon: 'plus' },
  { href: '/cadastros/lotes', label: 'Lotes', icon: 'boxes' },
  { href: '/cadastros/clientes', label: 'Clientes', icon: 'users' },
  { href: '/cadastros/motoristas', label: 'Motoristas', icon: 'user' },
  { href: '/cadastros/caminhoes', label: 'Veículos', icon: 'truck' },
];

function Icon({ name }: { name: string }) {
  const common = { width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    shield: <><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-4"/></>,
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
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const carregarPerfil = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setSignedIn(!!user);
      if (!user) { setIsAdmin(false); return; }
      const { data: profile } = await supabase.from('profiles').select('role,ativo').eq('id', user.id).maybeSingle();
      setIsAdmin(!!profile?.ativo && profile.role === 'admin');
    };
    carregarPerfil();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { carregarPerfil(); });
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
        {!collapsed && <span className="sidebar-brand-copy"><strong>SEMENTES MANÁ</strong><small>GESTÃO DE DESCARTES</small></span>}
      </div>
      <nav className="sidebar-nav" aria-label="Navegação principal">
        {links.filter(item => (item.href !== '/dashboard' || isAdmin) && (item.href !== '/auditoria' || isAdmin)).map(item => {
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
