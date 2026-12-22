import { io } from 'socket.io-client';
import { API_ORIGIN } from './api';

let socket = null;

export function connectRealtime(token) {
  if (socket?.connected) return socket;
  if (socket) socket.disconnect();
  socket = io(API_ORIGIN, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000
  });
  return socket;
}

export function disconnectRealtime() {
  if (!socket) return;
  socket.disconnect();
  socket = null;
}
