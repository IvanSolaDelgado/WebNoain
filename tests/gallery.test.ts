import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { GET } from "../api/gallery.ts";
import { buildCatalog, createDriveSource, GalleryError, imageResponse, photoSigner, readAlbum, verifyImage, type DriveFile, type DriveSource } from "../server/gallery.ts";
import { latestMatchdayFirst } from "../src/lib/galleryOrder.ts";

const folder = (id: string, name: string, parent: string): DriveFile => ({ id, name, mimeType: "application/vnd.google-apps.folder", parents: [parent] });
const photo = (id: string, name: string, parent: string): DriveFile => ({ id, name, mimeType: "image/jpeg", parents: [parent], modifiedTime: "2026-12-07T10:00:00Z", imageMediaMetadata: { width: 1200, height: 800 } });
const now = 1_800_000_000_000;
const mapper = photoSigner("root", "test-signing-key", now);

test("las jornadas se ordenan de mayor a menor aunque cambien prefijos, ceros o rivales", () => {
  const albums = ["Jornada 2 · Z", "Jornada 10 · A", "Liga · Jornada 26", "Jornada 01", "Jornada 9", "Jornada 02 · A"].map(name => ({ name }));
  assert.deepEqual(albums.sort(latestMatchdayFirst).map(a => a.name), ["Liga · Jornada 26", "Jornada 10 · A", "Jornada 9", "Jornada 2 · Z", "Jornada 02 · A", "Jornada 01"]);
});

function fixture() {
  const files = [folder("category", "Sénior", "root"), folder("team", "Sénior A mixto", "category"),
    folder("album", "Jornada 02", "team"), photo("second", "02-pista.jpg", "album"), photo("first", "01-equipo.jpg", "album"),
    photo("cover", "portada.jpg", "album"), photo("hidden", "_borrador.jpg", "album"),
    { id: "document", name: "convocatoria.pdf", mimeType: "application/pdf", parents: ["album"] }];
  const source: DriveSource = {
    async list(id) { return files.filter(file => file.parents?.includes(id)); },
    async get(id) { const result = files.find(file => file.id === id); if (!result) throw new GalleryError("Not found", 404); return result; },
  };
  return { files, source };
}

test("descubre carpetas nuevas sin cambiar la configuración y selecciona portada", async () => {
  const { files, source } = fixture();
  const initial = await buildCatalog(source, "root", mapper);
  assert.equal(initial.teams[0].name, "Sénior A mixto");
  assert.equal(initial.albums[0].photoCount, 3);
  assert.equal(initial.albums[0].cover?.id, "cover");
  files.push(folder("new-album", "Jornada 10", "team"), photo("new-photo", "01.jpg", "new-album"));
  const refreshed = await buildCatalog(source, "root", mapper);
  assert.equal(refreshed.albums.length, 2);
  assert.equal(refreshed.albums[0].id, "new-album");
  files.splice(files.findIndex(file => file.id === "new-photo"), 1);
  const removed = await buildCatalog(source, "root", mapper);
  assert.equal(removed.albums.length, 1);
  assert.ok(!removed.albums.some(album => album.id === "new-album"));
  files.push(photo("returned-photo", "01.jpg", "new-album"));
  assert.equal((await buildCatalog(source, "root", mapper)).albums[0].id, "new-album");
});

test("lee todas las páginas de Drive, incluso cuando una página está vacía", async () => {
  const tokens: (string | null)[] = [];
  const source = createDriveSource(async url => {
    const token = url.searchParams.get("pageToken");
    tokens.push(token);
    assert.match(url.searchParams.get("q") ?? "", /'album' in parents/);
    if (!token) return Response.json({ files: [], nextPageToken: "page-2" });
    if (token === "page-2") return Response.json({ files: [photo("first", "01.jpg", "album")], nextPageToken: "page-3" });
    return Response.json({ files: [photo("second", "02.jpg", "album")] });
  });
  assert.equal((await source.list("album", "images")).length, 2);
  assert.deepEqual(tokens, [null, "page-2", "page-3"]);
  const partial = createDriveSource(async () => Response.json({ incompleteSearch: true, files: [] }));
  await assert.rejects(() => partial.list("album", "images"), GalleryError);
});

