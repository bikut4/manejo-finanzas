// Manejo de Finanzas: widget para iPhone (app gratuita "Scriptable").
// Muestra el neto del mes, el presupuesto, los próximos pagos y los gastos por categoría.
// Lee el archivo resumen.json que la app guarda en tu repositorio privado de datos.
//
// Primera vez: abre este script dentro de Scriptable y elige "Configurar".
// Te pedirá usuario de GitHub, repositorio de datos, token y la dirección de la app.

const KEY = 'manejo_finanzas_cfg';
const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), 'manejo_finanzas_resumen.json');

const C = {
  bg: new Color('#0b0f19'), card: new Color('#192234'), text: new Color('#f1f5f9'),
  mute: new Color('#94a3b8'), primary: new Color('#e11d48'), accent: new Color('#06b6d4'),
  ok: new Color('#10b981'), warn: new Color('#f59e0b'), bad: new Color('#fb7185'),
};

const money = n => '$' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const short = n => Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace('.', ',') + 'M' : Math.abs(n) >= 1e3 ? '$' + Math.round(n / 1e3) + 'k' : money(n);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = k => { const [, m, d] = k.split('-'); return `${+d} ${MES[+m - 1]}`; };

function getCfg() { return Keychain.contains(KEY) ? JSON.parse(Keychain.get(KEY)) : null; }

async function setup() {
  const old = getCfg() || {};
  const a = new Alert();
  a.title = 'Configurar widget';
  a.message = 'El token solo se guarda en el llavero de este iPhone.';
  a.addTextField('Usuario de GitHub', old.owner || 'bikut4');
  a.addTextField('Repositorio de datos', old.repo || 'manejo-finanzas-datos');
  a.addSecureTextField('Token (github_pat_…)', old.token || '');
  a.addTextField('Dirección de la app', old.app || 'https://bikut4.github.io/manejo-finanzas/');
  a.addAction('Guardar');
  a.addCancelAction('Cancelar');
  if (await a.presentAlert() === -1) return null;
  const cfg = { owner: a.textFieldValue(0).trim(), repo: a.textFieldValue(1).trim(), token: a.textFieldValue(2).trim(), app: a.textFieldValue(3).trim() };
  Keychain.set(KEY, JSON.stringify(cfg));
  return cfg;
}

