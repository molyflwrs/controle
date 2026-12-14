'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const links = [
  { href: '/dashboard', label: 'Painel', icon: '▦' },
  { href: '/carregamentos', label: 'Histórico', icon: '↻' },
  { href: '/carregamentos/novo', label: 'Novo carregamento', icon: '+' },
  { href: '/cadastros/lotes', label: 'Lotes', icon: '▤' },
  { href: '/cadastros/clientes', label: 'Clientes', icon: '♙' },
  { href: '/cadastros/motoristas', label: 'Motoristas', icon: '♧' },
  { href: '/cadastros/caminhoes', label: 'Caminhões', icon: '▰' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return <>
    <button className="mobile-menu-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}>{mobileOpen ? '×' : '☰'}</button>
    {mobileOpen && <button className="sidebar-backdrop" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-brand">
        <span className="sidebar-logo">C</span>
        {!collapsed && <span className="sidebar-brand-copy"><strong>CONTROLE</strong><small>GESTÃO DE CARGAS</small></span>}
      </div>
      <button className="sidebar-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expandir menu' : 'Minimizar menu'} title={collapsed ? 'Expandir menu' : 'Minimizar menu'}>{collapsed ? '»' : '«'}</button>
      <nav className="sidebar-nav" aria-label="Navegação principal">
        {links.map(item => {
          const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
          return <Link key={item.href} href={item.href} className={active ? 'active' : ''} title={collapsed ? item.label : undefined} onClick={() => setMobileOpen(false)}>
            <span className="sidebar-icon">{item.icon}</span><span className="sidebar-label">{item.label}</span>
          </Link>;
        })}
      </nav>
      <div className="sidebar-footer"><Link href="/login" title={collapsed ? 'Entrar' : undefined} onClick={() => setMobileOpen(false)}><span className="sidebar-icon">↪</span><span className="sidebar-label">Entrar</span></Link></div>
    </aside>
  </>;
}
