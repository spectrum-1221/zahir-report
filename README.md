# Zahir Insight

Buku Besar (Faktur Pajak & Invoice) yang menarik data dari `custom_queries` Zahir dan
merender tampilannya sendiri di browser — tanpa Jasper.

## Jalankan
```bash
npm install
npm start            # http://localhost:3300
# PORT=8080 npm start
```

## Alur
1. **Login** — email & password akun Zahir. Server bisa `demo.zahirerp.com`,
   `https://erp.perusahaan.com`, atau `http://192.168.1.10:8989`.
   Backend memanggil `GET /api/v2/me` (Basic auth + header `client`), seperti CoretaxFaktur.
2. **Pilih database** — daftar dari `/api/v3|v2/user_companies` (dicoba berurutan).
   Setelah dipilih, `GET /api/v2/user_companies/{id}` dibaca; kalau respons memuat
   host/slug, alamat itu dipakai untuk data; kalau tidak, memakai server login.
   Bisa juga isi alamat database manual.
3. **Filter & tampilkan** — tanggal, akun (multi), kontak, departemen, proyek.
   Data diambil per 5.000 baris dengan progress bar, lalu dikelompokkan per akun
   (bisa dibuka/tutup), ekspor Excel, cetak.

## Custom query ringan (disarankan — jauh lebih cepat)
Import dua custom query di folder `custom_queries/` ke setiap database yang akan dipakai:
- `bb_trx.json` — baris transaksi mentah + no faktur pajak & no invoice
- `bb_saldo_awal.json` — akumulasi debit/kredit per akun untuk saldo awal

Dengan keduanya, saldo awal hanya dihitung sekali per periode dan running saldo / total
dihitung di browser. Bila belum diimport, tools otomatis memakai `buku_besar_faktur_invoice`
(cara lama, per bulan).

## Konfigurasi
- `ZAHIR_CLIENT_B64` — override `client_id:client_secret` (base64) bawaan.
- Nama custom query bisa diganti di form login → *Pengaturan lanjutan*
  (default `buku_besar_faktur_invoice`). Kolom tabel mengikuti field hasil query.

## Catatan
- Server ini stateless; token disimpan di `sessionStorage` browser dan hilang saat tab ditutup.
- Akun yang dipakai harus punya hak baca custom query di database tersebut.

## Laporan buatan user
Dari katalog klik **+ Laporan Baru**: isi judul, kategori, nama custom query, pilih filter,
klik *Tes query* untuk membaca field, atur kolom, simpan. Desain tersimpan di `data/reports.json`
(ikut di-backup bersama folder aplikasi). Ikon ✎ di katalog untuk mengubah/menghapus.

## Rekomendasi cara pengambilan data (v2.29)

Di desainer laporan, tombol **✦ Bingung? Minta rekomendasi AI** di samping "Cara pengambilan data" membaca definisi
custom query (SQL + peta field) — dari API Zahir Online, atau dari file `custom_queries/<nama>.json` di folder ini, atau SQL
yang ditempel manual — lalu menganalisis strukturnya (filter tanggal, GROUP BY/SUM, saldo awal, fungsi window, rasio,
format baris Jasper) dan menyarankan *Sekaligus* / *Per bulan digabung* / *Per bulan dijumlahkan* beserta alasannya.
Analisis ini berjalan lokal (tanpa internet).

Opsional: bila ingin ditambah penjelasan dari model AI, jalankan server dengan
`ANTHROPIC_API_KEY=sk-ant-...` (dan `AI_MODEL=...` bila ingin model lain). Tanpa kunci, fitur tetap jalan dengan analisis aturan.

Di popup filter laporan juga ada pilihan **Hasil**: tampilkan di layar, atau *Ekspor langsung ke Excel* (server yang menarik
data dan menulis file — untuk data sangat besar).

## Hemat beban server Zahir (v2.32)

Semua data tetap hanya DIBACA dari Zahir; empat hal berikut mengurangi jumlah/ukuran permintaan:

1. **Cache hasil di browser** — laporan + filter yang sama persis dalam 15 menit ditampilkan dari memori (0 permintaan ke server). Status menunjukkan "dari hasil pengambilan HH:MM"; tombol **⟳** memaksa ambil ulang. Cache hilang saat halaman ditutup/di-refresh.
2. **Kolom seperlunya** — untuk laporan tabel/crosstab yang kolomnya sudah didesain, aplikasi mencoba `$select=kolom,…` (dicek sekali per custom query dengan permintaan 1 baris). Bila server Zahir mengabaikannya, aplikasi otomatis kembali meminta baris utuh. Status menampilkan "kolom diminta seperlunya (N kolom)" bila aktif.
3. **Saldo awal 2 potongan tak tumpang tindih** — buku besar mode cepat kini meminta saldo awal "sebelum tahun berjalan" + "1 Jan s/d sehari sebelum periode" (sebelumnya potongan pertama mencakup seluruh riwayat, sehingga tahun berjalan dipindai dua kali). Bila periode mulai 1 Januari, hanya 1 permintaan.
4. **Konfirmasi laporan sangat besar** — bila perkiraan baris melebihi batas, muncul konfirmasi *Tetap lanjutkan / Batal* (lanjut = ditarik penuh seperti biasa). Batasnya diatur di halaman daftar laporan, baris **"Konfirmasi bila laporan lebih dari … baris"** (bawaan 300.000; 0 = tidak pernah bertanya). Tersimpan di `data/settings.json` (`rowWarn`), berlaku untuk semua pemakai server itu; bawaan awal bisa diganti lewat env `ROW_WARN`.

Berlaku juga untuk *Ekspor langsung ke Excel* (poin 2 dan 3 dikerjakan di server aplikasi).

## Buku Besar Valas / USD (v2.33)

