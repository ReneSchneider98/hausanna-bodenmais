import type { ReactNode } from 'react';
import { addDays, type Booking } from '@hausanna/shared';
import { type DayCell, formatDate } from '../lib/dates.ts';
import { guestName, SOURCE_LABEL } from '../lib/labels.ts';

export const WEEK_HEADER = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Spalte im Mo–So-Raster (0 = Montag) */
export const weekCol = (d: DayCell) => (d.weekday + 6) % 7;

/** Monatsraster Mo–So mit Leerfeldern vor dem 1. – Inhalt jedes Tages liefert renderDay. */
export function MonthGrid({
  days,
  renderDay,
  label,
}: {
  days: DayCell[];
  renderDay: (d: DayCell) => ReactNode;
  label: string;
}) {
  return (
    <div className="mgrid" role="grid" aria-label={label}>
      {WEEK_HEADER.map((w) => (
        <div key={w} className="mgrid-wd">
          {w}
        </div>
      ))}
      {Array.from({ length: weekCol(days[0]!) }, (_, i) => (
        <div key={`e${i}`} />
      ))}
      {days.map(renderDay)}
    </div>
  );
}

interface Props {
  accommodations: { id: string; name: string }[];
  bookings: Booking[];
  days: DayCell[];
  today: string;
  onSelect: (b: Booking) => void;
  onCreate: (accommodationId: string, arrival: string) => void;
}

/**
 * Monatsübersicht wie „Verfügbarkeit“ in Booking.com Pulse: je Unterkunft ein kleiner
 * Monatskalender (grün frei, gelb belegt, rot schraffiert gesperrt). Tippen auf einen freien
 * Tag legt eine Buchung an, auf einen belegten öffnet sie.
 */
export function MonthOverview({
  accommodations,
  bookings,
  days,
  today,
  onSelect,
  onCreate,
}: Props) {
  const first = days[0]!.date;
  const last = days.at(-1)!.date;
  return (
    <div className="mo-grid">
      {accommodations.map((acc) => {
        const own = bookings.filter((b) => b.accommodationId === acc.id);
        const on = (date: string) => own.find((b) => b.arrival <= date && date < b.departure);
        const freeNights = days.filter((d) => d.date >= today && !on(d.date)).length;
        return (
          <section key={acc.id} className="mo-card" aria-label={acc.name}>
            <header className="mo-head">
              <h3>{acc.name}</h3>
              <span className="muted small">
                {freeNights} {freeNights === 1 ? 'Nacht' : 'Nächte'} frei
              </span>
            </header>
            <MonthGrid
              days={days}
              label={`Belegung ${acc.name}`}
              renderDay={(d) => {
                const b = on(d.date);
                // Balken abrunden: Anreise/letzte Nacht sowie Zeilen- und Monatsgrenzen
                const col = weekCol(d);
                const starts = b && (b.arrival === d.date || d.date === first || col === 0);
                const ends =
                  b && (addDays(d.date, 1) === b.departure || d.date === last || col === 6);
                return (
                  <button
                    key={d.date}
                    type="button"
                    className={[
                      'mo-day',
                      b ? (b.source === 'blocked' ? 'blocked' : 'booked') : 'free',
                      b?.status === 'pending' ? 'pending' : '',
                      starts ? 'starts' : '',
                      ends ? 'ends' : '',
                      d.date === today ? 'today' : '',
                      d.date < today ? 'past' : '',
                    ].join(' ')}
                    title={
                      b
                        ? `${guestName(b.guest, b.source)} · ${SOURCE_LABEL[b.source]} · ${formatDate(b.arrival)} – ${formatDate(b.departure)}`
                        : undefined
                    }
                    aria-label={`${acc.name}, ${formatDate(d.date)}: ${
                      b ? `belegt (${guestName(b.guest, b.source)})` : 'frei'
                    }`}
                    onClick={() => (b ? onSelect(b) : onCreate(acc.id, d.date))}
                  >
                    {d.day}
                  </button>
                );
              }}
            />
          </section>
        );
      })}
    </div>
  );
}
