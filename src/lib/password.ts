// Minimal 8 karakter, ada huruf dan angka. bcrypt hanya membaca 72 byte pertama.
export function weakPassword(pw: string) {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password minimal 8 karakter, berisi huruf dan angka';
  if (Buffer.byteLength(pw) > 72) return 'Password terlalu panjang (maksimal 72 karakter)';
  return '';
}
