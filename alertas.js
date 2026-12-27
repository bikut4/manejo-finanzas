/* Reglas de los avisos. Las usan la app (index.html) y el service worker (sw.js, con la app cerrada).
   La app guarda en IndexedDB una foto corta de los números del mes; aquí se decide qué avisar con esa foto y la fecha.
   No hay servidor: nada de esto sale del dispositivo. */
(function (g) {
  const TIPOS = {
    presupuesto: 'Presupuesto del mes (80 % y 100 %)',
    categoria: 'Topes por categoría (80 % y 100 %)',
    ritmo: 'Si a este ritmo te vas a pasar',
    grande: 'Gastos grandes',
    pago: 'Pagos programados (3 días antes, el día y vencidos)',
    tarjeta: 'Fecha de pago de tarjetas y créditos',
    quincena: 'Apartar el ahorro cuando llega la quincena',
    registro: 'Varios días sin registrar movimientos',
    semana: 'Resumen de la semana (lunes)',
    saldo: 'Saldo disponible bajo'
  };
  const DEF = { on: Object.fromEntries(Object.keys(TIPOS).map(k => [k, true])), grande: 300000, saldo: 0, dias: 4, ocultar: false };
  const conf = c => ({ ...DEF, ...(c || {}), on: { ...DEF.on, ...((c || {}).on || {}) } });
  const D = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) };
  const dif = (a, b) => Math.round((D(a) - D(b)) / 864e5); // días de b a a
  const mas = (k, n) => new Date(D(k) + n * 864e5).toISOString().slice(0, 10);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const corta = k => `${+k.slice(8)} ${MES[+k.slice(5, 7) - 1]}`;
  const plata = v => '$' + Math.round(v || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const cuando = n => n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`;

  /* s: foto que arma la app. hoy: 'AAAA-MM-DD'. Devuelve avisos ordenados por urgencia.
     Cada id cambia cuando el aviso es otro (otro mes, otro umbral), así cada uno se notifica una sola vez. */
  function evaluar(s, hoy) {
    const c = conf(s.cfg), on = c.on, out = [], mes = hoy.slice(0, 7), M = v => c.ocultar ? '•••' : plata(v);
    const add = (id, tipo, nivel, titulo, texto, ir) => out.push({ id, tipo, nivel, titulo, texto, ir });
    // Lo gastado solo sirve si la foto es de este mismo mes.
    if (s.mes === mes) {
      const dia = +hoy.slice(8), n = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).getUTCDate();
      const p = s.tope > 0 ? s.gastado / s.tope : 0;
      if (on.presupuesto && p >= 1) add(`pre:${mes}:100`, 'presupuesto', 3, 'Te pasaste del presupuesto', `Llevas ${M(s.gastado)} de ${M(s.tope)} este mes (${Math.round(p * 100)} %).`, 'inicio');
      else if (on.presupuesto && p >= .8) add(`pre:${mes}:80`, 'presupuesto', 2, `Ya usaste el ${Math.floor(p * 100)} % del presupuesto`, `Te quedan ${M(s.tope - s.gastado)} para ${n - dia + 1} día${n - dia ? 's' : ''}.`, 'inicio');
      if (on.ritmo && p < 1 && s.tope > 0 && dia >= 7) {
        const pr = s.gastado / dia * n;
        if (pr > s.tope * 1.05) add(`rit:${mes}:${Math.ceil(dia / 10)}`, 'ritmo', 2, 'A este ritmo te vas a pasar', `Cerrarías el mes en ${M(pr)}, ${M(pr - s.tope)} por encima del tope. Baja a ${M(Math.max(0, s.tope - s.gastado) / (n - dia + 1))} por día.`, 'ahorro');
      }
      if (on.categoria) (s.cats || []).forEach(k => {
        if (!(k.tope > 0)) return; const q = k.gastado / k.tope;
        if (q >= 1) add(`cat:${k.id}:${mes}:100`, 'categoria', 2, `${k.nombre}: tope superado`, `${M(k.gastado)} de ${M(k.tope)} este mes.`, 'finanzas');
        else if (q >= .8) add(`cat:${k.id}:${mes}:80`, 'categoria', 1, `${k.nombre}: vas en el ${Math.floor(q * 100)} %`, `Te quedan ${M(k.tope - k.gastado)} este mes.`, 'finanzas');
      });
    }
    if (on.grande) (s.grandes || []).forEach(x => { const d = dif(hoy, x.fecha); if (d >= 0 && d <= 3) add(`gra:${x.id}`, 'grande', 1, 'Gasto grande registrado', `${x.nombre}: ${M(x.monto)} el ${corta(x.fecha)}. ¿Lo reconoces y está bien categorizado?`, 'finanzas') });
    if (on.pago) (s.pagos || []).forEach(x => {
      const d = dif(x.fecha, hoy); if (d > 3 || d < -30) return;
      add(`pag:${x.id}:${x.fecha}:${d < 0 ? 'v' : d === 0 ? 'h' : 'p'}`, 'pago', d <= 0 ? 3 : 2, d < 0 ? `Pago vencido: ${x.nombre}` : `${x.nombre} se paga ${cuando(d)}`, `${M(x.monto)} · ${corta(x.fecha)}. Si ya lo pagaste, márcalo en la app.`, 'inicio');
    });
    if (on.tarjeta) (s.tarjetas || []).forEach(x => (x.fechas || []).forEach(f => {
      const d = dif(f, hoy); if (d > 5 || d < 0) return;
      if (x.ultimo && dif(f, x.ultimo) <= 20) return; // ya hay un abono para este corte
      add(`tar:${x.id}:${f}:${d <= 1 ? 'h' : 'p'}`, 'tarjeta', d <= 1 ? 3 : 2, `${x.nombre}: fecha de pago ${cuando(d)}`, `Debes cerca de ${M(x.debe)}. Paga a tiempo para no generar mora.`, 'ahorro');
    }));
    if (on.quincena) (s.quincenas || []).forEach(x => {
      const d = dif(hoy, x.fecha); if (x.hecho || !(x.monto > 0) || d < 0 || d > 5) return;
      add(`qui:${x.fecha}`, 'quincena', 2, 'Llegó la quincena: aparta primero', `Separa ${M(x.monto)} para tu ahorro antes de gastar.`, 'ahorro');
    });
    if (on.registro && s.ultimo) {
      const d = dif(hoy, s.ultimo);
      if (d >= c.dias) add(`reg:${s.ultimo}:${Math.floor((d - c.dias) / 7)}`, 'registro', 1, `${d} días sin registrar movimientos`, 'Importa los del correo o anótalos para que tus números sean reales.', 'finanzas');
    }
    if (on.saldo && c.saldo > 0 && s.disponible < c.saldo) add(`sal:${hoy.slice(0, 7)}:${Math.ceil(+hoy.slice(8) / 10)}`, 'saldo', 2, 'Saldo disponible bajo', `Te quedan cerca de ${M(s.disponible)} en tus cuentas.`, 'finanzas');
    if (on.semana && s.porDia) {
      // Se puede ver de lunes a miércoles, por si el lunes no se abrió la app.
      const w = (new Date(D(hoy)).getUTCDay() + 6) % 7, lun = mas(hoy, -w), suma = (a, k) => { let t = 0; for (let i = 0; i < k; i++) t += s.porDia[mas(a, i)] || 0; return t };
      if (w <= 2 && s.dia >= mas(lun, -1)) {
        const t = suma(mas(lun, -7), 7), prev = suma(mas(lun, -35), 28) / 4;
        if (t > 0) add(`sem:${lun}`, 'semana', 0, `La semana pasada gastaste ${M(t)}`, prev > 0 ? `${t > prev ? 'Es' : 'Bien: es'} ${Math.round(Math.abs(t / prev - 1) * 100)} % ${t > prev ? 'más' : 'menos'} que tu promedio de las 4 semanas anteriores.` : 'Revisa en qué se fue.', 'finanzas');
      }
    }
    return out.sort((a, b) => b.nivel - a.nivel);
  }

  /* Qué notificar: solo lo que no se ha mostrado. Si hay muchos de una vez, van en una sola notificación. */
  function notas(nuevos) {
    if (!nuevos.length) return [];
    if (nuevos.length > 3) return [{ titulo: `Tienes ${nuevos.length} avisos de tus finanzas`, texto: nuevos.slice(0, 4).map(a => '• ' + a.titulo).join('\n'), ir: 'inicio', tag: 'mf-resumen' }];
    return nuevos.map(a => ({ titulo: a.titulo, texto: a.texto, ir: a.ir, tag: a.id }));
  }

  /* ---- Almacén compartido entre la app y el service worker ---- */
  const abrir = () => new Promise((ok, ko) => { const r = indexedDB.open('mf-avisos', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) });
  const op = async (modo, fn) => { const db = await abrir(); try { return await new Promise((ok, ko) => { const t = db.transaction('kv', modo), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ko(t.error) }) } finally { db.close() } };
  const leer = k => op('readonly', s => s.get(k)), poner = (k, v) => op('readwrite', s => s.put(v, k)), limpiar = () => op('readwrite', s => s.clear());

  /* Muestra lo pendiente y lo marca como mostrado. reg: ServiceWorkerRegistration. */
  let cola = Promise.resolve(0);
  function notificar(reg, hoy) { return cola = cola.catch(() => 0).then(() => _notificar(reg, hoy)) }
  async function _notificar(reg, hoy) {
    const s = await leer('foto'); if (!s || !(await leer('activo'))) return 0;
    const visto = (await leer('visto')) || {}, ns = evaluar(s, hoy).filter(a => !visto[a.id]);
    for (const n of notas(ns)) await reg.showNotification(n.titulo, { body: n.texto, tag: n.tag, icon: 'icon-192.png', lang: 'es', data: { ir: n.ir } });
    if (ns.length) {
      ns.forEach(a => visto[a.id] = hoy);
      for (const k in visto) if (dif(hoy, visto[k]) > 70) delete visto[k];
      await poner('visto', visto);
    }
    return ns.length;
  }
  const api = { TIPOS, DEF, conf, evaluar, notas, dif, mas, leer, poner, limpiar, notificar };
  g.MF_AVISOS = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