Laporan baru di katalog: **Buku Besar Valas (USD) - Faktur Pajak & Invoice**. Tampilannya sama dengan buku besar biasa,
ditambah kolom **KURS** dan header dua tingkat **NILAI USD** (Debit / Kredit / Saldo) di samping **NILAI IDR** (Debit / Kredit / Saldo).

- Sumber data: custom query `bb_trx_valas` dan `bb_saldo_awal_valas` (folder `custom_queries/`) — sama seperti `bb_trx` / `bb_saldo_awal`
  tetapi ikut membawa `jurnalvc.debit_a` dan `jurnalvc.kredit_a` (nilai dalam mata uang transaksi).
  Keduanya otomatis dibuat di database saat database dibuka (atau lewat tombol *Periksa custom query bawaan*).
- Saldo awal & saldo berjalan USD dihitung dengan aturan yang sama dengan IDR (sisi debit/kredit per klasifikasi akun).
- KURS = nilai IDR ÷ nilai USD pada baris yang sama.
- Baris *Total* berisi jumlah debit/kredit kedua blok; baris *Saldo Akhir* hanya mengisi blok mata uang dasar (blok nilai asli kosong, seperti footer JRXML).
- Ekspor Excel (dari layar maupun *Ekspor langsung*) ikut memakai header dua tingkat.
- Laporan buku besar biasa (`bb`) tidak berubah.

### Transaksi USD tanpa nilai asli (v2.36.1)

Di **Buku Besar Valas**, baris transaksi yang `currency_id`-nya = ID mata uang USD (default `fdbc942a-81dc-42f3-8f77-0774358dc084`)
mengosongkan KURS dan DEBIT/KREDIT/SALDO nilai asli (`debit_a`/`kredit_a`) — sama dengan aturan di JRXML *General Ledger - Advance*.
Saldo berjalan tetap dihitung, jadi baris berikutnya tidak bergeser.
Untuk akun yang mata uangnya USD (dibaca dari `/api/v2/accounts`, `currency.code`), baris *Saldo Awal* dan *Total* di blok nilai asli juga kosong (`is_usd_account` di JRXML).
Bila API akun tidak mengirim mata uang akun, aturan per akun ini tidak aktif.

- ID bisa diganti lewat env `USD_CURRENCY_ID` (server → browser lewat `/version`).
- Butuh custom query `bb_trx_valas` versi terbaru (membawa kolom `mata_uang_id`). Di database yang sudah punya versi lama,
  tombol *Periksa custom query bawaan* menandainya "lama": hapus `bb_trx_valas` di Zahir lalu periksa ulang agar dibuat ulang.

## Trial Balance IDR & USD (v2.34)

Katalog → **Neraca Saldo → Trial Balance (IDR & USD)**. Per akun: Beginning Balance (debit/kredit), Mutation (debit/kredit),
Net Mutation, Ending Balance (debit/kredit) — dua kali, untuk **IDR** (= nilai mata uang akun, `debit_a`/`kredit_a`) dan
**USD** (= mata uang dasar, `debit`/`kredit`). Angka format Indonesia; IDR tanpa desimal, USD 2 desimal; nol = "-".

- Sumber data: custom query `bb_saldo_awal_valas` (sudah dipasang bersama buku besar valas). Tiga permintaan saja:
  saldo awal sebelum tahun berjalan, saldo awal 1 Jan s/d sehari sebelum periode, dan mutasi periode.
- Mengikuti Trial Balance Zahir: akun laba-rugi (klasifikasi ≥ 4) saldo awalnya 0; akumulasi laba-rugi sebelum periode
  dipindah ke akun **Laba Berjalan** (tahun berjalan) dan **Laba Ditahan** (tahun-tahun sebelumnya). Akun dicari dari daftar
  akun berdasarkan nama ("Laba Berjalan"/"Laba Tahun Berjalan", "Laba Ditahan"); bila tidak ada, tampil sebagai baris tanpa kode.
- Net Mutation mengikuti sisi normal akun: kewajiban/modal/pendapatan (klasifikasi 2,3,4,8) = kredit − debit, lainnya debit − kredit.
- Kode akun ditampilkan berformat seperti di Zahir (mis. 1113-00-002), diambil dari daftar akun API.
- Baris TOTAL hanya untuk USD (mata uang dasar), dijumlahkan dari nilai sebelum pembulatan; kolom IDR berisi campuran mata uang akun sehingga tidak dijumlahkan.
- Filter: tanggal, rentang akun, akun tertentu, departemen, proyek. Ekspor Excel (biasa & langsung) dengan header 3 tingkat.
- Label/desimal bisa diubah di `CATALOG` (`tb:{curA, curB, decA, decB}`) di `public/index.html`.

## Jurnal - All Transaction & desain Trial Balance (v2.35)

Katalog → **Jurnal → Jurnal - All Transaction**. Per transaksi: baris kepala (Type, #Transaction, Date, Business Partner,
Description, DEPT, KODE PROJEK), baris akun (Account, Account code, kode DEPT, debit/kredit **USD** dan **IDR**), lalu baris
**Balance**. USD = mata uang dasar (`debit`/`kredit`), IDR = mata uang akun (`debit_a`/`kredit_a`), sama dengan trial balance.

- Sumber data: custom query `jurnal_all_trx` (folder `custom_queries/`, dipasang otomatis). Diambil bertahap per tahun/bulan
  seperti buku besar. Filter: tanggal, kontak, departemen, proyek.
- Ekspor Excel (biasa & langsung) dengan header 2 tingkat; baris kepala tebal, Balance diberi warna total.

Trial Balance dan Jurnal kini bisa diubah lewat ✎ seperti buku besar (bentuk tampilan *Trial balance 2 mata uang* /
*Jurnal per transaksi* di perancang): judul, kategori, custom query, filter, label & tampil/sembunyi kolom (jurnal: juga urutan),
label & jumlah desimal mata uang, dan judul kelompok trial balance (Beginning Balance / Mutation / Ending Balance).
*Kembalikan ke bawaan* menghapus desain kustom.

