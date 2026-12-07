import { useSyncExternalStore } from 'react';

export interface ToastMsg {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: ToastMsg | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
let n = 0;

/** Shows a toast for ~4s (6s with an action, e.g. Undo). */
export function toast(text: string, action?: ToastMsg['action']): void {
  current = { id: ++n, text, ...(action ? { action } : {}) };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = undefined;
    emit();
  }, action ? 6000 : 3500);
  emit();
}

export function dismissToast(): void {
  current = undefined;
  clearTimeout(timer);
  emit();
}

export function Toast() {
  const t = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => current,
  );
  if (!t) return null;
  return (
    <div className="toast" role="status" key={t.id}>
      <span className="grow">{t.text}</span>
      {t.action && (
        <button
          type="button"
          className="btn secondary sm"
          onClick={() => {
            t.action!.run();
            dismissToast();
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}
