// Pemicu notifikasi global. Aman dipanggil dari komponen client mana pun:
//   toast.success('Tersimpan'); toast.warning('Lengkapi dulu'); toast.error('Gagal');
//   toast.chat({ sender: 'Rina', message: 'Sudah kamu cek?', title: 'Pesan pribadi', href: '/dashboard/chat' });
export type ToastType = 'success' | 'warning' | 'error' | 'info' | 'chat';
export type ToastDetail = {
  type: ToastType; message: string; title?: string;
  sender?: string; href?: string; group?: string; key?: string; // khusus type 'chat'
};
export const TOAST_EVENT = 'tf-toast';

const send = (detail: ToastDetail) => {
  if (typeof window === 'undefined' || !detail.message) return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail }));
};
const fire = (type: ToastType) => (message: string, title?: string) => send({ type, message, title });

export type ChatToast = {
  sender: string;   // nama pengirim
  message: string;  // isi pesan
  title?: string;   // konteks, mis. "Pesan pribadi" atau "Chat grup · Nama Grup"
  href?: string;    // tujuan saat alert diklik
  group?: string;   // pesan baru dari percakapan yang sama menggantikan alert lamanya
  key?: string;     // id pesan, mencegah alert ganda untuk pesan yang sama
};

export const toast = {
  success: fire('success'),
  warning: fire('warning'),
  error: fire('error'),
  info: fire('info'),
  chat: (o: ChatToast) => send({ type: 'chat', message: o.message, title: o.title, sender: o.sender, href: o.href, group: o.group, key: o.key }),
};
