// Copia local del carnet para poder enseñarlo sin cobertura.
const key = (token) => `carnet_cache_${token.slice(0, 24)}`;

export function saveCarnet(token, data) {
  try {
    localStorage.setItem(key(token), JSON.stringify({ data, savedAt: new Date().toISOString() }));
  } catch {}
}

export function loadCarnet(token) {
  try {
    const raw = localStorage.getItem(key(token));
    if (!raw) return null;
    const { data, savedAt } = JSON.parse(raw);
    // Sin conexión no sabemos si ha renovado: si la fecha de vencimiento ya pasó, se muestra caducado.
    const venc = data.fecha_vencimiento ? new Date(`${String(data.fecha_vencimiento).slice(0, 10)}T23:59:59`) : null;
    const estado = venc && venc < new Date() ? "expirado" : data.estado;
    return { data: { ...data, estado }, savedAt };
  } catch {
    return null;
  }
}

export function clearCarnet(token) {
  try { localStorage.removeItem(key(token)); } catch {}
}

// Actualiza el manifest y los metadatos para que el icono instalado lleve el nombre del socio.
export function setCarnetInstallMeta(token, nombre) {
  const firstName = String(nombre || "").trim().split(/\s+/)[0] || "";
  let link = document.querySelector('link[rel="manifest"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "manifest";
    document.head.appendChild(link);
  }
  const start = encodeURIComponent(`/PublicMemberCard?token=${token}&app=carnet`);
  const href = `/functions/manifest?start_url=${start}&v=${token.slice(0, 12)}${firstName ? `&n=${encodeURIComponent(firstName)}` : ""}`;
  // Solo se cambia si es distinto: cambiarlo sin motivo hace que Android retire el botón de instalar.
  if (link.getAttribute("href") !== href) link.href = href;

  const title = firstName ? `Carnet ${firstName}` : "Mi Carnet";
  document.title = title;
  const setMeta = (name, content) => {
    let tag = document.querySelector(`meta[name="${name}"]`);
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", name);
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", content);
  };
  setMeta("apple-mobile-web-app-title", title);
  setMeta("application-name", title);
  setMeta("theme-color", "#ea580c");
}