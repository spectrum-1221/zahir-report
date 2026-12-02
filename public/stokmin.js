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
      category: str(x.category?.name), unit: str(x.unit?.name || x.unit?.code),
      on_hand: num(q.on_hand), available: q.available != null ? num(q.available) : num(q.on_hand),
      minimum_stock: num(x.minimum_stock),
      inv: x.is_tracked_as_inventory !== false, active: x.is_active !== false,
    };
  }

  // opt: { min: '' | angka (acuan untuk semua produk), basis: 'on_hand' | 'available', q: teks pencarian kategori/kode/nama }
  function build(products, opt) {
    opt = opt || {};
    const minTxt = str(opt.min).trim().replace(/\./g, '').replace(',', '.');
    const fixed = minTxt !== '' && isFinite(Number(minTxt)) ? Number(minTxt) : null;
    const basis = opt.basis === 'available' ? 'available' : 'on_hand';
    const q = str(opt.q).trim().toLowerCase();
    const inv = products.filter(p => p.inv && p.active);
    const cek = q ? inv.filter(p => (p.category + ' ' + p.code + ' ' + p.name).toLowerCase().includes(q)) : inv;
    const rows = [];
    for (const p of cek) {
      const acuan = fixed != null ? fixed : p.minimum_stock, stok = p[basis];
      if (stok < acuan) rows.push({ kategori: p.category, kode: p.code, nama: p.name, satuan: p.unit, stok, minimum: acuan, kurang: acuan - stok });
    }
    rows.sort((a, b) => a.kategori.localeCompare(b.kategori, 'id') || a.nama.localeCompare(b.nama, 'id') || a.kode.localeCompare(b.kode, 'id'));
    rows.forEach((r, i) => { r.no = i + 1; });
    return { rows, fixed, basis, checked: cek.length, total: inv.length };
  }
  const acuanText = R => (R.fixed != null ? `Stok minimum ${R.fixed.toLocaleString('id-ID')} untuk semua produk` : 'Stok minimum sesuai data produk')
    + ' · dasar ' + (R.basis === 'available' ? 'stok tersedia' : 'stok fisik');
  return { fromApi, build, acuanText };
});
