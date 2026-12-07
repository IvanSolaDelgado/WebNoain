import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { GoogleAuth } from "google-auth-library";
import type { GalleryAlbum, GalleryAlbumDetail, GalleryCatalog, GalleryPhoto } from "../src/lib/galleryTypes.js";
import { INITIAL_GALLERY_ROOT, initialGallery } from "./gallerySeed.js";
import { latestMatchdayFirst } from "../src/lib/galleryOrder.js";

const FOLDER = "application/vnd.google-apps.folder";
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const FILE_FIELDS = "id,name,mimeType,parents,modifiedTime,size,imageMediaMetadata(width,height)";
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

export class GalleryError extends Error {
  constructor(message: string, public readonly status = 502) { super(message); }
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  modifiedTime?: string;
  size?: string;
  imageMediaMetadata?: { width?: number; height?: number };
}

export interface DriveSource {
  list(folderId: string, kind: "folders" | "images"): Promise<DriveFile[]>;
  get(id: string): Promise<DriveFile>;
}

export type PhotoMapper = (file: DriveFile, albumId: string) => GalleryPhoto;
// Reuse Google's own credential/token cache within a warm function instance.
let cachedAuth: { key: string; auth: GoogleAuth } | undefined;
const validId = (id: string) => /^[\w-]{1,200}$/.test(id);
const visible = (file: DriveFile) => !/^[._]/.test(file.name);
const folders = (files: DriveFile[]) => files.filter(file => file.mimeType === FOLDER && visible(file));
const images = (files: DriveFile[]) => files.filter(file => IMAGE_TYPES.has(file.mimeType) && visible(file));
const byName = (a: DriveFile, b: DriveFile) => collator.compare(a.name, b.name);

async function mapLimited<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await work(items[index]);
    }
  }));
  return results;
}

export async function buildCatalog(source: DriveSource, rootId: string, photo: PhotoMapper): Promise<GalleryCatalog> {
  const order = ["infantil", "cadete", "juvenil", "senior"];
  const normalize = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const categoryFiles = folders(await source.list(rootId, "folders")).sort((a, b) => {
    const rank = (name: string) => { const index = order.indexOf(normalize(name)); return index < 0 ? order.length : index; };
    return rank(a.name) - rank(b.name) || byName(a, b);
  });
  const groups = await mapLimited(categoryFiles, async category => {
    const teamFiles = folders(await source.list(category.id, "folders")).sort(byName);
    const teams = teamFiles.map(team => ({ id: team.id, name: team.name, categoryId: category.id }));
    const albumGroups = await mapLimited(teamFiles, async team => {
      const albumFiles = folders(await source.list(team.id, "folders"));
      return mapLimited(albumFiles, async album => {
        const photos = images(await source.list(album.id, "images")).sort(byName);
        const cover = photos.find(file => /^(portada|cover)([. _-]|$)/i.test(file.name)) ?? photos[0];
        return { id: album.id, name: album.name, categoryId: category.id, teamId: team.id,
          photoCount: photos.length, updatedAt: album.modifiedTime ?? null, cover: cover ? photo(cover, album.id) : null } satisfies GalleryAlbum;
      });
    });
    return { teams, albums: albumGroups.flat() };
  });
  return { connection: "connected", categories: categoryFiles.map(({ id, name }) => ({ id, name })),
    teams: groups.flatMap(group => group.teams), albums: groups.flatMap(group => group.albums).filter(album => album.photoCount > 0).sort(latestMatchdayFirst) };
}

export async function readAlbum(source: DriveSource, rootId: string, albumId: string, photo: PhotoMapper): Promise<GalleryAlbumDetail> {
  if (!validId(albumId)) throw new GalleryError("Álbum no encontrado", 404);
  const album = await source.get(albumId);
  if (album.mimeType !== FOLDER || !visible(album) || album.parents?.length !== 1) throw new GalleryError("Álbum no encontrado", 404);
  const team = await source.get(album.parents[0]);
  if (team.mimeType !== FOLDER || !visible(team) || team.parents?.length !== 1) throw new GalleryError("Álbum no encontrado", 404);
  const category = await source.get(team.parents[0]);
  if (category.mimeType !== FOLDER || !visible(category) || category.parents?.length !== 1 || category.parents[0] !== rootId) {
    throw new GalleryError("Álbum no encontrado", 404);
  }
  const files = images(await source.list(albumId, "images")).sort(byName);
  const photos = files.map(file => photo(file, albumId));
  const cover = files.find(file => /^(portada|cover)([. _-]|$)/i.test(file.name)) ?? files[0];
  return { connection: "connected", category: { id: category.id, name: category.name },
    team: { id: team.id, name: team.name, categoryId: category.id },
    album: { id: album.id, name: album.name, categoryId: category.id, teamId: team.id, photoCount: photos.length,
      updatedAt: album.modifiedTime ?? null, cover: cover ? photo(cover, albumId) : null }, photos };
}

export function photoSigner(rootId: string, key: string, now = Date.now()) {
  // Keep image URLs stable between catalogue refreshes; valid for 15–30 minutes.
  const expires = (Math.floor(now / 900_000) + 2) * 900;
  return (file: DriveFile, albumId: string): GalleryPhoto => {
    const version = file.modifiedTime ?? "original";
    const signature = signImage(rootId, key, file.id, albumId, version, String(expires));
    const params = new URLSearchParams({ image: file.id, album: albumId, v: version, expires: String(expires), signature });
    return { id: file.id, name: file.name, width: file.imageMediaMetadata?.width ?? null, height: file.imageMediaMetadata?.height ?? null,
      thumbnailUrl: `/api/gallery?${params}&size=thumb`, imageUrl: `/api/gallery?${params}&size=full` };
  };
}

