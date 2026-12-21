export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...extra },
  });
}

// Tolak POST lintas situs: wajib JSON + header khusus (tidak bisa dikirim form HTML biasa).
export function sameOriginPost(request) {
  const ct = request.headers.get('content-type') || '';
  return ct.startsWith('application/json') && request.headers.get('x-bbk') === '1';
}

export async function readJson(request, maxBytes = 200_000) {
  const text = await request.text();
  if (text.length > maxBytes) throw Object.assign(new Error('Data terlalu besar'), { status: 413 });
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('Format data salah'), { status: 400 }); }
}
