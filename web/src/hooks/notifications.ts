// Petit magasin de notifications (toasts + centre de notifications du header).
import { useSyncExternalStore } from "react";
import type { Tone } from "@/lib/labels";

export interface Notice {
  id: string;
  tone: Tone;
  title: string;
  body?: string;
  href?: string;
  ts: number;
  read: boolean;
  toast: boolean;
}

let notices: Notice[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const notify = (n: Omit<Notice, "id" | "ts" | "read" | "toast"> & { toast?: boolean }) => {
  const id = Math.random().toString(36).slice(2);
  notices = [{ ...n, id, ts: Date.now(), read: false, toast: n.toast ?? true }, ...notices].slice(0, 40);
  emit();
  if (n.toast !== false) window.setTimeout(() => dismissToast(id), 6000);
  return id;
};
export const dismissToast = (id: string) => {
  notices = notices.map((n) => (n.id === id ? { ...n, toast: false } : n));
  emit();
};
export const markAllRead = () => {
  notices = notices.map((n) => ({ ...n, read: true }));
  emit();
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useNotices = () => useSyncExternalStore(subscribe, () => notices);
