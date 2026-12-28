/* Zahir Insight — laporan keuangan PSAK 118 (adopsi IFRS 18, berlaku 1 Januari 2027) dari custom query:
   neraca_psak118, laba_rugi_psak118, perubahan_ekuitas_psak118, arus_kas_psak118 (+ CALK dari neraca & laba rugi).
   Tanpa pemetaan akun: kategori/pos ditentukan di custom query dari klasifikasi, subklasifikasi dan nama akun.
   Didaftarkan ke Psak109.KINDS sehingga memakai tampilan & ekspor yang sama dengan laporan PSAK 109.
   Keluaran builder: { cols, rows } — rows: {t, lvl, kode, label, vals[] }, kolom angka = periode ini & pembanding (tahun lalu). */
(function (root, factory) {
  const api = factory(root.Psak109 || (typeof require !== 'undefined' ? require('./psak109.js') : null));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Psak118 = api;
})(typeof window !== 'undefined' ? window : globalThis, function (P109) {
  'use strict';
  const num = v => { const n = Number(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
  const str = v => v == null ? '' : String(v);
  const lc = s => str(s).toLowerCase();
  function groups(rows, key) { const out = []; let cur = null; for (const r of rows) { const k = key(r); if (!cur || cur.k !== k) { cur = { k, r, rows: [] }; out.push(cur); } cur.rows.push(r); } return out; }
  const two = (rows, a = 'nilai_ini', b = 'nilai_lalu') => [rows.reduce((s, r) => s + num(r[a]), 0), rows.reduce((s, r) => s + num(r[b]), 0)];
  // label tanggal kolom: periode ini & periode yang sama tahun lalu
  const fmt = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(d)); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : str(d); };
  const prev = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(d)); if (!m) return ''; const t = new Date(Date.UTC(+m[1] - 1, +m[2] - 1, +m[3])); if (t.getUTCMonth() !== +m[2] - 1) t.setUTCDate(0); return t.toISOString().slice(0, 10); };
  const COLS = (h1, h2) => [{ k: 'kode', label: 'Kode' }, { k: 'label', label: 'Uraian' }, { k: 0, label: h1, num: true }, { k: 1, label: h2, num: true }];
  const colsAsof = c => COLS('Per ' + fmt(c.d2), 'Per ' + fmt(prev(c.d2)));
  const colsRange = c => COLS(`${fmt(c.d1)} s/d ${fmt(c.d2)}`, `${fmt(prev(c.d1))} s/d ${fmt(prev(c.d2))}`);
  // akun bernilai 0 (custom query mengirim semua akun) disembunyikan kecuali opsi "Tampilkan saldo nol"
  const nz = (r, fs = ['nilai_ini', 'nilai_lalu']) => fs.some(f => Math.abs(num(r[f])) >= 0.005);
  // tanpa pembanding (c.cmp === 'none'): baris disaring hanya dari nilai periode ini
  const keep = (rows, c, test) => c.zero ? rows : rows.filter(c.cmp === 'none' ? r => test({ ...r, nilai_lalu: 0, kas_akhir_lalu: 0 }) : test);
  const acc = (r, lvl) => ({ t: 'item', lvl, kode: str(r.akun_kode), label: str(r.akun_nama), vals: [num(r.nilai_ini), num(r.nilai_lalu)] });

  // Laporan Posisi Keuangan: ASET / LIABILITAS / EKUITAS → lancar / tidak lancar → pos (subklasifikasi) → akun
  // pembanding per tanggal: MoM = saldo akhir bulan sebelumnya (baris __q 'p' dari pengambilan kedua), YoY = kolom nilai_lalu query yang sama
  function prevAsof(d2) {
    const b = D(d2); if (!b) return null;
    if (isMonthEnd(b)) return iso(new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)));          // 31/10 → 30/9
    const last = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate();              // 15/10 → 15/9 (dibatasi akhir bulan)
    return iso(new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() - 1, Math.min(b.getUTCDate(), last))));
  }
  function withPrev(rows, c, keyF) {
    const cur = rows.filter(r => !r.__q), pv = rows.filter(r => r.__q === 'p');
    if (c.cmp !== 'prev' || !pv.length) return { rows: cur, mom: false };
    const m = new Map(pv.map(r => [keyF(r), r])), seen = new Set();
    const out = cur.map(r => { const k = keyF(r); seen.add(k); return { ...r, nilai_lalu: num((m.get(k) || {}).nilai_ini) }; });
    const n0 = out.length;
    for (const r of pv) if (!seen.has(keyF(r))) out.push({ ...r, nilai_ini: 0, nilai_lalu: num(r.nilai_ini), __q: undefined });
    if (out.length === n0) return { rows: out, mom: true };   // urutan query dipertahankan; diurutkan ulang hanya bila ada baris tambahan
    const o = r => [num(r.kelompok_urut), num(r.sub_urut), num(r.pos_urut)];
    out.sort((a, b) => { const x = o(a), y = o(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || str(a.pos).localeCompare(str(b.pos)) || str(a.akun_kode).localeCompare(str(b.akun_kode)); });
    return { rows: out, mom: true };
  }
  // Huruf besar di awal setiap kata (kata tugas dan/atau/yang/di/ke/dari/untuk/pada/atas/dengan tetap kecil kecuali di awal);
  // huruf lain tidak diubah supaya singkatan (PPN, ATK, SAM) tetap.
  const KECIL = new Set(['dan', 'atau', 'yang', 'di', 'ke', 'dari', 'untuk', 'pada', 'atas', 'dengan']);
  const judul = s => str(s).trim().split(/\s+/).map((w, i) => i > 0 && KECIL.has(w.toLowerCase()) ? w.toLowerCase() : w.replace(/^(\W*)(\p{L})/u, (m, a, b) => a + b.toUpperCase())).join(' ');
  // nama pos neraca: subklasifikasi "Nilai Perolehan" = Aset Tetap; "Akumulasi Penyusutan" (bukan aset hak guna) = Akumulasi Penyusutan Aset Tetap
  const posLabel = (k, grp) => {
    const t = judul(k), l = t.toLowerCase();
    if (grp === 'ASET' && /^(nilai perolehan|harga perolehan)( aset tetap| aktiva tetap)?$/.test(l)) return 'Aset Tetap';
    if (grp === 'ASET' && /^akumulasi (penyusutan|depresiasi)$/.test(l)) return 'Akumulasi Penyusutan Aset Tetap';
    // "Biaya Yang Masih Harus Dibayar" (juga "Biaya YMHD" / "Beban yang masih harus dibayar") = Beban Akrual
    if (grp === 'LIABILITAS' && /^(biaya|beban) (yang masih harus dibayar|ymhd)$/.test(l)) return 'Beban Akrual';
    return t;
  };
  function neraca(rows, c) {
    const W = withPrev(rows, c, r => [r.kelompok_urut, r.sub_urut, r.pos_urut, r.pos, r.akun_kode, r.akun_nama].join('|')); rows = W.rows;
    rows = keep(rows, c, r => nz(r));
    const out = []; const det = !!c.detail; let tl = [0, 0], tot = {};
    for (const g of groups(rows, r => str(r.kelompok))) {
      out.push({ t: 'h1', lvl: 0, label: g.k });
      for (const s of groups(g.rows, r => str(r.sub))) {
        if (g.k !== 'EKUITAS') out.push({ t: 'h2', lvl: 1, label: judul(s.k) });
        const lv = g.k === 'EKUITAS' ? 1 : 2;
        for (const p of groups(s.rows, r => str(r.pos))) {
          const pl = posLabel(p.k, g.k);
          if (det) { out.push({ t: 'h3', lvl: lv, label: pl }); for (const r of p.rows) out.push(r.akun_kode ? acc(r, lv + 1) : { t: 'item', lvl: lv + 1, label: str(r.akun_nama), vals: two([r]) }); out.push({ t: 'sub', lvl: lv, label: 'Jumlah ' + pl, vals: two(p.rows) }); }
          else out.push({ t: 'item', lvl: lv, label: pl, vals: two(p.rows) });
        }
        if (g.k !== 'EKUITAS') out.push({ t: 'sub', lvl: 1, label: 'Jumlah ' + judul(s.k), vals: two(s.rows) });
      }
      const v = two(g.rows); tot[g.k] = v;
      out.push({ t: 'tot', lvl: 0, label: 'JUMLAH ' + g.k, vals: v }, { t: 'blank' });
      if (g.k !== 'ASET') tl = tl.map((x, i) => x + v[i]);
    }
    out.push({ t: 'gt', lvl: 0, label: 'JUMLAH LIABILITAS DAN EKUITAS', vals: tl });
    const a = tot.ASET || [0, 0], sel = a.map((x, i) => x - tl[i]);
    if (sel.some(x => Math.abs(x) >= 0.005)) out.push({ t: 'note', lvl: 0, label: 'Selisih aset − (liabilitas + ekuitas) (harus 0)', vals: sel });
    // tanpa judul kolom Kode / Uraian (hanya kolom tanggal yang berlabel)
    const cols = (W.mom ? COLS('Per ' + fmt(c.d2), 'Per ' + fmt(prevAsof(c.d2))) : colsAsof(c)).map(x => x.num ? x : { ...x, label: '' });
    return { cols, rows: out };
  }

  // Laporan Laba Rugi (urutan & subtotal dari custom query laba_rugi_psak118)
  // pembanding: c.cmp === 'prev' (MoM / periode sebelumnya, baris __q 'p' dari pengambilan kedua) atau selain itu YoY (kolom nilai_lalu query yang sama)
  function labaRugi(rows, c) {
    const cur = rows.filter(r => !r.__q), pv = rows.filter(r => r.__q === 'p');
    const mom = c.cmp === 'prev' && pv.length > 0, pp = mom ? prevPeriod(c.d1, c.d2) : null;
    if (mom) {
      const key = r => [r.urut, r.tipe, r.akun_kode, r.uraian].join('|'), m = new Map(pv.map(r => [key(r), r]));
      rows = cur.map(r => ({ ...r, nilai_lalu: num((m.get(key(r)) || {}).nilai_ini) }));
    } else rows = cur;
    const vz = r => nz(r);
    rows = keep(rows, c, r => !['pos', 'akun'].includes(str(r.tipe)) || vz(r));
    const out = [];
    for (const r of rows) {
      const tp = str(r.tipe), v = [num(r.nilai_ini), num(r.nilai_lalu)];
      if (tp === 'akun') { if (c.detail) out.push({ t: 'item', lvl: 1, kode: str(r.akun_kode), label: str(r.uraian), vals: v }); continue; }
      if (tp === 'pos') out.push({ t: 'item', lvl: 0, label: str(r.uraian), vals: v, b: num(r.urut) === 10 || c.detail });
      else out.push({ t: tp === 'gt' ? 'gt' : tp === 'tot' ? 'tot' : 'sub', lvl: 0, label: str(r.uraian), vals: v });
    }
    return { cols: pp ? COLS(`${fmt(c.d1)} s/d ${fmt(c.d2)}`, `${fmt(pp.d1)} s/d ${fmt(pp.d2)}`) : colsRange(c), rows: out };
  }

  // Laporan Perubahan Ekuitas: per komponen ekuitas — saldo awal, laba periode, penambahan, pengurangan, saldo akhir
  // Bentuk matriks: kolom Modal Saham | Komponen Ekuitas Lainnya | Saldo Laba | Jumlah, baris saldo awal → perubahan → saldo akhir,
  // untuk periode tahun lalu lalu periode ini (baris jenis 'M' dari custom query). null = custom query versi lama (tanpa baris matriks).
  const BIL = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas', 'Dua Belas'];
  function ekuitasMatriks(rows, c) {
    const M = rows.filter(r => str(r.jenis) === 'M'); if (!M.length) return null;
    const cat = c.catatan || {}, pd1 = prev(c.d1), pd2 = prev(c.d2), a = D(c.d1), b = D(c.d2);
    const n = a.getUTCDate() === 1 && isMonthEnd(b) ? (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1 : 0;
    const setahun = n === 12, per = (x, y) => setahun ? `Tahun yang Berakhir pada Tanggal ${tgl(y)}` : BIL[n] ? `Periode ${BIL[n]} Bulan yang Berakhir pada Tanggal ${tgl(y)}` : `Periode ${tgl(x)} s/d ${tgl(y)}`;
    const v = xs => { const z = ['modal', 'lain', 'laba'].map(f => xs.reduce((s, r) => s + num(r[f]), 0)); return [...z, z[0] + z[1] + z[2]]; };
    const isi = z => z.some(x => Math.abs(x) >= 0.5), out = [];
    for (const [p, x, y] of [['lalu', pd1, pd2], ['ini', c.d1, c.d2]]) {
      const R = k => M.filter(r => str(r.periode) === p && str(r.kunci) === k);
      let oci = v(R('oci')), lain = v(R('lainnya'));
      // penghasilan komprehensif lain yang dipindah dari saldo laba lewat jurnal tersendiri (tanpa akun ekuitasnya): kedua sisi saldo laba saling menghapus
      if (Math.abs(oci[2]) >= 0.5 && Math.abs(oci[2] + lain[2]) < 1) { oci = [oci[0], oci[1], 0, oci[0] + oci[1]]; lain = [lain[0], lain[1], 0, lain[0] + lain[1]]; }
      // periode ini dimulai tepat setelah periode lalu berakhir (setahun penuh): saldo awal = saldo akhir di atasnya, tidak diulang
      const sambung = p === 'ini' && D(x) - D(pd2) === 864e5;
      if (!sambung) out.push({ t: 'saldo', label: 'Saldo Per ' + tgl(x), vals: v(R('awal')) });
      const laba = v(R('laba')); out.push({ t: 'ubah', label: `${laba[3] < 0 ? 'Rugi' : 'Laba'} ${setahun ? 'Tahun' : 'Periode'} Berjalan`, note: str(cat.laba), vals: laba });
      const mod = v(R('modal')); if (isi(mod)) out.push({ t: 'ubah', label: 'Setoran (Penarikan) Modal', note: str(cat.modal), vals: mod });
      for (const g of groups(R('dividen').slice().sort((q, r) => str(q.buku).localeCompare(str(r.buku))), r => str(r.buku))) { const z = v(g.rows); if (isi(z)) out.push({ t: 'ubah', label: 'Pembagian Dividen' + (g.k ? ' Tahun Buku ' + g.k : ''), note: str(cat.dividen), vals: z }); }
      if (isi(oci)) out.push({ t: 'ubah', label: 'Penghasilan Komprehensif Lain', note: str(cat.oci), vals: oci });
      if (isi(lain)) out.push({ t: 'ubah', label: 'Perubahan Saldo Laba Lainnya', note: str(cat.lainnya), vals: lain });
      out.push({ t: 'saldo', akhir: true, label: 'Saldo Per ' + tgl(y), vals: v(R('akhir')) });
    }
    return { title: 'LAPORAN PERUBAHAN EKUITAS' + (setahun ? '' : ' INTERIM'), per: ['Untuk ' + per(c.d1, c.d2), `(Dengan Perbandingan untuk ${per(pd1, pd2)})`], sub: '(Dinyatakan dalam Rupiah Penuh)',
      cols: ['Modal Saham Ditempatkan Dan Disetor', 'Komponen Ekuitas Lainnya', 'Saldo Laba', 'Jumlah'], note: out.some(x => x.note), rows: out,
      kaki: ['Catatan atas laporan keuangan merupakan bagian yang tidak terpisahkan', 'dari laporan keuangan secara keseluruhan'] };
  }
  function ekuitas(rows, c) {
    rows = rows.filter(r => str(r.jenis) !== 'M');
    const F = ['saldo_awal', 'laba_periode', 'penambahan', 'pengurangan', 'saldo_akhir'];
    rows = keep(rows, c, r => nz(r, F));
    const cols = [{ k: 'kode', label: 'Kode' }, { k: 'label', label: 'Komponen ekuitas' }, ...['Saldo awal', 'Laba (rugi) periode', 'Penambahan', 'Pengurangan', 'Saldo akhir'].map((l, i) => ({ k: i, label: l, num: true }))];
    const sum = xs => F.map(f => xs.reduce((s, r) => s + num(r[f]), 0));
    const out = [];
    for (const g of groups(rows, r => str(r.komponen))) {
      out.push({ t: 'item', lvl: 0, label: judul(g.k), vals: sum(g.rows), b: true });
      if (c.detail && g.rows.some(r => r.akun_kode)) for (const r of g.rows) out.push({ t: 'item', lvl: 1, kode: str(r.akun_kode), label: str(r.akun_nama), vals: sum([r]) });
    }
    out.push({ t: 'gt', lvl: 0, label: 'JUMLAH EKUITAS', vals: sum(rows) });
    return { cols, rows: out };
  }

  // Laporan Arus Kas — metode tidak langsung dimulai dari laba (rugi) operasi (PSAK 118 / amandemen PSAK 207)
  // periode pembanding "sebelumnya": rentang bulan penuh → jumlah bulan yang sama tepat sebelumnya (Okt → Sep); selain itu jumlah hari yang sama
  const iso = t => t.toISOString().slice(0, 10), D = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(s)); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  const isMonthEnd = t => new Date(t.getTime() + 864e5).getUTCDate() === 1;
  function prevPeriod(d1, d2) {
    const a = D(d1), b = D(d2); if (!a || !b) return null;
    if (a.getUTCDate() === 1 && isMonthEnd(b)) {
      const n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1;
      return { d1: iso(new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() - n, 1))), d2: iso(new Date(a.getTime() - 864e5)), months: n };
    }
    const len = Math.round((b - a) / 864e5); const e = new Date(a.getTime() - 864e5);
    return { d1: iso(new Date(e.getTime() - len * 864e5)), d2: iso(e), months: 0 };
  }
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = s => { const t = D(s); return t ? `${t.getUTCDate()} ${BLN[t.getUTCMonth()]} ${t.getUTCFullYear()}` : str(s); };
  const perLabel = (d1, d2) => { const a = D(d1), b = D(d2); return a && b && a.getUTCDate() === 1 && isMonthEnd(b) && a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear() ? tgl(d2) : `${tgl(d1)} s/d ${tgl(d2)}`; };   // satu bulan penuh = tanggal akhir; lebih dari sebulan = rentang

  // Laporan arus kas (format: penerimaan pelanggan / pajak / beban operasional / dividen; investasi per jenis aset & akun; pendanaan per akun)
  // pembanding: c.cmp === 'tahun' → kolom tahun lalu dari query yang sama; selain itu baris periode sebelumnya (__q 'p') dari pengambilan kedua
  // Pemetaan akun per database (config/cashflow_map.json, lewat c.cfMap): setiap akun non-kas dipindah ke baris laporan
  // menurut awalan kode akun terpanjang yang cocok; semua baris pemetaan selalu tampil (bernilai 0 bila tanpa mutasi).
  const SEC = { 1: 'ARUS KAS DARI AKTIVITAS OPERASI', 2: 'ARUS KAS DARI AKTIVITAS INVESTASI', 3: 'ARUS KAS DARI AKTIVITAS PENDANAAN' };
  function cfRemap(rows, map) {
    const lines = (map && Array.isArray(map.lines) ? map.lines : []).map((l, i) => ({ sec: num(l.section) || 1, label: str(l.label), urut: i + 1, akun: (l.akun || []).map(String) }));
    if (!lines.length) return null;
    // kode akun dari database tanpa tanda baca (114010500), di pemetaan boleh berformat (1140-10500): dicocokkan tanpa tanda baca
    const nk = s => str(s).replace(/[^0-9a-z]/gi, '').toLowerCase();
    const pats = []; for (const l of lines) for (const p of l.akun) if (nk(p)) pats.push([nk(p), l]);
    pats.sort((a, b) => b[0].length - a[0].length);
    const find = k => { k = nk(k); for (const [p, l] of pats) if (k.startsWith(p)) return l; return null; };
    const set = (r, l) => ({ ...r, section_urut: l.sec, section: SEC[l.sec] || '', blok_urut: l.urut, uraian: l.label });
    const out = [];
    for (const r of rows) {
      if (r.tetap === 'Y') continue;                                        // baris tetap bawaan query diganti baris pemetaan
      const l = r.akun_kode ? find(str(r.akun_kode)) : null;
      out.push(l ? set(r, l) : r);
    }
    const kas = rows.find(r => r.kas_akhir_ini != null) || {};
    for (const q of ['', 'p']) {                                            // baris tetap untuk periode ini & pengambilan pembanding (MoM)
      if (q === 'p' && !rows.some(r => r.__q === 'p')) continue;
      const k = rows.find(r => (r.__q || '') === q && r.kas_akhir_ini != null) || kas;
      for (const l of lines) out.push({ ...set({}, l), akun_kode: '', akun_nama: '', nilai_ini: 0, nilai_lalu: 0, kas_akhir_ini: k.kas_akhir_ini, kas_akhir_lalu: k.kas_akhir_lalu, tetap: 'Y', __q: q || undefined });
    }
    return out;
  }
  const cfSort = rows => rows.map((r, i) => [r, i]).sort((x, y) => num(x[0].section_urut) - num(y[0].section_urut) || num(x[0].blok_urut) - num(y[0].blok_urut)
    || (x[0].tetap === 'Y' ? 0 : 1) - (y[0].tetap === 'Y' ? 0 : 1) || str(x[0].akun_kode).localeCompare(str(y[0].akun_kode)) || x[1] - y[1]).map(x => x[0]);
  function arusKas(rows, c) {
    const mapped = cfRemap(rows, c.cfMap); if (mapped) rows = mapped;
    const usePrev = c.cmp !== 'tahun' && rows.some(r => r.__q === 'p');
    if (usePrev) {
      const key = r => [r.section_urut, r.blok_urut, r.uraian, r.akun_kode, r.tetap].join('|');
      const cur = rows.filter(r => r.__q !== 'p'), pv = rows.filter(r => r.__q === 'p'), m = new Map(), seen = new Set();
      for (const r of pv) m.set(key(r), r);
      const pk = pv.find(r => r.kas_akhir_ini != null) || {};
      const fix = (r, a, b) => ({ ...r, nilai_ini: a, nilai_lalu: b, kas_akhir_lalu: pk.kas_akhir_ini });
      const merged = cur.map(r => { const k = key(r), q = m.get(k); seen.add(k); return fix(r, num(r.nilai_ini), q ? num(q.nilai_ini) : 0); });
      for (const r of pv) if (!seen.has(key(r))) merged.push(fix(r, 0, num(r.nilai_ini)));
      const o = r => [num(r.section_urut), num(r.blok_urut)];
      const sk = r => str(r.uraian === r.akun_nama ? r.akun_kode : r.uraian);   // akun investasi/pendanaan urut kode akun (sama dengan ORDER BY query)
      rows = merged.map((r, i) => [r, i]).sort((x, y) => { const a = o(x[0]), b = o(y[0]); return a[0] - b[0] || a[1] - b[1] || sk(x[0]).localeCompare(sk(y[0])) || x[1] - y[1]; }).map(x => x[0]);
    } else rows = rows.filter(r => r.__q !== 'p');
    if (mapped) rows = cfSort(rows);
    rows = keep(rows, c, r => num(r.section_urut) >= 9 || r.tetap === 'Y' || nz(r));
    const out = []; const kas = rows.find(r => r.kas_akhir_ini != null) || {};
    const data = rows.filter(r => num(r.section_urut) < 9);
    const LB = (c.cfMap && c.cfMap.labels) || {};   // teks baris total dari pemetaan per database (opsional)
    const TOT = { 1: LB.op || 'Kas Neto dari Aktivitas Operasi', 2: LB.inv || 'Kas Bersih Digunakan Untuk Aktivitas Investasi', 3: LB.fin || 'Kas Bersih Digunakan Untuk Aktivitas Pendanaan' };
    for (const s of groups(data, r => str(r.section))) {
      out.push({ t: 'h1', lvl: 0, label: s.k });
      for (const u of groups(s.rows, r => str(r.uraian))) {
        const accs = u.rows.filter(r => r.akun_kode && str(r.akun_nama) !== u.k);
        out.push({ t: 'item', lvl: 1, label: u.k, vals: two(u.rows), b: c.detail && accs.length > 0 });
        if (c.detail) for (const r of accs) out.push(acc(r, 2));
      }
      out.push({ t: 'sub0', lvl: 0, label: TOT[num(s.r.section_urut)] || 'Kas Bersih', vals: two(s.rows) }, { t: 'blank' });
    }
    const net = two(data), akhir = [num(kas.kas_akhir_ini), num(kas.kas_akhir_lalu)];
    const bulan = (() => { const a = D(c.d1), b = D(c.d2); return a && b && a.getUTCDate() === 1 && isMonthEnd(b) && a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear(); })();
    out.push({ t: 'tot', lvl: 0, label: LB.net || 'Kenaikan (Penurunan) Bersih Kas Dan Setara Kas', vals: net }, { t: 'blank' },
      { t: 'item', lvl: 0, label: LB.awal || (bulan ? 'Kas Dan Setara Kas Awal Bulan' : 'Kas Dan Setara Kas Awal Periode'), vals: akhir.map((x, i) => Math.round((x - net[i]) * 100) / 100 || 0), b: true }, { t: 'blank' },
      { t: 'gt', lvl: 0, label: LB.akhir || (bulan ? 'KAS DAN SETARA KAS AKHIR BULAN LAPORAN' : 'KAS DAN SETARA KAS AKHIR PERIODE LAPORAN'), vals: akhir });
    const pp = prevPeriod(c.d1, c.d2);
    const cols = usePrev && pp ? COLS(perLabel(c.d1, c.d2), perLabel(pp.d1, pp.d2)) : COLS(perLabel(c.d1, c.d2), perLabel(prev(c.d1), prev(c.d2)));
    return { cols, rows: out };
  }

  // Catalan atas Laporan Keuangan: rincian akun per pos neraca & laba rugi + analisis beban berdasarkan sifat (wajib bila beban disajikan per fungsi)
  const SIFAT = [
    ['Persediaan dan bahan yang digunakan', /(harga pokok|hpp|persediaan|bahan baku|bahan pembantu|pembelian)/],
    ['Beban imbalan kerja', /(gaji|upah|tunjangan|karyawan|pegawai|honor|lembur|bpjs|thr|imbalan|bonus|insentif|pesangon)/],
    ['Penyusutan dan amortisasi', /(penyusutan|amortisasi|depresiasi)/],
    ['Penurunan nilai', /(penurunan nilai|impairment|goodwill|penyisihan|kerugian kredit)/],
    ['Sewa', /(sewa|rental)/],
    ['Iklan dan promosi', /(iklan|promosi|pemasaran|marketing)/],
    ['Transportasi dan pengiriman', /(pengiriman|ekspedisi|transport|angkut|bensin|bbm|perjalanan)/],
    ['Utilitas', /(listrik|air|telepon|internet|utilitas)/],
  ];
  function calk(rows, c) {
    const N = keep(rows.filter(r => r.__q === 'n'), c, r => nz(r)), L = keep(rows.filter(r => r.__q === 'l'), c, r => !['pos', 'akun'].includes(str(r.tipe)) || nz(r));
    const out = []; let no = 0;
    out.push({ t: 'h1', lvl: 0, label: 'Dasar Penyajian' }, { t: 'note', lvl: 1, label: 'Laporan keuangan disajikan sesuai PSAK 118 Penyajian dan Pengungkapan dalam Laporan Keuangan. Laba rugi dikelompokkan ke kategori operasi, investasi, pendanaan, pajak penghasilan, dan operasi yang dihentikan; beban operasi disajikan berdasarkan fungsi.' }, { t: 'blank' });
    out.push({ t: 'h1', lvl: 0, label: 'Rincian Pos Laporan Posisi Keuangan (per ' + fmt(c.d2) + ' dan ' + fmt(prev(c.d2)) + ')' });
    for (const p of groups(N, r => str(r.kelompok) + '|' + str(r.pos))) {
      out.push({ t: 'h2', lvl: 1, label: `${++no}. ${posLabel(p.r.pos, str(p.r.kelompok))}` });
      for (const r of p.rows) out.push(r.akun_kode ? acc(r, 2) : { t: 'item', lvl: 2, label: str(r.akun_nama), vals: two([r]) });
      out.push({ t: 'sub', lvl: 1, label: 'Jumlah ' + posLabel(p.r.pos, str(p.r.kelompok)), vals: two(p.rows) });
    }
    out.push({ t: 'blank' }, { t: 'h1', lvl: 0, label: 'Rincian Pos Laba Rugi (' + fmt(c.d1) + ' s/d ' + fmt(c.d2) + ' dan periode yang sama tahun lalu)' });
    for (const p of groups(L.filter(r => str(r.tipe) === 'akun'), r => str(r.urut))) {
      const pos = L.find(r => str(r.tipe) === 'pos' && str(r.urut) === p.k);
      out.push({ t: 'h2', lvl: 1, label: `${++no}. ${pos ? str(pos.uraian) : ''} (kategori ${lc(pos ? str(pos.kategori) : '')})` });
      for (const r of p.rows) out.push({ t: 'item', lvl: 2, kode: str(r.akun_kode), label: str(r.uraian), vals: two([r]) });
      out.push({ t: 'sub', lvl: 1, label: 'Jumlah ' + judul(pos ? str(pos.uraian) : ''), vals: two(p.rows) });
    }
    // beban operasi menurut sifat: akun di pos beban kategori operasi (beban pokok, penjualan, litbang, umum & adm., goodwill, operasi lainnya)
    const opx = L.filter(r => str(r.tipe) === 'akun' && [20, 40, 50, 60, 70, 80].includes(num(r.urut)));
    if (opx.length) {
      out.push({ t: 'blank' }, { t: 'h1', lvl: 0, label: `${++no}. Beban Operasi Berdasarkan Sifat` },
        { t: 'note', lvl: 1, label: 'Diungkapkan karena beban operasi di laporan laba rugi disajikan berdasarkan fungsi (PSAK 118). Pengelompokan menurut nama akun.' });
      const by = new Map();
      for (const r of opx) { const n = str(r.uraian).toLowerCase(); const k = (SIFAT.find(([, re]) => re.test(n)) || ['Beban operasi lainnya'])[0]; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
      for (const [k] of [...SIFAT, ['Beban operasi lainnya']]) { const xs = by.get(k); if (!xs) continue;
        out.push({ t: 'item', lvl: 1, label: judul(k), vals: two(xs), b: c.detail }); if (c.detail) for (const r of xs) out.push({ t: 'item', lvl: 2, kode: str(r.akun_kode), label: str(r.uraian), vals: two([r]) }); }
      out.push({ t: 'sub', lvl: 1, label: 'Jumlah Beban Operasi', vals: two(opx) });
    }
    out.push({ t: 'blank' }, { t: 'h1', lvl: 0, label: `${++no}. Ukuran Kinerja yang Ditetapkan Manajemen (MPM)` },
      { t: 'note', lvl: 1, label: 'Diisi bila entitas mengomunikasikan ukuran kinerja di luar subtotal PSAK 118 (mis. EBITDA disesuaikan) beserta rekonsiliasinya ke subtotal laba rugi.' });
    return { cols: COLS('Periode ini', 'Pembanding'), rows: out };
  }

  const KINDS = {
    neraca118: { build: neraca, title: 'LAPORAN POSISI KEUANGAN', per: 'asof', cls: 'p118', toggle: true, zero: true, cmp: true, cmpDef: 'tahun' , noCmp: true },
    lr118: { build: labaRugi, title: 'LAPORAN LABA RUGI', per: 'range', cls: 'p118', toggle: true, zero: true, cmp: true, cmpDef: 'tahun' , noCmp: true },
    ekuitas118: { build: ekuitas, title: 'LAPORAN PERUBAHAN EKUITAS', per: 'range', cls: 'p118', toggle: true, zero: true },
    arus118: { build: arusKas, title: 'LAPORAN ARUS KAS', sub: '( Disajikan Dalam Rupiah Penuh )', rupiah: true, per: 'range', cls: 'p118', toggle: true, zero: true, cmp: true, cmpDef: 'tahun', noCmp: true },   // pembanding bawaan: periode yang sama tahun lalu
    calk118: { build: calk, title: 'CATATAN ATAS LAPORAN KEUANGAN', per: 'range', cls: 'p118', toggle: true, zero: true , noCmp: true },
  };
  if (P109 && P109.KINDS) Object.assign(P109.KINDS, KINDS);
  return { KINDS, prev, prevPeriod, prevAsof, ekuitasMatriks };
});
