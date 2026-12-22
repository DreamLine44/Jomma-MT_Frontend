import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
const tlsKeyPath=process.env.JOMMA_DEV_TLS_KEY_PATH;
const tlsCertPath=process.env.JOMMA_DEV_TLS_CERT_PATH;
if(Boolean(tlsKeyPath)!==Boolean(tlsCertPath)){
  throw new Error('Set both JOMMA_DEV_TLS_KEY_PATH and JOMMA_DEV_TLS_CERT_PATH to enable HTTPS for LAN development.');
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (mode === 'production') {
    const origin = (env.VITE_API_BASE_URL || '').trim();
    if (!origin) {
      throw new Error('VITE_API_BASE_URL is required for a production build. Set it to the HTTPS backend origin, for example https://api.example.com.');
    }
    let parsed;
    try { parsed = new URL(origin); }
    catch { throw new Error('VITE_API_BASE_URL must be an exact HTTP(S) origin without a path.'); }
    if (parsed.protocol !== 'https:' || parsed.origin !== origin) {
      throw new Error('VITE_API_BASE_URL must be an exact HTTPS origin, for example https://api.example.com.');
    }
  }
  return {
  plugins: [react()],
  server: {
    host: 'localhost',
    port: 5173,
    https: tlsKeyPath ? { key: readFileSync(tlsKeyPath), cert: readFileSync(tlsCertPath) } : undefined,
    proxy: {
      ...(env.VITE_REALTIME_ENABLED === 'true' ? {
        '/socket.io': {
          target: process.env.JOMMA_API_PROXY_TARGET || 'http://127.0.0.1:5000',
          changeOrigin: true,
          ws: true
        }
      } : {}),
      '/api/v1': {
        target: process.env.JOMMA_API_PROXY_TARGET || 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (error, request, response) => {
            console.error(`[api-proxy] ${request.method} failed (${error.code || error.name || 'connection error'})`);
            if (response.headersSent) return;
            response.writeHead(502, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify({
              success: false,
              error: {
                code: 'API_PROXY_UNAVAILABLE',
                message: 'Backend API is unavailable. Check that it is running and JOMMA_API_PROXY_TARGET is correct.'
              }
            }));
          });
        }
      }
    }
  }
  };
});
