const assert = require('node:assert/strict');
const { test } = require('node:test');
const SUS = require('../src/core.js');

const row = (id, answers) => ({ id, answers });
const standard = (odd, even) => Array.from({ length: 10 }, (_, i) => i % 2 ? even : odd);
const header = SUS.columns.join(',');

test('skor 0, 50, dan 100 mengikuti arah butir ganjil serta genap', () => {
  for (const [odd, even, expected] of [[1, 5, 0], [3, 3, 50], [5, 1, 100]]) {
    const result = SUS.detail(row('R', standard(odd, even)));
    assert.equal(result.units * 2.5, expected);
    assert.deepEqual(result.parts.slice(0, 2), [odd - 1, 5 - even]);
  }
});

test('respons kosong tidak ikut rata-rata dan skor nol tetap dihitung', () => {
  const missing = standard(3, 3);
  missing[1] = null;
  const result = SUS.summarize([row('A', standard(1, 5)), row('B', standard(5, 1)), row('C', missing)]);
  assert.deepEqual([result.complete, result.incomplete, result.mean, result.median], [2, 1, 50, 50]);
  assert.deepEqual(result.scored[2].missing, [2]);
  assert.equal(result.scored[2].units, null);
  assert.equal(SUS.summarize([row('C', missing)]).mean, null);
});

test('pembulatan rata-rata tepat hingga dua desimal, median tidak memakai hasil rata-rata', () => {
  const r = standard(1, 5);
  r[0] = 2;
  r[2] = 2;
  r[4] = 2;
  r[6] = 2;
  r[8] = 2;
  const complete = [row('A', standard(1, 5)), row('B', r), row('C', standard(3, 3))];
  assert.deepEqual([SUS.summarize(complete).mean, SUS.summarize(complete).median], [20.83, 12.5]);
  const low = standard(1, 5);
  low[0] = 2;
  const tie = Array.from({ length: 8 }, (_, i) => row('R'+i, i === 0 ? low : standard(1, 5)));
  assert.equal(SUS.summarize(tie).mean, 0.31);
});

test('CSV BOM, titik koma, header berurutan bebas, dan kutipan dipahami', () => {
  const order = ['Q2', 'ID', 'Q1', ...SUS.columns.slice(3)];
  const imported = SUS.importCsv('\uFEFF' + order.join(';') + '\r\n1;"r-01";5;3;3;3;3;3;3;3;\r\n', 'semicolon');
  assert.deepEqual(imported[0], { id: 'R-01', answers: [5,1,3,3,3,3,3,3,3,null] });
  assert.deepEqual(SUS.importCsv(SUS.rawCsv(imported), 'comma'), imported);
});

test('CSV menolak baris rusak, angka di luar skala, ID rangkap, dan header ganda', () => {
  const line = 'r-01,1,2,3,4,5,1,2,3,4,5';
  assert.throws(() => SUS.importCsv(header + '\n' + line + '\n' + line.toUpperCase(), 'comma'), /ID rangkap/);
  assert.throws(() => SUS.importCsv(header + '\nX,1,2,3,4,5,1,2,3,4,6', 'comma'), /Baris 2, Q10/);
  assert.throws(() => SUS.importCsv(header + '\nX,1,2', 'comma'), /seharusnya 11/);
  assert.throws(() => SUS.importCsv(header.replace('q10', 'Q1') + '\n' + line, 'comma'), /Header/);
  assert.throws(() => SUS.importCsv(header + '\nX,"1,2', 'comma'), /Kutip/);
  assert.throws(() => SUS.validate([row('=1', standard(3, 3))]), /ID pada respons/);
});

test('rekap stabil, menyertakan alasan kosong, dan tidak memberi skor parsial', () => {
  const partial = standard(3, 3);
  partial[1] = partial[7] = null;
  const input = [row('r-1', standard(3, 3)), row('r-2', partial)];
  const output = SUS.reportCsv(input);
  assert.equal(output, SUS.reportCsv(input));
  assert.match(output, /\r\nR-1,lengkap,50,,3,3,3,3,3,3,3,3,3,3\r\n/);
  assert.match(output, /\r\nR-2,belum_lengkap,,Q2 Q8,3,,3,3,3,3,3,,3,3\r\n/);
});
