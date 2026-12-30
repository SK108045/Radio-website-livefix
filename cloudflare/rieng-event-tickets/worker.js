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
  "Access-Control-Allow-Methods": "GET,HEAD,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization,Range",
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
async function validPlaybackToken(request, secret) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return null;
  if (await hmac(secret, payload) !== supplied) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    const validKey = typeof data.key === "string" && /^boomgang\/audio\/[0-9a-f-]{36}\.mp3$/.test(data.key);
    const validExpiry = Number.isSafeInteger(data.exp) && data.exp > Date.now() && data.exp < Date.now() + 3 * 60 * 1000;
    return data.kind === "playback" && validKey && validExpiry ? { key: data.key } : null;
  } catch {
    return null;
  }
}

async function handleBoomGang(request, env, url) {
  if (url.pathname === "/boomgang/current" && request.method === "GET") {
    const object = await env.RADIO_ASSETS.get("boomgang/current.json");
    if (!object) return mediaJson({ published: false });
    let release;
    try {
      release = JSON.parse(await object.text());
    } catch {
      return mediaJson({ error: "Release manifest is unavailable." }, 503);
    }
    if (release?.published !== true) return mediaJson({ published: false });
    return mediaJson({
      published: true,
      title: String(release.title || ""),
      crew: "BoomGang Crew",
      testMode: release.testMode === true,
      updatedAt: release.updatedAt || null
    });
  }

  if (url.pathname === "/boomgang/admin/current" && request.method === "GET") {
    if (!authorized(request, env.RADIO_BACKEND_TOKEN)) return mediaJson({ error: "Unauthorized." }, 401);
    const object = await env.RADIO_ASSETS.get("boomgang/current.json");
    if (!object) return mediaJson({ published: false });
    return new Response(object.body, {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store, max-age=0", ...MEDIA_CORS }
    });
  }

  if (url.pathname === "/boomgang/upload" && request.method === "POST") {
    const kind = url.searchParams.get("kind");
    if (!["audio", "test-audio"].includes(kind) || !await validMediaToken(request, env.RADIO_BACKEND_TOKEN, kind)) {
      return mediaJson({ error: "Unauthorized MP3 upload." }, 401);
    }
    const type = request.headers.get("content-type") || "";
    const max = 100 * 1024 * 1024;
    if (type !== "audio/mpeg") return mediaJson({ error: "Only MP3 audio files are accepted." }, 415);
    if (!request.body) return mediaJson({ error: "No MP3 file was received." }, 400);

    // R2 needs a known stream length. FixedLengthStream preserves Content-Length
    // while streaming and rejects a body whose actual size differs from it.
    const contentLength = Number(request.headers.get("content-length") || "0");
    if (!Number.isSafeInteger(contentLength) || contentLength <= 0) {
      return mediaJson({ error: "The upload did not include a valid file size. Please retry the MP3 upload." }, 411);
    }
    if (contentLength > max) {
      return mediaJson({ error: "MP3 files must be no larger than 100 MB." }, 413);
    }

    const uploadId = crypto.randomUUID();
    const key = kind === "test-audio"
      ? "boomgang/test/audio/" + uploadId + ".mp3"
      : "boomgang/audio/" + uploadId + ".mp3";
    const fixedLength = new FixedLengthStream(contentLength);
    const putPromise = env.RADIO_ASSETS.put(key, fixedLength.readable, {
      httpMetadata: { contentType: "audio/mpeg", cacheControl: "private, no-store, max-age=0" }
    });

    try {
      await Promise.all([
        request.body.pipeTo(fixedLength.writable),
        putPromise
      ]);
    } catch {
      await env.RADIO_ASSETS.delete(key);
      return mediaJson({ error: "MP3 upload failed or the actual file size did not match its declared size. Please retry." }, 413);
    }
    return mediaJson({ ok: true, key, testId: uploadId, size: contentLength }, 201);
  }

  if (url.pathname === "/boomgang/publish" && request.method === "POST") {
    if (!await validMediaToken(request, env.RADIO_BACKEND_TOKEN, "publish")) {
      return mediaJson({ error: "Unauthorized." }, 401);
    }
    if (await env.RADIO_ASSETS.head("boomgang/test/active.json")) {
      return mediaJson({ error: "A test release is currently live. Delete the test release before publishing the official song." }, 409);
    }
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const audioKey = typeof body?.audioKey === "string" && /^boomgang\/audio\/[0-9a-f-]{36}\.mp3$/.test(body.audioKey)
      ? body.audioKey
      : "";
    if (!title || title.length > 120 || !audioKey) {
      return mediaJson({ error: "Enter a song title and upload an MP3." }, 400);
    }
    const audioObject = await env.RADIO_ASSETS.head(audioKey);
    if (!audioObject || audioObject.httpMetadata?.contentType !== "audio/mpeg") {
      return mediaJson({ error: "The uploaded MP3 could not be verified." }, 400);
    }
    const release = {
      published: true,
      title,
      crew: "BoomGang Crew",
      audioKey,
      updatedAt: new Date().toISOString()
    };
    await env.RADIO_ASSETS.put("boomgang/current.json", JSON.stringify(release), {
      httpMetadata: { contentType: "application/json", cacheControl: "private, no-store, max-age=0" }
    });
    return mediaJson({ ok: true, release: { published: true, title, crew: "BoomGang Crew", updatedAt: release.updatedAt } });
  }

  if (url.pathname === "/boomgang/test/status" && request.method === "GET") {
    if (!authorized(request, env.RADIO_BACKEND_TOKEN)) return mediaJson({ error: "Unauthorized." }, 401);
    const activeObject = await env.RADIO_ASSETS.get("boomgang/test/active.json");
    if (!activeObject) return mediaJson({ active: false });
    try {
      const active = JSON.parse(await activeObject.text());
      return mediaJson({
        active: true,
        testId: active.testId,
        title: active.title,
        audioKey: active.audioKey,
        createdAt: active.createdAt
      });
    } catch {
      return mediaJson({ error: "Test release state is unavailable. Contact RIENG support before deleting files." }, 503);
    }
  }

  if (url.pathname === "/boomgang/test/publish" && request.method === "POST") {
    if (!authorized(request, env.RADIO_BACKEND_TOKEN)) return mediaJson({ error: "Unauthorized." }, 401);
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const audioKey = typeof body?.audioKey === "string" ? body.audioKey : "";
    const testId = typeof body?.testId === "string" ? body.testId : "";
    const match = /^boomgang\\/test\\/audio\\/([0-9a-f-]{36})\\.mp3$/.exec(audioKey);
    if (!title || title.length > 120 || !match || match[1] !== testId) {
      return mediaJson({ error: "Enter a valid test title and uploaded MP3." }, 400);
    }
    if (await env.RADIO_ASSETS.head("boomgang/test/active.json")) {
      return mediaJson({ error: "Another test release is already active. Delete it before starting another test." }, 409);
    }
    const audioObject = await env.RADIO_ASSETS.head(audioKey);
    if (!audioObject || audioObject.httpMetadata?.contentType !== "audio/mpeg") {
      return mediaJson({ error: "The test MP3 could not be verified in Cloudflare R2." }, 400);
    }

    const currentObject = await env.RADIO_ASSETS.get("boomgang/current.json");
    const backupKey = "boomgang/test/backups/" + testId + ".json";
    let previousExists = false;
    if (currentObject) {
      const previousJson = await currentObject.text();
      try {
        JSON.parse(previousJson);
      } catch {
        return mediaJson({ error: "The current release manifest is unreadable. The test was not published." }, 503);
      }
      await env.RADIO_ASSETS.put(backupKey, previousJson, {
        httpMetadata: { contentType: "application/json", cacheControl: "private, no-store, max-age=0" }
      });
      previousExists = true;
    }

    const createdAt = new Date().toISOString();
    const marker = { testId, title, audioKey, backupKey, previousExists, createdAt };
    const release = {
      published: true,
      title,
      crew: "BoomGang Crew",
      audioKey,
      testMode: true,
      testId,
      updatedAt: createdAt
    };

    // Set the lock first. If publishing the test manifest fails, cleanup can
    // safely remove the marker without overwriting an unchanged live release.
    await env.RADIO_ASSETS.put("boomgang/test/active.json", JSON.stringify(marker), {
      httpMetadata: { contentType: "application/json", cacheControl: "private, no-store, max-age=0" }
    });
    try {
      await env.RADIO_ASSETS.put("boomgang/current.json", JSON.stringify(release), {
        httpMetadata: { contentType: "application/json", cacheControl: "private, no-store, max-age=0" }
      });
    } catch (error) {
      await env.RADIO_ASSETS.delete("boomgang/test/active.json");
      if (previousExists) await env.RADIO_ASSETS.delete(backupKey);
      throw error;
    }
    return mediaJson({
      ok: true,
      testId,
      release: { published: true, title, crew: "BoomGang Crew", testMode: true, updatedAt: createdAt }
    }, 201);
  }

  if (url.pathname === "/boomgang/test/cleanup" && request.method === "POST") {
    if (!authorized(request, env.RADIO_BACKEND_TOKEN)) return mediaJson({ error: "Unauthorized." }, 401);
    const body = await request.json().catch(() => null);
    const audioKey = typeof body?.audioKey === "string" ? body.audioKey : "";
    const testId = typeof body?.testId === "string" ? body.testId : "";
    const match = /^boomgang\\/test\\/audio\\/([0-9a-f-]{36})\\.mp3$/.exec(audioKey);
    if (!match || match[1] !== testId) return mediaJson({ error: "Invalid test upload key." }, 400);

    let restoredPrevious = false;
    const activeObject = await env.RADIO_ASSETS.get("boomgang/test/active.json");
    if (activeObject) {
      let active;
      try {
        active = JSON.parse(await activeObject.text());
      } catch {
        return mediaJson({ error: "Test state is unreadable. No files were deleted." }, 503);
      }
      if (active.testId !== testId || active.audioKey !== audioKey) {
        return mediaJson({ error: "The active test belongs to a different upload. No files were deleted." }, 409);
      }

      const currentObject = await env.RADIO_ASSETS.get("boomgang/current.json");
      if (currentObject) {
        let current;
        try {
          current = JSON.parse(await currentObject.text());
        } catch {
          return mediaJson({ error: "The current release manifest is unreadable. No files were deleted." }, 503);
        }
        // Restore only while this exact test is still the public release.
        // Never replace a newer official release that was published elsewhere.
        if (current.testMode === true && current.testId === testId) {
          if (active.previousExists) {
            const backup = await env.RADIO_ASSETS.get(active.backupKey);
            if (!backup) return mediaJson({ error: "The previous release backup is missing. No files were deleted." }, 503);
            await env.RADIO_ASSETS.put("boomgang/current.json", await backup.text(), {
              httpMetadata: { contentType: "application/json", cacheControl: "private, no-store, max-age=0" }
            });
          } else {
            await env.RADIO_ASSETS.delete("boomgang/current.json");
          }
          restoredPrevious = true;
        }
      }

      await env.RADIO_ASSETS.delete("boomgang/test/active.json");
      if (active.backupKey) await env.RADIO_ASSETS.delete(active.backupKey);
    }

    await env.RADIO_ASSETS.delete(audioKey);
    return mediaJson({ ok: true, deleted: true, restoredPrevious, testId });
  }

  if (url.pathname === "/boomgang/playback" && (request.method === "GET" || request.method === "HEAD")) {
    const access = await validPlaybackToken(request, env.RADIO_BACKEND_TOKEN);
    if (!access) return mediaJson({ error: "Playback token is invalid or expired." }, 401);

    const headers = new Headers({
      "content-type": "audio/mpeg",
      "cache-control": "private, no-store, max-age=0",
      "x-content-type-options": "nosniff",
      "content-disposition": 'inline; filename="boomgang-release.mp3"',
      "accept-ranges": "bytes",
      ...MEDIA_CORS
    });

    if (request.method === "HEAD") {
      const object = await env.RADIO_ASSETS.head(access.key);
      if (!object) return mediaJson({ error: "The release MP3 was not found." }, 404);
      headers.set("content-length", String(object.size));
      if (object.httpEtag) headers.set("etag", object.httpEtag);
      return new Response(null, { headers });
    }

    try {
      const hasRange = Boolean(request.headers.get("range"));
      const object = await env.RADIO_ASSETS.get(access.key, hasRange ? { range: request.headers } : undefined);
      if (!object) return mediaJson({ error: "The release MP3 was not found." }, 404);
      let status = 200;
      if (hasRange && object.range && Number.isFinite(object.range.offset) && Number.isFinite(object.range.length)) {
        const start = object.range.offset;
        const length = object.range.length;
        status = 206;
        headers.set("content-range", "bytes " + start + "-" + (start + length - 1) + "/" + object.size);
        headers.set("content-length", String(length));
      } else {
        headers.set("content-length", String(object.size));
      }
      if (object.httpEtag) headers.set("etag", object.httpEtag);
      return new Response(object.body, { status, headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("(10039)")) {
        const object = await env.RADIO_ASSETS.head(access.key);
        const rangeHeaders = new Headers({ ...MEDIA_CORS, "cache-control": "private, no-store", "content-range": "bytes */" + (object?.size || 0) });
        return new Response(null, { status: 416, headers: rangeHeaders });
      }
      console.error("BoomGang playback failed:", message);
      return mediaJson({ error: "The release MP3 could not be streamed." }, 503);
    }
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
