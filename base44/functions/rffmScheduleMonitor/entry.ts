import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { load } from 'npm:cheerio@1.0.0';

// Helper: send email via Resend (no integration credits)
async function sendViaResend(to, subject, html) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) { console.error('[RFFM] RESEND_API_KEY not set'); return; }
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'noreply@cdbustarviejo.com', to: [to], subject, html })
  });
  if (!resp.ok) console.error(`[RFFM] Resend error ${resp.status}:`, await resp.text().catch(() => ''));
}

/**
 * RFFM Schedule Monitor — runs every 6 hours (v2 - with auto-callup creation)
 * For each category with a configured RFFM URL:
 *   1. Fetches next Bustarviejo match from the intranet
 *   2. If no convocatoria exists → creates a draft (publicada: false)
 *   3. If convocatoria exists and date/time/venue changed → updates it + notifies
 */

// ---- Inline RFFM helpers (same as rffmScraper but self-contained) ----

async function rffmLogin() {
  const rffmUser = Deno.env.get('RFFM_USER');
  const rffmPass = Deno.env.get('RFFM_PASSWORD');
  if (!rffmUser || !rffmPass) throw new Error('RFFM credentials not configured');
  const baseResp = await fetch('https://intranet.ffmadrid.es/nfg/NPcd/NFG_VisClasificacion', {
    redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
  });
  const cookieMap = {};
  const addCookies = (resp) => {
    for (const c of (resp.headers.getSetCookie?.() || [])) {
      const name = c.split(';')[0].split('=')[0].trim();
      cookieMap[name] = c.split(';')[0];
    }
  };
  addCookies(baseResp);
  const loginUrl = baseResp.headers.get('location') || 'https://intranet.ffmadrid.es/nfg/NLogin';
  const fullLoginUrl = loginUrl.startsWith('http') ? loginUrl : `https://intranet.ffmadrid.es${loginUrl}`;
  const loginPageResp = await fetch(fullLoginUrl, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': Object.values(cookieMap).join('; ') } });
  addCookies(loginPageResp);
  const loginHtml = await loginPageResp.text();
  const $ = load(loginHtml);
  let formAction = $('form').attr('action') || '/nfg/NLogin';
  if (!formAction.startsWith('http')) formAction = `https://intranet.ffmadrid.es${formAction}`;
  const hiddenFields = {};
  $('input[type="hidden"]').each((_, el) => { const name = $(el).attr('name'); if (name) hiddenFields[name] = $(el).attr('value') || ''; });
  const userField = $('input[type="text"]').attr('name') || 'NUser';
  const passField = $('input[type="password"]').attr('name') || 'NPass';
  const loginResp = await fetch(formAction, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0', 'Cookie': Object.values(cookieMap).join('; '), 'Referer': fullLoginUrl },
    body: new URLSearchParams({ ...hiddenFields, [userField]: rffmUser, [passField]: rffmPass }).toString()
  });
  addCookies(loginResp);
  let redirectUrl = loginResp.headers.get('location');
  let maxR = 5;
  while (redirectUrl && maxR-- > 0) {
    const full = redirectUrl.startsWith('http') ? redirectUrl : `https://intranet.ffmadrid.es${redirectUrl}`;
    const r = await fetch(full, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': Object.values(cookieMap).join('; ') } });
    addCookies(r);
    redirectUrl = r.headers.get('location');
  }
  return Object.values(cookieMap).join('; ');
}

async function fetchPage(url, cookies) {
  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': cookies } });
  // RFFM pages use ISO-8859-1 (Latin-1) encoding - decode correctly to preserve ñ, á, é, etc.
  const buf = await resp.arrayBuffer();
  const ct = resp.headers.get('content-type') || '';
  const charsetMatch = ct.match(/charset=([^\s;]+)/i);
  const charset = charsetMatch ? charsetMatch[1] : 'iso-8859-1';
  return new TextDecoder(charset).decode(buf);
}

function extractParams(url) {
  const u = new URL(url);
  return {
    cod_primaria: u.searchParams.get('cod_primaria') || '1000128',
    CodCompeticion: u.searchParams.get('CodCompeticion') || u.searchParams.get('codcompeticion'),
    CodGrupo: u.searchParams.get('CodGrupo') || u.searchParams.get('codgrupo'),
    CodTemporada: u.searchParams.get('CodTemporada') || u.searchParams.get('codtemporada'),
  };
}

function buildJornadaUrl(p, jornada) {
  return `https://intranet.ffmadrid.es/nfg/NPcd/NFG_CmpJornada?cod_primaria=${p.cod_primaria}&CodCompeticion=${p.CodCompeticion}&CodGrupo=${p.CodGrupo}&CodTemporada=${p.CodTemporada}&CodJornada=${jornada}&cod_agrupacion=1&Sch_Tipo_Juego=`;
}

// Código del campo en la intranet (enlace "NFG_VisCampos?...&Codigo_Campo=1139")
function campoCodeIn($, el) {
  const href = $(el).find('a[href*="NFG_VisCampos"]').first().attr('href') || '';
  const m = href.match(/Codigo_Campo=(\d+)/i);
  return m ? m[1] : null;
}

// Enlace exacto de Google Maps a partir de la ficha del campo (latitud/longitud de la Federación).
// Se guarda en CampoRffm para no volver a consultarla.
// Los nombres completos ("TORRELAGUNA - PVO. MPAL ANTONIO MARTÍN F7") Google los encuentra bien tal cual.
// Los que son solo el pueblo ("BUSTARVIEJO (HA)") o van abreviados ("ALGETE - URBANIZ. STO. DOMINGO")
// se buscan como "Campo de fútbol <nombre>, <localidad>".
function campoQueryUrl(nombre, localidad) {
  const limpio = String(nombre || '').replace(/\s*\(H\.?A\.?\)/gi, '').trim();
  const problematico = !limpio.includes(' - ') || /URBANIZ\.|\bSTO\.|\bSTA\./i.test(limpio);
  let query = limpio;
  if (problematico) {
    const pueblo = localidad || limpio.split(' - ')[0].trim();
    const sitio = (limpio.includes(' - ') ? limpio.split(' - ').slice(1).join(' - ') : limpio)
      .replace(/URBANIZ\./gi, 'Urbanización').replace(/\bSTO\./gi, 'Santo').replace(/\bSTA\./gi, 'Santa').trim();
    query = `Campo de fútbol ${sitio}, ${pueblo}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const campoCache = new Map();
async function getCampoMapsUrl(base44, cookies, codigo, nombre) {
  const fallback = nombre ? campoQueryUrl(nombre, '') : '';
  if (!codigo) return fallback;
  if (campoCache.has(codigo)) return campoCache.get(codigo) || fallback;
  let url = '';
  try {
    const found = await base44.asServiceRole.entities.CampoRffm.filter({ codigo_campo: codigo });
    if (found?.[0]?.maps_url) {
      url = found[0].maps_url;
    } else {
      const html = await fetchPage(`https://intranet.ffmadrid.es/nfg/NPcd/NFG_VisCampos?cod_primaria=1000101&Codigo_Campo=${codigo}`, cookies);
      const $ = load(html);
      const val = (label) => {
        let v = '';
        $('td').each((_, td) => {
          if (!v && $(td).text().replace(/\s+/g, ' ').trim().toLowerCase().startsWith(label)) v = $(td).next('td').text().replace(/\s+/g, ' ').trim();
        });
        return v;
      };
      const lat = parseFloat(val('latitud')), lng = parseFloat(val('longitud'));
      const direccion = val('dirección'), localidad = val('localidad'), cp = val('código postal');
      const validCoords = Number.isFinite(lat) && Number.isFinite(lng) && lat > 35 && lat < 44 && lng > -10 && lng < 5;
      url = campoQueryUrl(nombre, localidad);
      if (localidad) {
        await base44.asServiceRole.entities.CampoRffm.create({
          codigo_campo: codigo, nombre: nombre || '', direccion, localidad, codigo_postal: cp,
          ...(validCoords ? { latitud: lat, longitud: lng } : {}), maps_url: url,
        });
      }
    }
  } catch (e) {
    console.error(`[rffmScheduleMonitor] Ficha de campo ${codigo}:`, e.message);
  }
  campoCache.set(codigo, url);
  return url || fallback;
}

