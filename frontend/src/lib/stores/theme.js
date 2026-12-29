import { writable } from 'svelte/store';
import { browser } from '$app/environment';

const THEME_KEY = 'medverify_theme';

function initTheme() {
  if (!browser) return 'light';
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const themeStore = writable(initTheme());

themeStore.subscribe((mode) => {
  if (browser) {
    localStorage.setItem(THEME_KEY, mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
});

export function toggleTheme() {
  themeStore.update((m) => (m === 'dark' ? 'light' : 'dark'));
}
