import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFirebaseProjectId } from './_firebaseAuth.ts';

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

export default async function handler(_req: IncomingMessage, res: ApiResponse) {
  sendJson(res, 200, {
    ok: true,
    app: 'ChatMe',
    auth: 'firebase',
    realtime: 'firestore',
    firebaseProjectId: getFirebaseProjectId() || null,
    timestamp: new Date().toISOString(),
  });
}
