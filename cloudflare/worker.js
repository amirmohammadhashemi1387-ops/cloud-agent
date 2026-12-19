const ALLOWED_API_PATHS = new Set([
  "/api/health",
  "/api/logs",
  "/api/models",
  "/api/chat",
  "/api/browser/task",
  "/api/files/edit",
]);

const accessJwksCache = new Map();

function jsonError(message, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJwtJson(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getAccessJwk(teamDomain, kid) {
  const now = Date.now();
  const cached = accessJwksCache.get(teamDomain);
  let keys = cached && now < cached.expiresAt ? cached.keys : [];
  let match = keys.find((key) => key.kid === kid && key.kty === "RSA" && key.use === "sig");

  // Refresh for expiry, or once per 30 seconds when an unknown kid indicates
  // that Cloudflare Access may have rotated its signing key.
  const shouldRefresh = !cached
    || now >= cached.expiresAt
    || (!match && now - (cached.unknownKidRefreshAt || 0) >= 30_000);
  if (!match && shouldRefresh) {
    const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`, {
      method: "GET",
      redirect: "error",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error("Cloudflare Access keys unavailable");
    const body = await response.json();
    if (!Array.isArray(body.keys)) throw new Error("Invalid Cloudflare Access key set");
    keys = body.keys;
    accessJwksCache.set(teamDomain, {
      expiresAt: now + 5 * 60 * 1000,
      unknownKidRefreshAt: now,
      keys,
    });
    match = keys.find((key) => key.kid === kid && key.kty === "RSA" && key.use === "sig");
  } else if (cached && !match && !keys.length && shouldRefresh) {
    return null;
  }
  return match || null;
}

async function verifyAccessJwt(request, env, expectedAudience) {
  const rawDomain = String(env.CF_ACCESS_TEAM_DOMAIN || "").trim().toLowerCase();
  const teamDomain = rawDomain.replace(/^https:\/\//, "").replace(/\/+$/, "");
  const audience = String(expectedAudience || "").trim();
  if (!/^[a-z0-9.-]+$/.test(teamDomain) || !audience) return false;

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const header = decodeJwtJson(parts[0]);
    const payload = decodeJwtJson(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return false;

    const jwk = await getAccessJwk(teamDomain, header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = decodeBase64Url(parts[2]);
    const validSignature = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed);
    if (!validSignature) return false;

    const now = Math.floor(Date.now() / 1000);
    const issuer = `https://${teamDomain}`;
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    return payload.iss === issuer
      && audiences.includes(audience)
      && Number.isFinite(payload.exp) && payload.exp > now
      && (payload.nbf === undefined || (Number.isFinite(payload.nbf) && payload.nbf <= now + 30))
      && (payload.iat === undefined || (Number.isFinite(payload.iat) && payload.iat <= now + 30));
  } catch {
    return false;
  }
}

function addSecurityHeaders(response, { isApi = false } = {}) {
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("x-frame-options", "DENY");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (isApi) {
    headers.set("cache-control", "no-store");
  } else if ((headers.get("content-type") || "").toLowerCase().includes("text/html")) {
    headers.set("cache-control", "public, max-age=0, must-revalidate");
    // The production frontend is a Vite single-file build, so its bundled
    // module and styles are inline. Keep the policy narrow to this app.
    headers.set(
      "content-security-policy",
      "default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none';"
    );
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const incomingUrl = new URL(request.url);

    if (incomingUrl.pathname.startsWith("/api/")) {
      if (!ALLOWED_API_PATHS.has(incomingUrl.pathname)) {
        return jsonError("مسیر API شناخته‌شده نیست.", 404);
      }

      const path = incomingUrl.pathname;

      // Chromium currently runs in the API container without a dedicated
      // sandbox boundary. Keep Browser closed until it is moved to an isolated service.
      if (path === "/api/browser/task") {
        return jsonError("قابلیت Browser تا آماده‌شدن سرویس مرورگر ایزوله غیرفعال است.", 503);
      }

      if (!env.AGENT_API_URL || !env.AGENT_SHARED_SECRET) {
        return jsonError("تنظیمات اتصال به سرویس Agent کامل نشده است.", 503);
      }

      const method = ["/api/health", "/api/logs"].includes(path) ? "GET" : "POST";
      if (request.method !== method) return jsonError("روش درخواست مجاز نیست.", 405);
      const origin = request.headers.get("origin");
      if (origin && origin !== incomingUrl.origin) return jsonError("مبدأ مجاز نیست.", 403);
      const size = request.headers.get("content-length");
      if (method === "POST" && !size) return jsonError("اندازه درخواست لازم است.", 411);
      if (size && (!/^\d+$/.test(size) || Number(size) > 22 * 1024 ** 2)) return jsonError("درخواست بزرگ است.", 413);

      const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
      if (path === "/api/logs") {
        if (!await verifyAccessJwt(request, env, env.CF_ACCESS_LOGS_AUD)) {
          return jsonError("دسترسی به گزارش‌های مدیریتی نیازمند احراز هویت Cloudflare Access است.", 403);
        }
        if (!env.LOGS_LIMITER) return jsonError("محدودکننده درخواست Logs تنظیم نشده است.", 503);
        const { success } = await env.LOGS_LIMITER.limit({ key: clientIp });
        if (!success) return jsonError("درخواست‌های Logs بیش از حد مجاز است.", 429);
      } else if (method === "POST") {
        if (!env.AGENT_LIMITER) return jsonError("محدودکننده درخواست API تنظیم نشده است.", 503);
        const { success } = await env.AGENT_LIMITER.limit({ key: clientIp });
        if (!success) return jsonError("کمی بعد دوباره تلاش کنید.", 429);
      }

      const base = new URL(env.AGENT_API_URL);
      if (base.protocol !== "https:" || base.username || base.password) return jsonError("تنظیم مقصد نامعتبر است.", 503);
      const upstreamUrl = new URL(path, base.origin);
      const headers = new Headers();
      const contentType = request.headers.get("content-type");
      if (contentType) headers.set("content-type", contentType);
      headers.set("authorization", `Bearer ${env.AGENT_SHARED_SECRET}`);

      const timeoutSignal = AbortSignal.timeout(95_000);
      const upstreamSignal = typeof AbortSignal.any === "function"
        ? AbortSignal.any([request.signal, timeoutSignal])
        : timeoutSignal;
      const init = {
        method: request.method,
        headers,
        redirect: "manual",
        signal: upstreamSignal,
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      try {
        const upstreamResponse = await fetch(upstreamUrl, init);
        if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) return jsonError("تغییر مسیر مجاز نیست.", 502);
        return addSecurityHeaders(upstreamResponse, { isApi: true });
      } catch {
        if (upstreamSignal.aborted && !request.signal.aborted) {
          return jsonError("مهلت انتظار پاسخ سرویس Agent تمام شد.", 504);
        }
        return jsonError("ارتباط با سرویس Agent برقرار نشد.", 502);
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return addSecurityHeaders(assetResponse);
  },
};
