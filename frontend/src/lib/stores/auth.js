import { writable, get } from 'svelte/store';
import { browser } from '$app/environment';

const STORAGE_KEY = 'medverify_auth_v1';

function loadInitialAuth() {
  if (!browser) return { user: null, organisation: null, accessToken: null, refreshToken: null };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { user: null, organisation: null, accessToken: null, refreshToken: null };
  } catch {
    return { user: null, organisation: null, accessToken: null, refreshToken: null };
  }
}

export const authStore = writable(loadInitialAuth());

authStore.subscribe((val) => {
  if (browser) {
    if (val?.accessToken) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
});

export function setAuthSession({ user, organisation = null, accessToken, refreshToken }) {
  authStore.set({ user, organisation, accessToken, refreshToken });
}

export function clearAuthSession() {
  authStore.set({ user: null, organisation: null, accessToken: null, refreshToken: null });
}

export function getAccessToken() {
  return get(authStore)?.accessToken || null;
}
