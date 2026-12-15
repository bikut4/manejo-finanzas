// Pruebas del lector de correos. Ejecuta: node tests/bancos.test.js
// Los textos imitan el formato real de cada banco con nombres y números inventados.
const assert = require('assert');
const B = require('../bancos.js');
let n = 0;
const T = (name, fn) => { fn(); n++; console.log('ok -', name); };
const BC = 'alertasynotificaciones@ayn.notificacionesbancolombia.com';
const NOV7 = Date.UTC(2026, 10, 7, 15);

T('montos con distintos separadores', () => {
  assert.strictEqual(B.amount('$1,013,000.00'), 1013000);
  assert.strictEqual(B.amount('$5.300,00'), 5300);
  assert.strictEqual(B.amount('18,000'), 18000);
  assert.strictEqual(B.amount('$350000'), 350000);
  assert.strictEqual(B.amount('$200.000,00'), 200000);
  assert.strictEqual(B.amount('$70.300,00'), 70300);
});

T('fechas', () => {
  assert.strictEqual(B.dateOf('el 07/12/26 a las'), '2026-12-07');
  assert.strictEqual(B.dateOf('el 16/10/2026'), '2026-10-16');
  assert.strictEqual(B.dateOf('2026/11/21'), '2026-11-21');
});

T('Bancolombia: transferencia recibida (ingreso)', () => {
  const r = B.parse({ id: 'a', from: BC, date: NOV7, text: '| ¡Listo! | Todo salió bien | *Bancolombia: ANA, recibiste una transferencia de Empresa Demo SAS por $1,017,000.00 en tu cuenta *1111 conectada a la llave @ana123 el 07/12/26 a las 22:57. Con Bre-b es de una.* |' });
  assert.deepStrictEqual([r.kind, r.amount, r.date, r.desc], ['ingreso', 1017000, '2026-12-07', 'Transferencia de Empresa Demo Sas']);
  assert.strictEqual(B.suggest(r, { own: ['Perez'] }).type, 'ingreso');
});

T('Bancolombia: pago de proveedor recibido', () => {
  const r = B.parse({ id: 'b', from: BC, text: 'Bancolombia: Recibiste un pago PROVEEDOR de EMPRESA DEMO por $1017000.00 en tu cuenta de Ahorros el 08/05/2026 a las 14:29.' });
  assert.deepStrictEqual([r.kind, r.amount, r.date], ['ingreso', 1017000, '2026-05-08']);
});

T('Bancolombia: transferencia a llave propia es transferencia', () => {
  const r = B.parse({ id: 'c', from: BC, text: 'Bancolombia: ANA, transferiste $1,013,000.00 a la llave @ana999 desde tu cuenta *1111 a ANA PEREZ el 08/12/26 a las 00:34. Con Bre-b es de una y gratis.' });
  assert.deepStrictEqual([r.kind, r.amount, r.date], ['transfer_out', 1013000, '2026-12-08']);
  assert.strictEqual(B.suggest(r, { own: ['Perez'] }).type, 'transfer');
  assert.strictEqual(B.suggest(r, { own: [] }).type, 'gasto');
});

T('Bancolombia: transferencia a otra cuenta', () => {
  const r = B.parse({ id: 'd', from: BC, text: 'Bancolombia: Transferiste $40000.00 desde tu cuenta *1111 a la cuenta *3001234567 el 12/09/26 a las 17:20.' });
  assert.deepStrictEqual([r.kind, r.amount, r.desc], ['transfer_out', 40000, 'Transferencia a cuenta terminada en 4567']);
});

T('Bancolombia: compra con débito', () => {
  const r = B.parse({ id: 'e', from: BC, text: 'Bancolombia: Compraste $23.987,00 en UBR* PENDING.UBER.CO con tu T.Deb *2222, el 08/10/2026 a las 20:07. Si tienes dudas' });
  assert.deepStrictEqual([r.kind, r.amount, r.date], ['gasto', 23987, '2026-10-08']);
  assert.strictEqual(B.guessCat(r.desc, r.kind), 'transp');
});

