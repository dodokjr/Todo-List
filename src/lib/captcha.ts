// lib/captcha.ts (hanya untuk server)
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';

const TTL = 5 * 60 * 1000;
// Token yang sudah dicoba. Tersimpan di memori: untuk serverless / banyak instance, pindahkan ke Redis atau database.
const used = new Map<string, number>();

// Huruf digambar sebagai garis (bukan <text>) supaya tidak bisa dibaca langsung dari SVG.
// Tiap titik = "xy" pada kisi 5x7. Karakter yang mirip (0/O, 1/I, dll.) sengaja tidak dipakai.
const GLYPHS: Record<string, string> = {
  A: '06 20 46,13 33', C: '41 30 10 01 05 16 36 45', E: '40 00 06 46,03 33', F: '40 00 06,03 33',
  H: '00 06,40 46,03 43', K: '00 06,40 03 46', L: '00 06 46', M: '06 00 23 40 46',
  N: '06 00 46 40', P: '06 00 30 41 42 33 03', T: '00 40,20 26', U: '00 05 16 36 45 40',
  X: '00 46,40 06', Y: '00 23 40,23 26', '3': '00 40 22 33 44 45 36 16 05',
  '4': '36 30 04 44', '7': '00 40 16',
};

function sign(data: string) {
  const secret = process.env.CAPTCHA_SECRET;
  if (!secret) throw new Error('CAPTCHA_SECRET belum diisi');
  return createHmac('sha256', secret).update(data).digest('hex');
}

const jitter = (n: number) => randomInt(-n * 10, n * 10 + 1) / 10;

function draw(code: string) {
  const strokes: string[] = [];
  code.split('').forEach((ch, i) => {
    const angle = (jitter(16) * Math.PI) / 180;
    const cx = 26 + i * 37 + jitter(3);
    const cy = 32 + jitter(5);
    for (const line of GLYPHS[ch].split(',')) {
      const points = line.split(' ').map((p) => {
        const x = (Number(p[0]) - 2) * 6 + jitter(1);
        const y = (Number(p[1]) - 3) * 6 + jitter(1);
        const px = cx + x * Math.cos(angle) - y * Math.sin(angle);
        const py = cy + x * Math.sin(angle) + y * Math.cos(angle);
        return `${px.toFixed(1)} ${py.toFixed(1)}`;
      });
      strokes.push(`M${points.join('L')}`);
    }
  });
  const noise = Array.from({ length: 5 }, () =>
    `<path d="M0 ${randomInt(8, 56)}Q${randomInt(50, 150)} ${randomInt(0, 64)} 200 ${randomInt(8, 56)}" stroke="#64748b" stroke-width="1.2" opacity=".6"/>`).join('');
  const dots = Array.from({ length: 40 }, () => `<circle cx="${randomInt(200)}" cy="${randomInt(64)}" r="1.2" fill="#64748b"/>`).join('');
  strokes.sort(() => jitter(1)); // urutan garis diacak
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="64" viewBox="0 0 200 64" fill="none"><rect width="200" height="64" fill="#f1f5f9"/>${dots}<path d="${strokes.join('')}" stroke="#1e293b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>${noise}</svg>`;
}

export function createChallenge() {
  const chars = Object.keys(GLYPHS);
  const code = Array.from({ length: 5 }, () => chars[randomInt(chars.length)]).join('');
  const data = `${randomBytes(16).toString('hex')}.${Date.now() + TTL}`;
  // token hanya berisi tanda tangan, kodenya tidak ikut dikirim
  return { token: `${data}.${sign(`${data}.${code}`)}`, image: `data:image/svg+xml;base64,${Buffer.from(draw(code)).toString('base64')}` };
}

export function verifyCaptcha(value: string | null) {
  const [token = '', answer = ''] = (value || '').split(':');
  const [salt = '', exp = '', sig = ''] = token.split('.');
  const now = Date.now();
  if (!salt || !(Number(exp) > now)) return false;

  used.forEach((e, k) => { if (e < now) used.delete(k); });
  if (used.has(salt)) return false;
  used.set(salt, Number(exp)); // satu kesempatan per gambar, benar maupun salah

  const good = Buffer.from(sign(`${salt}.${exp}.${answer.toUpperCase()}`));
  const given = Buffer.from(sig);
  return given.length === good.length && timingSafeEqual(given, good);
}

/** Pakai di route: const blocked = captchaError(req); if (blocked) return blocked; */
export function captchaError(req: Request) {
  if (verifyCaptcha(req.headers.get('x-captcha'))) return null;
  return Response.json({ error: 'Kode captcha salah atau kedaluwarsa.' }, { status: 400 });
}