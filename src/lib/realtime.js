import { io } from 'socket.io-client';
import { API_ORIGIN, getAccessToken, refreshAccessToken } from './api';

let socket = null;
let refreshingAuth = null;
let tokenRefreshListener = null;

export function connectRealtime(token) {
  if (socket?.connected) return socket;
  if (socket) disconnectRealtime();
  socket = io(API_ORIGIN, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000
  });
  const currentSocket = socket;
  tokenRefreshListener = () => {
    if (socket !== currentSocket) return;
    const accessToken = getAccessToken();
    if (!accessToken) return;
    currentSocket.auth = { token: accessToken };
    if (!currentSocket.connected) currentSocket.connect();
  };
  window.addEventListener('jm:access-token-refreshed', tokenRefreshListener);
  currentSocket.on('connect_error', error => {
    if (error?.data?.code !== 'TOKEN_EXPIRED' || refreshingAuth) return;
    refreshingAuth = refreshAccessToken()
      .catch(error => {
        console.warn('Realtime authentication refresh failed:', error.message);
      })
      .finally(() => {
        refreshingAuth = null;
      });
  });
  return socket;
}

export function disconnectRealtime() {
  if (!socket) return;
  if (tokenRefreshListener) window.removeEventListener('jm:access-token-refreshed', tokenRefreshListener);
  tokenRefreshListener = null;
  socket.disconnect();
  socket = null;
  refreshingAuth = null;
}