async function loadData(cfg) {
  try {
    const r = new Request(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/resumen.json`);
    r.headers = { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw+json' };
    r.timeoutInterval = 15;
    const data = await r.loadJSON();
    if (!data || data.neto === undefined) throw new Error(data && data.message ? data.message : 'Sin datos');
    fm.writeString(CACHE, JSON.stringify(data));
    return data;
  } catch (e) {
    if (fm.fileExists(CACHE)) { const d = JSON.parse(fm.readString(CACHE)); d._offline = true; return d; }
    throw e;
  }
}

function bar(pct, color, w, h = 6) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h); ctx.opaque = false; ctx.respectScreenScale = true;
  const bg = new Path(); bg.addRoundedRect(new Rect(0, 0, w, h), h / 2, h / 2);
  ctx.addPath(bg); ctx.setFillColor(C.card); ctx.fillPath();
  const fw = Math.max(h, Math.min(1, pct) * w);
  const fg = new Path(); fg.addRoundedRect(new Rect(0, 0, fw, h), h / 2, h / 2);
  ctx.addPath(fg); ctx.setFillColor(color); ctx.fillPath();
  return ctx.getImage();
}

function txt(stack, s, size, color = C.text, bold = false) {
  const t = stack.addText(String(s));
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  return t;
}

function budgetBlock(w, d, width) {
  if (!d.presupuesto) { txt(w, `Gastado ${money(d.gastado)}`, 12, C.mute); return; }
  const pct = d.gastado / d.presupuesto;
  const col = pct < 0.75 ? C.ok : pct < 1 ? C.warn : C.bad;
  const row = w.addStack(); row.centerAlignContent();
  txt(row, 'Gastos', 11, C.mute); row.addSpacer();
  txt(row, `${Math.round(pct * 100)}%`, 11, col, true);
  w.addSpacer(3);
  w.addImage(bar(pct, col, width));
  w.addSpacer(3);
  const left = d.presupuesto - d.gastado;
  txt(w, left >= 0 ? `Quedan ${short(left)}${d.diasRestantes ? ' · ' + short(d.porDia) + '/día' : ''}` : `Excedido ${short(-left)}`, 11, left >= 0 ? C.mute : C.bad);
}

function build(d, family, cfg) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.setPadding(14, 14, 14, 14);
  if (cfg && cfg.app) w.url = cfg.app.replace(/#.*$/, '') + '#inicio';
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  const head = w.addStack(); head.centerAlignContent();
  txt(head, d.mes.toUpperCase(), 10, C.accent, true); head.addSpacer();
  if (d._offline) txt(head, 'sin conexión', 9, C.warn);
  w.addSpacer(4);
  txt(w, 'Neto del mes', 11, C.mute);
  txt(w, family === 'small' ? short(d.neto) : money(d.neto), family === 'small' ? 24 : 26, C.text, true);

  if (family === 'small') {
    w.addSpacer();
    budgetBlock(w, d, 120);
    return w;
  }

  if (d.quincenal) {
    const q = w.addStack();
    txt(q, `Q1 ${fecha(d.q1d)}: ${short(d.q1)}`, 11, C.mute); q.addSpacer(10);
    txt(q, `Q2 ${fecha(d.q2d)}: ${short(d.q2)}`, 11, C.mute);
  }
  w.addSpacer(8);

  const cols = w.addStack(); cols.topAlignContent();
  const l = cols.addStack(); l.layoutVertically(); l.size = new Size(140, 0);
  budgetBlock(l, d, 130);
  cols.addSpacer(12);
  const r = cols.addStack(); r.layoutVertically();
  txt(r, 'Próximos pagos', 11, C.mute);
  (d.proximos || []).slice(0, family === 'large' ? 5 : 3).forEach(p => {
    const row = r.addStack();
    txt(row, `${fecha(p.date)} ${p.name}`, 11, p.vencido ? C.bad : C.text); row.addSpacer(4);
    txt(row, short(p.amount), 11, C.text, true);
  });
  if (!(d.proximos || []).length) txt(r, 'Nada pendiente', 11, C.text);

  if (family === 'large') {
    w.addSpacer(12);
    txt(w, 'Gastos por categoría', 11, C.mute);
    const max = Math.max(1, ...(d.categorias || []).map(c => Math.max(c.value, c.limit || 0)));
    (d.categorias || []).slice(0, 5).forEach(c => {
      w.addSpacer(4);
      const row = w.addStack();
      txt(row, c.label, 12); row.addSpacer();
      txt(row, money(c.value) + (c.limit ? ' / ' + short(c.limit) : ''), 12, c.limit && c.value > c.limit ? C.bad : C.text, true);
      w.addSpacer(2);
      w.addImage(bar(c.value / max, new Color(c.color || '#06b6d4'), 290, 5));
    });
    w.addSpacer(10);
    const s = w.addStack();
    txt(s, `Saldo ${short(d.saldo)}`, 11, C.mute); s.addSpacer();
    txt(s, `Recargos ${short(d.recargos)} · ${d.horas} h`, 11, C.mute);
    if (d.proximoTurno) { w.addSpacer(4); txt(w, `Próximo turno: ${d.proximoTurno.dia} ${d.proximoTurno.code} ${d.proximoTurno.start}–${d.proximoTurno.end}`, 11, C.accent); }
  }
  w.addSpacer();
  return w;
}

function errorWidget(msg) {
  const w = new ListWidget(); w.backgroundColor = C.bg;
  txt(w, 'Manejo de Finanzas', 12, C.accent, true); w.addSpacer(6);
  const t = w.addText(msg); t.font = Font.systemFont(11); t.textColor = C.mute;
  return w;
}

let cfg = getCfg();
if (config.runsInApp) {
  const m = new Alert();
  m.title = 'Manejo de Finanzas';
  m.addAction('Vista previa pequeña'); m.addAction('Vista previa mediana'); m.addAction('Vista previa grande'); m.addAction('Configurar');
  m.addCancelAction('Cerrar');
  const i = await m.presentSheet();
  if (i === 3 || (!cfg && i >= 0)) cfg = await setup();
  if (cfg && i >= 0 && i <= 2) {
    try {
      const d = await loadData(cfg);
      const fam = ['small', 'medium', 'large'][i];
      const w = build(d, fam, cfg);
      if (i === 0) await w.presentSmall(); else if (i === 1) await w.presentMedium(); else await w.presentLarge();
    } catch (e) { await errorWidget('No pude leer tus datos: ' + e.message).presentMedium(); }
  }
} else {
  let w;
  if (!cfg) w = errorWidget('Abre este script en Scriptable y elige “Configurar”.');
  else {
    try { w = build(await loadData(cfg), config.widgetFamily || 'medium', cfg); }
    catch (e) { w = errorWidget('Sin datos todavía. Abre la app y sincroniza. (' + e.message + ')'); }
  }
  Script.setWidget(w);
}
Script.complete();
