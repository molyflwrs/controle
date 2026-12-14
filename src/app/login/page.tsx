'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setMsg(error.message);
    else window.location.href = '/dashboard';
  }

  return (
    <main className="login-screen">
      <section className="login-visual" aria-label="Lavoura de soja">
        <div className="login-visual-shade" />
        <div className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">◉</span>
          <span><strong>Sementes Maná</strong><small>SEMENTES • AGRICULTURA • CONFIANÇA</small></span>
        </div>
        <div className="login-message">
          <span>GESTÃO DE CARGAS</span>
          <h1>Da semente ao destino.</h1>
          <p>Controle e organização para cada etapa da operação.</p>
        </div>
        <small className="login-photo-credit">Imagem ilustrativa de cultivo de soja</small>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-brand">Sementes <strong>Maná</strong></div>
          <span className="login-eyebrow">ÁREA RESTRITA</span>
          <h2>Acessar sistema</h2>
          <p className="login-intro">Entre com suas credenciais para continuar.</p>
          <form onSubmit={submit} className="login-form">
            <label>E-mail
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com" autoComplete="username" required />
            </label>
            <label>Senha
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Digite sua senha" autoComplete="current-password" required />
            </label>
            <button type="submit" disabled={loading}>{loading ? 'Entrando...' : 'Entrar no sistema'}</button>
            {msg && <p className="error" role="alert">{msg}</p>}
          </form>
          <small className="login-security">Acesso exclusivo para usuários autorizados.</small>
        </div>
      </section>
    </main>
  );
}
