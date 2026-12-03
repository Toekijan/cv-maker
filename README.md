# CV Maker

Eén `index.html` plus een Netlify Function (`netlify/functions/api.mjs`) voor inloggen en opslag per gebruiker (Netlify Blobs).

## Accounts instellen (eenmalig)

1. `node scripts/maak-gebruikers.mjs naam1 naam2` (vraagt per persoon een wachtwoord, min. 10 tekens).
2. Zet de uitvoer `CV_USERS=...` en `SESSION_SECRET=...` als omgevingsvariabelen in Netlify
   (Site configuration → Environment variables) en deploy opnieuw.
3. Wachtwoord wijzigen = stap 1 en 2 opnieuw uitvoeren. Een nieuwe `SESSION_SECRET` logt iedereen uit.

Er is bewust geen registratiescherm: alleen de accounts in `CV_USERS` kunnen inloggen.

## Lokaal testen

`npx netlify dev` (met `CV_USERS` en `SESSION_SECRET` in een `.env`-bestand).
