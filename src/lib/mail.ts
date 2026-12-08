import nodemailer from 'nodemailer';

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!process.env.SMTP_HOST) { console.log('[mail]', to, subject, text); return false; }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.SMTP_USER, to, subject, text }); return true;
}

export const OTP_TTL_MIN = 10;

export const emailjsReady = () => !!(process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_TEMPLATE_ID && process.env.EMAILJS_PUBLIC_KEY && process.env.EMAILJS_PRIVATE_KEY);

// Kirim lewat REST API EmailJS dari server.
// Di dashboard EmailJS: Account > Security > aktifkan "Allow EmailJS API for non-browser applications".
async function emailjs(params: Record<string, string>): Promise<boolean> {
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: process.env.EMAILJS_SERVICE_ID,
      template_id: process.env.EMAILJS_TEMPLATE_ID,
      user_id: process.env.EMAILJS_PUBLIC_KEY,
      accessToken: process.env.EMAILJS_PRIVATE_KEY,
      template_params: params,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`EmailJS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}

/**
 * Kirim kode OTP reset password.
 * Variabel template EmailJS: {{to_email}}, {{otp}}, {{expires_in}}, {{app_name}}.
 * Bila EmailJS belum dikonfigurasi, jatuh ke SMTP. Tanpa keduanya, gagal kirim (OTP tidak dicatat).
 */
export async function sendResetOtp(to: string, otp: string): Promise<boolean> {
  if (emailjsReady()) {
    return emailjs({ to_email: to, email: to, otp, expires_in: `${OTP_TTL_MIN} menit`, app_name: 'TodoFlow' });
  }
  // OTP tidak pernah ditulis ke log atau respons: tanpa EmailJS/SMTP, email tidak terkirim
  if (!process.env.SMTP_HOST) throw new Error('EmailJS/SMTP belum dikonfigurasi, OTP tidak terkirim');
  return sendMail(to, 'Kode OTP reset password TodoFlow', `Kode OTP reset password kamu: ${otp} (berlaku ${OTP_TTL_MIN} menit). Abaikan email ini bila kamu tidak memintanya.`);
}
