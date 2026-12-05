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

const ADMIN = "beheer"; // gereserveerde naam; beheer logt in met ADMIN_PASSWORD
const env = (k) => Netlify.env.get(k) || "";
const userStore = () => getStore("cv-users");
const NAME_RE = /^[a-z0-9._-]{3,30}$/;
const MIN_PW = 10;
const same = (a, b) => {
  const x = createHmac("sha256", "cmp").update(String(a)).digest();
  const y = createHmac("sha256", "cmp").update(String(b)).digest();
  return timingSafeEqual(x, y);
};
function hashPassword(pw) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 64).toString("hex")}`;
}
function secret() {
  const s = Netlify.env.get("SESSION_SECRET");
  if (!s || s.length < 16) throw new Error("SESSION_SECRET ontbreekt");
  return s;
}
const sign = (v) => createHmac("sha256", secret()).update(v).digest("base64url");

function makeToken(user, v = 0, admin = false) {
  const body = Buffer.from(JSON.stringify({ u: user, v, a: admin, e: Math.floor(Date.now() / 1000) + TTL })).toString("base64url");
  return `${body}.${sign(body)}`;
}
async function readToken(req) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  const good = Buffer.from(sign(body)), got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    if (p.e < Date.now() / 1000) return null;
    if (p.a) return env("ADMIN_PASSWORD") ? { naam: ADMIN, admin: true } : null;
    const rec = await userStore().get(`u/${p.u}`, { type: "json" });
    if (!rec || (rec.v || 0) !== (p.v || 0)) return null;
    return { naam: p.u, admin: false, wijzigen: !!rec.wijzigen };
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

  const readJson = async () => { try { return await req.json(); } catch { return null; } };
  const traag = () => new Promise((r) => setTimeout(r, 1000)); // rem op gokken

  if (path === "/registreer" && req.method === "POST") {
    const b = await readJson(); if (!b) return json({ fout: "Ongeldig verzoek" }, 400);
    const code = env("INVITE_CODE");
    if (!code || !same(String(b.code || "").trim(), code)) { await traag(); return json({ fout: "De uitnodigingscode klopt niet." }, 401); }
    const name = String(b.gebruiker || "").trim().toLowerCase();
    const pw = String(b.wachtwoord || "");
    if (!NAME_RE.test(name) || name === ADMIN) return json({ fout: "Kies een gebruikersnaam van 3 tot 30 tekens: letters, cijfers, punt, streepje of underscore." }, 400);
    if (pw.length < MIN_PW) return json({ fout: `Het wachtwoord moet minstens ${MIN_PW} tekens hebben.` }, 400);
    const us = userStore();
    if (await us.get(`u/${name}`)) return json({ fout: "Deze gebruikersnaam is al bezet." }, 409);
    await us.setJSON(`u/${name}`, { hash: hashPassword(pw), v: 0, aangemaakt: new Date().toISOString() });
    return json({ gebruiker: name }, 200, { "set-cookie": cookie(makeToken(name, 0), TTL) });
  }

  if (path === "/login" && req.method === "POST") {
    const b = await readJson(); if (!b) return json({ fout: "Ongeldig verzoek" }, 400);
    const name = String(b.gebruiker || "").trim().toLowerCase();
    const pw = String(b.wachtwoord || "");
    if (name === ADMIN) {
      const ap = env("ADMIN_PASSWORD");
      if (!ap || !same(pw, ap)) { await traag(); return json({ fout: "Gebruikersnaam of wachtwoord klopt niet." }, 401); }
      return json({ gebruiker: ADMIN, beheer: true }, 200, { "set-cookie": cookie(makeToken(ADMIN, 0, true), TTL) });
    }
    const rec = NAME_RE.test(name) ? await userStore().get(`u/${name}`, { type: "json" }) : null;
    const ok = checkPassword(rec ? rec.hash : DUMMY, pw) && !!rec;
    if (!ok) { await traag(); return json({ fout: "Gebruikersnaam of wachtwoord klopt niet." }, 401); }
    return json({ gebruiker: name, wijzigen: !!rec.wijzigen }, 200, { "set-cookie": cookie(makeToken(name, rec.v || 0), TTL) });
  }

  if (path === "/logout" && req.method === "POST")
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });

  const me = await readToken(req);
  if (!me) return json({ fout: "Niet ingelogd" }, 401);

  // ---- beheer ----
  if (path.startsWith("/beheer")) {
    if (!me.admin) return json({ fout: "Niet gevonden" }, 404);
    const us = userStore();
    if (path === "/beheer/gebruikers" && req.method === "GET") {
      const { blobs } = await us.list({ prefix: "u/" });
      const lijst = [];
      for (const bl of blobs) {
        const r = await us.get(bl.key, { type: "json" });
        if (r) lijst.push({ naam: bl.key.slice(2), aangemaakt: r.aangemaakt || null, wijzigen: !!r.wijzigen });
      }
      lijst.sort((a, b) => a.naam.localeCompare(b.naam));
      return json({ gebruikers: lijst });
    }
    const b = req.method === "POST" ? await readJson() : null;
    const naam = String(b?.gebruiker || "").trim().toLowerCase();
    if (path === "/beheer/reset" && req.method === "POST") {
      const rec = NAME_RE.test(naam) ? await us.get(`u/${naam}`, { type: "json" }) : null;
      if (!rec) return json({ fout: "Gebruiker niet gevonden" }, 404);
      const tijdelijk = randomBytes(9).toString("base64url"); // 12 tekens
      await us.setJSON(`u/${naam}`, { ...rec, hash: hashPassword(tijdelijk), v: (rec.v || 0) + 1, wijzigen: true });
      return json({ gebruiker: naam, tijdelijk });
    }
    if (path === "/beheer/verwijder" && req.method === "POST") {
      const rec = NAME_RE.test(naam) ? await us.get(`u/${naam}`, { type: "json" }) : null;
      if (!rec) return json({ fout: "Gebruiker niet gevonden" }, 404);
      await us.delete(`u/${naam}`);
      if (b.ookGegevens) await getStore("cv-data").delete(`user/${naam}`);
      return json({ ok: true });
    }
    return json({ fout: "Niet gevonden" }, 404);
  }
  if (me.admin) return path === "/data" && req.method === "GET" ? json({ beheer: true }) : json({ fout: "Niet gevonden" }, 404);
  const user = me.naam;

  if (path === "/wachtwoord" && req.method === "POST") {
    const b = await readJson(); if (!b) return json({ fout: "Ongeldig verzoek" }, 400);
    const us = userStore();
    const rec = await us.get(`u/${user}`, { type: "json" });
    if (!rec || !checkPassword(rec.hash, String(b.oud || ""))) { await traag(); return json({ fout: "Het huidige wachtwoord klopt niet." }, 401); }
    const nieuw = String(b.nieuw || "");
    if (nieuw.length < MIN_PW) return json({ fout: `Het nieuwe wachtwoord moet minstens ${MIN_PW} tekens hebben.` }, 400);
    const v = (rec.v || 0) + 1;
    await us.setJSON(`u/${user}`, { ...rec, hash: hashPassword(nieuw), v, wijzigen: false });
    return json({ ok: true }, 200, { "set-cookie": cookie(makeToken(user, v), TTL) });
  }

  const store = getStore("cv-data");
  const key = `user/${user}`;

  if (path === "/data" && req.method === "GET") {
    const d = await store.get(key, { type: "json" });
    return json({ gebruiker: user, wijzigen: me.wijzigen, data: d || null });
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
