const ALLOWED_API_PATHS = new Set([
  "/api/health",
  "/api/logs",
  "/api/models",
  "/api/chat",
  "/api/browser/task",
  "/api/files/edit",
]);

function jsonError(message, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function addSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("x-frame-options", "DENY");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("cache-control", "no-store");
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

      if (!env.AGENT_API_URL || !env.AGENT_SHARED_SECRET) {
        return jsonError("تنظیمات اتصال به سرویس Agent کامل نشده است.", 503);
      }

      const upstreamBase = env.AGENT_API_URL.replace(/\/$/, "");
      const upstreamUrl = `${upstreamBase}${incomingUrl.pathname}${incomingUrl.search}`;
      const headers = new Headers(request.headers);
      headers.set("authorization", `Bearer ${env.AGENT_SHARED_SECRET}`);
      headers.delete("cookie");
      headers.delete("host");
      headers.delete("cf-connecting-ip");

      const init = {
        method: request.method,
        headers,
        redirect: "manual",
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      try {
        const upstreamResponse = await fetch(upstreamUrl, init);
        return addSecurityHeaders(upstreamResponse);
      } catch {
        return jsonError("ارتباط با سرویس Agent برقرار نشد.", 502);
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return addSecurityHeaders(assetResponse);
  },
};