function parseJornadaMatches(html) {
  const $ = load(html);
  const matches = [];
  const tables = $('table').toArray();
  let currentCampo = null;
  let currentCampoCode = null;
  for (let i = 3; i < tables.length; i++) {
    const table = tables[i];
    const tableHtml = $(table).html() || '';
    const hasEscudo = tableHtml.includes('escudo_clb') || tableHtml.includes('pimg/Clubes');
    if (!hasEscudo) {
      const text = $(table).text().replace(/\s+/g, ' ').trim();
      const campoFull = text.match(/Campo:\s*(.+)/);
      if (campoFull) { let c = campoFull[1].trim(); c = c.replace(/\s*\(H\.?A\.?\)\s*-\s*.*/i, '').replace(/\s*-\s*Hierba\s*.*/i, '').replace(/\s*-\s*Tierra\s*.*/i, '').replace(/\s*-\s*Cesped\s*.*/i, '').trim(); if (c) { currentCampo = c; currentCampoCode = campoCodeIn($, table); } }
      continue;
    }
    const tds = $(table).find('td').toArray();
    if (tds.length < 3) continue;
    const localName = $(tds[0]).find('span').first().text().trim() || $(tds[0]).text().replace(/\s+/g, ' ').trim();
    const visitanteName = $(tds[2]).find('span').first().text().trim() || $(tds[2]).text().replace(/\s+/g, ' ').trim();
    if (!localName || !visitanteName) continue;
    const centerText = $(tds[1]).text().replace(/\s+/g, ' ').trim();
    let golesLocal = null, golesVisitante = null, jugado = false, fecha = null, hora = null;
    const dateMatch = centerText.match(/(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/);
    if (dateMatch) fecha = dateMatch[1].replace(/-/g, '/');
    const timeMatch = centerText.match(/(\d{1,2}:\d{2})/);
    if (timeMatch) hora = timeMatch[1];
    let textWithoutDate = centerText;
    if (dateMatch) textWithoutDate = textWithoutDate.replace(dateMatch[0], '');
    if (timeMatch) textWithoutDate = textWithoutDate.replace(timeMatch[0], '');
    textWithoutDate = textWithoutDate.trim();
    const scoreMatch = textWithoutDate.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (scoreMatch) { golesLocal = parseInt(scoreMatch[1]); golesVisitante = parseInt(scoreMatch[2]); jugado = true; }
    let matchCampo = currentCampo;
    if (tds.length > 3) {
      const campoText = $(tds[3]).text().replace(/\s+/g, ' ').trim();
      const campoMatch = campoText.match(/Campo:\s*(.+?)(?:\s*-\s*Hierba|\s*-\s*Tierra|\s*-\s*Cesped|$)/i);
      if (campoMatch) matchCampo = campoMatch[1].replace(/\s*\(HA\)\s*$/i, '').replace(/\s*\(H\.A\.\)\s*$/i, '').trim();
      else { const simpleCampo = campoText.match(/Campo:\s*(.+)/); if (simpleCampo) matchCampo = simpleCampo[1].trim(); }
    }
    const campoCodigo = campoCodeIn($, table) || currentCampoCode;
    matches.push({ local: localName, visitante: visitanteName, goles_local: golesLocal, goles_visitante: golesVisitante, jugado, fecha, hora, campo: matchCampo, campo_codigo: campoCodigo });
  }
  return matches;
}

async function findNextMatch(url, cookies, lastKnownJornada) {
  const p = extractParams(url);
  const startFrom = Math.max(1, (lastKnownJornada || 1) - 1);

  let currentCookies = cookies;

  // Helper: fetch with session-expiry detection
  async function safeFetch(fetchUrl) {
    let html = await fetchPage(fetchUrl, currentCookies);
    if (html.includes('Datos de Acceso') && html.includes('NLogin')) {
      console.log(`[rffmScheduleMonitor] Session expired, re-logging in...`);
      currentCookies = await rffmLogin();
      await new Promise(r => setTimeout(r, 2000));
      html = await fetchPage(fetchUrl, currentCookies);
    }
    return html;
  }

  const firstHtml = await safeFetch(buildJornadaUrl(p, startFrom));
  const total = detectTotalJornadas(firstHtml);
  // Buscar hasta encontrar los DOS próximos partidos futuros, no solo dos jornadas.
  const upcomingMatches = [];
  const todayKey = new Date().toISOString().slice(0, 10);
  const toKey = (f) => {
    const parts = String(f || '').split('/');
    return parts.length === 3 ? `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}` : '';
  };
  for (let j = startFrom; j <= total && upcomingMatches.length < 2; j++) {
    const html = j === startFrom ? firstHtml : await safeFetch(buildJornadaUrl(p, j));
    const matches = parseJornadaMatches(html);
    const bust = matches.find(m =>
      !m.jugado &&
      (m.local?.toUpperCase().includes('BUSTARVIEJO') || m.visitante?.toUpperCase().includes('BUSTARVIEJO')) &&
      !m.local?.toUpperCase().includes('DESCANSA') &&
      !m.visitante?.toUpperCase().includes('DESCANSA') &&
      toKey(m.fecha) >= todayKey
    );
    if (bust) upcomingMatches.push({ jornada:j, match:bust });
    if (j < total && upcomingMatches.length < 2) await new Promise(r => setTimeout(r, 350));
  }

  // Backwards-compat: return primary "next match" plus the full list
  if (upcomingMatches.length === 0) return { match: null, allMatches: [] };
  // El "próximo partido" es el más cercano EN FECHA (un aplazado puede tener jornada menor pero jugarse después).
  // sortDateKey tiene nombre propio para no redeclarar el helper toKey del filtro anterior.
  const sortDateKey = (f) => { const p = (f || '').split('/'); return p.length === 3 ? `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}` : '9999'; };
  upcomingMatches.sort((a, b) => sortDateKey(a.match.fecha).localeCompare(sortDateKey(b.match.fecha)));
  return { jornada: upcomingMatches[0].jornada, match: upcomingMatches[0].match, allMatches: upcomingMatches };
}

function detectTotalJornadas(html) {
  const $ = load(html);
  let maxJornada = 0;
  $('select option').each((_, opt) => { const num = parseInt($(opt).attr('value')); if (!isNaN(num) && num > 0 && num < 100 && num > maxJornada) maxJornada = num; });
  return maxJornada || 30;
}

// ---- Update recent results on ProximoPartido ----

async function updateRecentResults(activeConfigs, cookies, base44) {
  // Get all ProximoPartido that are not yet marked as played
  const allProximos = await base44.asServiceRole.entities.ProximoPartido.list('-updated_date', 200);
  const unplayed = allProximos.filter(p => !p.jugado);
  if (!unplayed.length) return;

  // For efficiency, only check categories that have unplayed matches with dates <= today
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  
  const candidatesByCat = {};
  for (const p of unplayed) {
    let matchDate = null;
    if (p.fecha_iso) {
      matchDate = new Date(p.fecha_iso);
    } else if (p.fecha) {
      const parts = p.fecha.split('/');
      if (parts.length === 3) matchDate = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
    }
    // Only check matches that should have been played (date <= today)
    if (matchDate && matchDate <= today) {
      if (!candidatesByCat[p.categoria]) candidatesByCat[p.categoria] = [];
      candidatesByCat[p.categoria].push(p);
    }
  }

  if (!Object.keys(candidatesByCat).length) return;

  // For each category with candidates, fetch the relevant jornada from RFFM
  for (const config of activeConfigs) {
    const candidates = candidatesByCat[config.categoria];
    if (!candidates?.length) continue;

    const url = config.rfef_results_url || config.rfef_url;
    if (!url) continue;
    const p = extractParams(url);

    for (let ci = 0; ci < candidates.length; ci++) {
      const candidate = candidates[ci];
      if (!candidate.jornada) continue;
      // Pause between fetches within same category
      if (ci > 0) await new Promise(r => setTimeout(r, 1000));
      try {
        let html = await fetchPage(buildJornadaUrl(p, candidate.jornada), cookies);
        // Detect session expiry
        if (html.includes('Datos de Acceso') && html.includes('NLogin')) {
          console.log(`[rffmScheduleMonitor] Session expired during result check, re-logging in...`);
          cookies = await rffmLogin();
          await new Promise(r => setTimeout(r, 2000));
          html = await fetchPage(buildJornadaUrl(p, candidate.jornada), cookies);
        }
        const matches = parseJornadaMatches(html);
        
        // Find the Bustarviejo match in this jornada
        const bustMatch = matches.find(m =>
          m.jugado &&
          (m.local?.toUpperCase().includes('BUSTARVIEJO') || m.visitante?.toUpperCase().includes('BUSTARVIEJO'))
        );
        
        if (bustMatch) {
          // Safety: skip 0-0 results for matches played today — RFFM often shows 0-0 temporarily
          // before the real score is uploaded. Only trust 0-0 if the match was at least yesterday.
          const isZeroZero = bustMatch.goles_local === 0 && bustMatch.goles_visitante === 0;
          const now = new Date();
          let matchDateObj = null;
          if (candidate.fecha_iso) {
            matchDateObj = new Date(candidate.fecha_iso + 'T23:59:59');
          } else if (candidate.fecha) {
            const parts = candidate.fecha.split('/');
            if (parts.length === 3) matchDateObj = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]), 23, 59, 59);
          }
          const isToday = matchDateObj && (now.toDateString() === matchDateObj.toDateString());
          
          if (isZeroZero && isToday) {
            console.log(`[rffmScheduleMonitor] Ignorando resultado 0-0 de hoy (posible resultado pendiente): ${candidate.categoria} J${candidate.jornada}`);
          } else {
            await base44.asServiceRole.entities.ProximoPartido.update(candidate.id, {
              jugado: true,
              goles_local: bustMatch.goles_local,
              goles_visitante: bustMatch.goles_visitante,
            });
            console.log(`[rffmScheduleMonitor] Resultado actualizado: ${candidate.categoria} J${candidate.jornada} → ${bustMatch.goles_local}-${bustMatch.goles_visitante}`);
          }
        }
      } catch (e) {
        console.error(`[rffmScheduleMonitor] Error checking result ${candidate.categoria} J${candidate.jornada}:`, e.message);
      }
    }
  }
}

