'use strict';

const SUSCsv = (() => {
  const MAX_INPUT_BYTES = 64 * 1024;
  const MAX_INPUT_ROWS = 200;
  const MAX_COLUMNS = 11;
  const MAX_CELL = 128;
  const SEPARATORS = { comma: ',', semicolon: ';' };
  const utf8 = new TextEncoder();

  function parseCsv(source, separator = 'comma') {
    if (typeof source !== 'string' || utf8.encode(source).length > MAX_INPUT_BYTES) {
      throw new Error('CSV harus berupa teks UTF-8 maksimal 64 KiB.');
    }
    if (source.includes('\0')) throw new Error('CSV mengandung karakter NUL.');
    const delimiter = SEPARATORS[separator];
    if (!Object.hasOwn(SEPARATORS, separator)) throw new Error('Pemisah CSV tidak dikenal.');

    const input = source.replace(/^\uFEFF/, '');
    const records = [];
    let cells = [];
    let value = '';
    let state = 'plain';
    let used = false;
    let line = 1;
    let start = 1;

    const append = char => {
      value += char;
      if (value.length > MAX_CELL) throw new Error('Sel terlalu panjang pada baris ' + start + '.');
    };
    const finishCell = () => {
      cells.push(value);
      if (cells.length > MAX_COLUMNS) throw new Error('Lebih dari 11 kolom pada baris ' + start + '.');
      value = '';
      state = 'plain';
    };
    const finishRow = () => {
      if (!used) return;
      finishCell();
      records.push({ cells, line: start });
      if (records.length > MAX_INPUT_ROWS + 1) throw new Error('CSV memuat lebih dari 200 baris data.');
      cells = [];
      used = false;
    };

    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const newline = char === '\r' || char === '\n';
      if (state === 'quoted') {
        if (char === '"' && input[i + 1] === '"') {
          append('"');
          i++;
        } else if (char === '"') {
          state = 'closed';
        } else if (newline) {
          const crlf = char === '\r' && input[i + 1] === '\n';
          append(crlf ? '\r\n' : char);
          if (crlf) i++;
          line++;
        } else {
          append(char);
        }
        continue;
      }
      if (newline) {
        finishRow();
        if (char === '\r' && input[i + 1] === '\n') i++;
        start = ++line;
        continue;
      }
      used = true;
      if (char === delimiter) {
        finishCell();
      } else if (state === 'closed') {
        throw new Error('Ada karakter setelah kutip penutup pada baris ' + line + '.');
      } else if (char === '"') {
        if (value !== '') throw new Error('Kutip pembuka tidak pada awal sel di baris ' + line + '.');
        state = 'quoted';
      } else {
        append(char);
      }
    }
    if (state === 'quoted') throw new Error('Kutip belum ditutup pada baris ' + start + '.');
    finishRow();

    if (records.length === 0) throw new Error('CSV belum memiliki header.');
    const headers = records[0].cells.map(value => value.trim());
    if (headers.some(name => !name || /[\u0000-\u001F\u007F]/.test(name) || name.length > 100)) {
      throw new Error('Header harus berisi nama kolom yang terdiri atas 1–100 karakter tanpa karakter kontrol.');
    }
    if (new Set(headers).size !== headers.length) throw new Error('Nama kolom di header harus unik.');
    const rows = records.slice(1).map(record => {
      if (record.cells.length !== headers.length) {
        throw new Error('Baris ' + record.line + ' memiliki ' + record.cells.length +
          ' kolom, seharusnya ' + headers.length + '.');
      }
      return record;
    });
    return { headers, rows };
  }


  return Object.freeze({ parseCsv });
})();

if (typeof module !== 'undefined') module.exports = SUSCsv;
