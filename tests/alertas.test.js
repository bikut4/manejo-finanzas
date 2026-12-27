// Pruebas de los avisos. Ejecuta: node tests/alertas.test.js  (números inventados)
const assert = require('assert');
const A = require('../alertas.js');
let n = 0; const T = (name, fn) => { fn(); n++; console.log('ok -', name) };
const ids = (s, h) => A.evaluar(s, h).map(a => a.id);
const base = { mes: '2027-03', dia: '2027-03-10', tope: 1000000, gastado: 100000, cats: [] };

T('presupuesto: nada, 80 % y 100 %', () => {
  assert.deepStrictEqual(ids(base, '2027-03-10'), []);
  assert.ok(ids({ ...base, gastado: 800000 }, '2027-03-30').includes('pre:2027-03:80'));
  const p = ids({ ...base, gastado: 1000000 }, '2027-03-30');
  assert.ok(p.includes('pre:2027-03:100') && !p.includes('pre:2027-03:80'));
});
T('una foto del mes pasado no avisa del presupuesto de este mes', () => assert.deepStrictEqual(ids({ ...base, gastado: 5e6 }, '2027-04-01'), []));
T('ritmo: solo desde el día 7 y si se pasa', () => {
  assert.deepStrictEqual(ids({ ...base, gastado: 400000 }, '2027-03-06'), []);
  assert.deepStrictEqual(ids({ ...base, gastado: 400000 }, '2027-03-10'), ['rit:2027-03:1']);
});
T('topes por categoría', () => assert.deepStrictEqual(ids({ ...base, cats: [{ id: 'a', nombre: 'A', tope: 100, gastado: 85 }, { id: 'b', nombre: 'B', tope: 100, gastado: 120 }, { id: 'c', nombre: 'C', tope: 0, gastado: 9 }] }, '2027-03-10'), ['cat:b:2027-03:100', 'cat:a:2027-03:80']));
T('pagos: antes, el día y vencido', () => {
  const s = { ...base, pagos: [{ id: 'x', nombre: 'Arriendo', fecha: '2027-03-15', monto: 1 }] };
  assert.deepStrictEqual(ids(s, '2027-03-11'), []);
  assert.deepStrictEqual(ids(s, '2027-03-12'), ['pag:x:2027-03-15:p']);
  assert.deepStrictEqual(ids(s, '2027-03-15'), ['pag:x:2027-03-15:h']);
  assert.deepStrictEqual(ids(s, '2027-03-16'), ['pag:x:2027-03-15:v']);
});
T('tarjeta: no avisa si ya hubo abono', () => {
  const t = { id: 't', nombre: 'Visa', debe: 5, fechas: ['2027-03-14'] };
  assert.deepStrictEqual(ids({ ...base, tarjetas: [t] }, '2027-03-10'), ['tar:t:2027-03-14:p']);
  assert.deepStrictEqual(ids({ ...base, tarjetas: [{ ...t, ultimo: '2027-03-08' }] }, '2027-03-10'), []);
  assert.deepStrictEqual(ids({ ...base, tarjetas: [{ ...t, ultimo: '2027-02-12' }] }, '2027-03-10'), ['tar:t:2027-03-14:p']);
});
T('quincena: desde el día de pago hasta que se aparta', () => {
  const q = { fecha: '2027-03-14', monto: 100 };
  assert.deepStrictEqual(ids({ ...base, quincenas: [q] }, '2027-03-13'), []);
  assert.deepStrictEqual(ids({ ...base, quincenas: [q] }, '2027-03-14'), ['qui:2027-03-14']);
  assert.deepStrictEqual(ids({ ...base, quincenas: [{ ...q, hecho: true }] }, '2027-03-14'), []);
});
T('días sin registrar', () => {
  assert.deepStrictEqual(ids({ ...base, ultimo: '2027-03-07' }, '2027-03-10'), []);
  assert.deepStrictEqual(ids({ ...base, ultimo: '2027-03-06' }, '2027-03-10'), ['reg:2027-03-06:0']);
});
T('resumen semanal: lunes a miércoles, compara con 4 semanas', () => {
  const porDia = {}; for (let i = 0; i < 28; i++) porDia[A.mas('2027-02-01', i)] = 10; porDia['2027-03-03'] = 140;
  const s = { mes: '2027-03', dia: '2027-03-08', porDia };
  const a = A.evaluar(s, '2027-03-08'); assert.strictEqual(a[0].id, 'sem:2027-03-08'); assert.match(a[0].titulo, /\$140/); assert.match(a[0].texto, /100 % más/);
  assert.deepStrictEqual(ids(s, '2027-03-12'), []);
  assert.deepStrictEqual(ids({ ...s, dia: '2027-03-05' }, '2027-03-08'), [], 'foto vieja: la semana no está completa');
});
T('apagar tipos y ocultar montos', () => {
  assert.deepStrictEqual(ids({ ...base, gastado: 2e6, cfg: { on: { presupuesto: false } } }, '2027-03-10'), []);
  const a = A.evaluar({ ...base, gastado: 2e6, cfg: { ocultar: true } }, '2027-03-10'); assert.ok(!/\$/.test(a[0].texto));
});
T('muchos avisos se agrupan en uno', () => { const f = k => Array.from({ length: k }, (_, i) => ({ id: '' + i, titulo: 't', texto: '', ir: '' })); assert.strictEqual(A.notas(f(5)).length, 1); assert.strictEqual(A.notas(f(3)).length, 3) });
console.log(n + ' pruebas pasan');
