import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';

export default function NativeTpvLogin() {
  const { loginWithPassword, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try { await loginWithPassword(email.trim(), password); }
    catch (err) { setError(err?.message || 'No se ha podido iniciar sesión. Comprueba tus datos.'); }
    finally { setLoading(false); }
  };

  const sendReset = async () => {
    setError('');
    setNotice('');
    setResetLoading(true);
    try {
      await requestPasswordReset(email);
      setNotice('Si existe una cuenta con ese correo, recibirás un mensaje para restablecer la contraseña. Revisa también spam.');
    } catch (err) {
      setError(err?.message || 'No se ha podido enviar el correo de recuperación.');
    } finally {
      setResetLoading(false);
    }
  };

  return <main className="min-h-screen flex items-center justify-center bg-slate-950 p-5">
    <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl space-y-5">
      <div className="text-center"><div className="text-4xl mb-2">⚽</div><h1 className="text-2xl font-black text-slate-900">CD Bustarviejo TPV</h1><p className="text-sm text-slate-500 mt-1">Acceso privado para tesorería</p></div>
      <label className="block text-sm font-semibold text-slate-700">Correo electrónico<input autoComplete="username" type="email" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base" /></label>
      <label className="block text-sm font-semibold text-slate-700">Contraseña<input autoComplete="current-password" type="password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base" /></label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      <button disabled={loading || resetLoading} className="w-full rounded-xl bg-orange-600 p-3 font-bold text-white disabled:opacity-60">{loading ? 'Accediendo…' : 'Entrar'}</button>
      <button type="button" onClick={sendReset} disabled={loading || resetLoading} className="w-full text-sm font-semibold text-orange-700 underline disabled:opacity-60">{resetLoading ? 'Enviando correo…' : '¿Olvidaste tu contraseña?'}</button>
      <p className="text-center text-xs text-slate-400">Solo usuarios autorizados por el club.</p>
    </form>
  </main>;
}