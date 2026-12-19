import { Matchday, MatchdayStatus } from './rugby.models';

// Every deadline is defined in French time, whatever the timezone of the
// machine running the code (UTC on Lambda, anything in a browser). Shared by
// the API (which enforces it) and the frontend (which only displays it) so
// the two can never drift apart again.
export const MATCHDAY_TIMEZONE = 'Europe/Paris';
export const PREDICTION_DEADLINE_HOUR = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

const parisFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: MATCHDAY_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// Offset (in ms) between Paris wall-clock time and UTC at a given instant:
// +1h in winter, +2h in summer.
function parisOffsetMs(instant: number): number {
  const parts = Object.fromEntries(
    parisFormatter
      .formatToParts(new Date(instant))
      .map(({ type, value }) => [type, Number(value)]),
  );
  const asIfUtc = Date.UTC(
    parts['year'],
    parts['month'] - 1,
    parts['day'],
    parts['hour'],
    parts['minute'],
    parts['second'],
  );
  return asIfUtc - Math.floor(instant / 1000) * 1000;
}

// UTC instant of a Paris wall-clock time. The hours used here (00:00 and
// 14:00) never fall inside a DST transition (those happen at 02:00/03:00), so
// a single offset correction is exact.
function parisTimeToInstant(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
): number {
  const asIfUtc = Date.UTC(year, monthIndex, day, hour);
  return asIfUtc - parisOffsetMs(asIfUtc - parisOffsetMs(asIfUtc));
}

export interface PredictionWindow {
  /** Monday 00:00 (Paris) of the match week. */
  opensAt: Date;
  /** Saturday 14:00 (Paris) of the match week. */
  closesAt: Date;
}

export function getPredictionWindow(matchday: Matchday): PredictionWindow {
  // `date` is a calendar date (YYYY-MM-DD): read it as such, in UTC, so the
  // weekday never depends on the local timezone.
  const [year, month, day] = matchday.date.slice(0, 10).split('-').map(Number);
  const matchDate = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (matchDate.getUTCDay() + 6) % 7;
  const monday = new Date(matchDate.getTime() - daysSinceMonday * DAY_MS);
  const saturday = new Date(monday.getTime() + 5 * DAY_MS);

  return {
    opensAt: new Date(
      parisTimeToInstant(
        monday.getUTCFullYear(),
        monday.getUTCMonth(),
        monday.getUTCDate(),
        0,
      ),
    ),
    closesAt: new Date(
      parisTimeToInstant(
        saturday.getUTCFullYear(),
        saturday.getUTCMonth(),
        saturday.getUTCDate(),
        PREDICTION_DEADLINE_HOUR,
      ),
    ),
  };
}

export function getMatchdayStatus(
  matchday: Matchday,
  now: Date = new Date(),
): MatchdayStatus {
  const { opensAt, closesAt } = getPredictionWindow(matchday);
  if (now < opensAt) return MatchdayStatus.UPCOMING;
  return now < closesAt ? MatchdayStatus.ACTIVE : MatchdayStatus.LOCKED;
}
