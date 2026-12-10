// Receives bug reports from the website. The URL is public and anonymous, so
// everything is size-capped, type-checked and rate-limited, and nothing can be
// read back through it.
import { createHmac, randomUUID } from "node:crypto";

export const LIMITS = { images: 3, imageBytes: 3 * 1024 * 1024, bodyBytes: 10 * 1024 * 1024, perHour: 5, perDay: 200 };
const KINDS = ["bug", "idea", "other"];

// Trust the file's own first bytes, not the name or type the sender claims.
export function imageType(bytes) {
  const hex = bytes.subarray(0, 12).toString("hex");
  if (hex.startsWith("89504e470d0a1a0a")) return ["image/png", "png"];
  if (hex.startsWith("ffd8ff")) return ["image/jpeg", "jpg"];
  if (hex.startsWith("47494638")) return ["image/gif", "gif"];
  if (hex.startsWith("52494646") && hex.slice(16) === "57454250") return ["image/webp", "webp"];
  return null;
}

const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);

export function createHandler({ db, store, salt, origin }) {
  const cors = { "access-control-allow-origin": origin, vary: "origin" };
  const reply = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

  return async function handle(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "POST", "access-control-max-age": "86400" } });
    }
    if (request.method !== "POST") return reply(405, { error: "Send reports with the form on the website." });
    const declared = Number(request.headers.get("content-length"));
    if (!declared || declared > LIMITS.bodyBytes) return reply(413, { error: "The report is too large." });

    let form;
    try {
      form = await request.formData();
    } catch {
      return reply(400, { error: "The report could not be read." });
    }
    // A field people cannot see. Bots fill it in; pretend it worked.
    if (form.get("website")) return reply(201, { id: randomUUID() });

    const kind = clean(form.get("kind"), 10);
    const message = clean(form.get("message"), 4001);
    const email = clean(form.get("email"), 254);
    if (!KINDS.includes(kind)) return reply(400, { error: "Choose what kind of report this is." });
    if (message.length < 10 || message.length > 4000) return reply(400, { error: "Describe it in 10 to 4000 characters." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "That email address does not look right." });

    const files = form.getAll("images").filter((file) => typeof file === "object" && file.size > 0);
    if (files.length > LIMITS.images) return reply(400, { error: `Attach at most ${LIMITS.images} images.` });
    const images = [];
    for (const file of files) {
      if (file.size > LIMITS.imageBytes) return reply(413, { error: "Each image must be under 3 MB." });
      const bytes = Buffer.from(await file.arrayBuffer());
      const type = imageType(bytes);
      if (!type) return reply(400, { error: "Only PNG, JPEG, GIF or WebP images can be attached." });
      images.push({ bytes, contentType: type[0], extension: type[1] });
    }

    // Only a salted hash of the address is kept, to limit how often one sender can post.
    const address = (request.headers.get("x-forwarded-for") || "").split(",").pop().trim();
    const sender = createHmac("sha256", salt).update(address).digest("hex");
    const { rows } = await db.query(
      "SELECT count(*) FILTER (WHERE sender_hash = $1 AND created_at > now() - interval '1 hour')::int AS mine, count(*)::int AS today FROM reports WHERE created_at > now() - interval '1 day'",
      [sender],
    );
    if (rows[0].mine >= LIMITS.perHour || rows[0].today >= LIMITS.perDay) {
      return reply(429, { error: "Too many reports just now. Please try again later." });
    }

    const id = randomUUID();
    await db.query(
      "INSERT INTO reports (id, kind, message, email, system, app_version, sender_hash) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [id, kind, message, email || null, clean(form.get("system"), 100) || null, clean(form.get("version"), 30) || null, sender],
    );
    for (const [position, image] of images.entries()) {
      const key = `${id}/${position + 1}.${image.extension}`;
      await store.put(key, image.bytes, image.contentType);
      await db.query("INSERT INTO report_images (report_id, position, object_key, content_type, bytes) VALUES ($1,$2,$3,$4,$5)",
        [id, position + 1, key, image.contentType, image.bytes.length]);
    }
    return reply(201, { id });
  };
}
