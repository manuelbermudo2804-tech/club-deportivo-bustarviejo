import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';

export default function NativeTpvLogin() {
  const { loginWithPassword, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const googleLogin = async () => {
    setLoading(true);
    setError('');
    try { await loginWithGoogle(); }
    catch (err) { setError(err?.message || 'No se ha podido abrir el acceso con Google.'); }
    finally { setLoading(false); }
  };

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try { await loginWithPassword(email.trim(), password); }
    catch (err) { setError(err?.message || 'No se ha podido iniciar sesión. Comprueba tus datos.'); }
    finally { setLoading(false); }
  };

  return <main className="min-h-screen flex items-center justify-center bg-slate-950 p-5">
    <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl space-y-5">
      <div className="text-center"><div className="text-4xl mb-2">⚽</div><h1 className="text-2xl font-black text-slate-900">CD Bustarviejo TPV</h1><p className="text-sm text-slate-500 mt-1">Acceso privado para tesorería</p></div>
      <button type="button" onClick={googleLogin} disabled={loading} className="w-full rounded-xl border border-slate-300 bg-white p-3 font-bold text-slate-800 disabled:opacity-60">{loading ? 'Abriendo Google…' : 'Continuar con Google'}</button>
      <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" /><span>o con correo</span><span className="h-px flex-1 bg-slate-200" /></div>
      <label className="block text-sm font-semibold text-slate-700">Correo electrónico<input autoComplete="username" type="email" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base" /></label>
      <label className="block text-sm font-semibold text-slate-700">Contraseña<input autoComplete="current-password" type="password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base" /></label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="w-full rounded-xl bg-orange-600 p-3 font-bold text-white disabled:opacity-60">{loading ? 'Accediendo…' : 'Entrar'}</button>
      <p className="text-center text-xs text-slate-400">Solo usuarios autorizados por el club.</p>
    </form>
  </main>;
}
