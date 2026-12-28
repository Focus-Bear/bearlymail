import { humanizeDuration, parseDurationToDate } from './parseDuration';

describe('parseDurationToDate', () => {
  // Wed 2026-05-27, 10:00 local time
  const now = new Date(2026, 4, 27, 10, 0, 0);

  it('returns null for blank input', () => {
    expect(parseDurationToDate('', now)).toBeNull();
    expect(parseDurationToDate('   ', now)).toBeNull();
  });

  it('parses relative hour durations', () => {
    expect(parseDurationToDate('48h', now)).toEqual(new Date(2026, 4, 29, 10, 0, 0));
  });

  it('parses relative day durations', () => {
    expect(parseDurationToDate('3d', now)).toEqual(new Date(2026, 4, 30, 8, 0, 0));
  });

  it('parses relative week durations', () => {
    expect(parseDurationToDate('2w', now)).toEqual(new Date(2026, 5, 10, 8, 0, 0));
  });

  it.each([
    ['30 minutes', '30m'],
    ['24 hours', '24h'],
    ['1 day', '1d'],
    ['3 days', '3d'],
    ['2 weeks', '2w'],
    ['2 months', '2mo'],
  ])('reads "%s" like "%s"', (written, short) => {
    const expected = parseDurationToDate(short, now);
    expect(expected).not.toBeNull();
    expect(parseDurationToDate(written, now)).toEqual(expected);
  });

  it('leaves a number with another word after it to chrono', () => {
    expect(parseDurationToDate('3 people', now)).toBeNull();
    expect(parseDurationToDate('5pm', now)).toEqual(new Date(2026, 4, 27, 17, 0, 0));
  });

  it('snaps date-only phrases to the default 8am instead of the current time', () => {
    // chrono copies the reference clock into a date-only phrase, so "tomorrow"
    // typed at 10:00 would otherwise mean "tomorrow at 10:00".
    expect(parseDurationToDate('tomorrow', now)).toEqual(new Date(2026, 4, 28, 8, 0, 0));
    expect(parseDurationToDate('in 2 days', now)).toEqual(new Date(2026, 4, 29, 8, 0, 0));
  });

  it('keeps an explicitly named time', () => {
    expect(parseDurationToDate('5pm', now)).toEqual(new Date(2026, 4, 27, 17, 0, 0));
    expect(parseDurationToDate('tomorrow at 9am', now)).toEqual(new Date(2026, 4, 28, 9, 0, 0));
  });

  it('keeps a phrase chrono gives its own implied hour', () => {
    // "tonight" means 22:00; snapping it to 8am would land in the past.
    expect(parseDurationToDate('tonight', now)).toEqual(new Date(2026, 4, 27, 22, 0, 0));
  });

  it('parses minute durations regardless of count', () => {
    expect(parseDurationToDate('90m', now)).toEqual(new Date(2026, 4, 27, 11, 30, 0));
    expect(parseDurationToDate('13m', now)).toEqual(new Date(2026, 4, 27, 10, 13, 0));
    expect(parseDurationToDate('3m', now)).toEqual(new Date(2026, 4, 27, 10, 3, 0));
    expect(parseDurationToDate('12m', now)).toEqual(new Date(2026, 4, 27, 10, 12, 0));
  });

  it('always treats "Nmo" as months regardless of count', () => {
    expect(parseDurationToDate('3mo', now)).toEqual(new Date(2026, 7, 27, 8, 0, 0));
    expect(parseDurationToDate('18mo', now)).toEqual(new Date(2027, 10, 27, 8, 0, 0));
  });

  it('keeps "min" as minutes even at small counts', () => {
    expect(parseDurationToDate('3min', now)).toEqual(new Date(2026, 4, 27, 10, 3, 0));
  });

  it('parses day-of-month ordinals to the next occurrence at 8am', () => {
    // now is Wed 27 May → "15th" is 15 June; "28th" is tomorrow; "27th" (today) rolls a month.
    expect(parseDurationToDate('15th', now)).toEqual(new Date(2026, 5, 15, 8, 0, 0));
    expect(parseDurationToDate('the 15th', now)).toEqual(new Date(2026, 5, 15, 8, 0, 0));
    expect(parseDurationToDate('on the 15th', now)).toEqual(new Date(2026, 5, 15, 8, 0, 0));
    expect(parseDurationToDate('the 15', now)).toEqual(new Date(2026, 5, 15, 8, 0, 0));
    expect(parseDurationToDate('28th', now)).toEqual(new Date(2026, 4, 28, 8, 0, 0));
    expect(parseDurationToDate('27th', now)).toEqual(new Date(2026, 5, 27, 8, 0, 0));
  });

  it('keeps the day when a day of month comes with a time', () => {
    expect(parseDurationToDate('the 15th 9am', now)).toEqual(new Date(2026, 5, 15, 9, 0, 0));
    expect(parseDurationToDate('15th at 2:30pm', now)).toEqual(new Date(2026, 5, 15, 14, 30, 0));
    expect(parseDurationToDate('on the 15th at noon', now)).toEqual(new Date(2026, 5, 15, 12, 0, 0));
    // now is the 27th, 10:00: 3pm is still ahead today, 9am is not.
    expect(parseDurationToDate('the 27th 3pm', now)).toEqual(new Date(2026, 4, 27, 15, 0, 0));
    expect(parseDurationToDate('the 27th 9am', now)).toEqual(new Date(2026, 5, 27, 9, 0, 0));
  });

  it('leaves a day of month that names its month to chrono', () => {
    expect(parseDurationToDate('15th of July 9am', now)).toEqual(new Date(2026, 6, 15, 9, 0, 0));
    expect(parseDurationToDate('15th July at 9am', now)).toEqual(new Date(2026, 6, 15, 9, 0, 0));
  });

  // now is Wed 27 May; 1 and 15 June are Mondays.
  it.each([
    ['the 15th at 9', new Date(2026, 5, 15, 9, 0, 0)],
    ['the 15th, 9am', new Date(2026, 5, 15, 9, 0, 0)],
    ['the 15th at noon', new Date(2026, 5, 15, 12, 0, 0)],
    ['Monday the 15', new Date(2026, 5, 15, 8, 0, 0)],
    ['Mon 15th', new Date(2026, 5, 15, 8, 0, 0)],
    ['Monday, the 15th at 2:30pm', new Date(2026, 5, 15, 14, 30, 0)],
    ['9am Monday the 1st', new Date(2026, 5, 1, 9, 0, 0)],
    ['Monday next', new Date(2026, 5, 1, 12, 0, 0)],
    ['a week after next Monday', new Date(2026, 5, 8, 12, 0, 0)],
    ['tomorrow, 28 May', new Date(2026, 4, 28, 8, 0, 0)],
    ['tomorrow (Thu)', new Date(2026, 4, 28, 8, 0, 0)],
    ['day after tomorrow', new Date(2026, 4, 29, 8, 0, 0)],
    ['day  after  tomorrow', new Date(2026, 4, 29, 8, 0, 0)],
    ['9am the day after tomorrow', new Date(2026, 4, 29, 9, 0, 0)],
    // A bare number after a day name can be a time, also when 12 June is a Friday.
    ['Fri 12 noon', new Date(2026, 4, 29, 12, 0, 0)],
    ['Fri 9am this week', new Date(2026, 4, 29, 9, 0, 0)],
  ])('puts "%s" on the day it names', (text, expected) => {
    expect(parseDurationToDate(text, now)).toEqual(expected);
  });

  it.each([
    'Monday the 16th',
    'Monday in 2 weeks',
    'Monday week',
    'Fri 9am next week',
    'next week Friday',
    'first Monday of the month',
    'first Monday of July',
    'Monday after next',
    'the week after next',
    'a week from tomorrow',
    'Monday fortnight',
    'Monday in fifteen days',
    '3 days 9am',
    '9am the 15th',
    // chrono finds nothing in the last word, which must not count as reading "undefined".
    'the 15th undefined',
  ])('does not guess the day of "%s"', text => {
    expect(parseDurationToDate(text, now)).toBeNull();
  });

  it('skips months without the requested day', () => {
    // June has 30 days, so "31st" typed on 27 June lands on 31 July.
    const lateJune = new Date(2026, 5, 27, 10, 0, 0);
    expect(parseDurationToDate('31st', lateJune)).toEqual(new Date(2026, 6, 31, 8, 0, 0));
  });

  it('does not treat a bare number or an impossible day as a day of month', () => {
    expect(parseDurationToDate('32nd', now)).toBeNull();
  });

  it('parses bare day names to the next occurrence at 8am', () => {
    // now is Wednesday → next "mon" is 2026-06-01 at 08:00
    expect(parseDurationToDate('mon', now)).toEqual(new Date(2026, 5, 1, 8, 0, 0));
  });

  it('parses "tom" shorthand as tomorrow morning', () => {
    // now is Wed 10:00 → "tom" expands to "tomorrow" → Thu 2026-05-28 at 08:00.
    // Without the alias chrono returns null and the snooze falls back to +1h.
    expect(parseDurationToDate('tom', now)).toEqual(new Date(2026, 4, 28, 8, 0, 0));
  });

  it('returns null for unparseable input', () => {
    expect(parseDurationToDate('asdf qwerty', now)).toBeNull();
  });

  it('treats a day name in full like its abbreviation', () => {
    const nextMonday = new Date(2026, 5, 1, 8, 0, 0);
    expect(parseDurationToDate('Mon', now)).toEqual(nextMonday);
    expect(parseDurationToDate('Monday', now)).toEqual(nextMonday);
  });

  it('takes a weekday with a time as the one to come', () => {
    // now is Wed 27 May, 10:00: the nearest Monday was two days ago.
    expect(parseDurationToDate('Mon 9am', now)).toEqual(new Date(2026, 5, 1, 9, 0, 0));
    expect(parseDurationToDate('Wed 9am', now)).toEqual(new Date(2026, 5, 3, 9, 0, 0));
    expect(parseDurationToDate('Wed 3pm', now)).toEqual(new Date(2026, 4, 27, 15, 0, 0));
    expect(parseDurationToDate('Thu 9am', now)).toEqual(new Date(2026, 4, 28, 9, 0, 0));
  });

  it('leaves "last Friday" in the past', () => {
    expect(parseDurationToDate('last Friday', now)).toEqual(new Date(2026, 4, 22, 12, 0, 0));
  });

  it('leaves a clock time that has passed in the past', () => {
    expect(parseDurationToDate('9am', now)).toEqual(new Date(2026, 4, 27, 9, 0, 0));
  });
});