function signImage(rootId: string, key: string, id: string, album: string, version: string, expires: string) {
  return createHmac("sha256", key).update(JSON.stringify([rootId, id, album, version, expires])).digest("base64url");
}

export function verifyImage(params: URLSearchParams, rootId: string, key: string, now = Date.now()) {
  const id = params.get("image") ?? "";
  const album = params.get("album") ?? "";
  const version = params.get("v") ?? "";
  const expires = params.get("expires") ?? "";
  const signature = params.get("signature") ?? "";
  const size = params.get("size") ?? "thumb";
  const seconds = Math.floor(now / 1000);
  if (!validId(id) || !validId(album) || version.length > 100 || !/^\d+$/.test(expires) ||
      Number(expires) <= seconds || Number(expires) > seconds + 3660 || !["thumb", "full"].includes(size) || !/^[\w-]{43}$/.test(signature)) {
    throw new GalleryError("Imagen no disponible", 404);
  }
  const expected = signImage(rootId, key, id, album, version, expires);
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new GalleryError("Imagen no disponible", 404);
  return { id, album, size };
}

export function galleryRoot() {
  const root = process.env.GOOGLE_DRIVE_GALLERY_ROOT_ID || INITIAL_GALLERY_ROOT;
  if (!validId(root)) throw new GalleryError("Configuración de galería no válida", 503);
  return root;
}

function credentials() {
  const json = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON;
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string" || parsed.type !== "service_account") throw new Error();
    return { client_email: parsed.client_email, private_key: parsed.private_key };
  } catch { throw new GalleryError("Configuración de galería incompleta", 503); }
}

export function galleryConnection() {
  const credential = credentials();
  if (!credential) return null;
  const key = createHash("sha256").update(`cvnoain-gallery:${credential.private_key}`).digest("hex");
  if (!cachedAuth || cachedAuth.key !== key) {
    cachedAuth = { key, auth: new GoogleAuth({ credentials: credential, scopes: ["https://www.googleapis.com/auth/drive.readonly"] }) };
  }
  const auth = cachedAuth.auth;
  const request = async (url: URL) => {
    const token = await auth.getAccessToken();
    if (!token) throw new GalleryError("No se ha podido conectar con la galería", 503);
    const result = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    if (!result.ok) throw new GalleryError("No se ha podido leer la galería", result.status === 404 ? 404 : 502);
    return result;
  };
  return { source: createDriveSource(request), key, request };
}

export function createDriveSource(request: (url: URL) => Promise<Response>): DriveSource {
  return {
    async list(folderId, kind) {
      if (!validId(folderId)) throw new GalleryError("Carpeta no válida", 404);
      const files: DriveFile[] = [];
      let pageToken = "";
      const seen = new Set<string>();
      const queryType = kind === "folders" ? `mimeType = '${FOLDER}'` : "mimeType contains 'image/'";
      do {
        const url = new URL("https://www.googleapis.com/drive/v3/files");
        url.search = new URLSearchParams({ q: `'${folderId}' in parents and trashed = false and (${queryType})`,
          pageSize: "1000", fields: `nextPageToken,incompleteSearch,files(${FILE_FIELDS})`, orderBy: "name_natural", supportsAllDrives: "true", includeItemsFromAllDrives: "true", ...(pageToken ? { pageToken } : {}) }).toString();
        const data = await (await request(url)).json();
        if (data.incompleteSearch) throw new GalleryError("No se ha podido completar la galería");
        files.push(...(data.files ?? []));
        pageToken = data.nextPageToken ?? "";
        if (pageToken && seen.has(pageToken)) throw new GalleryError("Paginación de galería no válida");
        if (pageToken) seen.add(pageToken);
      } while (pageToken);
      return files;
    },
    async get(id) {
      if (!validId(id)) throw new GalleryError("Álbum no encontrado", 404);
      const url = new URL(`https://www.googleapis.com/drive/v3/files/${id}`);
      url.search = new URLSearchParams({ fields: FILE_FIELDS, supportsAllDrives: "true" }).toString();
      return (await request(url)).json();
    },
  };
}

export function pendingGallery(rootId: string) {
  return rootId === INITIAL_GALLERY_ROOT ? structuredClone(initialGallery) : { connection: "pending", categories: [], teams: [], albums: [] } satisfies GalleryCatalog;
}

export async function imageResponse(params: URLSearchParams, rootId: string, connection: NonNullable<ReturnType<typeof galleryConnection>>) {
  const { id, album, size } = verifyImage(params, rootId, connection.key);
  const metadata = await connection.source.get(id);
  if (!metadata.parents?.includes(album)) throw new GalleryError("Imagen no disponible", 404);
  if (!IMAGE_TYPES.has(metadata.mimeType) || Number(metadata.size ?? "0") > MAX_IMAGE_BYTES) throw new GalleryError("Formato o tamaño de imagen no disponible", 415);
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${id}`);
  url.searchParams.set("alt", "media");
  const upstream = await connection.request(url);
  const reader = upstream.body?.getReader();
  if (!reader) throw new GalleryError("Imagen no disponible");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_IMAGE_BYTES) { await reader.cancel(); throw new GalleryError("Imagen demasiado grande", 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const { default: sharp } = await import("sharp");
  const photo = sharp(Buffer.concat(chunks), { limitInputPixels: 80_000_000 }).rotate();
  const dimension = size === "thumb" ? 800 : 1920;
  const output = await photo.resize(dimension, dimension, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(output), { headers: {
    "Content-Type": "image/webp", "Cache-Control": "public, max-age=300, s-maxage=900", "X-Content-Type-Options": "nosniff",
  } });
}
