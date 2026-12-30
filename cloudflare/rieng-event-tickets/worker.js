const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
  });
}

function authorized(request, secret) {
  const supplied = request.headers.get("x-radio-backend-token") || "";
  let mismatch = supplied.length ^ secret.length;
  const maxLength = Math.max(supplied.length, secret.length);
  for (let i = 0; i < maxLength; i++) mismatch |= (supplied.charCodeAt(i) || 0) ^ (secret.charCodeAt(i) || 0);
  return mismatch === 0 && Boolean(secret);
}


const MEDIA_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Max-Age": "86400"
};
function mediaJson(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...MEDIA_CORS }
  });
}
function base64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), char => char.charCodeAt(0));
}
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function validMediaToken(request, secret, kind) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return false;
  if (await hmac(secret, payload) !== supplied) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    return data.kind === kind && Number.isSafeInteger(data.exp) && data.exp > Date.now() && data.exp < Date.now() + 7 * 60 * 1000;
  } catch { return false; }
}
async function handleBoomGang(request, env, url) {
  if (url.pathname === "/boomgang/current" && request.method === "GET") {
    const object = await env.RADIO_ASSETS.get("boomgang/current.json");
    if (!object) return mediaJson({ published: false });
    return new Response(object.body, {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=30, stale-while-revalidate=120", ...MEDIA_CORS }
    });
  }
  if (url.pathname === "/boomgang/upload" && request.method === "POST") {
    const kind = url.searchParams.get("kind");
    if (!["cover", "audio"].includes(kind) || !await validMediaToken(request, env.RADIO_BACKEND_TOKEN, kind))
      return mediaJson({ error: "Unauthorized upload." }, 401);
    const type = request.headers.get("content-type") || "";
    const max = kind === "cover" ? 10 * 1024 * 1024 : 100 * 1024 * 1024;
    const allowed = kind === "cover" ? ["image/jpeg", "image/png", "image/webp"] : ["audio/mpeg"];
    if (!allowed.includes(type)) return mediaJson({ error: "Unsupported file type." }, 415);
    const extension = kind === "cover" ? ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type]) : "mp3";
    const key = "boomgang/" + (kind === "cover" ? "cover." + extension : "song.mp3");
    if (!request.body) return mediaJson({ error: "No file was received." }, 400);
    let uploadedBytes = 0;
    const limitedBody = request.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        uploadedBytes += chunk.byteLength;
        if (uploadedBytes > max) {
          controller.error(new Error("Upload exceeds the configured size limit."));
          return;
        }
        controller.enqueue(chunk);
      }
    }));
    try {
      await env.RADIO_ASSETS.put(key, limitedBody, {
        httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" }
      });
    } catch {
      await env.RADIO_ASSETS.delete(key);
      return mediaJson({ error: "Upload failed or exceeded the size limit. Please retry with a smaller file." }, 413);
    }
    if (!uploadedBytes) return mediaJson({ error: "The uploaded file was empty." }, 400);
    return mediaJson({ ok: true, key, size: uploadedBytes }, 201);
  }
  if (url.pathname === "/boomgang/publish" && request.method === "POST") {
    if (!await validMediaToken(request, env.RADIO_BACKEND_TOKEN, "publish")) return mediaJson({ error: "Unauthorized." }, 401);
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const coverKey = typeof body?.coverKey === "string" && /^boomgang\/cover\.(jpg|png|webp)$/.test(body.coverKey) ? body.coverKey : "";
    if (!title || title.length > 120 || !coverKey) return mediaJson({ error: "Enter a song title and upload a cover photo." }, 400);
    const audioKey = "boomgang/song.mp3";
    if (!await env.RADIO_ASSETS.head(coverKey) || !await env.RADIO_ASSETS.head(audioKey))
      return mediaJson({ error: "The cover photo and MP3 could not both be verified." }, 400);
    const release = {
      published: true, title, crew: "BoomGang Crew", coverKey, audioKey,
      coverUrl: env.PUBLIC_R2_URL + "/" + coverKey,
      audioUrl: env.PUBLIC_R2_URL + "/" + audioKey,
      updatedAt: new Date().toISOString()
    };
    await env.RADIO_ASSETS.put("boomgang/current.json", JSON.stringify(release), {
      httpMetadata: { contentType: "application/json", cacheControl: "public, max-age=30" }
    });
    return mediaJson({ ok: true, release });
  }
  return null;
}

function validSvg(svg) {
  const lower = svg.toLowerCase();
  return lower.includes("<svg") && !lower.includes("<script") && !lower.includes("<foreignobject") &&
    !lower.includes("<iframe") && !lower.includes("<object") && !lower.includes("<embed");
}

