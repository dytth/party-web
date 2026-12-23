const headers = { 'Cache-Control': 'no-store' };
const TURN_TTL_SECONDS = 4 * 60 * 60;

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/party\.circuscyber\.com$/i,
  /^https:\/\/(?:[a-z0-9-]+\.)?party-circus-cyber\.pages\.dev$/i,
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i,
];

function isAllowedOrigin(request) {
  if (!request?.headers) return true;
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return false;
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  return ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
}

export async function onRequestPost({ request, env }) {
  if (!isAllowedOrigin(request)) {
    return new Response(null, { status: 403, headers });
  }
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
    return new Response(null, { status: 503, headers });
  }

  try {
    const keyId = encodeURIComponent(env.TURN_KEY_ID);
    const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: TURN_TTL_SECONDS }),
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return new Response(null, { status: 502, headers });

    const { iceServers } = await response.json();
    if (!Array.isArray(iceServers)) return new Response(null, { status: 502, headers });
    return Response.json({ iceServers }, { headers });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