T('Bancolombia: pago QR, pago a convenio y retiro', () => {
  const q = B.parse({ id: 'f', from: BC, text: 'Bancolombia: ANA PEREZ pagaste $18000.00 por codigo QR desde tu cuenta *1111 a la llave 0093170717 el 11/09/2026 a las 21:19.' });
  assert.deepStrictEqual([q.kind, q.amount], ['gasto', 18000]);
  const p = B.parse({ id: 'g', from: BC, text: 'Bancolombia: Pagaste $680000.00 a PATRIMONIO AUTONOMO DEMO desde tu producto 1111 el 06/10/2026 16:42:02.' });
  assert.deepStrictEqual([p.kind, p.amount, p.date], ['gasto', 680000, '2026-10-06']);
  const w = B.parse({ id: 'h', from: BC, text: 'Bancolombia: Retiraste $200.000,00 en CAJERO CENTRO de tu T.Deb **2222 el 10/05/2026 a las 13:07.' });
  assert.deepStrictEqual([w.kind, w.amount], ['retiro', 200000]);
  assert.strictEqual(B.suggest(w, {}).type, 'gasto');
  assert.strictEqual(B.guessCat('Retiro en cajero', 'retiro'), 'efec');
});

T('Davivienda: compra aprobada con tarjeta de crédito', () => {
  const r = B.parse({ id: 'i', from: 'BANCO_DAVIVIENDA@davivienda.com', text: ' DAVIVIENDA | | DAVIVIENDA: Apreciado(a) ANA: Le informamos que se ha registrado el siguiente movimiento de su Tarjeta Crédito terminada en ****9999: Fecha: 2026/11/21 Hora: 01:21:41 Valor Transacción: 106,700 Clase de Movimiento: Compra . Respuesta: Aprobado(a) Lugar de Transacción: CORRAL ARP TERMINAL 1 Atentamente, BANCO DAVIVIENDA S.A. |' });
  assert.deepStrictEqual([r.kind, r.amount, r.date, r.place, r.skip], ['gasto', 106700, '2026-11-21', 'Corral Arp Terminal 1', '']);
  assert.strictEqual(B.guessCat(r.desc, r.kind), 'alim');
});

T('Davivienda: compra rechazada se omite', () => {
  const r = B.parse({ id: 'j', from: 'BANCO_DAVIVIENDA@davivienda.com', snippet: 'DAVIVIENDA: Apreciado(a) ANA: Le informamos que se ha registrado el siguiente movimiento de su Tarjeta Crédito terminada en ****9999: Fecha: 2026/12/12 Hora: 09:40:44 Valor Transacción: 18000', text: 'DAVIVIENDA: Apreciado(a) ANA: Le informamos que se ha registrado el siguiente movimiento de su Tarjeta Crédito terminada en ****9999: Fecha: 2026/12/12 Hora: 09:40:44 Valor Transacción: 18,000 Clase de Movimiento: Compra . Respuesta: Declinada(o) Tarjeta Bloqueada Lugar de Transacción: PAYU*NINTENDO ESHOP CO Atentamente, BANCO DAVIVIENDA S.A.' });
  assert.strictEqual(r.amount, 18000);
  assert.ok(r.skip);
  assert.strictEqual(B.suggest(r, {}).type, 'omitir');
});

T('Nu: pago con cuenta Nu', () => {
  const r = B.parse({ id: 'k', from: 'nu@nu.com.co', date: NOV7, subject: 'Pagaste en CINE DEMO S.A. con Cuenta Nu', text: '| Pagaste con tu Cuenta de ahorros Nu | | ## Hola, Ana: | | Pagaste en: | | CINE DEMO S.A. | | La cantidad de: | | $70.300,00 | | Más el impuesto del 4xmil de: | | $0,00 |' });
  assert.deepStrictEqual([r.kind, r.amount, r.date, r.desc], ['gasto', 70300, '2026-11-07', 'Cine Demo S.A.']);
});

