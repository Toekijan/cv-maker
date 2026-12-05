# CV Maker

Eén `index.html` plus een Netlify Function (`netlify/functions/api.mjs`) voor accounts en opslag per gebruiker (Netlify Blobs).

## Hoe accounts werken

- Gebruikers maken zelf een account met een zelfgekozen gebruikersnaam en wachtwoord (min. 10 tekens).
  Daarvoor hebben ze de **uitnodigingscode** nodig, die jij deelt.
- Wachtwoorden worden versleuteld (scrypt) bewaard en zijn voor niemand leesbaar, ook niet voor de beheerder.
- **Beheer**: log in met gebruikersnaam `beheer` en het wachtwoord uit `ADMIN_PASSWORD`. Je ziet dan alle
  gebruikersnamen en kunt een wachtwoord resetten (er verschijnt een tijdelijk wachtwoord, dat de gebruiker
  bij het inloggen direct vervangt door een eigen wachtwoord) of een account verwijderen.
- Ingelogde gebruikers kunnen zelf hun wachtwoord wijzigen (knop "Wachtwoord wijzigen").

## Omgevingsvariabelen (Netlify: Site configuration → Environment variables)

| Naam | Betekenis |
| --- | --- |
| `SESSION_SECRET` | Lange willekeurige tekst (min. 16 tekens) voor de inlogsessies. Wijzigen logt iedereen uit. |
| `INVITE_CODE` | Uitnodigingscode die nodig is om een account te maken. |
| `ADMIN_PASSWORD` | Wachtwoord van het beheeraccount `beheer`. |

## Lokaal testen

`npx netlify-cli dev --offline --port 8888` met de drie variabelen hierboven in een `.env`-bestand
(staat niet in git), daarna http://localhost:8888.