async function proxySupabase(request, env, url) {
  const base = new URL(env.SUPABASE_URL);
  const target = new URL(url.pathname.replace(/^\/supabase/, "") + url.search, base);
  if (target.origin !== base.origin) return json({ error: "Invalid upstream URL" }, 400);
  const headers = new Headers(request.headers);
  headers.delete("x-radio-backend-token");
  headers.set("apikey", env.SUPABASE_SERVICE_ROLE_KEY);
  headers.set("authorization", "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY);
  headers.delete("host");
  const method = request.method.toUpperCase();
  const init = { method, headers, redirect: "manual" };
  if (method !== "GET" && method !== "HEAD") init.body = request.body;
  return fetch(new Request(target, init));
}

async function initializePaystack(request, env) {
  const input = await request.json().catch(() => null);
  if (!input) return json({ error: "Invalid payment request" }, 400);
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const amount = Number(input.amount);
  const reference = typeof input.reference === "string" ? input.reference : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Number.isSafeInteger(amount) || amount < 100 ||
      input.currency !== "KES" || (reference && !/^RIENG-[a-f0-9-]{20,100}$/i.test(reference))) {
    return json({ error: "Invalid payment details" }, 400);
  }
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { authorization: "Bearer " + env.PAYSTACK_SECRET_KEY, "content-type": "application/json" },
    body: JSON.stringify(input)
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.status) return json(payload || { error: "Paystack initialization failed" }, response.status || 502);
  return json(payload);
}

async function verifyPaystack(reference, env) {
  if (!/^RIENG-[a-f0-9-]{20,100}$/i.test(reference)) return json({ error: "Invalid payment reference" }, 400);
  const response = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
    headers: { authorization: "Bearer " + env.PAYSTACK_SECRET_KEY }
  });
  const payload = await response.json().catch(() => null);
  return json(payload || { error: "Paystack verification failed" }, response.status || 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const file = url.pathname.split("/")[2] || "";
    const id = file.endsWith(".svg") ? file.slice(0, -4).toLowerCase() : "";

    if (request.method === "OPTIONS" && url.pathname.startsWith("/boomgang/")) return new Response(null, { headers: MEDIA_CORS });
    if (url.pathname.startsWith("/boomgang/")) {
      const mediaResponse = await handleBoomGang(request, env, url);
      if (mediaResponse) return mediaResponse;
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "RIENG backend",
        configured: {
          radioBackendToken: Boolean(env.RADIO_BACKEND_TOKEN),
          supabaseUrl: Boolean(env.SUPABASE_URL),
          supabaseServiceRole: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
          paystackSecret: Boolean(env.PAYSTACK_SECRET_KEY),
          qrStorage: Boolean(env.TICKET_QR)
        }
      });
    }

    if (url.pathname.startsWith("/image/") && request.method === "GET" && UUID.test(id)) {
      const object = await env.TICKET_QR.get("tickets/" + id + ".svg");
      if (!object) return json({ error: "Not found" }, 404);
      return new Response(object.body, { headers: {
        "content-type": "image/svg+xml; charset=utf-8", "cache-control": "private, no-store, max-age=0",
        "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "content-disposition": "inline"
      }});
    }

    if (!authorized(request, env.RADIO_BACKEND_TOKEN)) return json({ error: "Unauthorized" }, 401);

    if (url.pathname.startsWith("/upload/") && request.method === "POST") {
      if (!UUID.test(id)) return json({ error: "Invalid ticket identifier" }, 400);
      if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("image/svg+xml")) return json({ error: "SVG required" }, 415);
      const size = Number(request.headers.get("content-length") || "0");
      if (size > 120000) return json({ error: "QR image too large" }, 413);
      const data = await request.arrayBuffer();
      if (!data.byteLength || data.byteLength > 120000) return json({ error: "Invalid SVG size" }, 413);
      if (!validSvg(new TextDecoder().decode(data))) return json({ error: "Invalid SVG" }, 400);
      await env.TICKET_QR.put("tickets/" + id + ".svg", data, {
        httpMetadata: { contentType: "image/svg+xml; charset=utf-8", cacheControl: "private, no-store, max-age=0" },
        customMetadata: { ticketId: id, createdAt: new Date().toISOString() }
      });
      return json({ ok: true }, 201);
    }

    if (url.pathname === "/paystack/initialize" && request.method === "POST") return initializePaystack(request, env);
    const verify = url.pathname.match(/^\/paystack\/verify\/([^/]+)$/);
    if (verify && request.method === "GET") return verifyPaystack(decodeURIComponent(verify[1]), env);
    if (url.pathname.startsWith("/supabase/rest/v1/") || url.pathname === "/supabase/rest/v1") return proxySupabase(request, env, url);

    return json({ error: "Not found" }, 404);
  }
};
