/* Zahir Insight — laporan Produk di Bawah Stok Minimum (sumber: /api/v2/reports/product_list Zahir Online).
   Fungsi murni (tanpa DOM/jaringan): dipakai browser dan bisa diuji di Node.
   Acuan stok minimum: angka dari filter (berlaku untuk semua produk) atau, bila kosong, minimum_stock di data produk.
   Yang tampil hanya produk persediaan (is_tracked_as_inventory) yang stoknya DI BAWAH acuan. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StokMin = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
  const str = v => v == null ? '' : String(v);

  // satu produk dari respons product_list → bentuk ringkas
  function fromApi(x) {
    const q = x.quantity || {};
    return {
      id: str(x.id), code: str(x.code), name: str(x.name),
      category: str(x.category?.name), category_id: str(x.category?.id), unit: str(x.unit?.name || x.unit?.code),
      on_hand: num(q.on_hand), available: q.available != null ? num(q.available) : num(q.on_hand),
      minimum_stock: num(x.minimum_stock),
      inv: x.is_tracked_as_inventory !== false, active: x.is_active !== false,
    };
  }

  // angka gaya Indonesia/Excel: "1.500" / "1,5" / "1500.25" / 1500
  function parseNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let t = str(v).trim().replace(/\s/g, ''); if (!t) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');      // 1.500 / 1.500,5
    else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');                    // 1,500 / 1,500.5
    else t = t.replace(',', '.');
    const n = Number(t); return isFinite(n) ? n : null;
  }
  const keyOf = v => str(v).trim().toLowerCase();
  // daftar stok minimum dari Excel/CSV (array baris → array sel). Kolom dikenali dari judul (kode/code/sku + min);
  // tanpa judul: kolom pertama = kode, kolom angka terakhir = stok minimum. Hasil: { map: {kode_kecil: angka}, n, skipped }
  function parseList(table) {
    const rows = (table || []).filter(r => r && r.some(c => str(c).trim() !== ''));
    let ik = 0, im = -1, start = 0;
    const h = (rows[0] || []).map(c => keyOf(c));
    const fk = h.findIndex(c => /^(kode|code|sku|kode ?barang|kode ?produk|item ?code|no\.? ?barang)/.test(c));
    const fm = h.findIndex(c => /min/.test(c));
    if (fk >= 0 && fm >= 0) { ik = fk; im = fm; start = 1; }
    const map = {}; let skipped = 0;
    for (let i = start; i < rows.length; i++) {
      const r = rows[i]; let m = im;
      if (m < 0) { for (let j = r.length - 1; j > 0; j--) if (parseNum(r[j]) != null) { m = j; break; } }
      const k = keyOf(r[ik]), v = m >= 0 ? parseNum(r[m]) : null;
      if (!k || v == null) { if (i > 0 || start === 0) skipped++; continue; }
      map[k] = v;
    }
    return { map, n: Object.keys(map).length, skipped };
  }

  // opt: { src: 'daftar' | 'angka' | 'produk', list: {kode_kecil: angka} (daftar upload), min: '' | angka,
  //        show: 'kecil' (stok < minimum) | 'besar' (stok ≥ minimum) | 'all', cat: nama kelompok produk ('' = semua),
  //        basis: 'on_hand' | 'available', q: teks pencarian kode/nama }
  // src 'daftar': acuan dari daftar (cocok per kode, lalu per nama); barang yang tidak ada di daftar memakai angka 'min' bila diisi, selain itu dilewati
  // src 'angka' : angka 'min' untuk semua barang;  src 'produk': minimum_stock di data produk Zahir
  function build(products, opt) {
    opt = opt || {};
    const fixed = parseNum(opt.min);
    const src = opt.src === 'angka' || opt.src === 'produk' ? opt.src : (opt.list ? 'daftar' : (fixed != null ? 'angka' : 'produk'));
    const list = opt.list || {};
    const basis = opt.basis === 'available' ? 'available' : 'on_hand';
    const q = str(opt.q).trim().toLowerCase();
    const inv = products.filter(p => p.inv && p.active);
    const cat = keyOf(opt.cat), show = opt.show === 'all' || opt.all ? 'all' : opt.show === 'besar' ? 'besar' : 'kecil';
    const cek = inv.filter(p => (!cat || keyOf(p.category) === cat || keyOf(p.category_id) === cat) && (!q || (p.category + ' ' + p.code + ' ' + p.name).toLowerCase().includes(q)));
    const rows = []; let unlisted = 0, belowAll = 0;
    for (const p of cek) {
      let acuan;
      // opt.all: semua barang ditampilkan; acuan null = tidak ada acuan (di luar daftar / angka kosong)
      if (src === 'daftar') { const v = list[keyOf(p.code)] ?? list[keyOf(p.name)]; if (v != null) acuan = v; else { unlisted++; acuan = fixed; } }
      else if (src === 'angka') acuan = fixed;
      else acuan = p.minimum_stock;
      const stok = p[basis], below = acuan != null && stok < acuan; if (below) belowAll++;
      if (show === 'all' || (show === 'kecil' ? below : acuan != null && !below)) rows.push({ kategori: p.category, kode: p.code, nama: p.name, satuan: p.unit, stok, minimum: acuan, kurang: below ? acuan - stok : null, below,
        status: acuan == null ? 'Tanpa acuan' : below ? 'Di bawah minimum' : 'Aman' });
    }
    // urutan: di bawah minimum paling atas, lalu aman, lalu tanpa acuan; di dalamnya per kategori & nama
    const rank = r => r.below ? 0 : r.minimum != null ? 1 : 2;
    rows.sort((a, b) => rank(a) - rank(b) || a.kategori.localeCompare(b.kategori, 'id') || a.nama.localeCompare(b.nama, 'id') || a.kode.localeCompare(b.kode, 'id'));
    rows.forEach((r, i) => { r.no = i + 1; });
    return { rows, below: rows.filter(r => r.below).length, belowAll, show, all: show !== 'kecil', fixed, basis, src, unlisted, listN: Object.keys(list).length, checked: cek.length, total: inv.length };
  }
  const fx = n => n.toLocaleString('id-ID');
  const acuanText = R => (R.src === 'daftar' ? `Stok minimum dari daftar (${fx(R.listN)} barang)` + (R.fixed != null ? `, barang lain ${fx(R.fixed)}` : '')
      : R.src === 'angka' ? (R.fixed != null ? `Stok minimum ${fx(R.fixed)} untuk semua barang` : 'Stok minimum belum diisi')
      : 'Stok minimum sesuai data produk Zahir')
;
  return { fromApi, build, acuanText, parseList, parseNum };
});
