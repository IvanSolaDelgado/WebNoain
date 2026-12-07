import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AdminError, contentRoot, readPrivateJson, writePrivateJson } from "./newsStore.js";

export const COOKIE = "__Host-cvnoain_admin";
const TTL = 8 * 60 * 60;
export function passwordMatches(password: string, stored = process.env.ADMIN_PASSWORD_HASH ?? "") {
  const [salt, hex] = stored.split(":");
  if (!salt || !/^[a-f0-9]{128}$/.test(hex ?? "") || password.length > 200) return false;
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hex, "hex"));
}
function key() {
  if (!process.env.ADMIN_SESSION_SECRET || !process.env.ADMIN_PASSWORD_HASH) throw new AdminError("El acceso no está configurado", 503);
  return process.env.ADMIN_SESSION_SECRET + process.env.ADMIN_PASSWORD_HASH;
}
const sign = (value: string) => createHmac("sha256", key()).update(value).digest("base64url");
export function newSession(now = Date.now()) {
  const session = { exp: Math.floor(now / 1000) + TTL, csrf: randomBytes(24).toString("base64url") };
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return { session, token: `${body}.${sign(body)}` };
}
export function readSession(request: Request, now = Date.now()) {
  const token = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token || token.length > 1000) return null;
  const [body, signature, extra] = token.split(".");
  if (extra || !body || !signature || !/^[\w-]{43}$/.test(signature)) return null;
  const expected = sign(body);
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try { const session = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!Number.isFinite(session.exp) || session.exp <= now / 1000 || session.exp > now / 1000 + TTL + 5 || !/^[\w-]{32}$/.test(session.csrf)) return null;
    return session as { exp: number; csrf: string };
  } catch { return null; }
}
export function requireSession(request: Request) {
  const session = readSession(request); if (!session) throw new AdminError("Tu sesión ha caducado. Vuelve a entrar.", 401); return session;
}
export function requireOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) throw new AdminError("Petición no permitida", 403);
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new AdminError("Petición no permitida", 403);
}
export function requireWrite(request: Request) {
  requireOrigin(request); const session = requireSession(request);
  if (request.headers.get("x-csrf-token") !== session.csrf) throw new AdminError("Petición no permitida", 403);
  return session;
}
export const sessionCookie = (token: string, maxAge = TTL) => `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
// Persisted by IP and time window, so limits survive cold starts and scale-out.
export async function loginAttempt(request: Request, password: string) {
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const window = Math.floor(Date.now() / 900_000);
  const id = createHmac("sha256", key()).update(`${ip}:${window}`).digest("hex");
  const path = `${contentRoot()}/login/${window}-${id}.json`;
  for (let retry = 0; retry < 5; retry++) {
    const state = await readPrivateJson<{ failures: number }>(path);
    if ((state?.data.failures ?? 0) >= 5) throw new AdminError("Demasiados intentos. Espera 15 minutos antes de volver a probar.", 429);
    if (passwordMatches(password)) return newSession();
    try { await writePrivateJson(path, { failures: (state?.data.failures ?? 0) + 1 }, state?.etag); }
    catch { continue; }
    throw new AdminError("La clave no es correcta", 401);
  }
  throw new AdminError("Espera unos segundos antes de volver a probar", 429);
}