test("ordena imágenes y no publica borradores, documentos ni carpetas ocultas", async () => {
  const { files, source } = fixture();
  files.push(folder("hidden-album", "_Pendiente", "team"));
  const catalog = await buildCatalog(source, "root", mapper);
  assert.equal(catalog.albums.length, 1);
  const album = await readAlbum(source, "root", "album", mapper);
  assert.deepEqual(album.photos.map(item => item.id), ["first", "second", "cover"]);
});

test("rechaza álbumes que no pertenecen a la jerarquía de la galería", async () => {
  const { files, source } = fixture();
  files.push(folder("outside-category", "Privado", "other-root"), folder("outside-team", "Equipo privado", "outside-category"), folder("outside-album", "Jornada privada", "outside-team"));
  await assert.rejects(() => readAlbum(source, "root", "outside-album", mapper), (error: GalleryError) => error.status === 404);
  await assert.rejects(() => readAlbum(source, "root", "../album", mapper), (error: GalleryError) => error.status === 404);
});

test("los enlaces firmados caducan y no permiten sustituir archivo, raíz o tamaño", () => {
  const image = mapper(photo("picture", "01.jpg", "album"), "album");
  assert.equal(image.imageUrl, photoSigner("root", "test-signing-key", now + 60_000)(photo("picture", "01.jpg", "album"), "album").imageUrl);
  const params = new URL(image.imageUrl, "https://gallery.example").searchParams;
  assert.equal(verifyImage(params, "root", "test-signing-key", now).id, "picture");
  assert.throws(() => verifyImage(params, "other-root", "test-signing-key", now), GalleryError);
  const changed = new URLSearchParams(params);
  changed.set("image", "another-file");
  assert.throws(() => verifyImage(changed, "root", "test-signing-key", now), GalleryError);
  assert.throws(() => verifyImage(params, "root", "test-signing-key", now + 3_600_000), GalleryError);
  changed.set("image", "picture"); changed.set("size", "arbitrary");
  assert.throws(() => verifyImage(changed, "root", "test-signing-key", now), GalleryError);
});

test("sirve WebP optimizado y rechaza imágenes movidas fuera del álbum", async () => {
  const input = await sharp({ create: { width: 1400, height: 1000, channels: 3, background: "#ff6b95" } }).jpeg().toBuffer();
  const image = photoSigner("root", "test-signing-key")(photo("picture", "01.jpg", "album"), "album");
  const params = new URL(image.thumbnailUrl, "https://gallery.example").searchParams;
  let parent = "album";
  const connection = { key: "test-signing-key", source: {
    async get() { return { ...photo("picture", "01.jpg", parent), size: String(input.length) }; },
    async list() { return []; },
  }, async request() { return new Response(new Uint8Array(input)); } };
  const response = await imageResponse(params, "root", connection);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "image/webp");
  const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(metadata.width, 800); assert.equal(metadata.height, 571);
  parent = "another-album";
  await assert.rejects(() => imageResponse(params, "root", connection), (error: GalleryError) => error.status === 404);
});

test("sin credenciales devuelve el catálogo vacío real y nunca simula sincronización", async () => {
  const previous = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON;
  const previousRoot = process.env.GOOGLE_DRIVE_GALLERY_ROOT_ID;
  delete process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_DRIVE_GALLERY_ROOT_ID;
  try {
    const response = await GET(new Request("https://gallery.example/api/gallery"));
    const data = await response.json();
    assert.equal(response.status, 200); assert.equal(data.connection, "pending");
    assert.equal(data.categories.length, 4); assert.equal(data.teams.length, 5);
    assert.deepEqual(data.albums, []);
    const detail = await GET(new Request(`https://gallery.example/api/gallery?album=1dFFmTEU93WGGVsE8_pbxetnkpstv-qoQ`));
    assert.equal(detail.status, 200); assert.deepEqual((await detail.json()).photos, []);
    const invalid = await GET(new Request("https://gallery.example/api/gallery?album=missing"));
    assert.equal(invalid.status, 404);
  } finally {
    if (previous === undefined) delete process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON; else process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON = previous;
    if (previousRoot === undefined) delete process.env.GOOGLE_DRIVE_GALLERY_ROOT_ID; else process.env.GOOGLE_DRIVE_GALLERY_ROOT_ID = previousRoot;
  }
});
