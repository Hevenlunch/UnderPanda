import { test } from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import worker from "../build/preview-worker.js";

const base = "https://preview.example";
test("the production bundle keeps protected albums sealed and uses live statistics", async t => {
  const config = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
  assert.equal(config.name, "underpanda");
  assert.equal(config.assets.binding, "ASSETS");
  assert.ok(config.assets.run_worker_first.includes("/_vault/*"));
  assert.ok(config.assets.run_worker_first.includes("/_album/*"));
  const dist = config.assets.directory + "/";
  const files = await readdir(dist, {recursive:true}).catch(() => []);
  if (!files.length) return t.skip("build first");
  const html = await readFile(dist+"index.html","utf8");
  assert.doesNotMatch(html, /预览不计数|3\.0\.0-preview/);
  assert.doesNotMatch(await readFile(dist+"_headers","utf8"), /X-Robots-Tag: noindex/);
  assert.match(await readFile(dist+"admin/index.html","utf8"), /dev=1/);
  const payload = (await Promise.all(files.filter(f => /\.(html|css|js)$/.test(f))
    .map(f => readFile(dist+f, "utf8")))).join("\n");
  const site = JSON.parse(await readFile("src/content/site.json","utf8"));
  for (const hobby of site.hobbies.filter(h => h.passwordLockEnabled)) {
    assert.ok(!payload.includes(hobby.password), "password in public bundle");
    for (const photo of hobby.photos ?? []) {
      assert.ok(!payload.includes(photo), "private image referenced");
      assert.ok(!files.some(f => f.replaceAll("\\","/") === photo.slice(1)), "private image copied");
    }
  }
});
const id = "0ce1be9707fe1dbb";
const endpoint = "/_album/" + id + "/";
const password = "sample-" + randomBytes(20).toString("hex");
const salt = randomBytes(16);
const secret = pbkdf2Sync(password, salt, 100000, 32, "sha256");

function encrypted(input) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  return Buffer.concat([salt, iv, cipher.update(input), cipher.final(), cipher.getAuthTag()]);
}
const env = { ASSETS: { async fetch(request) {
  const path = new URL(request.url ?? request).pathname;
  if (path === "/_vault/" + id + "/entry") return new Response(encrypted('{"detail":"sample"}'));
  if (path === "/_vault/" + id + "/0.webp") return new Response(encrypted("mock photo"));
  return new Response("homepage");
} } };
const get = (path, headers) => worker.fetch(new Request(base + path, { headers }), env);
const unlock = (input, origin = base) => worker.fetch(new Request(base + endpoint + "entry", {
  method: "POST", body: JSON.stringify({password:input}),
  headers: { "Content-Type":"application/json", origin },
}), env);

test("public requests are passed through, private files are not", async () => {
  assert.equal(await (await get("/")).text(), "homepage");
  assert.equal((await get("/_vault/" + id + "/entry")).status, 403);
  assert.equal((await get(endpoint + "0.webp")).status, 403);
  assert.equal((await unlock("incorrect")).status, 403);
  assert.equal((await unlock(password, "https://unrelated.example")).status, 403);
});
test("a private album works with generated sample data only", async () => {
  const response = await unlock(password);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {detail:"sample"});
  const session = response.headers.get("set-cookie");
  for (const flag of ["HttpOnly","Secure","SameSite=Strict","Path=" + endpoint]) {
    assert.ok(session.includes(flag));
  }
  const photo = await get(endpoint + "0.webp", {cookie:session.split(";")[0]});
  assert.equal(await photo.text(), "mock photo");
  assert.equal(photo.headers.get("Content-Type"), "image/webp");
  assert.equal(photo.headers.get("Cache-Control"), "private, no-store");
});

test("staging output keeps the introduction first and private content out of the public bundle", async t => {
  const dist = "backups/preview-v3/dist/";
  const config = JSON.parse(await readFile("wrangler.preview.jsonc", "utf8"));
  assert.equal(config.name, "underpanda-preview");
  assert.deepEqual(config.routes.map(route => route.pattern), ["preview.underpanda.cn"]);
  const files = await readdir(dist, {recursive:true}).catch(() => []);
  if (!files.length) return t.skip("build:preview creates the staging output");
  const html = await readFile(dist+"index.html", "utf8");
  assert.deepEqual(Array.from(html.matchAll(/<section id="([^"]+)"/g), match => match[1]).slice(0,3),
    ["home","about","photography"]);
  assert.ok(!html.includes("tidal-frame"));
  const text = (await Promise.all(files.filter(path => /\.(html|css|js)$/.test(path))
    .map(path => readFile(dist+path, "utf8")))).join("\n");
  const site = JSON.parse(await readFile("src/content/site.json", "utf8"));
  for (const hobby of site.hobbies.filter(item => item.passwordLockEnabled)) {
    assert.ok(!text.includes(hobby.password), "password in staging text");
    for (const photo of hobby.photos ?? []) {
      assert.ok(!text.includes(photo), "private image referenced in bundle");
      assert.ok(!files.some(file => file.replaceAll("\\","/") === photo.slice(1)), "private image in public folder");
    }
  }
});
