'use strict';

(() => {
  const { createApp, ref, computed, watch, nextTick } = Vue;
  const key = 'skorsus.survey.v1';
  const sample = [
    { id: 'R-01', answers: [5, 2, 5, 2, 5, 2, 4, 2, 4, 1] },
    { id: 'R-02', answers: [4, 2, 4, 2, 4, 2, 4, 3, 4, 3] },
    { id: 'R-03', answers: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
    { id: 'R-04', answers: [4, null, 4, 2, 5, 2, null, 1, 4, 2] }
  ];
  const concise = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
  const fixed = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function download(value, name) {
    const url = URL.createObjectURL(new Blob(['\uFEFF', value], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  createApp({
    setup() {
      const rows = ref([]);
      const delimiter = ref('comma');
      const filter = ref('all');
      const dialog = ref(null);
      const picker = ref(null);
      const selectedId = ref('');
      const message = ref('');
      const isError = ref(false);
      const reading = ref(false);
      const editingId = ref('');
      const draftId = ref('');
      const draftAnswers = ref([]);
      const formError = ref('');
      let revision = 0;

      const summary = computed(() => SUS.summarize(rows.value));
      const visible = computed(() => summary.value.scored.filter(row => filter.value === 'all' ||
        (filter.value === 'incomplete' ? row.missing.length > 0 : row.missing.length === 0)));
      const active = computed(() => visible.value.find(row => row.id === selectedId.value));
      watch(visible, () => {
        if (!active.value) selectedId.value = visible.value[0]?.id ?? '';
      });

      function inform(text, failure = false) {
        message.value = text;
        isError.value = failure;
      }

      function update(candidate, note, selected) {
        const checked = SUS.validate(candidate);
        rows.value = checked;
        if (selected !== undefined) selectedId.value = selected;
        revision++;
        try {
          localStorage.setItem(key, JSON.stringify({ version: 1, rows: checked }));
          inform(note);
        } catch {
          inform(note + ' Penyimpanan browser gagal. Unduh data CSV sebelum menutup halaman.', true);
        }
      }

      async function openCsv(event) {
        const input = event.target;
        const file = input.files[0];
        input.value = '';
        if (!file || reading.value) return;
        reading.value = true;
        const sep = delimiter.value, version = revision;
        try {
          if (file.size > 64 * 1024) throw new Error('Ukuran berkas maksimal 64 KiB.');
          let text;
          try {
            text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
          } catch {
            throw new Error('Berkas harus berformat CSV UTF-8 dan dapat dibaca.');
          }
          const checked = SUS.importCsv(text, sep);
          if (version !== revision) throw new Error('Data berubah selama berkas dibaca. Pilih berkas lagi.');
          if (rows.value.length && !window.confirm('Ganti semua respons dengan isi CSV yang valid ini?')) return;
          update(checked, checked.length + ' respons diimpor.', checked[0].id);
          filter.value = 'all';
        } catch (error) {
          inform('Impor ditolak. ' + error.message, true);
        } finally {
          reading.value = false;
        }
      }

      function loadExample() {
        if (rows.value.length && !window.confirm('Ganti semua respons dengan data fiktif?')) return;
        filter.value = 'all';
        update(sample, 'Contoh fiktif dimuat. Satu respons belum lengkap.', sample[0].id);
      }

      async function edit(row) {
        editingId.value = row?.id ?? '';
        draftId.value = editingId.value;
        draftAnswers.value = row?.answers.slice() ?? Array(10).fill(null);
        formError.value = '';
        await nextTick();
        dialog.value.showModal();
      }

      function saveDraft() {
        try {
          const candidate = rows.value.slice();
          const row = { id: draftId.value, answers: draftAnswers.value.slice() };
          const index = editingId.value ? candidate.findIndex(item => item.id === editingId.value) : candidate.length;
          if (index < 0) throw new Error('Respons ini sudah berubah. Tutup dan buka kembali editor.');
          candidate[index] = row;
          update(candidate, 'Respons disimpan.', draftId.value.trim().toUpperCase());
          filter.value = 'all';
          dialog.value.close();
        } catch (error) {
          formError.value = error.message;
        }
      }

      function removeDraft() {
        if (!editingId.value || !window.confirm('Hapus respons ' + editingId.value + '?')) return;
        update(rows.value.filter(row => row.id !== editingId.value), 'Respons dihapus.');
        dialog.value.close();
      }

      try {
        const value = localStorage.getItem(key);
        if (value) {
          const saved = JSON.parse(value);
          if (saved?.version !== 1) throw new Error('Versi tidak dikenal.');
          rows.value = SUS.validate(saved.rows);
          selectedId.value = rows.value[0]?.id ?? '';
        }
      } catch {
        inform('Data simpanan tidak dapat dibaca. Impor cadangan CSV atau buat respons baru.', true);
      }

      return {
        rows, delimiter, filter, dialog, picker, selectedId, message, isError, reading,
        editingId, draftId, draftAnswers, formError, summary, visible, active, openCsv, loadExample, edit, saveDraft, removeDraft,
        format: value => concise.format(value),
        statistic: value => value === null ? '—' : fixed.format(value),
        downloadRaw: (template = false) => download(SUS.rawCsv(template ? [] : rows.value), template ? 'templat-sus.csv' : 'data-sus.csv'),
        downloadReport: () => download(SUS.reportCsv(rows.value), 'rekap-sus.csv')
      };
    }
  }).mount('#app');
})();
