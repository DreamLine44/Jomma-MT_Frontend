// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectRealtime, disconnectRealtime } from './realtime';
import { io } from 'socket.io-client';
import { getAccessToken, refreshAccessToken } from './api';

vi.mock('socket.io-client', () => ({ io: vi.fn() }));
vi.mock('./api', () => ({
  API_ORIGIN: 'https://api.example.test',
  getAccessToken: vi.fn(() => 'replacement-token'),
  refreshAccessToken: vi.fn()
}));

function createSocket() {
  const handlers = new Map();
  return {
    auth: null,
    connected: false,
    on: vi.fn((event, callback) => handlers.set(event, callback)),
    disconnect: vi.fn(),
    connect: vi.fn(),
    trigger(event, value) {
      handlers.get(event)?.(value);
    }
  };
}

describe('realtime client', () => {
  afterEach(() => {
    disconnectRealtime();
    vi.clearAllMocks();
  });

  it('uses the default polling-to-websocket transport fallback', () => {
    const socket = createSocket();
    vi.mocked(io).mockReturnValue(socket);

    connectRealtime('access-token');

    expect(io).toHaveBeenCalledWith('https://api.example.test', {
      auth: { token: 'access-token' },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000
    });
  });

  it('refreshes an expired access token and reconnects with the replacement', async () => {
    const socket = createSocket();
    vi.mocked(io).mockReturnValue(socket);
    vi.mocked(refreshAccessToken).mockResolvedValue('replacement-token');

    connectRealtime('expired-token');
    socket.trigger('connect_error', { data: { code: 'TOKEN_EXPIRED' } });
    await vi.waitFor(() => expect(refreshAccessToken).toHaveBeenCalledOnce());
    window.dispatchEvent(new Event('jm:access-token-refreshed'));
    await vi.waitFor(() => expect(socket.connect).toHaveBeenCalledOnce());

    expect(socket.auth).toEqual({ token: 'replacement-token' });
  });

  it('updates future reconnect credentials when another API request refreshes the token', () => {
    const socket = createSocket();
    socket.connected = true;
    vi.mocked(io).mockReturnValue(socket);

    connectRealtime('old-token');
    window.dispatchEvent(new Event('jm:access-token-refreshed'));

    expect(socket.auth).toEqual({ token: 'replacement-token' });
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it('does not refresh tokens for ordinary connection failures', () => {
    const socket = createSocket();
    vi.mocked(io).mockReturnValue(socket);

    connectRealtime('access-token');
    socket.trigger('connect_error', { message: 'connection refused' });

    expect(refreshAccessToken).not.toHaveBeenCalled();
  });
});