describe('parseDurationToDate across a clock change', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'Australia/Melbourne');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // The clocks go forward on Sunday 4 October 2026.
  it.each([
    ['in 2 weeks', '2026-10-12 08:00:00'],
    ['next week', '2026-10-05 08:00:00'],
    ['in 2 weeks at 9am', '2026-10-12 09:00:00'],
    ['in 168 hours', '2026-10-06 00:22:00'],
    ['5 October at 9am', '2026-10-05 09:00:00'],
  ])('reads "%s" as %s', (text, expected) => {
    const lateOnMonday28September = new Date(2026, 8, 28, 23, 22);
    expect(parseDurationToDate(text, lateOnMonday28September)?.toLocaleString('sv-SE')).toBe(expected);
  });

  it('keeps "the day after tomorrow" at 8am when the clocks change tomorrow', () => {
    const saturday = new Date(2026, 9, 3, 10);
    expect(parseDurationToDate('the day after tomorrow', saturday)).toEqual(new Date(2026, 9, 5, 8));
  });
});

describe('parseDurationToDate (Spanish locale)', () => {
  // Wed 2026-05-27, 10:00 local time
  const now = new Date(2026, 4, 27, 10, 0, 0);

  it('parses Spanish day names', () => {
    // "lun" (Monday) → next Monday 2026-06-01 at 08:00
    expect(parseDurationToDate('lun', now, 'es')).toEqual(new Date(2026, 5, 1, 8, 0, 0));
  });

  it('parses accented Spanish day names', () => {
    // "mié" (Wednesday); now is Wednesday → next Wednesday 2026-06-03 at 08:00
    expect(parseDurationToDate('mié', now, 'es')).toEqual(new Date(2026, 5, 3, 8, 0, 0));
    expect(parseDurationToDate('miércoles', now, 'es')).toEqual(new Date(2026, 5, 3, 8, 0, 0));
    expect(parseDurationToDate('lun 9am', now, 'es')).toEqual(new Date(2026, 5, 1, 9, 0, 0));
  });

  it('parses Spanish natural language via chrono', () => {
    const result = parseDurationToDate('próximo lunes', now, 'es');
    expect(result).not.toBeNull();
    expect(result?.getDay()).toBe(1); // Monday
    expect(result?.getTime()).toBeGreaterThan(now.getTime());
  });

  it('still parses locale-neutral relative durations under es', () => {
    expect(parseDurationToDate('48h', now, 'es')).toEqual(new Date(2026, 4, 29, 10, 0, 0));
  });

  it('reads durations written out in Spanish, with or without the accent', () => {
    const threeDays = new Date(2026, 4, 30, 8, 0, 0);
    expect(parseDurationToDate('3 días', now, 'es')).toEqual(threeDays);
    expect(parseDurationToDate('3 dias', now, 'es')).toEqual(threeDays);
    expect(parseDurationToDate('2 semanas', now, 'es')).toEqual(new Date(2026, 5, 10, 8, 0, 0));
  });

  it.each([
    ['el 15', new Date(2026, 5, 15, 8, 0, 0)],
    ['día 15', new Date(2026, 5, 15, 8, 0, 0)],
    ['el día 15 a las 9', new Date(2026, 5, 15, 9, 0, 0)],
    ['lunes 15', new Date(2026, 5, 15, 8, 0, 0)],
    ['el lunes 15 a las 9', new Date(2026, 5, 15, 9, 0, 0)],
    ['viernes de esta semana', new Date(2026, 4, 29, 12, 0, 0)],
    ['el lunes pasado', new Date(2026, 4, 25, 12, 0, 0)],
    ['el último lunes', new Date(2026, 4, 25, 12, 0, 0)],
    ['pasado mañana', new Date(2026, 4, 29, 8, 0, 0)],
    ['pasado manana a las 9', new Date(2026, 4, 29, 9, 0, 0)],
    ['pasado mañana por la mañana', new Date(2026, 4, 29, 8, 0, 0)],
    ['el viernes a las 9 de la mañana', new Date(2026, 4, 29, 9, 0, 0)],
    ['hoy a las 11:30 de la mañana', new Date(2026, 4, 27, 11, 30, 0)],
    ['el 5 de junio a las 9 de la manana', new Date(2026, 5, 5, 9, 0, 0)],
    ['el lunes 15 por la mañana', new Date(2026, 5, 15, 8, 0, 0)],
    ['el 15 por la mañana', new Date(2026, 5, 15, 8, 0, 0)],
    ['el 15 a las 9 de la mañana', new Date(2026, 5, 15, 9, 0, 0)],
    ['viernes 10 de la mañana', new Date(2026, 4, 29, 10, 0, 0)],
    ['viernes 17 h', new Date(2026, 4, 29, 17, 0, 0)],
    ['el viernes a las 17:30h', new Date(2026, 4, 29, 17, 30, 0)],
    ['mañana a las 17h', new Date(2026, 4, 28, 17, 0, 0)],
    ['el 15 a las 17 horas', new Date(2026, 5, 15, 17, 0, 0)],
  ])('puts "%s" on the day it names', (text, expected) => {
    expect(parseDurationToDate(text, now, 'es')).toEqual(expected);
  });

  it.each([
    '3 días a las 9',
    'a las 14:30 el sábado',
    'lunes de la próxima semana',
    'el primer lunes del mes',
    'el primer lunes de julio',
    'lunes en quince días',
    'en una semana a partir de mañana',
    'el 5 de junio por la mañana a las 9',
    'el viernes a la medianoche',
    'lunes 15 por la tarde',
    'día 15 por la tarde',
    'viernes 13',
  ])('does not guess the day of "%s"', text => {
    expect(parseDurationToDate(text, now, 'es')).toBeNull();
  });

  it('does not treat English day names as Spanish ones', () => {
    // "mar" is Tuesday in Spanish but should not parse as a day under English.
    expect(parseDurationToDate('mar', now, 'en')).toBeNull();
    expect(parseDurationToDate('mar', now, 'es')).toEqual(new Date(2026, 5, 2, 8, 0, 0));
  });
});

