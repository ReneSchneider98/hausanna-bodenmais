# Beds24 einrichten (Booking.com + Airbnb in Echtzeit)

> Menünamen bei Beds24 können sich leicht ändern. Im Zweifel die Beds24-Hilfe zur „API V2“ nutzen.
> Der Adapter ist gegen die Beds24-API-v2-Spezifikation (apiV2.yaml) geprüft, aber noch nicht gegen
> ein echtes Konto. **Vor dem Aktivieren der Portale einmal testen (Phase A, Schritt 8).**

## Überblick

```
Webseite (Master) ──API──► Beds24 ──► Booking.com
        ▲                      └────► Airbnb
        └──── Webhook + Abgleich alle 5 Min. ◄──
```

> ⚠️ **Preise:** Unsere Webseite meldet nur **Buchungen und Sperren** an Beds24, keine Preise.
> Sobald Booking.com/Airbnb über Beds24 laufen, kommen die Preise dort **aus Beds24**
> (Booking.com ersetzt beim Aktivieren seine Preise durch die aus Beds24; im Extranet lassen sie
> sich dann nicht mehr ändern). Preise für die Portale also in Beds24 pflegen.

## Phase A – Vorbereiten (ohne Risiko, Portale noch nicht aktiv)

| #   | Wo             | Was                                                                                                                                                                                                                                                                                                                                      |
| --- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Beds24         | Konto anlegen (Inhaberin), Unterkunft „Haus Anna“ mit 5 Zimmern (Rooms) anlegen                                                                                                                                                                                                                                                          |
| 2   | Beds24         | Preise je Zimmer anlegen (ohne Preise zeigt Beds24 keine Verfügbarkeit)                                                                                                                                                                                                                                                                  |
| 3   | Beds24         | **Settings → Marketplace → API** (direkt: `https://beds24.com/control3.php?pagetype=apiv2`): Invite-Code erzeugen. Fehlt der Menüpunkt, schaltet ihn der Beds24-Support frei. Scopes: **bookings** (lesen + schreiben), **bookings-personal**, **properties** (lesen). Scopes lassen sich später nicht ändern. Der Code gilt 24 Stunden. |
| 4   | Server         | Invite-Code gegen einen Refresh-Token tauschen (siehe unten)                                                                                                                                                                                                                                                                             |
| 5   | Server         | In `/etc/hausanna/api.env`: `CHANNEL_PROVIDER=beds24`, `BEDS24_REFRESH_TOKEN=…`, dann `systemctl restart hausanna-api`                                                                                                                                                                                                                   |
| 6   | Admin → Kanäle | Je Unterkunft die **Beds24-Room-ID** eintragen und „aktiv“ einschalten                                                                                                                                                                                                                                                                   |
| 7   | Beds24         | **Settings → Properties → Access → Booking Webhook**: URL eintragen (siehe unten)                                                                                                                                                                                                                                                        |
| 8   | Test           | Im Admin eine Sperre in der Zukunft anlegen → erscheint im Beds24-Kalender? → in Beds24 eine Testbuchung anlegen → erscheint im Admin? → beides stornieren                                                                                                                                                                               |

## Phase B – Umstellungstag (alles am selben Tag)

Solange die alte WordPress-Seite Buchungen annimmt und ihren Kalender per iCal mit den Portalen
abgleicht, darf Beds24 die Portale **nicht** steuern – sonst gibt es zwei Wahrheiten.

| #   | Wo                  | Was                                                                                                                                                                                                                                |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | WordPress / Portale | iCal-Abgleich der alten Seite mit Booking.com und Airbnb entfernen (Beds24: „iCal oder API, nicht beides für dasselbe Zimmer“)                                                                                                     |
| 2   | Booking.com         | Extranet → **Account → Connectivity Provider** → Beds24 wählen, „Reservations“ **und** „Rates and Availability“ anhaken                                                                                                            |
| 3   | Beds24              | Booking.com: Hotel-ID, Zimmer zuordnen („Get Codes“), Raten zuordnen → **„Import Existing Bookings“** (je 10, wiederholen) → Preise prüfen → **Activate Connection**                                                               |
| 4   | Beds24              | Airbnb: **Settings → Channel Manager → Airbnb → Accounts** verbinden (nur die Inhaberin, keine Co-Hosts; nur Sofortbuchung) → Zimmer zuordnen → **„Import existing bookings“**. Gesperrte Tage aus Airbnb werden nicht übernommen. |
| 5   | Admin               | „Jetzt abgleichen“ → alle Portal-Buchungen erscheinen im Kalender. Meldungen im Dashboard prüfen (DOPPELBUCHUNG?)                                                                                                                  |
| 6   | IONOS               | Hauptdomain auf den neuen Server umstellen, alte Seite abschalten                                                                                                                                                                  |

## Refresh-Token holen (Phase A, Schritt 4)

```bash
curl -s -H "code: <INVITE_CODE>" https://api.beds24.com/v2/authentication/setup
```

Die Antwort enthält `refreshToken` → in `BEDS24_REFRESH_TOKEN` eintragen. Der Invite-Code ist danach
verbraucht. Ein Refresh-Token verfällt, wenn er 30 Tage nicht benutzt wird (der Abgleich alle 5 Min.
hält ihn aktiv).

## Webhook (Phase A, Schritt 7)

Damit Buchungen von Booking.com/Airbnb sofort (statt nach max. 5 Minuten) ankommen:

```
https://hausanna-bodenmais.de/api/channels/beds24/webhook?secret=<BEDS24_WEBHOOK_SECRET>
```

(Bis zur Domain-Umstellung: `https://dev.hausanna-bodenmais.de/…`.) Das Geheimnis steht in
`/etc/hausanna/api.env` (wird von `install.sh` erzeugt).

## Wechsel von WordPress

Booking.com-Buchungen, die aus WordPress (iCal) importiert wurden, werden beim ersten Beds24-Abgleich
automatisch übernommen (gleiche Unterkunft + gleiche Daten), nicht als Doppelbuchung gemeldet.
Werden sie beim WordPress-Import ausgelassen (`--skip-source booking_com`), kommen sie stattdessen
direkt aus Beds24 – vorausgesetzt, dort wurde „Import Existing Bookings“ ausgeführt.

## Was passiert bei Problemen?

| Situation                                        | Verhalten                                                                                                                        |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Beds24 nicht erreichbar                          | Buchung auf der Webseite klappt trotzdem, Status „Kanal: fehlgeschlagen“, wird automatisch erneut gesendet, Meldung im Dashboard |
| Booking.com meldet Buchung für belegten Zeitraum | Keine stille Übernahme: rote Meldung **DOPPELBUCHUNG** im Dashboard                                                              |
| Gast storniert auf Booking.com/Airbnb            | Buchung wird beim nächsten Abgleich storniert, Zeitraum wieder frei                                                              |
| Refresh-Token ungültig                           | Rote Meldung „Beds24-Login fehlgeschlagen“                                                                                       |
