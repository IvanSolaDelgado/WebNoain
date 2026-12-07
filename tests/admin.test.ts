import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import test from "node:test";
import { COOKIE, newSession, passwordMatches, readSession, requireOrigin, requireWrite } from "../server/adminAuth.ts";
import { AdminError, visibleNews, publicNews } from "../server/newsStore.ts";
import { boundedBody, validateNews, validateSettings } from "../server/newsValidation.ts";
import { GET, POST } from "../api/admin.ts";
import { portableToEditor, editorToPortable } from "../src/lib/newsEditor.ts";
import { DEFAULT_NEWS_SETTINGS, type NewsCatalog } from "../src/lib/newsTypes.ts";

process.env.ADMIN_SESSION_SECRET = "unit-test-session-secret-with-sufficient-length";
process.env.ADMIN_PASSWORD_HASH = "test-salt:" + scryptSync("correct-password", "test-salt", 64).toString("hex");
const origin = "https://preview.example";
const content = [{ _type: "block", _key: "p1", style: "normal", markDefs: [{ _key: "link1", _type: "link", href: "https://cvnoain.com" }], children: [{ _type: "span", _key: "s1", text: "Noticia del club", marks: ["strong", "link1"] }] }];

test("la clave se verifica con hash y las sesiones firmadas rechazan cambios y caducidad", () => {
  assert.ok(passwordMatches("correct-password")); assert.ok(!passwordMatches("wrong-password"));
  const { token, session } = newSession();
  const request = (value: string) => new Request(origin, { headers: { cookie: `${COOKIE}=${value}` } });
  assert.equal(readSession(request(token))?.csrf, session.csrf);
  assert.equal(readSession(request(token.replace(/.$/, token.endsWith("a") ? "b" : "a"))), null);
  assert.equal(readSession(request(token), Date.now() + 9 * 3600_000), null);
  assert.equal(readSession(new Request(origin)), null);
});
test("las escrituras exigen sesión, mismo origen y token CSRF", () => {
  const { token, session } = newSession();
  const headers = { origin, cookie: `${COOKIE}=${token}`, "x-csrf-token": session.csrf };
  assert.ok(requireWrite(new Request(origin, { method: "POST", headers })));
  assert.throws(() => requireWrite(new Request(origin, { method: "POST", headers: { ...headers, origin: "https://attacker.example" } })), AdminError);
  assert.throws(() => requireWrite(new Request(origin, { method: "POST", headers: { ...headers, "x-csrf-token": "wrong" } })), AdminError);
  assert.throws(() => requireOrigin(new Request(origin, { method: "POST" })), AdminError);
});
test("ninguna lectura privada ni escritura admite acceso anónimo", async () => {
  assert.equal((await GET(new Request(origin + "/api/admin"))).status, 401);
  assert.equal((await GET(new Request(origin + "/api/admin?image=private"))).status, 401);
  const response = await POST(new Request(origin + "/api/admin", { method: "POST", headers: { origin }, body: JSON.stringify({ action: "save" }) }));
  assert.equal(response.status, 401); assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});
test("valida publicación, fechas, fotos y enlaces sin aceptar código ni rutas arbitrarias", () => {
  const valid = { titulo: "Noticia", categoria: "CLUB", fecha: "2026-12-07T10:00:00Z", descripcion: "Resumen", contenido: content, published: true, imagePath: "news/preview/images/00000000-0000-4000-8000-000000000000.webp" };
  assert.equal(validateNews(valid, "item").titulo, "Noticia");
  for (const patch of [{ titulo: "" }, { fecha: "bad" }, { imagePath: "../../secret" }, { categoria: "random" }, { contenido: [] }]) assert.throws(() => validateNews({ ...valid, ...patch }, "item"), AdminError);
  const unsafe = structuredClone(content); unsafe[0].markDefs[0].href = "javascript:alert(1)";
  assert.throws(() => validateNews({ ...valid, contenido: unsafe }, "item"), AdminError);
  assert.throws(() => validateSettings({ ...DEFAULT_NEWS_SETTINGS, homeCount: 1000 }), AdminError);
});
test("las noticias públicas excluyen borradores y papelera y no exponen rutas del almacén", () => {
  const item = validateNews({ titulo: "Noticia", categoria: "CLUB", fecha: "2026-12-07", descripcion: "", contenido: content, published: false }, "draft");
  const catalog: NewsCatalog = { schema: 1, revision: "test", settings: DEFAULT_NEWS_SETTINGS, items: [item, { ...item, _id: "public", published: true }, { ...item, _id: "trash", published: true, deletedAt: "2026-12-07" }] };
  assert.deepEqual(visibleNews(catalog).map(x => x._id), ["public"]);
  assert.equal(publicNews({ ...item, imagePath: "news/preview/images/test.webp" }).imagePath, undefined);
});
test("el editor conserva formato y enlaces al convertir Portable Text", () => {
  const restored = editorToPortable(portableToEditor(content));
  assert.equal(restored[0].children[0].text, content[0].children[0].text);
  assert.ok(restored[0].children[0].marks.includes("strong"));
  assert.equal(restored[0].markDefs[0].href, "https://cvnoain.com");
  const list = [1, 2, 1].map((level, index) => ({ ...content[0], _key: `list-${index}`, listItem: "bullet", level }));
  assert.deepEqual(editorToPortable(portableToEditor(list)).map(b => b.level), [1, 2, 1]);
});
test("rechaza cuerpos excesivos antes de procesar contenido", async () => {
  await assert.rejects(() => boundedBody(new Request(origin, { method: "POST", body: "too much" }), 3), (e: AdminError) => e.status === 413);
});