T('Nu: pago a Davivienda se sugiere como transferencia', () => {
  const r = B.parse({ id: 'l', from: 'nu@nu.com.co', subject: 'Pagaste en Davivienda con Cuenta Nu', text: 'Pagaste en: Davivienda La cantidad de: $837.033,00 Más el impuesto del 4xmil de: $0,00' });
  const s = B.suggest(r, {});
  assert.deepStrictEqual([s.type, s.toBank], ['transfer', 'davivienda']);
});

T('Nu: envío de dinero', () => {
  const r = B.parse({ id: 'm', from: 'nu@nu.com.co', subject: 'El dinero que enviaste ya está del otro lado', text: '| Confirmamos tu envío de dinero | | Recibe | | Pedro G. Nu placa: ABC123 | | Monto | | $11.000,00 | | Impuesto del 4x1.000 | | $0,00 |' });
  assert.deepStrictEqual([r.kind, r.amount, r.desc], ['transfer_out', 11000, 'Transferencia a Pedro G.']);
});

T('correos que no son movimientos', () => {
  assert.strictEqual(B.parse({ id: 'n', from: 'nu@nu.com.co', subject: 'Tu contraseña fue actualizada', text: 'Tu contraseña para entrar a la app Nu fue actualizada' }), null);
  assert.strictEqual(B.parse({ id: 'o', from: 'info@tienda.com', text: 'Compraste $5.000 en algo el 01/01/2026' }), null);
});

T('búsqueda de Gmail', () => {
  assert.strictEqual(B.query(['bancolombia', 'nu'], '2026-11-01'), 'from:(notificacionesbancolombia.com OR nu@nu.com.co) after:2026/11/01');
});

T('Bancolombia: pago con Botón Bancolombia (gasto)', () => {
  const r = B.parse({ id: 'bb', from: BC, snippet: 'Notificación Transaccional Bancolombia: Transferiste $70819.00 por Boton Bancolombia a UNE EPM Telecomunicaciones SA desde producto *1111. 16/07/2026 07:59:02 ¿Dudas? 018000931987.' });
  assert.deepStrictEqual([r.kind, r.amount, r.date, r.desc], ['gasto', 70819, '2026-07-16', 'Pago a Une Epm Telecomunicaciones Sa']);
  assert.strictEqual(B.guessCat(r.desc, r.kind), 'serv');
});

T('Davivienda: compra declinada de manera preventiva se omite', () => {
  const r = B.parse({ id: 'dp', from: 'BANCO_DAVIVIENDA@davivienda.com', text: 'DAVIVIENDA: Compra Declinada(o) de manera preventiva por $277,537, Tarjeta *1234, Hora 08:45. Verifique los datos de su tarjeta en la App Davivienda.' });
  assert.strictEqual(r.amount, 277537);
  assert.strictEqual(B.suggest(r, {}).type, 'omitir');
});

T('Bancolombia: transferencia por QR a otra cuenta (gasto)', () => {
  const r = B.parse({ id: 'qr2', from: BC, snippet: '¡Listo! Todo salió bien con tus movimientos Bancolombia: Transferiste $18000.00 por QR desde tu cuenta 1111 a la cuenta 0255, el 2026/04/10 19:19. ¿Dudas?' });
  assert.deepStrictEqual([r.kind, r.amount, r.date], ['gasto', 18000, '2026-04-10']);
});


T('Crediorbe es pago a otras deudas y PawFlow es salario', () => {
  const r = { bank: 'nu', kind: 'gasto', counterpart: 'PATRIMONIO AUTÓNOMO FC CREDIORBE - HOLDING', desc: 'Patrimonio Autonomo Fc Crediorbe' };
  const s = B.suggest(r, {});
  assert.strictEqual(s.type, 'gasto');
  assert.strictEqual(s.note, 'Pago a otras deudas');
  assert.strictEqual(B.guessCat(r.desc, 'gasto'), 'otrasd');
  assert.strictEqual(B.guessCat('Pago PawFlow SAS', 'ingreso'), 'salario');
  assert.strictEqual(B.guessCat('Transferencia de Ana', 'ingreso'), 'otroi');
});
console.log(`\n${n} pruebas correctas`);
