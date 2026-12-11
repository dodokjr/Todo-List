export type Mark = { type: string; emoji: string; label: string };
export const PRESETS: Record<string, Mark> = {
  verified: { type: 'verified', emoji: '✓', label: 'Terverifikasi' },
  star: { type: 'star', emoji: '⭐', label: 'Bintang' },
  vip: { type: 'vip', emoji: '👑', label: 'VIP' },
  staff: { type: 'staff', emoji: '🛡️', label: 'Tim TodoFlow' },
};
export const PRESET_LIST = Object.values(PRESETS);
