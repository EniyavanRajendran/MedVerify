import { writable } from 'svelte/store';
import { io } from 'socket.io-client';
import { api } from '../services/api.js';
import { pushToast } from './toast.js';

export const notificationsStore = writable([]);
let socket = null;

export async function loadNotifications() {
  try {
    const res = await api.get('/notifications');
    notificationsStore.set(res.data || []);
  } catch {
    // ignore if unauthenticated
  }
}

export function connectNotificationSocket(accessToken) {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  if (!accessToken) return;

  socket = io({
    path: '/socket.io',
    auth: { token: accessToken }
  });

  socket.on('notification', (notif) => {
    notificationsStore.update((prev) => [notif, ...prev]);
    pushToast({
      title: notif.title,
      message: notif.message,
      type:
        notif.severity === 'CRITICAL'
          ? 'error'
          : notif.severity === 'WARNING'
            ? 'warning'
            : notif.severity === 'SUCCESS'
              ? 'success'
              : 'info'
    });
  });
}

export function disconnectNotificationSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export async function markAsRead(id) {
  await api.post(`/notifications/${id}/read`, {});
  notificationsStore.update((items) =>
    items.map((n) => (n._id === id ? { ...n, isRead: true } : n))
  );
}
