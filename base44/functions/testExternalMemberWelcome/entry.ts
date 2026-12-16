import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const TEST_RECIPIENT = 'presidente@cdbustarviejo.com';
const LOGO_URL = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6911b8e453ca3ac01fb134d6/e3f0a8e26_logo_cd_bustarviejo_mediano.jpg';
const SAMPLE = {
  nombre: 'Socio/a de prueba',
  numero: 'CDB-2026-PRUEBA',
  temporada: '2026-2027',
  dni: '00000000T'
};

function webhookLayout(contentHtml) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#f1f5f9">
<div style="max-width:600px;margin:0 auto;background:#ffffff">
<div style="background:#ea580c;padding:30px 24px;text-align:center">
<img src="${LOGO_URL}" alt="CD Bustarviejo" width="70" height="70" style="border-radius:14px;border:3px solid rgba(255,255,255,0.4);display:block;margin:0 auto 12px"/>
<h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800">🎉 ¡BIENVENIDO AL CLUB!</h1>
<p style="color:rgba(255,255,255,0.9);margin:6px 0 0;font-size:13px">CD Bustarviejo</p>
</div><div style="padding:28px 24px">${contentHtml}</div>
<div style="background:#333333;padding:24px;text-align:center">
<div style="margin-bottom:12px"><a href="https://www.cdbustarviejo.com" style="display:inline-block;background:#ea580c;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;padding:10px 24px;border-radius:8px">🌐 www.cdbustarviejo.com</a></div>
<div style="margin-bottom:14px"><a href="https://www.facebook.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px">📘</a><a href="https://www.instagram.com/cdbustarviejo" style="display:inline-block;margin:0 6px;text-decoration:none;font-size:22px">📸</a></div>
<p style="margin:4px 0;font-size:12px;color:#cccccc">📧 <a href="mailto:info@cdbustarviejo.com" style="color:#fb923c;text-decoration:none">info@cdbustarviejo.com</a> · <a href="mailto:C.D.BUSTARVIEJO@HOTMAIL.ES" style="color:#fb923c;text-decoration:none">C.D.BUSTARVIEJO@HOTMAIL.ES</a></p>
<p style="margin:10px 0 4px;font-size:12px;color:#cccccc">© ${new Date().getFullYear()} CD Bustarviejo · Todos los derechos reservados</p>
</div></div></body></html>`;
}

function webhookCarnet() {
  const row = (label, value, bg) => `<tr><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;width:120px">${label}</td><td style="background:${bg};padding:10px 16px;border-bottom:1px solid #e0e0e0;font-size:15px;color:#1a1a1a;font-weight:700">${value}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;border:2px solid #ea580c;border-collapse:separate;overflow:hidden"><tr><td colspan="2" style="background:#ea580c;padding:12px 16px;color:#fff;font-size:16px;font-weight:700;text-align:center">CARNET DE SOCIO — CD BUSTARVIEJO</td></tr>${row('NOMBRE',SAMPLE.nombre,'#f8f8f8')}${row('Nº SOCIO',SAMPLE.numero,'#fff')}${row('TEMPORADA',SAMPLE.temporada,'#f8f8f8')}${row('DNI',SAMPLE.dni,'#fff')}<tr><td colspan="2" style="background:#16a34a;padding:10px 16px;color:#fff;font-size:13px;font-weight:700;text-align:center">✅ SOCIO VERIFICADO</td></tr></table>`;
}

function webhookEmail() {
  return webhookLayout(`<p style="margin:12px 0;font-size:15px;color:#333">Estimado/a <strong>${SAMPLE.nombre}</strong>,</p>
<p style="margin:12px 0;font-size:15px;color:#333">¡Gracias por tu apoyo al CD Bustarviejo! Hemos confirmado tu pago y nos complace darte la bienvenida como <strong style="color:#ea580c">socio oficial</strong> para la temporada <strong>${SAMPLE.temporada}</strong>.</p>
${webhookCarnet()}
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#f0fdf4;border-left:4px solid #22c55e"><p style="margin:4px 0;font-size:13px;color:#333"><strong>💚 ¡Gracias por formar parte de nuestra familia!</strong></p><p style="margin:4px 0;font-size:13px;color:#333">Tu contribución es fundamental para el desarrollo de más de 200 jóvenes deportistas de Bustarviejo.</p></div>
<div style="border-radius:8px;padding:16px;margin:18px 0;background:#eff6ff;border-left:4px solid #3b82f6"><p style="margin:4px 0;font-size:13px;color:#333"><strong>📲 Guarda este email</strong> como comprobante de tu membresía.</p></div>
<p style="margin:12px 0;font-size:15px;color:#333">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong><br/><span style="font-size:12px;color:#64748b">Tu club de siempre 💚</span></p>`);
}

