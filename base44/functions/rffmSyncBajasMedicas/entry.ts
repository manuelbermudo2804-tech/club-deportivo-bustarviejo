import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const B = 'https://intranet.ffmadrid.es';
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const dec = async (r) => new TextDecoder('iso-8859-1').decode(await r.arrayBuffer());

async function login() {
  const jar = {};
  const add = (r) => { for (const c of (r.headers.getSetCookie?.() || [])) { const kv = c.split(';')[0]; jar[kv.split('=')[0]] = kv; } };
  const ck = () => Object.values(jar).join('; ');
  const t = { signal: AbortSignal.timeout(20000) };
  let r = await fetch(B + '/nfg/NPcd/NFG_VisClasificacion', { redirect: 'manual', ...t }); add(r); await r.text();
  // Nuevo acceso de la Federación (dic 2026): login por AJAX con identificador de dispositivo fijo
  const dev = 'cdbustarviejo-app-sync';
  jar.device_id = 'device_id=' + dev;
  r = await fetch(B + '/nfg/NLogin', { method: 'POST', redirect: 'manual', ...t,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck(), Referer: B + '/nfg/NLogin', 'X-Requested-With': 'XMLHttpRequest' },
    body: new URLSearchParams({ NUser: (Deno.env.get('RFFM_USER') || '').trim(), NPass: (Deno.env.get('RFFM_PASSWORD') || '').trim(), deviceid: dev, LoginAjax: '1' }).toString() }); add(r);
  const resp = await dec(r);
  const estado = (resp.match(/estado="(\d+)"/) || [])[1];
  if (estado !== '1') {
    const cod = (resp.match(/codigo_error="(\d+)"/) || [])[1];
    const msg = (resp.match(/mensaje_error="([^"]*)"/) || [])[1] || 'acceso rechazado';
    if (cod === '10005') throw new Error('La Federación pide confirmar el nuevo dispositivo desde el correo de la cuenta. Confírmalo y vuelve a lanzar la sincronización.');
    throw new Error(`La Federación rechazó el acceso (${cod || 'sin código'}): ${msg}`);
  }
  r = await fetch(B + '/nfg/NPortada', { redirect: 'follow', headers: { Cookie: ck() }, ...t }); add(r);
  return { ck, html: await dec(r) };
}

function parseBajas(html) {
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '|').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/(\s*\|\s*)+/g, '|');
  const i = text.indexOf('Fecha Baja M');
  if (i < 0) return [];
  const parts = text.slice(i).split('|').slice(1).map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (let k = 0; k + 3 < parts.length; k += 4) {
    if (!/^\d{2}-\d{2}-\d{4}$/.test(parts[k + 3])) break;
    const [d, m, y] = parts[k + 3].split('-');
    out.push({ dni: parts[k], nombre: parts[k + 1], categoria: parts[k + 2], fecha: `${y}-${m}-${d}` });
  }
  return out;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (user && user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { html } = await login();
    if (!html.includes('NFG_GC_VisLicenciasEquipo')) throw new Error('No se pudo leer la intranet de la Federación');
    const bajas = parseBajas(html);

    const players = await base44.asServiceRole.entities.Player.filter({ activo: true }, '-created_date', 1000);
    const byDni = {}, byName = {};
    for (const p of players) {
      if (p.dni_jugador) byDni[norm(p.dni_jugador)] = p;
      byName[norm(p.nombre)] = p;
    }

    const marcados = [], sinCoincidencia = [], idsBaja = new Set();
    for (const b of bajas) {
      const p = byDni[norm(b.dni)] || byName[norm(b.nombre)];
      if (!p) { sinCoincidencia.push(b.nombre); continue; }
      idsBaja.add(p.id);
      if (p.baja_medica_rffm && p.fecha_baja_medica_rffm === b.fecha) continue;
      const data = { baja_medica_rffm: true, fecha_baja_medica_rffm: b.fecha };
      // Solo tocamos 'lesionado' si no lo había marcado ya la familia/entrenador
      if (!p.lesionado) {
        data.lesionado = true;
        data.lesionado_por_rffm = true;
        data.motivo_indisponibilidad = `Baja médica en la Federación desde ${b.fecha.split('-').reverse().join('/')}`;
      }
      await base44.asServiceRole.entities.Player.update(p.id, data);
      marcados.push(p.nombre);
    }

    const altas = [];
    for (const p of players) {
      if (!p.baja_medica_rffm || idsBaja.has(p.id)) continue;
      const data = { baja_medica_rffm: false, fecha_baja_medica_rffm: null };
      if (p.lesionado_por_rffm) { data.lesionado = false; data.lesionado_por_rffm = false; data.motivo_indisponibilidad = ''; }
      await base44.asServiceRole.entities.Player.update(p.id, data);
      altas.push(p.nombre);
    }

    return Response.json({ bajas_federacion: bajas.length, marcados, altas, sin_coincidencia: sinCoincidencia });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});