describe('humanizeDuration (English)', () => {
  const now = new Date(2026, 4, 27, 10, 0, 0);

  it('returns null for blank input', () => {
    expect(humanizeDuration('', 'en', now)).toBeNull();
  });

  it('humanises a same-day time', () => {
    expect(humanizeDuration('2h', 'en', now)).toEqual({
      i18nKey: 'emailDetail.expectedReply.previewToday',
      values: { time: '12pm' },
    });
  });

  it('humanises a next-day time', () => {
    expect(humanizeDuration('1d', 'en', now)).toEqual({
      i18nKey: 'emailDetail.expectedReply.previewTomorrow',
      values: { time: '8am' },
    });
  });

  it('humanises a future date with weekday, ordinal day and month', () => {
    expect(humanizeDuration('3d', 'en', now)).toEqual({
      i18nKey: 'emailDetail.expectedReply.previewDate',
      values: { date: 'Sat 30th May', time: '8am' },
    });
  });

  it('includes minutes when not on the hour', () => {
    expect(humanizeDuration('90m', 'en', now)).toEqual({
      i18nKey: 'emailDetail.expectedReply.previewToday',
      values: { time: '11:30am' },
    });
  });

  it('defaults to English when no locale is given', () => {
    expect(humanizeDuration('2h', undefined, now)).toEqual({
      i18nKey: 'emailDetail.expectedReply.previewToday',
      values: { time: '12pm' },
    });
  });

  it('uses the caller-supplied preview key set', () => {
    const keys = {
      today: 'emailActions.snoozePreviewToday',
      tomorrow: 'emailActions.snoozePreviewTomorrow',
      date: 'emailActions.snoozePreviewDate',
    };
    expect(humanizeDuration('1d', 'en', now, keys)).toEqual({
      i18nKey: 'emailActions.snoozePreviewTomorrow',
      values: { time: '8am' },
    });
  });
});

describe('humanizeDuration (Spanish)', () => {
  const now = new Date(2026, 4, 27, 10, 0, 0);

  it('uses a 24-hour time and localized date for es', () => {
    const result = humanizeDuration('3d', 'es', now);
    expect(result?.i18nKey).toBe('emailDetail.expectedReply.previewDate');
    // Spanish formats time as 24-hour "08:00" and the date without English ordinals.
    expect(result?.values.time).toBe('08:00');
    expect(result?.values.date).not.toMatch(/th|Sat/);
    expect(result?.values.date).toContain('30');
  });
});
