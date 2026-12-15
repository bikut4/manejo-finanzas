/* Lector de correos de notificación de bancos colombianos.
   Solo convierte el texto de un correo en un movimiento: no se conecta a nada ni guarda nada.
   Lo usan la app (index.html) y las pruebas (tests/bancos.test.js). */
(function (root) {
  'use strict';

  // Remitentes que se buscan en Gmail para cada banco.
  const BANKS = {
    bancolombia: { name: 'Bancolombia', from: ['notificacionesbancolombia.com'] },
    nu: { name: 'Nu', from: ['nu@nu.com.co'] },
    davivienda: { name: 'Davivienda', from: ['banco_davivienda@davivienda.com'] }
  };

  const pad = n => String(n).padStart(2, '0');
  const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function htmlToText(html) {
    return String(html || '')
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>|<\/(p|div|tr|td|th|li|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
  }

  // Deja el texto en una sola línea, sin los adornos de tablas y negritas.
  const clean = s => String(s || '').replace(/[|*#_​͏ ]+/g, ' ').replace(/\s+/g, ' ').trim();

  // "$1,013,000.00", "$5.300,00", "18,000", "$350000" → número entero de pesos.
  function amount(raw) {
    let s = String(raw || '').replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
    if (!s) return NaN;
    let dec = 0;
    const m = s.match(/[.,](\d{1,2})$/);
    if (m) { dec = +('0.' + m[1].padEnd(2, '0')); s = s.slice(0, -m[0].length); }
    const n = +s.replace(/[.,]/g, '') + dec;
    return isFinite(n) ? Math.round(n) : NaN;
  }

  // "08/12/26", "16/10/2026" (día/mes/año) o "2026/12/12" (año/mes/día) → "2026-12-08".
  function dateOf(raw, fallbackMs) {
    const s = String(raw || '');
    let m = s.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (m) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
    const d = new Date(fallbackMs || Date.now());
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  const title = s => clean(s).toLowerCase().replace(/(^|[\s*/.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

  function bankOf(from) {
    const f = fold(from);
    for (const k in BANKS) if (BANKS[k].from.some(x => f.includes(x))) return k;
    return null;
  }

  const $A = '\\$\\s?([\\d.,]+)';
  const DT = '(\\d{1,2}/\\d{1,2}/\\d{2,4}|\\d{4}/\\d{1,2}/\\d{1,2})';

  /* ---------- Bancolombia ---------- */
  const BC = [
    [new RegExp(`recibiste una transferencia de (.{1,80}?) por ${$A}.*?\\bel ${DT}`, 'i'),
      m => ({ kind: 'ingreso', counterpart: m[1], amount: m[2], date: m[3], desc: 'Transferencia de ' + title(m[1]) })],
    [new RegExp(`recibiste un (pago(?: [a-z]+)?) de (.{1,80}?) por ${$A}.*?\\bel ${DT}`, 'i'),
      m => ({ kind: 'ingreso', counterpart: m[2], amount: m[3], date: m[4], desc: title(m[1]) + ' de ' + title(m[2]) })],
    [new RegExp(`recibiste (?:una |un )?(consignaci[oó]n|abono|dep[oó]sito|transferencia)(?: de (.{1,80}?))? por ${$A}.*?\\bel ${DT}`, 'i'),
      m => ({ kind: 'ingreso', counterpart: m[2] || '', amount: m[3], date: m[4], desc: title(m[1]) + (m[2] ? ' de ' + title(m[2]) : '') })],
    [new RegExp(`transferiste ${$A} a la llave (\\S+) desde tu cuenta \\*?\\d+ a (.{1,80}?) el ${DT}`, 'i'),
      m => ({ kind: 'transfer_out', counterpart: m[3] + ' ' + m[2], amount: m[1], date: m[4], desc: 'Transferencia a ' + title(m[3]) })],
    [new RegExp(`transferiste ${$A} desde tu cuenta \\*?\\d+ a la cuenta \\*?(\\d+) el ${DT}`, 'i'),
      m => ({ kind: 'transfer_out', counterpart: 'cuenta ' + m[2], amount: m[1], date: m[3], desc: 'Transferencia a cuenta terminada en ' + m[2].slice(-4) })],
    [new RegExp(`transferiste ${$A} por bot[oó]n bancolombia a (.{1,80}?) desde (?:tu )?(?:producto|cuenta) \\*?\\d+\\.? ${DT}`, 'i'),
      m => ({ kind: 'gasto', counterpart: m[2], amount: m[1], date: m[3], desc: 'Pago a ' + title(m[2]), place: title(m[2]) })],
    [new RegExp(`transferiste ${$A} por (?:c[oó]digo )?QR desde tu cuenta \\*?\\d+ a la cuenta \\*?(\\d+),? el ${DT}`, 'i'),
      m => ({ kind: 'gasto', counterpart: 'cuenta ' + m[2], amount: m[1], date: m[3], desc: 'Pago con código QR' })],
    [new RegExp(`pagaste ${$A} por c[oó]digo QR.*?a la llave (\\S+) el ${DT}`, 'i'),
      m => ({ kind: 'gasto', counterpart: m[2], amount: m[1], date: m[3], desc: 'Pago con código QR' })],
    [new RegExp(`pagaste ${$A} a (.{1,80}?) desde tu (?:producto|cuenta) \\*?\\d+ el ${DT}`, 'i'),
      m => ({ kind: 'gasto', counterpart: m[2], amount: m[1], date: m[3], desc: 'Pago a ' + title(m[2]), place: title(m[2]) })],
    [new RegExp(`compraste ${$A} en (.{1,80}?) con tu (?:t\\.?\\s?(?:deb|cred)\\w*|tarjeta)[^,]*?,? el ${DT}`, 'i'),
      m => ({ kind: 'gasto', counterpart: m[2], amount: m[1], date: m[3], desc: title(m[2]), place: title(m[2]) })],
    [new RegExp(`retiraste ${$A} en (.{1,80}?) de tu .*?\\bel ${DT}`, 'i'),
      m => ({ kind: 'retiro', counterpart: m[2], amount: m[1], date: m[3], desc: 'Retiro en ' + title(m[2]) })]
  ];

  function bancolombia(t) {
    for (const [re, f] of BC) { const m = t.match(re); if (m) return f(m); }
    return null;
  }

  /* ---------- Davivienda ---------- */
  function davivienda(t) {
    // "Compra Declinada(o) de manera preventiva por $277,537, Tarjeta *3378": no se cobró nada.
    const pv = t.match(/(Compra|Avance|Retiro) (Declinad[oa]\(?o?\)?|Rechazad[oa]|Negad[oa])[^$]{0,40}por \$\s?([\d.,]+),? Tarjeta \*?(\d+)/i);
    if (pv) return { kind: 'gasto', counterpart: '', amount: pv[3], card: pv[4], desc: title(pv[1]) + ' rechazada', skip: 'Rechazada por el banco: no se cobró' };
    const m = t.match(/movimiento de su (.{1,80}?) terminad[oa] en \**\s*(\d+):? Fecha: (\d{4}\/\d{1,2}\/\d{1,2}) Hora: [\d:]+ Valor Transacci[oó]n: \$?\s?([\d.,]+) Clase de Movimiento: (.{1,80}?)\s*\.?\s*Respuesta: (.{1,80}?) Lugar de Transacci[oó]n: (.{1,80}?)(?: Atentamente|$)/i);
    if (!m) return null;
    const product = clean(m[1]), clase = clean(m[5]), place = clean(m[7]).replace(/[\s.]+$/, '');
    const base = { counterpart: place, amount: m[4], date: m[3], card: m[2], product, place: title(place) };
    if (!/aprob/i.test(m[6])) return { ...base, kind: 'gasto', desc: title(place), skip: 'Rechazada por el banco: ' + clean(m[6]) };
    if (/retiro|avance/i.test(clase)) return { ...base, kind: 'retiro', desc: 'Retiro en ' + title(place) };
    if (/abono|pago|consignaci|devoluci|reverso/i.test(clase) && !/compra/i.test(clase)) return { ...base, kind: 'transfer_in', desc: title(clase) + ' a ' + product };
    return { ...base, kind: 'gasto', desc: title(place) };
  }

  /* ---------- Nu ---------- */
  function nu(t, subject) {
    const sub = clean(subject);
    let m = sub.match(/^Pagaste en (.{1,80}?) con (?:tu )?(.+)$/i);
    if (m) {
      const a = t.match(new RegExp('La cantidad de:?\\s*' + $A, 'i'));
      if (!a) return null;
      const tax = t.match(new RegExp('4\\s?x\\s?(?:mil|1[.,]?000)\\D{0,10}' + $A, 'i'));
      const extra = tax ? amount(tax[1]) || 0 : 0;
      return { kind: 'gasto', counterpart: m[1], amount: amount(a[1]) + extra, desc: title(m[1]), place: title(m[1]) };
    }
    m = t.match(new RegExp('Recibe\\s+(.{1,80}?)\\s+Monto\\s+' + $A, 'i'));
    if (m && /envi(o|aste)/i.test(sub + ' ' + t)) {
      const tax = t.match(new RegExp('4\\s?x\\s?(?:mil|1[.,]?000)\\D{0,10}' + $A, 'i'));
      const who = m[1].replace(/\s+(Nu placa|Placa|Llave|Banco|Cuenta)\b.*$/i, '');
      return { kind: 'transfer_out', counterpart: m[1], amount: amount(m[2]) + (tax ? amount(tax[1]) || 0 : 0), desc: 'Transferencia a ' + title(who) };
    }
    m = t.match(new RegExp('(?:recibiste|te (?:enviaron|lleg[oó])|te transfiri[oó])[^$]{0,160}?' + $A, 'i'));
    if (m) {
      const who = (t.match(/(?:Env[ií]a|De(?:sde)?|Remitente):?\s+(.{1,80}?)\s+(?:Monto|La cantidad|Valor|\$)/i) || [])[1] || '';
      return { kind: 'ingreso', counterpart: who, amount: m[1], desc: who ? 'Transferencia de ' + title(who) : 'Dinero recibido en Nu' };
    }
    return null;
  }

  /* Convierte un correo en un movimiento.
     msg: {id, from, subject, snippet, text, html, date (milisegundos)}
     Devuelve null si el correo no es un movimiento reconocido. */
  function parse(msg) {
    const bank = bankOf(msg.from);
    if (!bank) return null;
    const body = clean(msg.text || htmlToText(msg.html));
    const run = t => bank === 'bancolombia' ? bancolombia(t) : bank === 'davivienda' ? davivienda(t) : nu(t, msg.subject);
    // Primero el cuerpo completo; el resumen corto de Gmail queda como respaldo.
    let r = body ? run(body) : null;
    if (!r && msg.snippet) r = run(clean(msg.snippet));
    if (!r) return null;
    const amt = typeof r.amount === 'number' ? r.amount : amount(r.amount);
    if (!(amt > 0)) return null;
    return {
      id: msg.id, bank, kind: r.kind, amount: amt, date: dateOf(r.date, msg.date),
      desc: clean(r.desc).slice(0, 80), place: clean(r.place || ''), counterpart: clean(r.counterpart || ''),
      skip: r.skip || ''
    };
  }

  /* ---------- Sugerencias: tipo de movimiento y categoría ---------- */
  const CAT_WORDS = [
    ['alim', /restaur|empanad|burger|pizza|crepes|waffle|qbano|corral|coffee|cafe|frisby|kfc|mcdonald|subway|panader|fruver|supermerc|mercado|exito|carulla|jumbo|olimpica|\bd1\b|\bara\b|rappi|ifood|novaventa|dejamu|galiet|asader|comida|helad|juan valdez|oma\b/],
    ['transp', /uber|didi|cabify|indriver|taxi|\beds\b|gasolin|terpel|primax|texaco|peaje|parqueader|transmilenio|metro|tullave|sitp|avianca|latam|wingo|terminal de transporte/],
    ['salud', /drogueri|farmac|clinica|hospital|\beps\b|laboratorio|odontolog|optica/],
    ['serv', /tigo|claro|movistar|\betb\b|wom\b|enel|codensa|vanti|acueducto|\bepm\b|hacienda|impuesto|netflix|spotify|youtube|disney|hbo|prime video|icloud|google/],
    ['viv', /arriendo|administraci[oó]n|inmobiliari/],
    ['compras', /dollarcity|falabella|amazon|mercadolibre|mercado libre|nintendo|playstation|tienda|almacen|homecenter|ktronix|alkosto|zara|adidas|nike|temu|shein/]
  ];

  function guessCat(text, kind) {
    const f = fold(text);
    if (kind === 'ingreso') return /n[oó]mina|pawflow|paw flow/.test(f) ? 'salario' : 'otroi';
    if (kind === 'retiro') return 'efec';
    if (/crediorbe/.test(f)) return 'otrasd';
    if (/scotiabank|colpatria|pago tarjeta|pago de tarjeta/.test(f)) return 'deuda';
    for (const [cat, re] of CAT_WORDS) if (re.test(f)) return cat;
    return 'otros';
  }

  const BANK_WORDS = { bancolombia: /bancolombia/, nu: /\bnu\b|nubank|nu colombia/, davivienda: /davivienda|davibank|daviplata/ };

  /* Decide cómo registrar un movimiento leído.
     opts.own: lista de palabras (nombres, llaves) que identifican tus propias cuentas.
     Devuelve {type: 'gasto'|'ingreso'|'transfer'|'omitir', toBank, note}. */
  function suggest(mv, opts) {
    const own = (opts && opts.own || []).map(fold).map(s => s.trim()).filter(s => s.length > 2);
    const cp = fold(mv.counterpart + ' ' + mv.desc);
    const isOwn = own.some(w => cp.includes(w));
    const otherBank = Object.keys(BANK_WORDS).find(k => k !== mv.bank && BANK_WORDS[k].test(cp));
    if (mv.skip) return { type: 'omitir', note: mv.skip };
    switch (mv.kind) {
      case 'ingreso':
        return isOwn ? { type: 'omitir', note: 'Viene de una cuenta tuya: se registra como transferencia desde la otra cuenta' } : { type: 'ingreso' };
      case 'transfer_in':
        return { type: 'omitir', note: 'Pago o abono a este producto: normalmente ya está como transferencia desde la cuenta que pagó' };
      case 'retiro':
        // El efectivo casi nunca se registra gasto por gasto: el retiro cuenta como gasto para que no se acumule plata ficticia en «Efectivo».
        return { type: 'gasto', note: 'Retiro en efectivo: se cuenta como gasto (cámbialo a transferencia si anotas lo que gastas en efectivo)' };
      case 'transfer_out':
        if (isOwn) return { type: 'transfer', toBank: otherBank || '', note: 'Va a una cuenta tuya' };
        return { type: 'gasto' };
      default:
        if (otherBank) return { type: 'transfer', toBank: otherBank, note: 'Pago a tu ' + BANKS[otherBank].name + ': se registra como transferencia para no contar dos veces' };
        if (isOwn) return { type: 'transfer', toBank: '', note: 'Va a una cuenta tuya' };
        if (/crediorbe/.test(cp)) return { type: 'gasto', note: 'Pago a otras deudas' };
        if (/scotiabank|colpatria|bbva|banco de bogota|av villas|occidente|popular|itau|falabella|serfinanza|cartera|tarjeta/.test(cp))
          return { type: 'gasto', note: 'Parece el pago de una tarjeta: si ya registras sus compras, márcalo como transferencia u omítelo' };
        return { type: 'gasto' };
    }
  }

  function query(bankKeys, since) {
    const from = bankKeys.flatMap(k => BANKS[k] ? BANKS[k].from : []);
    if (!from.length) return '';
    const d = since ? since.replace(/-/g, '/') : '';
    return `from:(${from.join(' OR ')})${d ? ' after:' + d : ''}`;
  }

  const api = { BANKS, parse, suggest, guessCat, query, amount, dateOf, htmlToText, bankOf, fold };
  root.MF_BANCOS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
