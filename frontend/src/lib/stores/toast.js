import { writable } from 'svelte/store';

export const toastStore = writable([]);

export function pushToast({ title, message = '', type = 'info', duration = 4500 }) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  toastStore.update((items) => [...items, { id, title, message, type }]);
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export function dismissToast(id) {
  toastStore.update((items) => items.filter((t) => t.id !== id));
}