## Versi online di Vercel (v2.36)

Kode yang sama bisa dijalankan sebagai situs di Vercel (`api/index.js` + `vercel.json`). Mode ini aktif otomatis bila env
`VERCEL` ada (selalu diset oleh Vercel). Perbedaan dengan versi lokal/desktop:

| | Lokal / desktop | Vercel |
|---|---|---|
| Server Zahir | Zahir Online & server lokal (IP) | **Domain publik apa pun lewat https** (mis. `go.zahironline.com`, `erp.kedingid.com`); localhost/IP/alamat privat ditolak — batasi ke domain tertentu lewat env `ZAHIR_ALLOWED_HOSTS` |
| Desain laporan (✎, + Laporan Baru) | disimpan di `data/` | **tidak tersedia** — hanya laporan bawaan |
| Batas konfirmasi baris | diatur di halaman | env `ROW_WARN` |
| Ekspor Excel | dibuat server (streaming) | **dibuat di browser** (xlsxw.js + ExcelJS) |
| Ekspor langsung | ada | **tidak tersedia** (batas durasi fungsi 300 dtk) |
| Baris per permintaan | 10.000 | 2.500 (batas respons fungsi 4,5 MB) |

### Deploy
1. Push repo ini ke GitHub → di Vercel: **Add New → Project → Import** repo tersebut. Framework: *Other*. Pengaturan build
   sudah ada di `vercel.json` (install tanpa devDependencies, region `sin1` Singapura agar dekat server Zahir Online).
2. Env (Project → Settings → Environment Variables), semuanya opsional:
   - `LOGIN_RSA_PRIVATE_KEY` — kunci privat RSA (PEM) untuk mengenkripsi password di browser. Buat dengan
     `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048` lalu tempel isinya. Tanpa ini login tetap jalan lewat HTTPS
     (kredensial dikirim sebagai header Basic).
   - `ZAHIR_CLIENT_B64`, `ROW_WARN`, `ANTHROPIC_API_KEY` / `AI_MODEL`, `ZAHIR_ALLOWED_HOSTS` — sama seperti versi lokal.
3. Deploy. Setiap push ke branch utama otomatis ter-deploy ulang.

Catatan: semua data tetap ditarik dari Zahir Online lewat fungsi Vercel (proxy `/zapi`); tidak ada data yang disimpan di Vercel.

## Mengubah nomor versi

Satu tempat saja: `"version"` di `package.json` (mis. `2.31.0`). Label di aplikasi, properti exe, nama installer, dan
pengecekan versi server/tampilan semuanya mengikuti. Setelah diubah, build ulang (`npm run build:win` / `npm run build:desktop`).

## Deploy ke customer

Ada dua jalur; kode yang sama, hanya cara menjalankannya yang berbeda.

### A. Dihosting (satu alamat untuk banyak customer) — Docker / Kubernetes
```bash
docker build -t registry.anda/zahir-insight:2.30.0 .
docker run -d -p 3300:3300 -v insight-data:/data -e REPORT_SCOPE=company registry.anda/zahir-insight:2.30.0
```
Manifest Kubernetes lengkap (PVC, Deployment, Service, Ingress) ada di `k8s/deployment.yaml` — ganti image dan host, lalu `kubectl apply -f k8s/deployment.yaml`.

Variabel lingkungan:
| Variabel | Nilai | Keterangan |
|---|---|---|
| `PORT` | `3300` | port HTTP |
| `REPORT_SCOPE` | `company` / `global` | `company` (bawaan) = desain laporan dipisah per database/perusahaan Zahir (`data/reports.<slug>.json`). `global` = satu daftar bersama untuk semua perusahaan. Saat pertama kali pindah ke `company`, `reports.json` lama otomatis disalin ke perusahaan yang pertama dibuka. |
| `DATA_ROOT` | path | folder tempat `data/` dan `custom_queries/` ditulis (default: folder aplikasi / folder exe) |
| `ZAHIR_INSECURE_TLS` | `1` | terima sertifikat self-signed server Zahir on-premise |
| `ANTHROPIC_API_KEY` | | opsional, penjelasan AI tambahan untuk rekomendasi cara pengambilan data |