function appApprovalEmail() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{font-family:Arial,sans-serif;margin:0;padding:0;background:#f1f5f9}.container{max-width:600px;margin:0 auto;background:white}
.header{background:linear-gradient(135deg,#ea580c,#22c55e);padding:30px;text-align:center}.header h1{color:white;margin:0;font-size:28px}
.content{padding:30px}.carnet{background:linear-gradient(135deg,#1e293b 0%,#334155 100%);border-radius:20px;padding:25px;margin:20px 0;box-shadow:0 10px 30px rgba(0,0,0,.3);border:3px solid #ea580c}
.carnet-header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #ea580c;padding-bottom:15px;margin-bottom:20px}
.carnet-logo{width:80px;height:80px;border-radius:12px;object-fit:cover;border:3px solid #ea580c}
.carnet-title{color:white;font-size:20px;font-weight:bold;text-align:center;flex:1;margin:0 15px}
.carnet-data{color:white}.carnet-data p{margin:10px 0;font-size:15px}.carnet-data strong{color:#fb923c}
.carnet-footer{text-align:center;margin-top:20px;padding-top:15px;border-top:2px solid #ea580c}
.carnet-number{background:linear-gradient(135deg,#ea580c,#f97316);color:white;padding:8px 20px;border-radius:10px;font-weight:bold;font-size:18px;display:inline-block;margin:10px 0}
.footer{background:#1e293b;color:white;padding:20px;text-align:center}.footer a{color:#fb923c;text-decoration:none}.emoji{font-size:40px}
</style></head><body><div class="container"><div class="header"><h1>🎉 ¡BIENVENIDO AL CLUB!</h1></div><div class="content">
<p style="font-size:18px;color:#334155">Estimado/a <strong>${SAMPLE.nombre}</strong>,</p>
<p style="font-size:16px;color:#64748b;line-height:1.6">¡Gracias por tu apoyo al CD Bustarviejo! Hemos confirmado tu pago y nos complace darte la bienvenida como <strong style="color:#ea580c">socio oficial</strong> para la temporada <strong>${SAMPLE.temporada}</strong>.</p>
<div style="text-align:center;margin:20px 0"><div class="emoji">⚽</div></div>
<div class="carnet"><div class="carnet-header"><img src="${LOGO_URL}" alt="CD Bustarviejo" class="carnet-logo"/><div class="carnet-title">CARNET DE SOCIO<br/><span style="font-size:16px;color:#22c55e">CD BUSTARVIEJO</span></div></div>
<div class="carnet-data"><p><strong>NOMBRE:</strong> ${SAMPLE.nombre}</p><p><strong>Nº SOCIO:</strong> ${SAMPLE.numero}</p><p><strong>TEMPORADA:</strong> ${SAMPLE.temporada}</p><p><strong>DNI:</strong> ${SAMPLE.dni}</p></div>
<div class="carnet-footer"><div class="carnet-number">✅ SOCIO VERIFICADO</div><p style="color:#22c55e;font-size:12px;margin-top:10px">CUOTA PAGADA • 25€</p></div></div>
<div style="background:linear-gradient(135deg,#22c55e,#16a34a);color:white;padding:20px;border-radius:15px;margin:25px 0"><h3 style="margin:0 0 10px;font-size:18px">💚 ¡Gracias por formar parte de nuestra familia!</h3><p style="margin:5px 0;font-size:14px">Tu contribución es fundamental para el desarrollo de más de 200 jóvenes deportistas de Bustarviejo.</p><p style="margin:5px 0;font-size:14px">Juntos hacemos grande al CD Bustarviejo ⚽🏀</p></div>
<div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:15px;margin:20px 0"><p style="margin:0;font-size:14px;color:#166534"><strong>📲 Guarda este email</strong> como comprobante de tu membresía. Puedes presentarlo cuando lo necesites.</p></div>
<p style="font-size:14px;color:#64748b;margin-top:20px">Atentamente,<br/><strong style="color:#ea580c">CD Bustarviejo</strong><br/><span style="font-size:12px">Tu club de siempre 💚</span></p>
</div><div class="footer"><p style="margin:5px 0;font-size:14px">📧 <a href="mailto:cdbustarviejo@gmail.com">cdbustarviejo@gmail.com</a></p><p style="margin:5px 0;font-size:14px">📧 <a href="mailto:C.D.BUSTARVIEJO@HOTMAIL.ES">C.D.BUSTARVIEJO@HOTMAIL.ES</a></p><p style="margin-top:15px;font-size:12px;color:#94a3b8">© ${new Date().getFullYear()} CD Bustarviejo - Todos los derechos reservados</p></div></div></body></html>`;
}

async function sendResend(apiKey, subject, html) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'CD Bustarviejo <noreply@cdbustarviejo.com>', to: [TEST_RECIPIENT], subject, html }),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Resend ${response.status}: ${JSON.stringify(result)}`);
  return result.id;
}

Deno.serve(async (req: Request): Promise<Response> => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'No autorizado' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Solo administradores' }, { status: 403 });
    if (req.method !== 'POST') return Response.json({ error: 'Método no permitido' }, { status: 405 });

    const testMemberId = '6b22a49b4c4fb2890d6f4822';
    const testMembers = await base44.asServiceRole.entities.ClubMember.filter({ id: testMemberId });
    const testMember = testMembers?.[0];
    if (!testMember || testMember.numero_socio !== 'TEST-EMAIL-2026-004' ||
        testMember.email !== TEST_RECIPIENT || testMember.es_socio_externo !== true ||
        testMember.estado_pago !== 'Pagado' || testMember.activo !== true ||
        testMember.stripe_test_mode !== true) {
      return Response.json({ error: 'El registro de prueba no cumple las condiciones de seguridad.' }, { status: 409 });
    }

    const result = await base44.functions.invoke('publicMemberCard', {
      action: 'sendCarnetEmail',
      memberId: testMemberId,
      forceResend: true
    });
    const payload = result?.data || result;
    if (!payload?.success) {
      return Response.json({ error: payload?.error || 'No se pudo enviar el carnet de prueba', detail: payload }, { status: 502 });
    }
    return Response.json({
      ok: true,
      to: TEST_RECIPIENT,
      resend_id: payload.emailResult?.id || null,
      cardUrl: payload.cardUrl,
      alreadySent: payload.alreadySent === true,
      message: 'Se ha solicitado el envío del carnet individual del socio ficticio. No se ha modificado ningún socio real ni iniciado ningún pago.'
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'Error interno' }, { status: 500 });
  }
});
