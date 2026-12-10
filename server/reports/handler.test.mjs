import assert from "node:assert";
import test from "node:test";
import { createHandler, imageType } from "./handler.mjs";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

function setup(counts = { mine: 0, today: 0 }) {
  const queries = [];
  const stored = [];
  const db = { query: async (sql, values) => { queries.push([sql, values]); return { rows: [counts] }; } };
  const store = { put: async (key, _bytes, type) => stored.push([key, type]) };
  const handle = createHandler({ db, store, salt: "s", origin: "https://example.test" });
  async function send(fields, files = []) {
    const form = new FormData();
    for (const [name, value] of Object.entries({ kind: "bug", message: "The pet will not speak at all", ...fields })) form.set(name, value);
    for (const file of files) form.append("images", new Blob([file]), "shot.png");
    const draft = new Request("https://fn.test/", { method: "POST", body: form });
    const body = Buffer.from(await draft.arrayBuffer());
    return handle(new Request(draft.url, { method: "POST", body, headers: { "content-type": draft.headers.get("content-type"), "content-length": String(body.length), "x-forwarded-for": "203.0.113.9" } }));
  }
  return { handle, send, queries, stored };
}

test("a report with a picture is stored, without the sender's address", async () => {
  const { send, queries, stored } = setup();
  const response = await send({ email: "a@b.co" }, [PNG]);
  assert.strictEqual(response.status, 201);
  assert.strictEqual(stored.length, 1);
  assert.match(stored[0][0], /^[0-9a-f-]{36}\/1\.png$/);
  assert.ok(!JSON.stringify(queries).includes("203.0.113.9"));
});

test("bad input is refused and nothing is stored", async () => {
  const { send, stored } = setup();
  for (const [fields, files] of [[{ message: "short" }], [{ kind: "spam" }], [{ email: "nope" }], [{}, [Buffer.from("<svg/>")]], [{}, [PNG, PNG, PNG, PNG]]]) {
    assert.strictEqual((await send(fields, files)).status, 400);
  }
  assert.strictEqual((await send({}, [Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)])])).status, 413);
  assert.strictEqual(stored.length, 0);
});

test("floods and bots are stopped", async () => {
  assert.strictEqual((await setup({ mine: 5, today: 5 }).send({})).status, 429);
  const bot = setup();
  assert.strictEqual((await bot.send({ website: "http://spam" })).status, 201);
  assert.strictEqual(bot.queries.length, 0);
});

test("it cannot be read, and only the website may call it from a browser", async () => {
  const { handle } = setup();
  assert.strictEqual((await handle(new Request("https://fn.test/"))).status, 405);
  const preflight = await handle(new Request("https://fn.test/", { method: "OPTIONS" }));
  assert.strictEqual(preflight.headers.get("access-control-allow-origin"), "https://example.test");
  assert.strictEqual(imageType(Buffer.from("hello world!")), null);
});