// ---- End RFFM helpers ----

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const cookies = await rffmLogin();

    // 1. Get all StandingsConfig with results URL
    const configs = await base44.asServiceRole.entities.StandingsConfig.list();
    const activeConfigs = configs.filter(c => c.rfef_results_url || c.rfef_url);

    if (!activeConfigs.length) {
      return Response.json({ success: true, message: 'No configs with RFFM URLs', changes: [] });
    }

    // 2. Get all convocatorias (open = not closed, not cancelled, future)
    const today = new Date().toISOString().split('T')[0];
    const allCallupsRaw = await base44.asServiceRole.entities.Convocatoria.list('-fecha_partido', 500);
    const allCallups = Array.isArray(allCallupsRaw) ? allCallupsRaw : (allCallupsRaw?.results || allCallupsRaw?.items || []);
    const openCallups = allCallups.filter(c => 
      !c.cerrada && c.estado_convocatoria !== 'cancelada' && c.fecha_partido >= today
    );

    const changes = [];
    const created = [];
    const errors = [];

    // 2b. Update ProximoPartido with results for recently played matches
    try {
      await updateRecentResults(activeConfigs, cookies, base44);
    } catch (resErr) {
      errors.push({ categoria: 'global', error: 'updateRecentResults: ' + resErr.message });
    }

    // 2c. Get all ProximoPartido for sync
    const allProximos = await base44.asServiceRole.entities.ProximoPartido.list('-updated_date', 200);

    // Build map of last known jornada per category (to skip already-scanned jornadas)
    const lastJornadaByCategory = {};
    // Empezar desde la primera jornada AÚN NO JUGADA (antes usaba la más alta conocida y se saltaba jornadas)
    const lowestUnplayed = {};
    for (const p of allProximos) {
      if (!p.jornada) continue;
      const key = `${p.categoria}::${p.competicion || "Liga"}`;
      const current = lastJornadaByCategory[key] || 0;
      if (p.jornada > current) lastJornadaByCategory[key] = p.jornada;
      if (!p.jugado && (!lowestUnplayed[key] || p.jornada < lowestUnplayed[key])) lowestUnplayed[key] = p.jornada;
    }
    for (const cat of Object.keys(lowestUnplayed)) lastJornadaByCategory[cat] = lowestUnplayed[cat];

    // 3. Process categories SEQUENTIALLY with pauses to avoid RFFM rate limiting
    let currentCookies = cookies;
    const processCategory = async (config) => {
      try {
        const competition = config.competicion || "Liga";
        const competitionKey = `${config.categoria}::${competition}`;
        const competitionLabel = competition === "Liga" ? "" : ` · ${competition}`;
        const url = config.rfef_results_url || config.rfef_url;
        const lastKnown = lastJornadaByCategory[competitionKey] || lastJornadaByCategory[config.categoria] || 1;
        
        const result = await findNextMatch(url, currentCookies, lastKnown);
        const match = result?.match;
        if (!match) return null;

        const jornada = result?.jornada;
        const allUpcoming = result?.allMatches || [{ jornada, match }];

        // Sync EVERY returned jornada with its own convocatoria. The primary "next match"
        // can be a different jornada after postponed matches are sorted by date.
        const normTeam = (s) => String(s || '').normalize('NFKC')
          .replace(/[\s\u00a0"'“”«»]+/g, ' ').trim().toUpperCase();
        for (const um of allUpcoming) {
          const umMatch = um.match;
          const umJornada = um.jornada;
          if (!umMatch || !umJornada) continue;
          const umLocal = umMatch.local?.toUpperCase().includes('BUSTARVIEJO');
          const umRival = umLocal ? umMatch.visitante : umMatch.local;
          const umDateParts = String(umMatch.fecha || '').split('/');
          const umDate = umDateParts.length === 3
            ? `${umDateParts[2]}-${umDateParts[1].padStart(2, '0')}-${umDateParts[0].padStart(2, '0')}`
            : null;
          if (!umDate) continue;

          // Prefer the exact category + opponent match, even when the fixture date changed
          // or the title/jornada text is stale. Never guess if multiple convocatorias match.
          const candidates = allCallups.filter(c =>
            c.categoria === config.categoria &&
            (c.competicion || "Liga") === competition &&
            c.entrenador_email === 'sistema@cdbustarviejo.es' &&
            !c.cerrada && c.estado_convocatoria !== 'cancelada' &&
            normTeam(c.rival) === normTeam(umRival)
          );
          const systemJornadaCandidates = allCallups.filter(c =>
            c.categoria === config.categoria &&
            (c.competicion || "Liga") === competition &&
            !c.cerrada && c.estado_convocatoria !== 'cancelada' &&
            c.entrenador_email === 'sistema@cdbustarviejo.es' &&
            (c.titulo?.includes(`Jornada ${umJornada}`) ||
             c.descripcion?.includes(`(Jornada ${umJornada})`))
          );
          const target = candidates.length === 1 ? candidates[0] :
            (candidates.length === 0 && systemJornadaCandidates.length === 1 ? systemJornadaCandidates[0] : null);
          if (!target) continue;

          const patch = {};
          const parts = [];
          if (target.fecha_partido !== umDate) {
            patch.fecha_partido_original = target.fecha_partido || null;
            patch.fecha_partido = umDate;
            parts.push(`fecha ${target.fecha_partido || '?'} → ${umDate}`);
          }
          if (umMatch.hora && target.hora_partido !== umMatch.hora) {
            patch.hora_partido_original = target.hora_partido || null;
            patch.hora_partido = umMatch.hora;
            parts.push(`hora ${target.hora_partido || '?'} → ${umMatch.hora}`);
          }
          const umMaps = umMatch.campo ? await getCampoMapsUrl(base44, currentCookies, umMatch.campo_codigo, umMatch.campo) : '';
          if (umMatch.campo && target.ubicacion !== umMatch.campo) {
            patch.ubicacion = umMatch.campo;
            patch.enlace_ubicacion = umMaps;
            parts.push('campo actualizado');
          } else if (umMaps && target.enlace_ubicacion !== umMaps) {
            // Mismo campo: solo se afina el enlace del mapa (sin marcar como reprogramada)
            patch.enlace_ubicacion = umMaps;
          }
          const correctTitle = `Jornada ${umJornada}${competitionLabel} vs ${umRival}`;
          if (target.titulo !== correctTitle) patch.titulo = correctTitle;
          if (target.rival !== umRival) patch.rival = umRival;
          const correctHomeAway = umLocal ? 'Local' : 'Visitante';
          if (target.local_visitante !== correctHomeAway) patch.local_visitante = correctHomeAway;

          if (Object.keys(patch).length) {
            if (parts.length) {
              patch.estado_convocatoria = 'reprogramada';
              patch.motivo_cambio = `Cambio detectado automáticamente desde RFFM (Jornada ${umJornada})`;
            }
            await base44.asServiceRole.entities.Convocatoria.update(target.id, patch);
            const verified = await base44.asServiceRole.entities.Convocatoria.get(target.id);
            if (!verified || verified.fecha_partido !== (patch.fecha_partido || target.fecha_partido) ||
                (patch.hora_partido && verified.hora_partido !== patch.hora_partido) ||
                (patch.ubicacion && verified.ubicacion !== patch.ubicacion)) {
              throw new Error(`No se pudo verificar el guardado de convocatoria ${target.id}`);
            }
            changes.push({
              categoria: config.categoria, rival: umRival, jornada: umJornada,
              changes: parts.length ? parts : ['datos del encuentro sincronizados'],
              callup_id: target.id, silent: true
            });
          }
        }

        // Parse RFFM date (dd/mm/yyyy) to ISO (yyyy-mm-dd)
        let matchDate = null;
        if (match.fecha) {
          const parts = match.fecha.split('/');
          if (parts.length === 3) {
            matchDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
          }
        }

        const isLocal = match.local?.toUpperCase().includes('BUSTARVIEJO');
        const rival = isLocal ? match.visitante : match.local;

        // --- SYNC ProximoPartido: create or update for ALL upcoming matches ---
        // (handles weeks with 2+ matches: aplazados, intersemanales, etc.)
        for (const um of allUpcoming) {
          const umMatch = um.match;
          const umJornada = um.jornada;
          let umMatchDate = null;
          if (umMatch.fecha) {
            const parts = umMatch.fecha.split('/');
            if (parts.length === 3) {
              umMatchDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
          }
          const existingProximo = allProximos.find(p =>
            p.categoria === config.categoria && (p.competicion || "Liga") === competition && p.jornada === umJornada
          );
          const proximoData = {
            categoria: config.categoria,
            competicion: competition,
            jornada: umJornada,
            local: umMatch.local || '',
            visitante: umMatch.visitante || '',
            fecha: umMatch.fecha || '',
            hora: umMatch.hora || '',
            campo: umMatch.campo || '',
            fecha_iso: umMatchDate || '',
            jugado: false,
          };
          if (existingProximo) {
            const changed = existingProximo.fecha !== proximoData.fecha ||
              existingProximo.hora !== proximoData.hora ||
              existingProximo.campo !== proximoData.campo;
            if (changed && !existingProximo.jugado) {
              await base44.asServiceRole.entities.ProximoPartido.update(existingProximo.id, proximoData);
              console.log(`[rffmScheduleMonitor] ProximoPartido updated: ${config.categoria} J${umJornada}`);
            }
          } else {
            await base44.asServiceRole.entities.ProximoPartido.create(proximoData);
            console.log(`[rffmScheduleMonitor] ProximoPartido created: ${config.categoria} J${umJornada}`);
          }
        }

        // Crear un borrador independiente para cada uno de los dos próximos partidos.
        for (const um of allUpcoming) {
          const umMatch = um.match;
          const umJornada = um.jornada;
          if (!umMatch || !umJornada || !umMatch.fecha) continue;
          const parts = umMatch.fecha.split('/');
          if (parts.length !== 3) continue;
          const umDate = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
          if (umDate < new Date().toISOString().slice(0,10)) continue;
          const umLocal = umMatch.local?.toUpperCase().includes('BUSTARVIEJO');
          const umRival = umLocal ? umMatch.visitante : umMatch.local;
          const sameComp = c => c.categoria === config.categoria && (c.competicion || 'Liga') === competition;
          const byJornada = allCallups.filter(c => sameComp(c) &&
            (c.titulo?.includes(`Jornada ${umJornada}`) || c.descripcion?.includes(`(Jornada ${umJornada})`)));
          const byRival = allCallups.filter(c => sameComp(c) && normTeam(c.rival) === normTeam(umRival) &&
            !c.cerrada && c.estado_convocatoria !== 'cancelada');
          const existing = byJornada.length === 1 ? byJornada[0] :
            (byJornada.length === 0 && byRival.length === 1 ? byRival[0] : null);
          if (existing) continue;
          if (byJornada.length > 1 || byRival.length > 1) {
            errors.push({categoria:config.categoria,jornada:umJornada,error:'Convocatorias duplicadas/ambiguas; no se crea otra.'});
            continue;
          }
          const playersRaw = await base44.asServiceRole.entities.Player.filter({activo:true});
          const players = playersRaw.filter(p => p.categoria_principal === config.categoria ||
            (Array.isArray(p.categorias) && p.categorias.includes(config.categoria)) || p.deporte === config.categoria);
          const jugadores_convocados = players.map(p => ({jugador_id:p.id,jugador_nombre:p.nombre,
            email_padre:p.email_padre || '',email_jugador:p.email_jugador || '',confirmacion:'pendiente'}));
          await base44.asServiceRole.entities.Convocatoria.create({
            titulo:`Jornada ${umJornada}${competitionLabel} vs ${umRival}`,
            categoria:config.categoria,competicion:competition,tipo:'Partido',rival:umRival,fecha_partido:umDate,
            hora_partido:umMatch.hora || '00:00',ubicacion:umMatch.campo || 'Por confirmar',
            enlace_ubicacion:umMatch.campo ? await getCampoMapsUrl(base44, currentCookies, umMatch.campo_codigo, umMatch.campo) : '',
            local_visitante:umLocal ? 'Local' : 'Visitante',jugadores_convocados,
            entrenador_email:'sistema@cdbustarviejo.es',entrenador_nombre:'Sistema automático',
            publicada:false,notificaciones_enviadas:false,
            descripcion:`Borrador creado automáticamente desde RFFM${competitionLabel} (Jornada ${umJornada}). Revisa y publica cuando esté lista.`
          });
          created.push({categoria:config.categoria,competicion,rival:umRival,jornada:umJornada,fecha:umDate});
        }

        // Find matching convocatoria for this category AND jornada to prevent duplicates
        // ONLY match convocatorias created by the system OR that match this specific jornada+rival
        // Never touch manually-created callups (amistosos, torneos, etc.)
        const callup = openCallups.find(c => 
          c.categoria === config.categoria && (c.competicion || "Liga") === competition && (
            // Borradores del sistema: SOLO el de esta misma jornada (antes cogía cualquiera y mezclaba jornadas)
            (c.entrenador_email === 'sistema@cdbustarviejo.es' &&
              (c.titulo?.includes(`Jornada ${jornada} `) || c.descripcion?.includes(`(Jornada ${jornada})`))) ||
            (c.titulo?.includes(`Jornada ${jornada} `) && c.rival?.toUpperCase() === rival?.toUpperCase())
          )
        );

        // Also check if a convocatoria already exists for this specific jornada+category (even if closed/past)
        const existingForJornada = allCallups.find(c => 
          c.categoria === config.categoria && (c.competicion || "Liga") === competition &&
          c.titulo?.includes(`Jornada ${jornada}`)
        );

        // --- FASE 4: Auto-create DRAFT (never published, never notified) ---
        // El sistema SOLO crea borradores. JAMÁS publica ni envía notificaciones.
        // El entrenador debe revisar, editar y publicar manualmente.
        if (!callup && !existingForJornada && !allUpcoming.some(x => x.jornada === jornada)) {
          if (!matchDate) return null; // Can't create without a date
          // Nunca crear borradores de partidos ya pasados (la Federación a veces tarda en subir el resultado)
          if (matchDate < new Date().toISOString().split('T')[0]) return null;

          // Get active players for this category
          // Incluir jugadores por categoría principal, lista de categorías o el campo antiguo "deporte"
          const activePlayers = await base44.asServiceRole.entities.Player.filter({ activo: true });
          const players = activePlayers.filter(p =>
            p.categoria_principal === config.categoria ||
            (Array.isArray(p.categorias) && p.categorias.includes(config.categoria)) ||
            p.deporte === config.categoria
          );
          const jugadores_convocados = players.map(p => ({
            jugador_id: p.id,
            jugador_nombre: p.nombre,
            email_padre: p.email_padre || '',
            email_jugador: p.email_jugador || '',
            confirmacion: 'pendiente',
          }));

          await base44.asServiceRole.entities.Convocatoria.create({
            titulo: `Jornada ${jornada}${competitionLabel} vs ${rival}`,
            categoria: config.categoria,
            competicion: competition,
            tipo: 'Partido',
            rival,
            fecha_partido: matchDate,
            hora_partido: match.hora || '00:00',
            ubicacion: match.campo || 'Por confirmar',
            enlace_ubicacion: match.campo ? await getCampoMapsUrl(base44, currentCookies, match.campo_codigo, match.campo) : '',
            local_visitante: isLocal ? 'Local' : 'Visitante',
            jugadores_convocados,
            entrenador_email: 'sistema@cdbustarviejo.es',
            entrenador_nombre: 'Sistema automático',
            publicada: false,
            notificaciones_enviadas: false,
            descripcion: `Borrador creado automáticamente desde RFFM${competitionLabel} (Jornada ${jornada}). Revisa y publica cuando esté lista.`,
            competicion: competition,
          });

          created.push({ categoria: config.categoria, competicion: competition, rival, jornada, fecha: matchDate });
          return null;
        }

        // --- Existing callup: check for changes ---
        if (!callup) return null; // existingForJornada exists but no open callup to update
        const dateChanged = matchDate && callup.fecha_partido !== matchDate;
        const timeChanged = match.hora && callup.hora_partido !== match.hora;
        const venueChanged = match.campo && callup.ubicacion && 
          !callup.ubicacion.toUpperCase().includes(match.campo.toUpperCase()) &&
          !match.campo.toUpperCase().includes(callup.ubicacion.toUpperCase());
        const norm = (s) => String(s || '').normalize('NFKC').replace(/[\s\u00a0"'“”«»]+/g, ' ').trim().toUpperCase();
        const rivalChanged = rival && callup.rival && norm(callup.rival) !== norm(rival);
        const localVisitanteChanged = (isLocal ? 'Local' : 'Visitante') !== callup.local_visitante;

        if (!dateChanged && !timeChanged && !venueChanged && !rivalChanged && !localVisitanteChanged) return null;

        // Something changed! Build update data
        const updateData = {};
        const changeParts = [];

        if (dateChanged) {
          updateData.fecha_partido_original = callup.fecha_partido;
          updateData.fecha_partido = matchDate;
          const dateFormatted = new Date(matchDate).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
          changeParts.push(`📅 Fecha: ${dateFormatted}`);
        }

        if (timeChanged) {
          if (!updateData.hora_partido_original) updateData.hora_partido_original = callup.hora_partido;
          updateData.hora_partido = match.hora;
          changeParts.push(`🕐 Hora: ${match.hora}`);
        }

        if (venueChanged) {
          updateData.ubicacion = match.campo;
          // Regenerate enlace_ubicacion to match the new venue (Google Maps search)
          updateData.enlace_ubicacion = await getCampoMapsUrl(base44, currentCookies, match.campo_codigo, match.campo);
          changeParts.push(`📍 Campo: ${match.campo}`);
        }

        if (rivalChanged) {
          updateData.rival = rival;
          updateData.titulo = `Jornada ${jornada} vs ${rival}`;
          changeParts.push(`🆚 Rival: ${rival}`);
        }

        if (localVisitanteChanged) {
          updateData.local_visitante = isLocal ? 'Local' : 'Visitante';
          changeParts.push(`${isLocal ? '🏠 Local' : '✈️ Visitante'}`);
        }

        // Se corrige en silencio: sin marcar como reprogramada ni avisar a las familias
        delete updateData.fecha_partido_original;
        delete updateData.hora_partido_original;

        await base44.asServiceRole.entities.Convocatoria.update(callup.id, updateData);
        changes.push({ categoria: config.categoria, rival, jornada, changes: changeParts, callup_id: callup.id, silent: true });

      } catch (err) {
        errors.push({ categoria: config.categoria, error: err.message });
        return null;
      }
    };

    // Process small concurrent batches. The old fully sequential loop took >2 minutes
    // for 9 categories and could exceed the Deno Deploy request window.
    const batchSize = 3;
    for (let i = 0; i < activeConfigs.length; i += batchSize) {
      const batch = activeConfigs.slice(i, i + batchSize);
      console.log(`[rffmScheduleMonitor] Starting batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(activeConfigs.length / batchSize)} (${batch.map(c => c.categoria).join(', ')})`);
      const startedAt = Date.now();
      const results = await Promise.allSettled(batch.map(config => processCategory(config)));
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          errors.push({ categoria: batch[index].categoria, error: result.reason?.message || String(result.reason) });
          console.error(`[rffmScheduleMonitor] Category failed: ${batch[index].categoria}`, result.reason);
        }
      });
      console.log(`[rffmScheduleMonitor] Batch completed in ${Math.round((Date.now() - startedAt) / 1000)}s`);
    }

    return Response.json({
      success: true,
      checked: activeConfigs.length,
      changes,
      created,
      errors: errors.length ? errors : undefined,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    // Alert admin on failure
    try {
      const base44Err = createClientFromRequest(req);
      const admins = await base44Err.asServiceRole.entities.User.filter({ role: 'admin' });
      for (const admin of admins) {
        await sendViaResend(admin.email, '🚨 Error en monitor de horarios RFFM', `<div style="font-family: Arial; max-width: 600px;"><div style="background: #dc2626; padding: 16px; border-radius: 12px 12px 0 0;"><h2 style="color: white; margin: 0;">🚨 Fallo en rffmScheduleMonitor</h2></div><div style="background: #fff; padding: 20px; border: 1px solid #e2e8f0; border-radius: 0 0 12px 12px;"><p>El monitor de horarios ha fallado:</p><pre style="background: #f1f5f9; padding: 12px; border-radius: 8px; overflow-x: auto;">${error.message}</pre><p style="color: #64748b; font-size: 12px;">Fecha: ${new Date().toISOString()}</p></div></div>`);
      }
    } catch {}
    return Response.json({ error: error.message }, { status: 500 });
  }
});