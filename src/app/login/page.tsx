'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const logoSementesMana = "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20250%2070%22%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%223.4%22%3E%3Cellipse%20cx%3D%2234%22%20cy%3D%2235%22%20rx%3D%2215%22%20ry%3D%2229%22%2F%3E%3Cellipse%20cx%3D%2234%22%20cy%3D%2235%22%20rx%3D%2224%22%20ry%3D%2229%22%2F%3E%3Cpath%20d%3D%22M34%206C8%2017%208%2053%2034%2064M34%206c26%2011%2026%2047%200%2058%22%2F%3E%3C%2Fg%3E%3Ctext%20x%3D%2275%22%20y%3D%2253%22%20fill%3D%22%23fff%22%20font-family%3D%22Georgia%2Cserif%22%20font-size%3D%2249%22%3EMan%C3%A1%3C%2Ftext%3E%3Ctext%20x%3D%22151%22%20y%3D%2217%22%20fill%3D%22%23fff%22%20font-family%3D%22Georgia%2Cserif%22%20font-size%3D%2212%22%3ESementes%3C%2Ftext%3E%3C%2Fsvg%3E";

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
          <img className="login-company-logo" src={logoSementesMana} alt="Sementes Maná" />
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
          <img className="login-mobile-logo" src={logoSementesMana} alt="Sementes Maná" />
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
