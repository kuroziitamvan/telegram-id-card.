const TelegramBot = require('node-telegram-bot-api');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const config = require('./config');

if (!config.BOT_TOKEN || config.BOT_TOKEN === 'ISI_BOT_TOKEN_DI_SINI') {
  console.error('BOT_TOKEN belum diisi. Edit config.js atau set environment BOT_TOKEN.');
  process.exit(1);
}

const bot = new TelegramBot(config.BOT_TOKEN, { polling: true });
const DB_DIR = path.join(__dirname, 'database');
const DB_FILE = path.join(DB_DIR, 'users.json');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '{}');

function readDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return {}; }
}
function saveUser(user) {
  if (!user?.id) return;
  const db = readDB();
  db[String(user.id)] = {
    id: user.id, first_name: user.first_name || '', last_name: user.last_name || '',
    username: user.username || null, is_premium: Boolean(user.is_premium),
    language_code: user.language_code || null, is_bot: Boolean(user.is_bot),
    seen_at: new Date().toISOString()
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
function esc(v='') {
  return String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fullName(u) { return [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Tidak diketahui'; }
function username(u) { return u.username ? '@' + u.username : 'Tidak ada'; }
async function getAvatar(userId) {
  try {
    const photos = await bot.getUserProfilePhotos(userId, { limit: 1 });
    if (!photos.total_count) return null;
    const sizes = photos.photos[0];
    const file = await bot.getFile(sizes[sizes.length - 1].file_id);
    const url = `https://api.telegram.org/file/bot${config.BOT_TOKEN}/${file.file_path}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch { return null; }
}
async function makeCard(user) {
  const accent = config.ACCENT || '#ec4899';
  const name = fullName(user);
  const avatar = await getAvatar(user.id);
  let avatarData = '';
  if (avatar) {
    const circle = await sharp(avatar).resize(330, 330, { fit: 'cover' }).png().toBuffer();
    avatarData = 'data:image/png;base64,' + circle.toString('base64');
  }
  const initial = esc((name.trim()[0] || '?').toUpperCase());
  const premium = user.is_premium ? 'Ya' : 'Tidak diketahui / Tidak';
  const rows = [
    ['NAMA LENGKAP', name, false],
    ['USER ID', String(user.id), true],
    ['USERNAME', username(user), false],
    ['BAHASA', user.language_code || 'Tidak diketahui', false],
    ['AKUN PREMIUM', premium, false],
    ['JENIS AKUN', user.is_bot ? 'Bot' : 'User', false]
  ];
  const rowSvg = rows.map((r,i) => {
    const y = 184 + i * 67;
    return `<rect x="500" y="${y}" width="830" height="53" rx="12" fill="#20212c"/>
      <text x="524" y="${y+33}" font-family="Arial" font-size="17" font-weight="700" fill="#9295a5">${esc(r[0])}</text>
      <text x="800" y="${y+34}" font-family="Arial" font-size="23" font-weight="700" fill="${r[2] ? accent : '#f5f5fa'}">${esc(r[1]).slice(0,35)}</text>`;
  }).join('');
  const svg = `<svg width="1400" height="650" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#10121c"/><stop offset="1" stop-color="#292332"/></linearGradient></defs>
    <rect width="1400" height="650" rx="38" fill="url(#bg)" stroke="#41404e" stroke-width="2"/>
    <text x="500" y="105" font-family="Arial" font-size="48" font-weight="800" fill="#fff">TELEGRAM CARD ID</text>
    <rect x="500" y="126" width="830" height="4" rx="2" fill="${accent}"/>
    <circle cx="285" cy="350" r="172" fill="${accent}"/>
    <circle cx="285" cy="350" r="160" fill="#252735"/>
    ${avatarData ? `<defs><clipPath id="clip"><circle cx="285" cy="350" r="155"/></clipPath></defs><image href="${avatarData}" x="130" y="195" width="310" height="310" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip)"/>` : `<text x="285" y="390" text-anchor="middle" font-family="Arial" font-size="120" font-weight="700" fill="#fff">${initial}</text>`}
    ${rowSvg}
    <text x="700" y="610" text-anchor="middle" font-family="Arial" font-size="18" fill="#8d8d9a">ID CARD • ${esc(config.BOT_NAME)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
async function sendCard(chatId, user, replyTo) {
  saveUser(user);
  const image = await makeCard(user);
  await bot.sendPhoto(chatId, image, {
    caption: `<b>TELEGRAM ID CARD</b>\n\nNama: ${esc(fullName(user))}\nID: <code>${user.id}</code>\nUsername: ${esc(username(user))}`,
    parse_mode: 'HTML', reply_to_message_id: replyTo
  });
}
const help = `<b>TELEGRAM ID CARD</b>

/id — tampilkan kartu ID akun lu
/cek — cek pengirim pesan (gunakan sebagai reply)
/cek 123456789 — cek ID yang pernah berinteraksi dengan bot
/cek @username — hanya jika username sudah pernah tercatat oleh bot

<b>Catatan:</b> Bot Telegram tidak bisa mencari identitas pengguna sembarang hanya dari username atau link profil. Pengguna perlu pernah berinteraksi dengan bot, atau mengirim pesan di grup tempat bot berada.`;
bot.onText(/^\/(start|help)(?:@\w+)?$/, async msg => {
  saveUser(msg.from);
  bot.sendMessage(msg.chat.id, `Halo ${esc(msg.from.first_name)}!\n\n${help}`, { parse_mode: 'HTML' });
});
bot.onText(/^\/id(?:@\w+)?$/, async msg => {
  try { await sendCard(msg.chat.id, msg.from, msg.message_id); }
  catch (e) { console.error(e); bot.sendMessage(msg.chat.id, 'Gagal membuat kartu. Coba lagi ya.'); }
});
bot.onText(/^\/cek(?:@\w+)?(?:\s+(.+))?$/, async (msg, match) => {
  try {
    if (msg.reply_to_message?.from) {
      return await sendCard(msg.chat.id, msg.reply_to_message.from, msg.message_id);
    }
    const query = (match?.[1] || '').trim();
    if (!query) return bot.sendMessage(msg.chat.id, 'Gunakan /cek sebagai balasan pesan seseorang, atau /cek ID.');
    const db = readDB();
    let user;
    if (/^\d+$/.test(query)) user = db[query];
    else if (/^@?[A-Za-z0-9_]{5,32}$/.test(query)) {
      const wanted = query.replace(/^@/, '').toLowerCase();
      user = Object.values(db).find(x => (x.username || '').toLowerCase() === wanted);
    } else if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(query)) {
      const slug = query.split('/').filter(Boolean).pop().replace(/^@/, '');
      user = Object.values(db).find(x => (x.username || '').toLowerCase() === slug.toLowerCase());
    }
    if (!user) return bot.sendMessage(msg.chat.id, 'Data belum ditemukan. Coba gunakan /cek sebagai reply pada pesan target. Perintah reply tidak membutuhkan target /start. Pencarian username/ID hanya tersedia untuk akun yang pernah terlihat oleh bot.');
    await sendCard(msg.chat.id, user, msg.message_id);
  } catch (e) {
    console.error(e);
    bot.sendMessage(msg.chat.id, 'Terjadi kesalahan saat membuat kartu.');
  }
});
bot.on('message', msg => { if (msg.from) saveUser(msg.from); });
bot.on('polling_error', e => console.error('[POLLING]', e.message));
console.log('Telegram ID Card aktif.');