### B. Dipasang di komputer customer — satu file .exe (tanpa install Node)
```bash
npm install            # sekali
npm run build:win      # -> dist/win/ZahirInsight.exe (+ BACA DULU.txt, installer.iss)
npm run build:linux    # -> dist/linux/zahir-insight
```
`ZahirInsight.exe` mandiri: ikon Z Zahir & info versi tersemat, bisa diletakkan di mana saja lalu dobel-klik — browser terbuka
otomatis. Desain laporan (per perusahaan) disimpan **terenkripsi** (AES-256-GCM, berkas `.dat`) di folder
instalasi bila ada `portable.txt` di samping exe (installer membuatnya), selain itu di `%LOCALAPPDATA%\ZahirInsight\`.
Custom query dikelola di Zahir Online. Tiga custom query **bawaan** (`bb_trx`, `bb_saldo_awal`, `buku_besar_faktur_invoice` di
folder `custom_queries/`) ikut dibundel dan **dibuat otomatis** di database Zahir saat database itu dibuka pertama kali (POST ke API
custom_queries) — pengguna tidak perlu import manual. Custom query lain dibuat sendiri di Zahir lalu dirujuk namanya di desain laporan. Saat ada versi
baru cukup ganti exe-nya. Enkripsi aktif otomatis pada build .exe; di `node server.js` berkas tetap JSON biasa (`DATA_ENCRYPT=1`
untuk memaksa; `DATA_KEY` untuk kunci sendiri).

Installer (`ZahirInsight-Setup-<versi>.exe` dengan shortcut Start Menu/Desktop, opsi jalan saat Windows start, uninstaller):
pasang [Inno Setup 6](https://jrsoftware.org/isinfo.php) di Windows, lalu di folder `dist\win`:
```
iscc installer.iss
```
Ikon diambil dari `build/icon.ico` (dibuat dari `public/logo.png`); untuk mengganti, timpa file .ico itu lalu build ulang.

### C. Versi desktop (jendela sendiri + ikon tray) — Electron
Aplikasi yang sama dibungkus Electron: punya jendela sendiri (muncul di taskbar, bisa di-pin), ikon di system tray dengan menu
*Buka / Buka di browser / Keluar*, satu instance (klik ikon lagi = fokus ke jendela). Menutup jendela (✕) = aplikasi berhenti sepenuhnya.
```bash
npm install                 # sekali (mengambil electron + electron-builder, ±150 MB)
npm run desktop             # coba langsung tanpa build
npm run build:desktop       # -> dist/desktop/ZahirInsight-Desktop-Setup-<versi>.exe (installer NSIS, pilih folder, shortcut, uninstaller)
npm run build:desktop:portable   # -> satu exe portable tanpa installer
```
Build installer desktop harus dijalankan **di Windows** (di Linux/mac electron-builder butuh wine). Pertama kali di Windows,
jalankan terminal sebagai Administrator atau aktifkan Developer Mode (electron-builder perlu membuat symlink saat mengekstrak cache).
Build memakai salinan bersih dengan node_modules produksi lengkap (`scripts/build-desktop.js`) dan electron-builder 24.13 — versi 25
melewatkan sebagian modul bersarang (error "Cannot find module" saat dijalankan). Data: `%APPDATA%\Zahir Insight\data`
(terenkripsi), atau di samping exe bila ada `portable.txt`/`data` di sana. Server internal memakai port 3300 bila bebas (jadi juga bisa
dibuka dari browser biasa), kalau tidak memakai port acak. Ukuran installer ±90 MB (Chromium di dalamnya).

Pilih salah satu untuk client: **B** (ringan, dibuka di browser) atau **C** (terasa seperti aplikasi desktop). Keduanya memakai data
dan desain laporan dengan format yang sama.

Build pertama mengunduh base Node.js (±40 MB) dari GitHub — perlu internet; hasil exe ±100 MB karena berisi Node.js + ExcelJS.

## Tampilan Buku Besar Valas = General Ledger - Advance (v2.37)
Tampilan Buku Besar Valas dibuat sama dengan laporan *General Ledger - Advance* di Zahir Online: judul akun `kode - nama`, blok **USD** (DEBIT/KREDIT/SALDO mata uang dasar) lalu blok **IDR** (DEBIT_A/KREDIT_A/SALDO nilai asli), tanggal `Jan 5, 2026`, angka tanpa nol desimal berlebih, baris Saldo Awal/Saldo Akhir berlabel, kontak kosong = `-`, dan baris kedua deskripsi `(IDR 975,000,000 X kurs)`. Kolom KURS dihapus; kolom NO FAKTUR PAJAK dan NO INVOICE tetap dipertahankan. Aturan USD (nilai asli dikosongkan) tidak berubah.

## Buku Besar Valas disamakan dengan JRXML GL-Advance v24.11.281130 (v2.38)
- Transaksi bermata uang bukan IDR (USD): DEBIT_A/KREDIT_A/SALDO kosong **dan tidak ikut** saldo berjalan & Total nilai asli (`debit_origin`/`credit_origin` = 0 di JRXML).
- Baris kedua deskripsi `(KODE nilai X kurs)` tidak dicetak bila mata uang transaksi = mata uang dasar (USD); sebelumnya tercetak `(USD … X 1)`.
- Akun tanpa transaksi pada periode tidak dicetak (`filterExpression` JRXML: `transaction__id` wajib ada).
- Baris Total: Saldo Awal bernilai nol tampil `-`.
- Belum diikuti: filter *Display Currency = Real Transaction* (JRXML memakai `*_amount_origin`).

### Mata uang per baris jurnal (v2.38.1)
Mata uang transaksi kini dibaca dari **baris jurnal** (`jurnalvc.currency_id`) dan kurs dari `jurnalvc.nilaikurs`, bukan dari header (`g_jurnal.currency_id`, yang USD untuk semua transaksi sehingga blok IDR selalu kosong).
Custom query `bb_trx_valas` versi baru membawa kolom `kurs`; database yang masih punya versi lama diperbarui otomatis (PUT) lewat tombol *Periksa custom query bawaan* — **klik tombol itu sekali** setelah memperbarui aplikasi.

## Penjualan per Pelanggan — pilih faktur dengan centang (v2.39)
Katalog → **Penjualan → Penjualan per Pelanggan (pilih faktur)**.

1. **Daftar pilih (ala Umur Piutang)** — faktur penjualan *approved* dikelompokkan per klasifikasi pelanggan → pelanggan, dengan
   kolom TANGGAL FAKTUR, NO. FAKTUR, JATUH TEMPO, umur 0-30 / 31-60 / 61-90 / >90 HARI (dari tanggal faktur s/d tanggal akhir filter),
   TOTAL (sisa piutang), NILAI FAKTUR, dan kolom **PILIH** (centang) paling kanan.
   - Centang per faktur (klik di mana saja pada baris), atau centang di baris nama pelanggan untuk semua fakturnya (garis putus-putus = sebagian).
   - Bawaan hanya faktur yang belum lunas; *Tampilkan faktur lunas* untuk ikut memilih faktur yang sudah lunas. Kotak cari menyaring no. faktur / nama / kode pelanggan.
   - *Centang semua* (yang sedang tampil), *Kosongkan*, *Salin nomor faktur* (dipisah koma — bisa ditempel ke filter "No. Faktur" template Jasper Zahir Online).
2. **Buat Laporan Penjualan →** — hanya faktur yang dicentang: NO / NAMA TOKO / NO.FAKT. / TANGGAL / SUB JLH / TTL JLH
   (NO & nama hanya di faktur pertama pelanggan, TTL JLH di faktur terakhir bila pelanggan punya >1 faktur, baris kosong antar pelanggan, GRAND TOTAL).
   *← Kembali ke pilihan faktur* — centang tetap tersimpan (juga setelah ⟳ selama fakturnya masih ada).
- Ekspor Excel mengikuti tampilan yang sedang dibuka: daftar pilih (+ kolom DIPILIH ✓) atau laporan (angka asli, tanggal yyyy/mm/dd). Cetak juga.
- Filter: tanggal faktur, pelanggan, klasifikasi pelanggan, departemen, proyek, salesman, klasifikasi salesman. *Ekspor langsung* tidak tersedia untuk laporan ini (pilihan centang ada di browser).
- Sumber data: custom query bawaan `penjualan_pilih_faktur` (folder `custom_queries/`, dipasang otomatis / tombol *Periksa custom query bawaan*).
  SUB JLH = Σ qty × harga × (1 − diskon%) × kurs × (1 + pajak%) per baris faktur (harga/qty/diskon dari baris DO bila faktur dibuat dari pengiriman);
  sisa piutang = `sales.saldo` saat ini (bukan per tanggal filter); jatuh tempo = `term_of_payments.due_date`.

## Pembatasan laporan per database (v2.40)
Admin bisa menentukan laporan apa saja yang boleh dibuka untuk database (slug) tertentu. Aturan dibaca dari sumber pertama yang ada:
1. env `REPORT_ACCESS` (isi JSON),
2. `data/access.json` di folder data server (dibaca ulang otomatis bila diubah, tanpa restart),
3. `access.json` di folder aplikasi — ikut repo dan ikut ter-deploy (Vercel/Docker), cukup ubah lalu push.

Contoh lengkap: `access.example.json`.

```json
{
  "default": "*",
  "slugs": {
    "saranamakmur*-pg.zahironline.com": ["jual_pilih"],
    "demojapex*-pg.zahironline.com": ["bb_usd", "tb_valas", "jurnal_all"]
  }
}
```
- Kunci `slugs` = slug database (boleh memakai `*`, huruf besar/kecil sama) **atau** id perusahaan Zahir. Bila beberapa pola cocok, pola terpanjang (paling spesifik) yang dipakai.
- Nilai = daftar id laporan, atau `"*"` (semua). Id bawaan: `bb` (Buku Besar), `bb_usd` (Buku Besar Valas), `tb_valas` (Trial Balance),
  `jurnal_all` (Jurnal), `jual_pilih` (Penjualan per Pelanggan - pilih faktur). Laporan buatan user memakai id-nya sendiri (`u_…`, terlihat di `data/reports.<slug>.json`).
- `default` berlaku untuk database yang tidak cocok dengan pola mana pun: `"*"` (bawaan) = semua laporan, `[]` = tidak ada laporan (mode daftar-putih).
- Tanpa env/berkas aturan, semua laporan terbuka seperti sebelumnya. Berkas aturan yang JSON-nya rusak = **tidak ada** laporan (pesan kesalahan tampil di katalog), bukan terbuka semua.

Cek aturan yang aktif: `GET /access` (dengan header `x-zahir-slug`) mengembalikan daftar laporan yang diizinkan dan `source` (sumber aturan yang dipakai).

Yang terjadi pada database yang dibatasi:
- Katalog hanya menampilkan laporan yang diizinkan; tombol *+ Laporan Baru* dan ✎ disembunyikan, dan server menolak simpan/hapus desain (403).
- **Ditegakkan di server**: proxy `/zapi` hanya meneruskan pengambilan data custom query milik laporan yang diizinkan (custom query laporan bawaan
  ada di `BUILTIN_CQ` di `server.js` — samakan bila menambah laporan bawaan); daftar/membuat/mengubah custom query lewat proxy ditolak; *Ekspor langsung* juga diperiksa. Tombol *Periksa custom query bawaan* hanya memeriksa/membuat custom query milik laporan yang diizinkan.
  Data master untuk filter (akun, kontak, departemen, …) tetap bisa dibaca.
- Pembatasan ini berlaku untuk pemakaian lewat Zahir Insight. Hak akses data di Zahir Online sendiri tetap diatur dari pengaturan pengguna Zahir.

## Laporan PSAK 109 (v2.41)
Kategori **PSAK 109** di katalog memakai custom query PSAK 109 yang sama dengan template Jasper Zahir Online (susunan grup, subtotal dan ringkasan mengikuti templatenya; logika di `public/psak109.js`):

| id | Laporan | Custom query | Filter |
|---|---|---|---|
| `psak_neraca` | Laporan Posisi Keuangan (Neraca) | `neraca_psak109` | per tanggal (`date.$lte`), dana (cost code), departemen, proyek |
| `psak_aktivitas` | Laporan Aktivitas (Perubahan Dana) | `laporan_aktivitas_psak109` | periode, dana, departemen, proyek |
| `psak_perubahan_dana` | Perubahan Dana per Dana (Cost Code) | `perubahan_dana_psak109` | periode, dana, departemen, proyek |
| `psak_ak_langsung` | Laporan Arus Kas (Metode Langsung) | `arus_kas_langsung` | periode, departemen, proyek |
| `psak_ak_tl` | Laporan Arus Kas (Metode Tidak Langsung) | `arus_kas_tidak_langsung` | periode, departemen, proyek |
| `psak_calk` | Catatan atas Laporan Keuangan | `catatan_atas_laporan_keuangan` | — (kumulatif seluruh periode) |

Custom query ikut di `custom_queries/` dan dipasang lewat *Periksa custom query bawaan* bila belum ada. Ekspor Excel: angka asli (bisa dijumlah).
Catatan dari isi query: neraca menggabungkan surplus ke akun `3201010100001` (akun itu harus ada dan punya transaksi agar neraca seimbang);
saldo akhir dana (laporan aktivitas) dan saldo kas akhir (arus kas) dihitung dari seluruh riwayat tanpa batas tanggal akhir.

## Laporan keuangan PSAK 118 (v2.44)
Kategori **PSAK 118** (adopsi IFRS 18, berlaku 1 Januari 2027) — seperti PSAK 109: tiap laporan dari custom query, tanpa pemetaan akun
(kategori/pos ditentukan di query dari klasifikasi, subklasifikasi dan nama akun). Kolom pembanding = tanggal/periode yang sama tahun lalu.

| id | Laporan | Custom query |
|---|---|---|
| `psak118_neraca` | Laporan Posisi Keuangan (per tanggal) — aset/liabilitas lancar & tidak lancar per subklasifikasi, saldo laba + laba tahun berjalan | `neraca_psak118` |
| `psak118_lr` | Laporan Laba Rugi — kategori operasi/investasi/pendanaan/pajak/operasi dihentikan, subtotal wajib | `laba_rugi_psak118` |
| `psak118_ekuitas` | Laporan Perubahan Ekuitas — saldo awal, laba periode, penambahan, pengurangan, saldo akhir | `perubahan_ekuitas_psak118` |
| `psak118_arus` | Laporan Arus Kas — metode tidak langsung dimulai dari laba operasi; bunga/dividen diterima = investasi, bunga dibayar = pendanaan | `arus_kas_psak118` |
| `psak118_calk` | Catatan atas Laporan Keuangan — rincian akun per pos, beban operasi berdasarkan sifat, catatan MPM | `neraca_psak118` + `laba_rugi_psak118` |

- Laba rugi: pos beban (beban pokok, penjualan, litbang, umum & adm., bunga, pajak) ditampilkan positif seperti laporan Zahir; subtotal = laba (rugi).
- Opsi **Tampilkan saldo nol**: custom query mengirim semua akun (termasuk tanpa transaksi); akun bernilai 0 disembunyikan kecuali opsi ini dicentang (otomatis menyalakan rincian per akun).
- Semua laporan punya *Rincian per akun* dan ekspor Excel. Filter: tanggal/periode, departemen, proyek, kode biaya.
- Arus kas & perubahan ekuitas memakai dua kunci filter tanggal: `mulai.$gte` (awal periode, hanya untuk mutasi) dan `date.$lte`
  (tanggal akhir, juga untuk saldo kas/ekuitas akhir). Kas = akun dengan `is_cash = '1'`.
- Laba tahun berjalan di neraca = laba rugi pada tahun transaksi terakhir s/d tanggal laporan; selebihnya saldo laba tahun-tahun sebelumnya.
- Pemetaan akun PSAK 118 versi sebelumnya (v2.42) dihapus.

## Penjualan per Pelanggan (pilih faktur) — revisi v2.43
- Sumber faktur approved: `/api/v2/reports/receivable_summary` (sama dengan laporan Umur Piutang Zahir Online), jadi nilai yang dipakai
  adalah **sisa piutang** (nilai faktur − cicilan − retur) per tanggal akhir filter; faktur yang sudah lunas tidak ditampilkan.
  Kolom *Bayar / Retur* dan label *Dicicil/retur* menandai faktur yang sudah berkurang.
- Faktur **draft** ikut tampil (label *Draft*, sisa = nilai faktur) dari custom query baru `penjualan_draft_faktur`.
- Filter tanggal seperti Umur Piutang Zahir: satu **Tanggal** (bawaan hari ini) = semua piutang yang belum lunas s/d tanggal itu tanpa batas tanggal faktur;
  centang *Filter tanggal faktur secara spesifik* = hanya faktur bertanggal dalam rentang, sisa dihitung per tanggal akhir.
- Faktur bersaldo minus (lebih bayar / retur melebihi sisa) tetap ditampilkan (label *Lebih bayar*) seperti Umur Piutang Zahir; hanya saldo 0 yang dianggap lunas.
- Di bawah GRAND TOTAL ada pemisah *Faktur draft* dan *Piutang approved* — angka approved inilah yang sama dengan Umur Piutang Zahir (yang tidak memuat draft).
- Pengelompokan: departemen → klasifikasi pelanggan → pelanggan. Laporan hasil centang: SUB JLH = sisa piutang.

### Revisi v2.44.2 — Daftar Tagihan Jatuh Tempo
- Laporan hasil centang berjudul **DAFTAR TAGIHAN JATUH TEMPO**, periode tampil "dd s/d dd"; bila difilter salesman, nama salesman tampil di kepala laporan & Excel.
- Pilihan filter **Pelanggan** = `cardfile.is_customer = 1`, **Salesman** = `cardfile.is_employee = 1` (custom query baru `kontak_filter`, dimuat sekali lalu disaring di browser).
- Baris bersaldo minus dari Umur Piutang (retur / lebih bayar) tampil dengan nomornya, label *Retur*, merah di laporan.
- Halaman `receivable_summary` diambil paralel (6 sekaligus) bersamaan dengan faktur draft → laporan lebih cepat.
- Retur penjualan per faktur (custom query `retur_faktur`: subsider parent = faktur, child = retur kelompok 32, s/d tanggal akhir): faktur tampil sebelum retur, nomor retur tampil di bawahnya bernilai minus (merah) dan ikut tercentang bersama fakturnya; jumlahnya tetap = sisa piutang.

## Menu Cetak / Ekspor & revisi Neraca PSAK 118 (v2.50)

### Menu Cetak / Ekspor (semua laporan)
Tombol *Ekspor Excel* dan *Cetak* diganti satu ikon bagikan (di samping ⟳ dan ⚙) dengan menu:
- **Cetak**: sama seperti tombol Cetak sebelumnya (dialog cetak browser).
- **Ekspor ke PDF**: PDF teks (jsPDF + AutoTable) dibuat dari tabel yang tampil. Ringan, teks bisa dicari/disalin, judul kolom diulang di setiap halaman, dan ada nomor halaman. Orientasi landscape bila tabel lebih dari 6 kolom.
- **Ekspor ke PDF (HTML)**: PDF berbentuk gambar yang persis seperti tampilan layar (html2canvas), dipotong per halaman di batas baris. Untuk laporan lebih dari ±4.000 baris disarankan memakai *Ekspor ke PDF*.
- **Ekspor ke Excel**: sama seperti tombol Ekspor Excel sebelumnya.

PDF dibuat seluruhnya di browser, jadi berlaku sama di versi lokal, exe, desktop, dan Vercel. Untuk buku besar, semua baris dimuat dulu, lalu tampilan bertahap dikembalikan seperti semula.
Pustaka disimpan di `public/vendor/` (MIT): `jspdf.umd.min.js` 4.2.1, `jspdf.plugin.autotable.min.js` 5.0.9, `html2canvas.min.js` 1.4.1. Ketiganya dimuat hanya saat menu PDF dipakai.

### Laporan Posisi Keuangan PSAK 118
- Judul **LAPORAN POSISI KEUANGAN** (tanpa "- PSAK 118"); judul kolom *Kode* / *Uraian* dikosongkan, hanya kolom tanggal yang berlabel.
- Judul bagian, pos, dan baris *Jumlah …* memakai huruf besar di awal setiap kata (mis. *Aset Lancar*, *Jumlah Kas dan Setara Kas*). Kata tugas (dan, atau, yang, di, ke, dari, untuk, pada, atas, dengan) tetap huruf kecil.
- Subklasifikasi *Nilai Perolehan* tampil sebagai **Aset Tetap**, dan *Akumulasi Penyusutan* sebagai **Akumulasi Penyusutan Aset Tetap**.
- Subklasifikasi *Biaya Yang Masih Harus Dibayar* (juga *Biaya YMHD*) di liabilitas tampil sebagai **Beban Akrual**, begitu juga baris *Jumlah Beban Akrual* (v2.51.1).
- Akun berkode awal 4–9 di klasifikasi neraca (mis. `9910-10100` Penghasilan Komprehensif Lain, `9910-10200` Pajak Terkait) diperlakukan sebagai akun laba rugi. Akun ini tidak tampil di neraca, ikut dihitung ke laba, dan tampil di Laporan Laba Rugi PSAK 118 sebagai Penghasilan Komprehensif Lain.
- Baris hitungan *Saldo laba tahun-tahun sebelumnya* dan *Laba (rugi) tahun berjalan* dihapus. Angkanya kini masuk ke akunnya sendiri:
  - **Laba (Rugi) Tahun Berjalan** = laba rugi tahun berjalan saja, sama dengan *Laba (Rugi) Komprehensif* di laporan laba rugi.
  - **Laba (Rugi) Ditahan** = saldo akun ditahan + laba rugi tahun-tahun sebelumnya + semua jurnal manual di akun laba tahun berjalan (mis. jurnal tutup buku tahun lalu).

  Sebelumnya jurnal tutup buku membuat akun Laba Tahun Berjalan bernilai minus. Total saldo laba tidak berubah. Bila akun laba ditahan atau laba tahun berjalan tidak ditemukan (dari nama akun), baris hitungannya tetap tampil sebagai pengganti.
- Pendapatan Akrual hanya berisi akun *Piutang belum difakturkan …* (dan akun berlabel akrual / masih harus diterima). *Piutang yang Belum Ditagihkan* serta piutang lain tetap di **Piutang Usaha** (v2.50.1).
- Custom query `neraca_psak118` dan `laba_rugi_psak118` diberi tanda `"auto_update": true`. Saat database dibuka, atau lewat *Periksa custom query bawaan*, versi di Zahir otomatis diperbarui (PUT) bila SQL-nya berbeda dari versi yang dibundel.

## Tampilan daftar laporan per kategori (v2.51)
- Setiap kategori tampil sebagai kartu dengan kepala berwarna, ikon, nama kategori, dan jumlah laporan, diikuti daftar laporannya.
- Klik kepala kartu untuk menampilkan hanya kategori itu (lebar penuh). Tombol **‹ Semua kategori** mengembalikan tampilan ke semua kartu. Pilihan kategori tetap diingat saat kembali dari laporan, dan direset saat berganti perusahaan.
- Warna dan ikon ditentukan dari nama kategori (`CAT_STYLE` di `public/index.html`): Buku Besar, Neraca Saldo, Jurnal, Penjualan, Persediaan, PSAK 109, dan PSAK 118. Kategori lain, termasuk kategori laporan buatan user, otomatis mendapat warna tetap dari daftar cadangan dan ikon dokumen.

## Pemetaan akun Laporan Arus Kas PSAK 118 per database (v2.52)
Baris Laporan Arus Kas (PSAK 118) bisa disusun per database lewat **`config/cashflow_map.json`** (ikut repo dan ter-deploy). Berkas `data/cashflow_map.json` di folder data server, bila ada, dipakai lebih dulu.

```json
{ "slugs": { "pten216794135-fb.zahironline.com": { "lines": [
  { "section": 1, "label": "Penerimaan Kas dari Pelanggan", "akun": ["1133", "1140-1", "1140-2", "4", "8110-10400"] },
  { "section": 1, "label": "Beban operasional", "akun": ["1", "2", "5", "6", "7", "8", "9"] },
  { "section": 3, "label": "Setoran (penarikan) modal", "akun": ["3"] } ] } } }
