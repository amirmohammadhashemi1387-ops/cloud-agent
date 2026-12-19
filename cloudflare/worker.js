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

      const path = incomingUrl.pathname;
      const method = ["/api/health", "/api/logs"].includes(path) ? "GET" : "POST";
      if (request.method !== method) return jsonError("روش درخواست مجاز نیست.", 405);
      const origin = request.headers.get("origin");
      if (origin && origin !== incomingUrl.origin) return jsonError("مبدأ مجاز نیست.", 403);
      const size = request.headers.get("content-length");
      if (method === "POST" && !size) return jsonError("اندازه درخواست لازم است.", 411);
      if (size && (!/^\d+$/.test(size) || Number(size) > 22 * 1024 ** 2)) return jsonError("درخواست بزرگ است.", 413);
      if (method === "POST" && env.AGENT_LIMITER) {
        const { success } = await env.AGENT_LIMITER.limit({key: request.headers.get("cf-connecting-ip") || "unknown"});
        if (!success) return jsonError("کمی بعد دوباره تلاش کنید.", 429);
      }
      const base = new URL(env.AGENT_API_URL);
      if (base.protocol !== "https:" || base.username || base.password) return jsonError("تنظیم مقصد نامعتبر است.", 503);
      const upstreamUrl = new URL(path, base.origin);
      const headers = new Headers();
      const contentType = request.headers.get("content-type");
      if (contentType) headers.set("content-type", contentType);
      headers.set("authorization", `Bearer ${env.AGENT_SHARED_SECRET}`);

      const init = {
        method: request.method,
        headers,
        redirect: "manual",
        signal: request.signal,
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      try {
        const upstreamResponse = await fetch(upstreamUrl, init);
        if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) return jsonError("تغییر مسیر مجاز نیست.", 502);
        return addSecurityHeaders(upstreamResponse);
      } catch {
        return jsonError("ارتباط با سرویس Agent برقرار نشد.", 502);
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return addSecurityHeaders(assetResponse);
  },
};
