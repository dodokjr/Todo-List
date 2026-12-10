'use client';
import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { toast } from '@/lib/toast';
import { cancelEmailChange, changeEmail, changePassword, type ProfileState } from '@/app/dashboard/pengaturan/actions';

const input = 'w-full rounded-xl border border-ink/15 bg-paper px-4 py-2.5 outline-none transition hover:border-moss/50 focus:border-moss focus:ring-4 focus:ring-moss/20';

function Field({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      <span className="mb-1.5 block">{label}</span>
      <input required className={input} {...p} />
    </label>
  );
}

function Submit({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="rounded-xl bg-moss px-5 py-2.5 font-medium text-white transition hover:brightness-110 active:scale-[0.97] disabled:cursor-wait disabled:opacity-50">
      {pending ? 'Memproses…' : children}
    </button>
  );
}

export default function AccountForms({ kind, email, pendingEmail }: { kind: 'email' | 'password'; email?: string; pendingEmail?: string }) {
  const [state, action] = useFormState<ProfileState, FormData>(kind === 'email' ? changeEmail : changePassword, { ok: false, message: '' });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.message) return;
    (state.ok ? toast.success : toast.error)(state.message);
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="space-y-4">
      {kind === 'email' ? (
        <>
          <p className="break-all text-sm text-ink/65">Email sekarang: <b>{email}</b></p>
          {pendingEmail && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-600">
              <p className="break-all">Menunggu aktivasi: <b>{pendingEmail}</b>. Klik tautan di email itu. Mau kirim ulang? Isi formulir di bawah lagi.</p>
              <button
                type="button"
                onClick={async () => { const r = await cancelEmailChange(); (r.ok ? toast.success : toast.error)(r.message); }}
                className="rounded-lg px-2.5 py-1 font-medium underline-offset-4 hover:underline"
              >
                Batalkan
              </button>
            </div>
          )}
          <Field label="Email baru" name="email" type="email" maxLength={254} autoComplete="email" />
          <Field label="Password saat ini" name="current" type="password" autoComplete="current-password" />
        </>
      ) : (
        <>
          <Field label="Password saat ini" name="current" type="password" autoComplete="current-password" />
          <Field label="Password baru (min. 8, huruf dan angka)" name="password" type="password" minLength={8} autoComplete="new-password" />
          <Field label="Ulangi password baru" name="confirm" type="password" minLength={8} autoComplete="new-password" />
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Submit>{kind === 'email' ? 'Kirim tautan aktivasi' : 'Ganti password'}</Submit>
        {state.message && <p role="status" className={`text-sm ${state.ok ? 'text-moss' : 'text-rose-500'}`}>{state.message}</p>}
      </div>
    </form>
  );
}
