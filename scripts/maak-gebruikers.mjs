// Gebruik: node scripts/maak-gebruikers.mjs naam1 naam2
// Vraagt per naam een wachtwoord en print de waarden voor Netlify.
import { scryptSync, randomBytes } from "node:crypto";
import readline from "node:readline";

const namen = process.argv.slice(2).map((n) => n.trim().toLowerCase()).filter(Boolean);
if (!namen.length) { console.error("Gebruik: node scripts/maak-gebruikers.mjs naam1 naam2"); process.exit(1); }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const vraag = (q) => new Promise((r) => rl.question(q, r));
const out = {};
for (const n of namen) {
  const pw = await vraag(`Wachtwoord voor ${n} (min. 10 tekens): `);
  if (pw.length < 10) { console.error("Te kort."); process.exit(1); }
  const salt = randomBytes(16);
  out[n] = `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 64).toString("hex")}`;
}
rl.close();
console.log("\nCV_USERS=" + JSON.stringify(out));
console.log("SESSION_SECRET=" + randomBytes(32).toString("hex"));
console.log("\nZet beide als omgevingsvariabelen in Netlify (Site configuration > Environment variables).");
