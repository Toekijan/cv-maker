# CV Maker: waar we gebleven zijn (3 december 2026)

## Klaar
- Cv-gegevens en eigen formats worden per gebruiker op de server bewaard (Netlify Function `netlify/functions/api.mjs` + Netlify Blobs).
- Inloggen met gebruikersnaam en wachtwoord. Er is geen registratiescherm: alleen accounts in `CV_USERS` kunnen inloggen.
- Vrij tussen de stappen springen via de stappenbalk, met een waarschuwing op "Jouw cv" als naam of e-mailadres ontbreekt.
- Alles staat gecommit en gepusht op GitHub in de branch `ontwikkeling` (2 commits voor op `main`).
  Repo: https://github.com/Toekijan/cv-maker

## Nog te doen (in deze volgorde)
1. **Accounts maken** (max. 5 personen). Kies eerst de gebruikersnamen en typ dan in Claude Code:
   `! node scripts/maak-gebruikers.mjs naam1 naam2 naam3 naam4 naam5`
   Het script vraagt per naam een wachtwoord (min. 10 tekens) en print `CV_USERS=...` en `SESSION_SECRET=...`.
   Schrijf de wachtwoorden zelf op: ze zijn daarna niet meer terug te zien.
2. **Merge** `ontwikkeling` naar `main` (via een pull request op GitHub).
3. **Netlify**: site importeren vanuit de GitHub-repo (de instellingen staan in `netlify.toml`).
4. In Netlify bij Site configuration > Environment variables: `CV_USERS` (alleen de JSON-waarde vanaf `{`) en `SESSION_SECRET` toevoegen.
5. Opnieuw deployen (Deploys > Trigger deploy), inloggen en testen, daarna de link met gebruikersnaam en wachtwoord delen.

Optioneel: een harde limiet van 5 accounts in `scripts/maak-gebruikers.mjs`.

## Lokaal testen
`npx netlify-cli dev --offline --port 8888` in deze map, daarna http://localhost:8888
Testaccounts staan in `.env` (staat niet in git): `test1` / `testwachtwoord1` en `test2` / `testwachtwoord2`.

## Goed om te weten
- Wachtwoord wijzigen of iemand toevoegen of intrekken: stap 1 opnieuw doen en `CV_USERS` in Netlify vervangen.
- Een nieuwe `SESSION_SECRET` logt iedereen uit.
- Twee apparaten tegelijk met hetzelfde account: de laatste opslag wint.
