import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth.ts';

interface ApiRequest extends IncomingMessage {
  method?: string;
}

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
}

function sendJson(res: ApiResponse, statusCode: number, data: unknown) {
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, statusCode);
    jsonFn.call(res, data);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      sendJson(res, 401, { error: 'Missing Authorization Bearer Firebase ID token' });
      return;
    }

    const claims = await verifyFirebaseIdToken(token);
    sendJson(res, 200, {
      ok: true,
      user: {
        uid: claims.uid,
        email: claims.email,
        emailVerified: claims.emailVerified,
        displayName: claims.name || claims.email.split('@')[0],
        photoUrl: claims.picture || '',
      },
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    sendJson(res, 401, {
      error: err instanceof Error ? err.message : 'Firebase token verification failed',
    });
  }
}