```
- `section`: 1 = Operasi, 2 = Investasi, 3 = Pendanaan. Urutan `lines` = urutan baris di laporan. Semua baris selalu tampil, walaupun nilainya 0.
- `akun`: awalan kode akun. Setiap akun non-kas masuk ke baris dengan **awalan terpanjang** yang cocok, jadi kode lengkap mengalahkan awalan pendek. Awalan satu digit (`"1"`, `"2"`, …) dipakai sebagai penampung akun yang belum disebut.
- Nilai per akun sama seperti sebelumnya: kebalikan mutasi (kredit − debit) pada periode. Total, kas awal, dan kas akhir tidak berubah, hanya pengelompokannya.
- Database tanpa pemetaan tetap memakai susunan bawaan dari custom query `arus_kas_psak118`.
- Pemetaan PTEN mengikuti file *Arus Kas PSAK 118 14122026_v1.xlsx* (196 akun, termasuk akun yang semula ganda dan dipindah ke Operasi). Akun yang tidak tercantum di file diberi aturan per kelompok:
  - aset tetap 1190/1175 → Investasi *Perolehan (pelepasan) aset tetap*
  - 1210 → Investasi *aset tidak lancar lainnya*
  - 1133 → Penerimaan Kas dari Pelanggan
  - hutang usaha 2110 / AP 2120-0 / 2125 → Pengeluaran Kas kepada Pemasok
  - 2120-108xx/109xx → Pengeluaran Kas atas Pajak
  - hutang leasing 2140 dan hutang kepada pemegang saham 2150-4 → Pendanaan
  - akun lain → *Beban operasional*
- Server mengirim pemetaan untuk database yang dibuka saja (`GET /cfmap` dengan header `x-zahir-slug`). Folder `config/` ikut dibundel di Vercel, Docker, exe, dan desktop.

### Revisi v2.52.1: pemetaan arus kas
- Kode akun dicocokkan **tanpa tanda baca**. Kode dari database tersimpan polos (mis. `114010500`), sedangkan di pemetaan boleh ditulis berformat (`1140-10500`). Sebelumnya pola yang memakai tanda hubung tidak pernah cocok, sehingga akunnya jatuh ke baris penampung.
- **Kas & setara kas** di `arus_kas_psak118` kini sama dengan pos *Kas dan Setara Kas* di neraca: akun `is_cash`, **atau** akun aset dengan subklasifikasi kas/bank/deposito/setara kas/giro. Mutasi deposito tidak lagi tampil sebagai aktivitas, dan kas awal/akhir sama dengan neraca. Query ini bertanda `auto_update`, jadi diperbarui otomatis saat database dibuka.
- Pemetaan boleh berisi `labels` untuk mengganti teks baris total: `op`, `inv`, `fin`, `net`, `awal`, `akhir`.
- PTEN: 6180-10400 *Beban Pajak PPh Badan Tahunan* dan 6180-10500 *Beban Pajak Tangguhan* masuk **Pengeluaran Kas atas Pajak**.
- Pembanding bawaan arus kas = periode yang sama tahun lalu. Judul kolom untuk rentang lebih dari sebulan ditulis lengkap (mis. *1 Januari 2026 s/d 31 Oktober 2026*).

### Revisi v2.52.2: tambahan mapping arus kas PTEN & nama perusahaan
- Ke **Pembayaran Dividen**: 2160-50600, 3130-10400, 3125-10100, 3125-10200. Ke **Beban operasional**: 6110-10400, 6180-10400, 6180-10500.
- `config/company_names.json`: nama perusahaan resmi per database untuk kepala semua laporan (layar, Excel, PDF), menggantikan nama dari Zahir. `data/company_names.json` dipakai lebih dulu bila ada. Nama yang diketik pengguna di judul laporan tetap diutamakan di browser tersebut.

## Perubahan Ekuitas & CALK PSAK 118 disamakan dengan neraca (v2.53)
- `perubahan_ekuitas_psak118` (bertanda `auto_update`) memakai aturan saldo laba yang sama dengan `neraca_psak118`, sehingga saldo akhir tiap akun sama dengan neraca:
  - **Laba (Rugi) Tahun Berjalan** = laba rugi tahun berjalan saja; laba periode ada di kolom *Laba (rugi) periode*.
  - **Laba (Rugi) Ditahan** = saldo akunnya + laba rugi tahun-tahun sebelumnya + jurnal manual di akun laba tahun berjalan. Jurnal tutup buku antar kedua akun saling menghapus, jadi tidak tampil sebagai penambahan/pengurangan.
  - Akun berkode awal 4-9 (mis. 9910) dihitung sebagai laba rugi dan tidak tampil di ekuitas.
- CALK memakai nama pos dan huruf kapital yang sama dengan neraca (*Beban Akrual*, *Aset Tetap*, *Jumlah ...*).
- Judul kedua laporan tanpa "- PSAK 118".

## Laporan Perubahan Ekuitas bentuk matriks (v2.54)
- Tampilan bawaan: kolom *Modal Saham Ditempatkan Dan Disetor | Komponen Ekuitas Lainnya | Saldo Laba | Jumlah*, baris saldo awal, perubahan, saldo akhir, untuk periode yang sama tahun lalu dan periode ini. Tampilan lama ada di pilihan **Tampilan: Per komponen / akun**.
- Judul memakai *INTERIM* bila periodenya bukan 12 bulan. Untuk setahun penuh, saldo awal tahun ini tidak diulang karena sama dengan saldo akhir tahun lalu.
- Data dari `perubahan_ekuitas_psak118` (baris `jenis = 'M'`). Satu jurnal = satu jenis perubahan: menyentuh akun penghasilan komprehensif lain = *Penghasilan Komprehensif Lain*; akun atau keterangannya memuat "dividen" = *Pembagian Dividen*; akun modal = *Setoran (Penarikan) Modal*; sisanya *Perubahan Saldo Laba Lainnya*. Pemindahan di dalam kolom yang sama (mis. tutup buku) saling menghapus.
- *Tahun Buku* dividen dibaca dari keterangan jurnal ("... tahun buku 2025"); bila tidak ada, hanya tertulis *Pembagian Dividen*.
- Nomor di kolom *Catatan* diatur per database di `config/company_names.json` (`catatanEkuitas`: laba, modal, dividen, oci, lainnya). Tanpa pengaturan, kolom itu tidak tampil.
