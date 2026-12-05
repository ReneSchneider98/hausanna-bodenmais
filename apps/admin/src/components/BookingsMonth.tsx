import { useState } from 'react';
import { type Booking, nightsBetween } from '@hausanna/shared';
import { type DayCell, formatDate, WEEKDAYS_SHORT } from '../lib/dates.ts';
import { guestName, SOURCE_LABEL } from '../lib/labels.ts';
import { MonthGrid } from './MonthOverview.tsx';

interface Props {
  accommodations: { id: string; name: string }[];
  bookings: Booking[];
  days: DayCell[];
  today: string;
  onSelect: (b: Booking) => void;
}

/**
 * Wie „Buchungen“ in Booking.com Pulse: ein Monatskalender für alle Unterkünfte mit Punkten
 * für Anreisen (blau) und Abreisen (grau). Darunter, was am gewählten Tag passiert.
 * Sperren zählen nicht – hier geht es um Gäste.
 */
export function BookingsMonth({ accommodations, bookings, days, today, onSelect }: Props) {
  const inMonth = (date: string) => days.some((d) => d.date === date);
  const [chosen, setChosen] = useState<string | null>(null);
  const date = chosen && inMonth(chosen) ? chosen : inMonth(today) ? today : days[0]!.date;

  const guests = bookings.filter((b) => b.source !== 'blocked');
  const accName = (id: string) => accommodations.find((a) => a.id === id)?.name ?? '';
  const sortAcc = (a: Booking, b: Booking) =>
    accommodations.findIndex((x) => x.id === a.accommodationId) -
    accommodations.findIndex((x) => x.id === b.accommodationId);

  const arrivals = guests.filter((b) => b.arrival === date).sort(sortAcc);
  const departures = guests.filter((b) => b.departure === date).sort(sortAcc);
  const staying = guests.filter((b) => b.arrival < date && date < b.departure).sort(sortAcc);
  const weekday = WEEKDAYS_SHORT[new Date(`${date}T00:00:00Z`).getUTCDay()];

  const row = (b: Booking, info: string) => (
    <button key={b.id} type="button" className="bm-item" onClick={() => onSelect(b)}>
      <span className={`bm-src src-${b.source}`} aria-hidden />
      <span className="bm-item-text">
        <strong>{accName(b.accommodationId)}</strong>
        <span className="muted small">
          {guestName(b.guest, b.source)} · {SOURCE_LABEL[b.source]} · {info}
        </span>
      </span>
      <span aria-hidden className="muted">
        ›
      </span>
    </button>
  );

  const section = (title: string, list: Booking[], info: (b: Booking) => string) =>
    list.length ? (
      <div className="bm-section">
        <h4>
          {title} ({list.length})
        </h4>
        {list.map((b) => row(b, info(b)))}
      </div>
    ) : null;

  const nights = (b: Booking) => {
    const n = nightsBetween(b.arrival, b.departure);
    return `${n} ${n === 1 ? 'Nacht' : 'Nächte'}`;
  };

  return (
    <div className="bm">
      <div className="bm-cal">
        <MonthGrid
          days={days}
          label="Anreisen und Abreisen"
          renderDay={(d) => {
            const arr = guests.some((b) => b.arrival === d.date);
            const dep = guests.some((b) => b.departure === d.date);
            return (
              <button
                key={d.date}
                type="button"
                className={[
                  'bm-day',
                  d.date === date ? 'selected' : '',
                  d.date === today ? 'today' : '',
                  d.date < today ? 'past' : '',
                ].join(' ')}
                aria-pressed={d.date === date}
                aria-label={`${formatDate(d.date)}${arr ? ', Anreisen' : ''}${dep ? ', Abreisen' : ''}`}
                onClick={() => setChosen(d.date)}
              >
                <span>{d.day}</span>
                <span className="bm-dots" aria-hidden>
                  {arr ? <i className="arr" /> : null}
                  {dep ? <i className="dep" /> : null}
                </span>
              </button>
            );
          }}
        />
        <div className="bm-legend muted small">
          <span>
            <i className="arr" /> Anreise
          </span>
          <span>
            <i className="dep" /> Abreise
          </span>
        </div>
      </div>

      <div className="bm-day-detail">
        <h3>
          {weekday} {formatDate(date)}
          {date === today ? ' · heute' : ''}
        </h3>
        {section('Anreisen', arrivals, nights)}
        {section('Abreisen', departures, (b) => `seit ${formatDate(b.arrival).slice(0, 6)}`)}
        {section('Belegt', staying, (b) => `bis ${formatDate(b.departure).slice(0, 6)}`)}
        {!arrivals.length && !departures.length ? (
          <p className="muted">
            {date === today ? 'Heute' : 'An diesem Tag'} reisen keine Gäste an oder ab.
          </p>
        ) : null}
      </div>
    </div>
  );
}
