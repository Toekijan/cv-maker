# CV Maker: waar we gebleven zijn (5 december 2026)

## Klaar
- Cv-gegevens en eigen formats worden per gebruiker op de server bewaard (Netlify Function `netlify/functions/api.mjs` + Netlify Blobs).
- Gebruikers maken zelf een account (gebruikersnaam + wachtwoord) met een uitnodigingscode. Geen limiet op het aantal accounts.
- Beheerpagina (inloggen als `beheer`): alle gebruikersnamen zien, wachtwoord resetten (tijdelijk wachtwoord, gebruiker kiest daarna een eigen), account verwijderen.
- Gebruikers kunnen zelf hun wachtwoord wijzigen.
- Volgorde van onderdelen aanpassen op het scherm "Jouw cv" (geldt voor alle opmaken en Word).
- Werkervaring en opleidingen sorteren (nieuwste/oudste eerst) of handmatig met pijltjes.
- Kleuren, lettertype en indeling (o.a. welke onderdelen in de zijbalk) aanpassen voor alle opmaken, ook de 3 standaardopmaken (opgeslagen als eigen format).
- Vrij tussen de stappen springen, met een waarschuwing op "Jouw cv" als naam of e-mailadres ontbreekt.
- Lokaal getest (API en schermen). Repo: https://github.com/Toekijan/cv-maker

## Nog te doen (in deze volgorde)
1. **Merge** de pull request van `ontwikkeling` naar `main` (staat klaar op GitHub).
2. **Netlify**: site importeren vanuit de GitHub-repo (de instellingen staan in `netlify.toml`).
3. Bij Site configuration > Environment variables toevoegen: `SESSION_SECRET` (lange willekeurige tekst),
   `INVITE_CODE` (code die je met gebruikers deelt) en `ADMIN_PASSWORD` (jouw beheerwachtwoord).
4. Deployen, inloggen als `beheer`, een testaccount maken, daarna de link plus uitnodigingscode delen.

## Lokaal testen
`npx netlify-cli dev --offline --port 8888` in deze map, daarna http://localhost:8888
Variabelen staan in `.env` (staat niet in git): uitnodigingscode `testcode123`, beheer = `beheer` / `beheerwachtwoord1`.

## Goed om te weten
- Een nieuwe `SESSION_SECRET` logt iedereen uit. Een reset door de beheerder logt alleen die gebruiker uit.
- Twee apparaten tegelijk met hetzelfde account: de laatste opslag wint.
- Wachtwoorden zijn niet leesbaar, ook niet voor de beheerder: alleen resetten kan.
- Er is nog geen rem op het aantal registratiepogingen per IP; de uitnodigingscode beschermt tegen vreemden.
