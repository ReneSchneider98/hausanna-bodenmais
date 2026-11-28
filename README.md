# Haus Anna Bodenmais – Webseite

Neubau von [hausanna-bodenmais.de](https://hausanna-bodenmais.de/) (bisher WordPress + Divi + MotoPress Hotel Booking).

- **Öffentlicher Teil:** Design 1:1 wie die bisherige Seite
- **Admin-Panel:** neu (Dashboard, Unterkünfte, Kalender, Kanäle, Benutzer, Design)
- **Buchungen:** Unser Backend ist die **Single Source of Truth**. Booking.com und Airbnb werden über **Beds24** in Echtzeit synchronisiert.

---

## Architektur

```mermaid
flowchart TD
    Web[Öffentliche Seite<br/>React] --> API
    Admin[Admin-Panel<br/>React] --> API
    API[NestJS API<br/>hexagonal · Master für Buchungen] --> PG[(PostgreSQL<br/>Unterkünfte, Preise,<br/>Buchungen, Nutzer)]
    API --> MDB[(MongoDB<br/>Logs, Design, Inhalte)]
    API --> Port{{Channel-Port}}
    Port --> Beds24[Beds24-Adapter]
    Beds24 --> BDC[Booking.com]
    Beds24 --> ABB[Airbnb]
```

| Teil                        | Technik                                                                      |
| --------------------------- | ---------------------------------------------------------------------------- |
| Frontend (Webseite + Admin) | TypeScript, React                                                            |
| Backend                     | TypeScript, NestJS, hexagonale Architektur (Ports & Adapter)                 |
| Datenbanken                 | PostgreSQL (Buchungen, Unterkünfte, Nutzer), MongoDB (Logs, Design, Inhalte) |
| Kanal-Anbindung             | Beds24 API + Webhooks → Booking.com & Airbnb                                 |
| Server                      | IONOS VPS, AlmaLinux 10, Nginx, Let's Encrypt                                |

### Buchungsablauf

| Wo bucht der Gast?       | Was passiert                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Webseite**             | Backend speichert die Buchung → meldet sie an Beds24 → Booking.com und Airbnb sind in Sekunden gesperrt → Gast bekommt sofort die Bestätigung |
| **Booking.com / Airbnb** | Beds24 sperrt den anderen Kanal sofort → Webhook an unser Backend → Buchung erscheint im Kalender                                             |

> ⚠️ **Regel:** Buchungen, Sperren und Unterkünfte werden **nur im Admin-Panel** geändert, nie direkt in Beds24, Booking.com oder Airbnb. Sonst gibt es zwei „Wahrheiten“.
> **Ausnahme Preise:** Die Webseiten-Preise stehen im Admin. Die Preise für Booking.com und Airbnb kommen bei aktiver Anbindung aus **Beds24** und werden dort gepflegt (siehe [docs/beds24.md](docs/beds24.md)).

---

## Benötigte Anbieter & Kosten

| Anbieter              | Wofür                                                                                                            | Kosten / Monat           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **IONOS VPS**         | Server (AlmaLinux 10). Gebucht: **VPS Linux L+** (8 GB RAM). Mind. 4 GB RAM, da Postgres + MongoDB + Node laufen | lt. IONOS-Vertrag ¹      |
| **Beds24**            | Channel-Manager: Echtzeit-Sync mit Booking.com und Airbnb                                                        | ca. **32–36 €** ²        |
| IONOS Domain + E-Mail | `hausanna-bodenmais.de`, `info@…`, Versand der Buchungsmails (SMTP)                                              | bestehender Vertrag ³    |
| Let's Encrypt         | SSL-Zertifikat                                                                                                   | 0 €                      |
| GitHub                | Code, CI                                                                                                         | 0 €                      |
| **Summe (laufend)**   |                                                                                                                  | **Server + ca. 32–36 €** |

**Nicht in der Summe:** Provisionen der Portale pro Buchung, die bei der Vermieterin anfallen (Booking.com üblicherweise ca. 15 %, Airbnb je nach Gebührenmodell). Buchungen über die eigene Webseite sind **provisionsfrei**.

¹ IONOS gibt „ab“-Preise oft für 24 Monate Laufzeit an. Preis beim Abschluss prüfen.
² Laut [Preisseite](https://beds24.com/pricing.html) (Stand 28.11.2026), zzgl. MwSt.: Konto 14,90 € + 3,00 € je Zimmer + 0,65 € je Verbindung (Zimmertyp × Portal). Für 5 Wohnungen und 2 Portale: ca. 32,50 € (2 Zimmertypen) bis 36,40 € (5 Zimmertypen). Ohne Vertragsbindung. Die frühere Schätzung „ca. 11 €“ war falsch.
³ Läuft schon für die bisherige Seite. Prüfen, ob er nach dem Umzug weiterläuft (WordPress-Hosting kann gekündigt werden).

---

## Neue Unterkunft hinzufügen

**Zusätzliche Kosten:** ca. **+3,00 € je Zimmer und +0,65 € je Portal-Verbindung pro Monat** bei Beds24 (zzgl. MwSt.). Der Server bleibt gleich.

| #   | Wo                                  | Was                                                                                                                                                                                                                                         |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Admin-Panel → Unterkünfte → Neu** | Name, Größe, max. Personen, Ausstattung, Beschreibung, Fotos, Preise/Saisons, Mindestaufenthalt anlegen. Erscheint danach automatisch auf der Webseite und im Menü (erst auf „Veröffentlicht“ stellen, wenn die Schritte 2–5 erledigt sind) |
| 2   | **Booking.com Extranet**            | Neuen Zimmertyp bzw. neue Unterkunft anlegen                                                                                                                                                                                                |
| 3   | **Airbnb**                          | Neues Inserat anlegen                                                                                                                                                                                                                       |
| 4   | **Beds24**                          | Neue Unterkunft (Room) anlegen und mit dem Booking.com-Zimmer und dem Airbnb-Inserat verknüpfen (Mapping)                                                                                                                                   |
| 5   | **Admin-Panel → Kanäle**            | Beds24-Room-ID bei der neuen Unterkunft eintragen, Kanäle aktivieren                                                                                                                                                                        |
| 6   | **Test**                            | Im Admin einen Testzeitraum sperren und prüfen, ob er bei Booking.com und Airbnb gesperrt ist. Danach wieder freigeben                                                                                                                      |
| 7   | **Admin-Panel → Unterkünfte**       | Auf „Veröffentlicht“ stellen                                                                                                                                                                                                                |

> Unterkunft **entfernen:** im Admin auf „Archiviert“ stellen (bestehende Buchungen bleiben erhalten), danach bei Beds24, Booking.com und Airbnb deaktivieren.

---

## Umsetzungsplan

| Phase | Inhalt                                                                             | Status                                   |
| ----- | ---------------------------------------------------------------------------------- | ---------------------------------------- |
| 0     | Setup: Monorepo (pnpm), Docker Compose (Postgres + MongoDB), Linting, CI           | ✅                                       |
| 1     | Backend-Kern: Unterkünfte, Preise/Saisons, Verfügbarkeit, Buchungen, Login/Rollen  | ✅                                       |
| 2     | Öffentliche Seite 1:1 + Buchungsformular                                           | ✅                                       |
| 3     | Admin: Dashboard (Nachrichten, Infos, Fehler), Unterkünfte, Kalender, Benutzer     | ✅                                       |
| 4     | Channel-Port + Beds24-Adapter (Booking.com, Airbnb)                                | ✅                                       |
| 5     | Design-Seite: Farben, Fonts, Logo, Bilder, Texte                                   | ✅                                       |
| 6     | Go-Live: Daten aus WordPress/MotoPress migrieren, Server einrichten, DNS umstellen | 🟡 Import + Skripte fertig, Server fehlt |

Details zur Analyse der bisherigen Seite: [docs/analyse-bestehende-seite.md](docs/analyse-bestehende-seite.md)
Getroffene Entscheidungen: [docs/entscheidungen.md](docs/entscheidungen.md)
Server einrichten: [docs/deployment-almalinux.md](docs/deployment-almalinux.md)
Beds24 einrichten: [docs/beds24.md](docs/beds24.md)
Design-Vorgaben: [docs/design-spec.md](docs/design-spec.md)

---

## Lokal testen (Schritt für Schritt)

**Voraussetzungen:** Node.js 22, pnpm 10 (`corepack enable`), Docker Desktop

```bash
pnpm install
cp .env.example apps/api/.env      # Login steht in ADMIN_EMAIL / ADMIN_PASSWORD
pnpm db:up                         # Postgres + MongoDB in Docker
```

**Daten aus WordPress übernehmen** (Export-XML + entpackter `wp-content/uploads`-Ordner):

```bash
pnpm import:wordpress --xml data/wordpress-export.xml --uploads data/wp-uploads
```

> `data/` ist in `.gitignore` – Exporte enthalten Gästedaten und kommen **nie** ins Repo.
> Windows-Beispiel: `--uploads D:\AI_Workspace\uploads\uploads`

```bash
pnpm dev                           # API, Webseite und Admin starten
```

| Was         | Adresse                          |
| ----------- | -------------------------------- |
| Webseite    | http://localhost:5173            |
| Admin-Panel | http://localhost:5174/admin/     |
| API-Status  | http://localhost:3000/api/health |

Mails werden lokal **nicht** verschickt, sondern in MongoDB (`mail_outbox`) gespeichert.

## Entwicklung

**Voraussetzungen:** Node.js 22 (siehe `.nvmrc`), pnpm 10, Docker

```bash
pnpm install
cp .env.example apps/api/.env   # optional, Standardwerte passen für lokal
pnpm db:up                      # Postgres + MongoDB starten
pnpm dev                        # API, Webseite und Admin gleichzeitig
```

| App            | URL (lokal)                      | Ordner       |
| -------------- | -------------------------------- | ------------ |
| Webseite (SSR) | http://localhost:5173            | `apps/web`   |
| Admin-Panel    | http://localhost:5174            | `apps/admin` |
| API            | http://localhost:3000/api        | `apps/api`   |
| Health-Check   | http://localhost:3000/api/health |              |

| Befehl           | Was                             |
| ---------------- | ------------------------------- |
| `pnpm lint`      | oxlint                          |
| `pnpm format`    | Prettier                        |
| `pnpm typecheck` | TypeScript-Prüfung aller Pakete |
| `pnpm test`      | Unit- und E2E-Tests (Vitest)    |
| `pnpm build`     | alles bauen                     |

### Ordnerstruktur

```
apps/
  api/      NestJS, hexagonal: src/modules/<bereich>/{domain,application,infrastructure,presentation}
  web/      Öffentliche Seite (React Router, Server-Side Rendering für SEO)
  admin/    Admin-Panel (React + Vite)
packages/
  shared/   Gemeinsame Typen und Zod-Schemas
docs/       Analyse, Entscheidungen
```

> Private Exporte (WordPress-XML mit Gästedaten, Fotos) gehören in `data/`. Der Ordner ist in `.gitignore` und wird nie committet.
