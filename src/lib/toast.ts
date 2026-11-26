// Pemicu notifikasi global. Aman dipanggil dari komponen client mana pun:
//   toast.success('Tersimpan'); toast.warning('Lengkapi dulu'); toast.error('Gagal');
export type ToastType = 'success' | 'warning' | 'error' | 'info';
export type ToastDetail = { type: ToastType; message: string; title?: string };
export const TOAST_EVENT = 'tf-toast';

const fire = (type: ToastType) => (message: string, title?: string) => {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { type, message, title } }));
};

export const toast = {
  success: fire('success'),
  warning: fire('warning'),
  error: fire('error'),
  info: fire('info'),
};
