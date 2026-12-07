'use strict';

const SUS = (() => {
  const { parseCsv } = typeof module === 'undefined' ? SUSCsv : require('./csv.js');
  const maxRows = 200;
  const columns = ['id', ...Array.from({ length: 10 }, (_, i) => 'q' + (i + 1))];

  function validate(rows) {
    if (!Array.isArray(rows) || rows.length > maxRows) throw new Error('Masukkan paling banyak 200 respons.');
    const used = new Set();
    return rows.map((row, index) => {
      const id = typeof row?.id === 'string' ? row.id.trim().toUpperCase() : '';
      if (!/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(id)) {
        throw new Error('ID pada respons ' + (index + 1) + ' harus 1–24 karakter: huruf, angka, garis bawah, atau tanda hubung.');
      }
      if (used.has(id)) throw new Error('ID rangkap: ' + id + '.');
      used.add(id);
      if (!Array.isArray(row.answers) || row.answers.length !== 10 ||
          Array.from(row.answers).some(n => n !== null && (!Number.isInteger(n) || n < 1 || n > 5))) {
        throw new Error('Respons ' + id + ' memerlukan 10 butir bernilai 1–5 atau kosong.');
      }
      return { id, answers: row.answers.slice() };
    });
  }

  function importCsv(text, separator) {
    const { headers, rows } = parseCsv(text, separator);
    const lower = headers.map(s => s.toLowerCase());
    if (lower.length !== columns.length || columns.some(col => !lower.includes(col))) {
      throw new Error('Header harus memuat id dan q1 sampai q10, masing-masing satu kali.');
    }
    if (!rows.length) throw new Error('CSV hanya berisi header. Tambahkan minimal satu respons.');
    const order = columns.map(col => lower.indexOf(col));
    const candidates = rows.map(record => {
      const values = order.slice(1).map((col, index) => {
        const value = record.cells[col].trim();
        if (value === '') return null;
        if (!/^[1-5]$/.test(value)) throw new Error('Baris ' + record.line + ', Q' + (index + 1) + ' harus 1–5 atau kosong.');
        return Number(value);
      });
      return { id: record.cells[order[0]], answers: values };
    });
    return validate(candidates);
  }

  function detail(row) {
    const parts = row.answers.map((answer, i) => answer === null ? null : i % 2 === 0 ? answer - 1 : 5 - answer);
    const missing = parts.flatMap((part, index) => part === null ? [index + 1] : []);
    return { ...row, parts, missing, units: missing.length ? null : parts.reduce((a, b) => a + b, 0) };
  }

  function summarize(rows) {
    const scored = rows.map(detail);
    const units = scored.flatMap(row => row.units === null ? [] : [row.units]).sort((a, b) => a - b);
    const n = units.length;
    const unitTotal = units.reduce((a, b) => a + b, 0);
    const meanHundredths = n ? Math.floor((500 * unitTotal + n) / (2 * n)) : null;
    const median = n ? (units[Math.floor((n - 1) / 2)] + units[Math.floor(n / 2)]) * 1.25 : null;
    return { scored, complete: n, incomplete: rows.length - n, mean: meanHundredths === null ? null : meanHundredths / 100, median };
  }

  function rawCsv(rows) {
    return [columns.join(','), ...validate(rows).map(row => [row.id, ...row.answers].join(','))].join('\r\n') + '\r\n';
  }

  function reportCsv(rows) {
    return [['id', 'status', 'skor_sus', 'butir_kosong', ...columns.slice(1)].join(','),
      ...validate(rows).map(detail).map(row => [row.id, row.units === null ? 'belum_lengkap' : 'lengkap',
        row.units === null ? '' : row.units * 2.5, row.missing.map(i => 'Q' + i).join(' '), ...row.answers].join(','))
    ].join('\r\n') + '\r\n';
  }

  return Object.freeze({ maxRows, columns, validate, importCsv, detail, summarize, rawCsv, reportCsv });
})();
if (typeof module !== 'undefined') module.exports = SUS;
