# Telegram ID Card

Bot Telegram Node.js untuk membuat kartu ID dari akun yang berinteraksi dengan bot.

## Fitur
- `/start` dan `/help`: panduan.
- `/id`: kartu akun sendiri.
- `/cek` sebagai reply pesan: kartu pengirim pesan.
- `/cek ID`: mencari data ID yang sudah pernah tercatat.
- `/cek @username`: mencari username yang sudah pernah tercatat.
- Foto profil, nama, ID, username, bahasa, dan indikator premium jika Telegram mengirimkan datanya.

## Batasan Telegram
Bot API tidak menyediakan pencarian identitas sembarang orang melalui username. Pengguna harus pernah berinteraksi dengan bot atau mengirim pesan di grup tempat bot menjadi anggota. Data center, warna profil, serta tanggal pembuatan akun tidak disediakan Bot API.

## Instalasi VPS
Disarankan Node.js 18 atau lebih baru.

```bash
git clone https://github.com/kuroziitamvan/telegram-id-card..git
cd telegram-id-card.
npm install
```

Edit token di `config.js`, lalu jalankan:

```bash
npm start
```

Agar berjalan di background dengan PM2:

```bash
npm install -g pm2
pm2 start index.js --name telegram-id-card
pm2 save
pm2 logs telegram-id-card
```

Jangan bagikan token bot ke siapa pun.
