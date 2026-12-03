import { getStore } from "@netlify/blobs";
import { scryptSync, timingSafeEqual, createHmac, randomBytes } from "node:crypto";

export const config = { path: "/api/*" };

const COOKIE = "cv_sessie";
const TTL = 30 * 24 * 3600; // sessie: 30 dagen
const MAX_BODY = 5 * 1024 * 1024;

const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

function users() {
  try { return JSON.parse(Netlify.env.get("CV_USERS") || "{}"); } catch { return {}; }
}
function secret() {
  const s = Netlify.env.get("SESSION_SECRET");
  if (!s || s.length < 16) throw new Error("SESSION_SECRET ontbreekt");
  return s;
}
const sign = (v) => createHmac("sha256", secret()).update(v).digest("base64url");

function makeToken(user) {
  const body = Buffer.from(JSON.stringify({ u: user, e: Math.floor(Date.now() / 1000) + TTL })).toString("base64url");
  return `${body}.${sign(body)}`;
}
function readToken(req) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  const good = Buffer.from(sign(body)), got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    if (p.e < Date.now() / 1000 || !users()[p.u]) return null;
    return p.u;
  } catch { return null; }
}
const cookie = (val, maxAge) =>
  `${COOKIE}=${val}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

function checkPassword(stored, password) {
  // formaat: scrypt$<salt-hex>$<hash-hex>
  const [alg, salt, hash] = String(stored).split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "hex");
  const got = scryptSync(password, Buffer.from(salt, "hex"), want.length);
  return timingSafeEqual(want, got);
}
// Fictieve controle zodat een onbekende gebruikersnaam even lang duurt als een fout wachtwoord
const DUMMY = "scrypt$" + randomBytes(16).toString("hex") + "$" + randomBytes(64).toString("hex");

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api/, "");

  // Eenvoudige CSRF-bescherming: alleen eigen origin
  if (req.method !== "GET") {
    const o = req.headers.get("origin");
    if (o && new URL(o).host !== new URL(req.url).host) return json({ fout: "Niet toegestaan" }, 403);
  }

  if (path === "/login" && req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json({ fout: "Ongeldig verzoek" }, 400 ); }
    const name = String(b.gebruiker || "").trim().toLowerCase();
    const pw = String(b.wachtwoord || "");
    const stored = users()[name];
    const ok = checkPassword(stored || DUMMY, pw) && !!stored;
    if (!ok) {
      await new Promise((r) => setTimeout(r, 1000)); // rem op gokken
      return json({ fout: "Gebruikersnaam of wachtwoord klopt niet." }, 401);
    }
    return json({ gebruiker: name }, 200, { "set-cookie": cookie(makeToken(name), TTL) });
  }

  if (path === "/logout" && req.method === "POST")
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });

  const user = readToken(req);
  if (!user) return json({ fout: "Niet ingelogd" }, 401);

  const store = getStore("cv-data");
  const key = `user/${user}`;

  if (path === "/data" && req.method === "GET") {
    const d = await store.get(key, { type: "json" });
    return json({ gebruiker: user, data: d || null });
  }
  if (path === "/data" && req.method === "PUT") {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ fout: "Te groot" }, 413);
    let b; try { b = JSON.parse(text); } catch { return json({ fout: "Ongeldig verzoek" }, 400); }
    if (!b || typeof b.cv !== "object" || !Array.isArray(b.formats)) return json({ fout: "Ongeldige gegevens" }, 400);
    const opgeslagen = new Date().toISOString();
    await store.setJSON(key, { cv: b.cv, formats: b.formats, opgeslagen });
    return json({ ok: true, opgeslagen });
  }
  return json({ fout: "Niet gevonden" }, 404);
};
