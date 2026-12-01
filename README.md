# Pulau Bertahan

Game survival 2D orisinal: kamu terdampar di sebuah pulau dan harus bertahan
hidup. Kumpulkan kayu, buah dan batu di siang hari, bangun gubuk dan api
unggun, buat obor, lalu hadapi serigala yang keluar di malam hari.

## Cara bermain

- Bergerak dengan **WASD** atau tombol panah (atau klik untuk berjalan ke
  titik itu).
- Dekati pohon, semak buah atau batu lalu tekan **E** untuk mengumpulkan.
- **1** — bangun gubuk (5 kayu). Di dalam gubuk kamu aman dari serigala.
- **2** — bangun api unggun (3 kayu + 2 batu). Cahayanya mengusir serigala.
- **3** — buat obor (2 kayu). Cahaya obor melindungimu saat berjalan malam.
- **Spasi** — serang dengan tombak. Serigala yang tumbang meninggalkan daging.
- **F** — makan buah (+25 lapar). **G** — makan daging (+45 lapar).
- **P** — jeda. **R** — mulai lagi setelah kalah.

Lapar terus berkurang; kalau lapar habis, kesehatan ikut berkurang. Perut
kenyang perlahan memulihkan kesehatan. Setiap fajar, pohon dan semak tumbuh
kembali dan hari baru dimulai — serigala makin banyak tiap malamnya.

## Teknologi

Canvas 2D, JavaScript murni tanpa library dan tanpa permintaan jaringan.
Semua aset digambar dengan kode. `main.ts` menyalin `game/` dan
`screenshots/` ke direktori output dan menulis `dossier.json` memakai
`buildDossier` dari `vendor/makefun-game.ts`.

## Lisensi

MIT — lihat `LICENSE`.
