import { clearCookie } from '../lib/auth.js';
import { json, sameOriginPost } from '../lib/http.js';

export async function POST(request) {
  if (!sameOriginPost(request)) return json({ error: 'Permintaan ditolak' }, 403);
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
}
