// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, clearSession, createIdempotencyKey, createPayloadIdempotencyKeyResolver, get, isSecureApiTransport, post, put, refreshAccessToken, saveSession, cachedUser } from './api';

describe('frontend session storage', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('stores and retrieves the authenticated user', () => {
    saveSession({
      accessToken: 'access',
      refreshToken: 'refresh',
      user: { id: '507f1f77bcf86cd799439011', name: 'Test User', role: 'CUSTOMER' }
    });

    expect(sessionStorage.getItem('jm_access')).toBe('access');
    expect(sessionStorage.getItem('jm_refresh')).toBe('refresh');
    expect(cachedUser()).toEqual({ id: '507f1f77bcf86cd799439011', name: 'Test User', role: 'CUSTOMER' });
  });

  it('clears all session keys', () => {
    saveSession({
      accessToken: 'access',
      refreshToken: 'refresh',
      user: { id: '507f1f77bcf86cd799439011', name: 'Test User', role: 'CUSTOMER' }
    });
    clearSession();

    expect(sessionStorage.getItem('jm_access')).toBeNull();
    expect(sessionStorage.getItem('jm_refresh')).toBeNull();
    expect(sessionStorage.getItem('jm_user')).toBeNull();
  });

  it('keeps refresh credentials after transient API failure during token rotation', async () => {
    saveSession({
      accessToken:'access',
      refreshToken:'refresh',
      user:{id:'507f1f77bcf86cd799439011',name:'Test User',role:'CUSTOMER'}
    });
    const unauthorized=new Response(JSON.stringify({success:false,error:{message:'Access token expired.'}}),{
      status:401,
      headers:{'content-type':'application/json'}
    });
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(unauthorized).mockRejectedValueOnce(new TypeError('Network unavailable')));
    await expect(api('/private')).rejects.toMatchObject({code:'API_UNREACHABLE'});
    expect(sessionStorage.getItem('jm_refresh')).toBe('refresh');
  });

  it('refreshes and retries logout when the access token is expired', async () => {
    saveSession({
      accessToken:'expired-access',
      refreshToken:'refresh',
      user:{id:'507f1f77bcf86cd799439011',name:'Test User',role:'SUPER_ADMIN'}
    });
    const unauthorized=new Response(JSON.stringify({success:false,error:{message:'Access token expired.'}}),{
      status:401,
      headers:{'content-type':'application/json'}
    });
    const refresh=new Response(JSON.stringify({
      success:true,
      data:{accessToken:'new-access',refreshToken:'new-refresh'}
    }),{status:200,headers:{'content-type':'application/json'}});
    const loggedOut=new Response(JSON.stringify({success:true}),{
      status:200,
      headers:{'content-type':'application/json'}
    });
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce(refresh)
      .mockResolvedValueOnce(loggedOut);
    vi.stubGlobal('fetch',fetchMock);

    await expect(api('/auth/logout',{method:'POST'})).resolves.toMatchObject({success:true});
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shares an in-flight session refresh between API and realtime callers', async () => {
    saveSession({
      accessToken:'expired-access',
      refreshToken:'refresh',
      user:{id:'507f1f77bcf86cd799439011',name:'Test User',role:'CUSTOMER'}
    });
    const refreshed=new Response(JSON.stringify({
      success:true,
      data:{accessToken:'new-access',refreshToken:'new-refresh'}
    }),{status:200,headers:{'content-type':'application/json'}});
    const fetchMock=vi.fn().mockResolvedValue(refreshed);
    const refreshEvent=vi.fn();
    vi.stubGlobal('fetch',fetchMock);
    window.addEventListener('jm:access-token-refreshed',refreshEvent);

    try {
      await expect(Promise.all([refreshAccessToken(),refreshAccessToken()])).resolves.toEqual([
        'new-access',
        'new-access'
      ]);
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(refreshEvent).toHaveBeenCalledOnce();
      expect(sessionStorage.getItem('jm_access')).toBe('new-access');
      expect(sessionStorage.getItem('jm_refresh')).toBe('new-refresh');
    } finally {
      window.removeEventListener('jm:access-token-refreshed',refreshEvent);
    }
  });

  it('keeps a caller-provided idempotency key on retry-safe mutations', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,data:{id:'transfer-1'}}),{status:201,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    await post('/transfers',{recipientName:'Test'},'stable-retry-key');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/transfers');
    expect(fetchMock.mock.calls[0][1].headers.get('Idempotency-Key')).toBe('stable-retry-key');
  });

  it('sends business profile changes as a JSON PUT request', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success:true,
      data:{businessName:'Jomma Transfers',businessAddress:'Main Street',businessPhone:'+220 1234567'}
    }),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    await put('/business-settings',{businessName:'Jomma Transfers',businessAddress:'Main Street',businessPhone:'+220 1234567'});
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      businessName:'Jomma Transfers',
      businessAddress:'Main Street',
      businessPhone:'+220 1234567'
    });
  });

  it('coalesces concurrent identical GET requests', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,data:[]}),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    const [first,second]=await Promise.all([get('/notifications'),get('/notifications')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
  });

  it('bypasses an in-flight GET when a fresh response is requested', async () => {
    let resolveStaleRequest;
    const fetchMock=vi.fn()
      .mockImplementationOnce(()=>new Promise(resolve=>{resolveStaleRequest=resolve;}))
      .mockResolvedValueOnce(new Response(JSON.stringify({success:true,data:[{_id:'fresh'}]}),{status:200,headers:{'content-type':'application/json'}}))
      .mockResolvedValueOnce(new Response(JSON.stringify({success:true,data:[{_id:'latest'}]}),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);

    const staleRequest=get('/transfers/fresh-check');
    const freshRequest=get('/transfers/fresh-check',{fresh:true});
    const laterRequest=get('/transfers/fresh-check');

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][1].cache).toBe('no-store');
    resolveStaleRequest(new Response(JSON.stringify({success:true,data:[{_id:'stale'}]}),{status:200,headers:{'content-type':'application/json'}}));
    await expect(freshRequest).resolves.toMatchObject({data:[{_id:'fresh'}]});
    await expect(laterRequest).resolves.toMatchObject({data:[{_id:'latest'}]});
    await expect(staleRequest).resolves.toMatchObject({data:[{_id:'stale'}]});
  });

  it('requests fresh GET responses without browser cache', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,data:[]}),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    await api('/transfers');
    expect(fetchMock.mock.calls[0][1].cache).toBe('no-store');
  });

  it('retries a read once when the database is temporarily unavailable', async () => {
    vi.useFakeTimers();
    const unavailable=new Response(JSON.stringify({
      success:false,
      error:{code:'DATABASE_UNAVAILABLE',message:'The database is temporarily unavailable. Please retry in a moment.'}
    }),{status:503,headers:{'content-type':'application/json'}});
    const success=new Response(JSON.stringify({success:true,data:[{_id:'transfer-1'}]}),{
      status:200,
      headers:{'content-type':'application/json'}
    });
    const fetchMock=vi.fn().mockResolvedValueOnce(unavailable).mockResolvedValueOnce(success);
    vi.stubGlobal('fetch',fetchMock);

    const responsePromise=get('/transfers');
    await vi.advanceTimersByTimeAsync(750);
    await expect(responsePromise).resolves.toMatchObject({success:true,data:[{_id:'transfer-1'}]});
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries an idempotent mutation once when the API proxy is temporarily unavailable', async () => {
    vi.useFakeTimers();
    const unavailable=new Response(JSON.stringify({
      success:false,
      error:{code:'API_PROXY_UNAVAILABLE',message:'Backend API is unavailable.'}
    }),{status:502,headers:{'content-type':'application/json'}});
    const success=new Response(JSON.stringify({success:true,data:{status:'PAID'}}),{
      status:200,
      headers:{'content-type':'application/json'}
    });
    const fetchMock=vi.fn().mockResolvedValueOnce(unavailable).mockResolvedValueOnce(success);
    vi.stubGlobal('fetch',fetchMock);

    const responsePromise=post('/payments/transfers/transfer-1/payout',{
      recipientConfirmed:true,
      recipientName:'Ali Jadama',
      recipientPhone:'758595944'
    },'payout-retry-key');
    await vi.advanceTimersByTimeAsync(750);
    await expect(responsePromise).resolves.toMatchObject({success:true,data:{status:'PAID'}});
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.get('Idempotency-Key')).toBe('payout-retry-key');
  });

  it('accepts CSV downloads and preserves the server-provided filename', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('Reference\r\nTRF-1\r\n',{
      status:200,
      headers:{
        'content-type':'text/csv; charset=utf-8',
        'content-disposition':'attachment; filename=JT-Transfer-transactions.csv'
      }
    })));

    const response=await api('/transfers/export');
    expect(response.filename).toBe('JT-Transfer-transactions.csv');
    expect(await response.blob.text()).toContain('TRF-1');
  });

  it('accepts filtered PDF report downloads and preserves the server-provided filename', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('%PDF-1.4',{
      status:200,
      headers:{
        'content-type':'application/pdf',
        'content-disposition':'attachment; filename=JT-Transfer-transactions.pdf'
      }
    })));

    const response=await api('/transfers/export/pdf?status=PAID');
    expect(response.filename).toBe('JT-Transfer-transactions.pdf');
    expect(await response.blob.text()).toBe('%PDF-1.4');
  });

  it('accepts direct PDF receipt downloads and preserves the server-provided filename', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('%PDF-1.4',{
      status:200,
      headers:{
        'content-type':'application/pdf',
        'content-disposition':'attachment; filename=JT-Transfer-TRF-1.pdf'
      }
    })));

    const response=await api('/transfers/507f1f77bcf86cd799439011/receipt');
    expect(response.filename).toBe('JT-Transfer-TRF-1.pdf');
    expect(await response.blob.text()).toBe('%PDF-1.4');
  });

  it('accepts payout record CSV downloads and preserves the server-provided filename', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('Reference\r\nTRF-1\r\n',{
      status:200,
      headers:{
        'content-type':'text/csv; charset=utf-8',
        'content-disposition':'attachment; filename=JT-Transfer-payouts.csv'
      }
    })));

    const response=await api('/transfers/export?scope=payouts');
    expect(response.filename).toBe('JT-Transfer-payouts.csv');
    expect(await response.blob.text()).toContain('TRF-1');
  });

  it('sends the selected language with API requests', async () => {
    const stored = new Map([['jm_language', 'es']]);
    const originalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', { configurable:true, value:{ getItem:key=>stored.get(key)??null } });
    try {
      const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,data:[]}),{status:200,headers:{'content-type':'application/json'}}));
      vi.stubGlobal('fetch',fetchMock);
      await api('/health');
      expect(fetchMock.mock.calls[0][1].headers.get('Accept-Language')).toBe('es');
    } finally {
      if (originalStorage) Object.defineProperty(window, 'localStorage', originalStorage);
      else delete window.localStorage;
    }
  });

  it('returns a useful API-unreachable error instead of a raw fetch failure', async () => {
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/health')).rejects.toMatchObject({
      code:'API_UNREACHABLE',
      message:'Cannot reach the JT Transfer API. Check that the backend is running and reachable.'
    });
  });

  it('only treats HTTPS or loopback API origins as secure', () => {
    expect(isSecureApiTransport('/api/v1', { protocol:'http:', hostname:'localhost', origin:'http://localhost:5173' })).toBe(true);
    expect(isSecureApiTransport('/api/v1', { protocol:'http:', hostname:'127.0.0.1', origin:'http://127.0.0.1:5173' })).toBe(true);
    expect(isSecureApiTransport('/api/v1', { protocol:'http:', hostname:'172.16.5.177', origin:'http://172.16.5.177:5173' })).toBe(false);
    expect(isSecureApiTransport('/api/v1', { protocol:'https:', hostname:'app.example.com', origin:'https://app.example.com' })).toBe(true);
    expect(isSecureApiTransport('http://api.example.com/api/v1', { protocol:'https:', hostname:'app.example.com', origin:'https://app.example.com' })).toBe(false);
    expect(isSecureApiTransport('https://api.example.com/api/v1', { protocol:'http:', hostname:'172.16.5.177', origin:'http://172.16.5.177:5173' })).toBe(false);
  });

  it('preserves the server request ID when an API request fails', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success:false,
      error:{code:'INTERNAL_ERROR',message:'An unexpected server error occurred.',requestId:'request-123'}
    }),{status:500,headers:{'content-type':'application/json','x-request-id':'request-123'}}));
    vi.stubGlobal('fetch',fetchMock);
    await expect(api('/auth/login',{method:'POST',body:'{}'})).rejects.toMatchObject({
      status:500,
      requestId:'request-123'
    });
  });

  it('shows safe field names when the API rejects a validated request', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success:false,
      error:{code:'VALIDATION_ERROR',message:'The submitted data is invalid.',fields:['assignedAgent'],requestId:'request-456'}
    }),{status:400,headers:{'content-type':'application/json'}})));

    await expect(api('/transfers/transfer-1/assign',{method:'POST',body:'{}'})).rejects.toMatchObject({
      code:'VALIDATION_ERROR',
      message:'The submitted data is invalid. Fields: assignedAgent.',
      requestId:'request-456'
    });
  });

  it('explains non-JSON proxy failures instead of showing an unhelpful status', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('<html>proxy error</html>',{
      status:500,
      headers:{'content-type':'text/html'}
    })));
    await expect(api('/auth/login',{method:'POST',body:'{}'})).rejects.toMatchObject({
      code:'NON_JSON_SERVER_ERROR',
      message:'The API returned a non-JSON server error (HTTP 500). Check that the backend is running and the API proxy target is correct.'
    });
  });

  it('rejects a successful HTML response instead of treating it as a successful API call', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('<!doctype html><div id="root"></div>',{
      status:200,
      headers:{'content-type':'text/html'}
    })));
    await expect(api('/auth/login',{method:'POST',body:'{}'})).rejects.toMatchObject({
      code:'UNEXPECTED_RESPONSE_TYPE',
      status:200
    });
  });

  it('rejects malformed or non-envelope JSON API responses', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{invalid json',{
      status:200,
      headers:{'content-type':'application/json'}
    })));
    await expect(api('/auth/login',{method:'POST',body:'{}'})).rejects.toMatchObject({
      code:'INVALID_API_RESPONSE',
      status:200
    });
  });

  it('rejects JSON without the standard API envelope', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{"data":[]}',{
      status:200,
      headers:{'content-type':'application/json'}
    })));
    await expect(api('/auth/login',{method:'POST',body:'{}'})).rejects.toMatchObject({
      code:'INVALID_API_RESPONSE',
      status:200
    });
  });

  it('times out stalled API requests with an explicit status-check warning', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch',vi.fn((_url,{signal})=>new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>{const error=new Error('aborted');error.name='AbortError';reject(error);});
    })));
    const request=api('/health');
    const rejection=expect(request).rejects.toMatchObject({
      code:'API_TIMEOUT',
      message:'The API request timed out. Refresh to confirm the latest data or transaction status before trying again.'
    });
    await vi.advanceTimersByTimeAsync(20000);
    await rejection;
  });

  it('creates a non-empty idempotency key in local browser contexts', () => {
    expect(createIdempotencyKey()).toMatch(/^[a-zA-Z0-9-]+$/);
  });

  it('reuses an idempotency key only for an identical payload', () => {
    const keyForPayload = createPayloadIdempotencyKeyResolver();
    const original = { amount: 10, currency: 'EUR' };
    const key = keyForPayload(original);

    expect(keyForPayload({ amount: 10, currency: 'EUR' })).toBe(key);
    expect(keyForPayload({ amount: 11, currency: 'EUR' })).not.toBe(key);
    expect(keyForPayload(original)).toBe(key);
  });
});
