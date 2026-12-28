import * as chrono from 'chrono-node';

import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from 'constants/numbers';

// Day names (accent-stripped, lowercase) per supported UI language, in
// Date.getDay() order. Mirrors the server's parser
// (server/src/snooze/parse-duration.ts) so the preview matches the follow-up
// time the backend will schedule.
const DAY_NAMES_BY_LOCALE: { [locale: string]: string[] } = {
  en: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
  es: ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'],
};
const DAY_ABBREVIATION_LENGTH = 3;

// chrono ships locale-specific parsers; fall back to the default (English) one.
const CHRONO_BY_LOCALE: { [locale: string]: chrono.Chrono } = {
  en: chrono.en.casual,
  es: chrono.es.casual,
};

const DAYS_IN_WEEK = 7;
const DEFAULT_SNOOZE_HOUR = 8;
const NOON_HOUR = 12;

const NUMBER_AND_WORD_REGEX = /^(\d+)\s*([a-z]+)$/;

interface ClockTime {
  hours: number;
  minutes: number;
}

const DEFAULT_SNOOZE_TIME: ClockTime = { hours: DEFAULT_SNOOZE_HOUR, minutes: 0 };
/** A phrase that names one of these is more than a clock time: "June at 9am". */
const DATE_PARTS = ['day', 'month', 'weekday'] as const;
/** Words that move the day when chrono skips them: "Monday week", "Monday in fifteen days". */
const DAY_CHANGING_REGEX = /\b(?:days|weeks?|fortnight|months?|dias|semanas?|mes)\b/;

// Day-of-month shorthand chrono doesn't parse on its own: "15th", "the 15th",
// "on the 15th", "the 15", "Monday the 15th", and in Spanish "el 15", "día 15"
// and "lunes 15", with or without a time ("the 15th at 9am"). Any other bare
// number is left alone so it can't be mistaken for a duration or a time. Mirrors
// the server parser (server/src/snooze/parse-duration.ts).
const DAY_OF_MONTH_REGEX =
  /^(?:on\s+)?(the\s+|(?:el\s+)?dia\s+|el\s+)?(?:([a-z]+),?\s+(the\s+)?)?(\d{1,2})(st|nd|rd|th)?(?:,?\s+(.+))?$/;
/**
 * A Spanish day of the month. chrono takes the 15 of "lunes 15 por la tarde" as an hour,
 * but it is one only in "viernes 10 de la mañana", "viernes 17 h" or "viernes 9 am".
 */
const SPANISH_DAY_REGEX =
  /\b(?:el|dia|dom|lun|mar|mie|jue|vie|sab)[a-z]*,? \d{1,2}\b(?![:.]\d| (?:h|hs|hrs|horas?|[ap]\.? ?m|de la|del)\b)/;
const MIN_DAY_OF_MONTH = 1;
const MAX_DAY_OF_MONTH = 31;
/** Months to look ahead for a day that exists (e.g. "31st" typed in April). */
const DAY_OF_MONTH_LOOKAHEAD_MONTHS = 12;

// Common shorthand chrono doesn't recognise on its own. chrono parses
// "tomorrow"/"tmr"/"tmrw" but not "tom"/"tomo", so an unaliased "tom" would
// fall through to the 1-hour fallback and resurface almost immediately. Map
// these to a canonical word chrono understands. Mirrors the server's parser
// (server/src/snooze/parse-duration.ts).
const WORD_ALIASES: { [alias: string]: string } = {
  tom: 'tomorrow',
  tomo: 'tomorrow',
  tomorow: 'tomorrow',
  '2morrow': 'tomorrow',
  '2moro': 'tomorrow',
  tod: 'today',
  // chrono reads only "tomorrow" in these, a day early. It knows "the day after tomorrow".
  'day after tomorrow': 'overmorrow',
  'pasado mañana': 'en 2 días',
  'pasado manana': 'en 2 días',
};

const ALIAS_REGEX = /\b(tom|tomo|tomorow|2morrow|2moro|tod|(?:the )?day after tomorrow|pasado ma[ñn]ana)\b/g;

function baseLocale(locale: string): string {
  return locale.toLowerCase().split('-')[0];
}

function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

/**
 * Adds whole calendar months to a date at the default snooze hour. Day-of-month
 * overflow rolls forward (e.g. Jan 31 + 1 month → early March), which is fine for
 * a follow-up reminder.
 */
function addMonths(from: Date, months: number): Date {
  const result = new Date(from);
  result.setMonth(result.getMonth() + months);
  result.setHours(DEFAULT_SNOOZE_HOUR, 0, 0, 0);
  return result;
}

/**
 * Next occurrence of `day` at `time`: this month if that is still ahead of
 * `now`, otherwise the next month that actually has that day. Returns null for
 * a day outside 1–31.
 */
function nextDayOfMonth(now: Date, day: number, time: ClockTime): Date | null {
  if (day < MIN_DAY_OF_MONTH || day > MAX_DAY_OF_MONTH) {
    return null;
  }
  for (let offset = 0; offset <= DAY_OF_MONTH_LOOKAHEAD_MONTHS; offset++) {
    const candidate = new Date(now.getFullYear(), now.getMonth() + offset, day, time.hours, time.minutes, 0, 0);
    // Date overflow (e.g. 31 in a 30-day month) rolls into the next month;
    // skip those so "31st" lands on a real 31st.
    if (candidate.getDate() !== day) {
      continue;
    }
    if (candidate.getTime() > now.getTime()) {
      return candidate;
    }
  }
  return null;
}

/** "Mon" or "Monday" → 1; undefined when the word is not a day name. */
function findDayOfWeek(word: string, dayNames: string[]): number | undefined {
  const index = dayNames.findIndex(name => word === name || word === name.slice(0, DAY_ABBREVIATION_LENGTH));
  return index === -1 ? undefined : index;
}

/** "9am" / "at 9" / "a las 9" → its hours and minutes; null when `text` says anything else. */
function parseClockTime(text: string, now: Date, parser: chrono.Chrono): ClockTime | null {
  const [result] = parser.parse(text, now);
  if (!result) {
    return null;
  }
  // chrono leaves out the "at" of "at noon" and the "a" of "a las 9".
  const isReadInFull = ['', 'at ', 'a '].some(prefix => text === `${prefix}${result.text}`);
  const isClockTimeOnly =
    isReadInFull && result.start.isCertain('hour') && !DATE_PARTS.some(part => result.start.isCertain(part));
  if (!isClockTimeOnly) {
    return null;
  }
  const date = result.start.date();
  return { hours: date.getHours(), minutes: date.getMinutes() };
}

/**
 * "15th" / "the 15th" / "on the 15th" / "the 15" / "the 15th 9am" / "Monday the
 * 15th" → next such day, else null. Left to chrono, "the 15th 9am" keeps the time
 * and loses the day, and "Monday the 15th" is just the nearest Monday.
 */
function parseDayOfMonth(text: string, now: Date, dayNames: string[], parser: chrono.Chrono): Date | null {
  const match = text.match(DAY_OF_MONTH_REGEX);
  if (!match) {
    return null;
  }
  const [, article, dayName, the, day, suffix, timeText] = match;
  // "Fri 12" may be Friday at 12, but "viernes 12" is always a date.
  const isSpanishDate = dayName !== undefined && dayNames === DAY_NAMES_BY_LOCALE.es;
  const isDate = isSpanishDate || Boolean(article ?? the ?? suffix);
  if (!isDate) {
    return null;
  }
  // "el 15 por la mañana", "el 15 a las 9 de la mañana". But "viernes 10 de la mañana" is a time.
  const clockTime = timeText?.replace(/^por la manana ?| (?:de|por) la manana$/, '');
  const time = clockTime ? parseClockTime(clockTime, now, parser) : DEFAULT_SNOOZE_TIME;
  if (!time) {
    return null;
  }
  const date = nextDayOfMonth(now, parseInt(day, 10), time);
  // "Monday the 16th" when the 16th is a Tuesday: one of the two is wrong.
  const isOnNamedDay = dayName === undefined || date?.getDay() === findDayOfWeek(dayName, dayNames);
  return isOnNamedDay ? date : null;
}

function addCalendarDays(from: Date, days: number): Date {
  const result = new Date(from);
  result.setDate(result.getDate() + days);
  result.setHours(DEFAULT_SNOOZE_HOUR, 0, 0, 0);
  return result;
}

interface DurationUnit {
  words: string[];
  addTo: (from: Date, amount: number) => Date;
}

// What people type after a number, short ("3d") or as a word ("3 days",
// "3 días" once the accent is stripped). A bare "m" is always minutes; months
// need "mo" or the word. Mirrors the server's parser
// (server/src/snooze/parse-duration.ts).
const DURATION_UNITS: DurationUnit[] = [
  {
    words: ['m', 'min', 'mins', 'minute', 'minutes', 'minuto', 'minutos'],
    addTo: (from, amount) => new Date(from.getTime() + amount * MS_PER_MINUTE),
  },
  {
    words: ['h', 'hr', 'hrs', 'hour', 'hours', 'hora', 'horas'],
    addTo: (from, amount) => new Date(from.getTime() + amount * MS_PER_HOUR),
  },
  { words: ['d', 'day', 'days', 'dia', 'dias'], addTo: addCalendarDays },
  {
    words: ['w', 'week', 'weeks', 'semana', 'semanas'],
    addTo: (from, amount) => addCalendarDays(from, amount * DAYS_IN_WEEK),
  },
  { words: ['mo', 'month', 'months', 'mes', 'meses'], addTo: addMonths },
];

/** "3d" / "3 days" → that long after `now`; null when `text` says anything else. */
function parseRelativeDuration(text: string, now: Date): Date | null {
  const [, amount, word] = text.match(NUMBER_AND_WORD_REGEX) ?? [];
  const unit = DURATION_UNITS.find(({ words }) => words.includes(word));
  return unit ? unit.addTo(now, parseInt(amount, 10)) : null;
}

/**
 * chrono counts "in 2 weeks" and "next week" with today's UTC offset, so a clock
 * change in between moves them by an hour. Take that back, unless the phrase
 * itself fixes the offset ("in 4 hours", "5pm EST"). The server doesn't need
 * this: it runs in UTC, where the clocks never change.
 */
const toLocalDate = (start: chrono.ParsedComponents): Date => {
  const date = start.date();
  const offset = start.get('timezoneOffset');
  if (offset !== null && !start.isCertain('timezoneOffset')) {
    date.setMinutes(date.getMinutes() + offset + date.getTimezoneOffset());
  }
  return date;
};

/**
 * chrono fills a date-only phrase ("tomorrow", "next week", "in 2 days") with
 * the reference clock time, so "tomorrow" typed at 16:29 means "tomorrow at
 * 16:29" rather than the start of the day. Snap those to the same default hour
 * the day-name and "3d"/"2w" paths already use. Mirrors the server parser.
 *
 * Only phrases that carried the clock across untouched are snapped: an explicit
 * time ("5pm", "tomorrow at 9am") is certain, and a phrase chrono gave its own
 * implied hour ("tonight" -> 22:00, "next monday" -> 12:00) already means
 * something specific and must be left alone.
 */
const snapDateOnlyResultToDefaultHour = (result: chrono.ParsedResult, now: Date): Date => {
  const parsed = toLocalDate(result.start);
  const carriedReferenceClock =
    parsed.getHours() === now.getHours() && parsed.getMinutes() === now.getMinutes();
  const isLaterDay = parsed.toDateString() !== now.toDateString();
  if (!result.start.isCertain('hour') && carriedReferenceClock && isLaterDay) {
    parsed.setHours(DEFAULT_SNOOZE_HOUR, 0, 0, 0);
  }
  return parsed;
};

/**
 * chrono takes a weekday as the nearest one, so "Mon 9am" typed on a Wednesday
 * was two days ago; people mean the one to come, unless they say "last Monday".
 * A clock time on its own ("1pm" typed at 3pm) stays in the past, so a form can
 * say that it has passed.
 */
const moveToComingWeekday = (date: Date, text: string, result: chrono.ParsedResult, now: Date): Date => {
  const isWeekdayOnly = result.start.isCertain('weekday') && !result.start.isCertain('day');
  if (!isWeekdayOnly || date > now || /\b(?:last|pasado|ultimo)\b/.test(text)) {
    return date;
  }
  const comingWeekday = new Date(date);
  comingWeekday.setDate(date.getDate() + DAYS_IN_WEEK);
  return comingWeekday;
};

/** Does this part of a text name a month, day or day name that `date` doesn't have? */
const namesOtherDay = ({ start }: chrono.ParsedResult, date: Date): boolean => {
  const own = { day: date.getDate(), month: date.getMonth() + 1, weekday: date.getDay() };
  return DATE_PARTS.some(part => start.isCertain(part) && start.get(part) !== own[part]);
};

/**
 * chrono reads the "mañana" of "a las 9 de la mañana" as tomorrow, but after "la"
 * it always means the morning.
 */
const isMorning = ({ index, text: word }: chrono.ParsedResult, text: string): boolean =>
  /^ma[ñn]ana$/.test(word) && text.endsWith(' la ', index);

/**
 * chrono skips what it can't read: "3 days 9am" is just "9am" to it and "Monday
 * week" just "Monday". `date` comes from the first part that it read, so it is a
 * guess when a word that moves the day was skipped (not "this week") or when a later
 * part names another day ("next week Friday", "Monday in July"). A skipped number
 * counts too, unless it is the very day of `date` ("9am Monday the 5th") or chrono
 * is certain of the day anyway ("tomorrow 9").
 */
const isGuess = (date: Date, text: string, [result, ...others]: chrono.ParsedResult[]): boolean => {
  const skipped = deaccent(text.replace(result.text, ''))
    .replace(/this week|esta semana/, '')
    .trim();
  // "Monday next" is the coming Monday, "Monday after next" isn't.
  const isAfterNext = text.includes('after next') && skipped.includes('next');
  const [, day] = skipped.match(/^(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?$/) ?? [];
  const isNumberWrong = /\d/.test(skipped)
    ? Number(day) !== date.getDate()
    : SPANISH_DAY_REGEX.test(deaccent(text));
  return (
    isAfterNext ||
    DAY_CHANGING_REGEX.test(skipped) ||
    others.some(other => !isMorning(other, text) && namesOtherDay(other, date)) ||
    (isNumberWrong && !result.start.isCertain('day'))
  );
};

/**
 * Mirrors the server's `parseDurationToDate` (server/src/snooze/parse-duration.ts)
 * so the inline preview matches the follow-up time the backend will actually use.
 * Returns null when the input is blank or cannot be parsed (no follow-up).
 */
export function parseDurationToDate(
  duration: string,
  now: Date = new Date(),
  locale = 'en'
): Date | null {
  const trimmed = duration.toLowerCase().trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return null;
  }
  const normalized = trimmed
    .replace(ALIAS_REGEX, match => WORD_ALIASES[match] ?? match)
    // chrono reads only the 17 of "17:30h" and nothing of "a las 17h".
    .replace(/(:\d{2})h(?:r?s)?\b/g, '$1 h')
    .replace(/\b(at|a las?) (\d{1,2}) ?h(?:r?s|oras?)?\b/g, '$1 $2:00');

  const base = baseLocale(locale);
  const dayNames = DAY_NAMES_BY_LOCALE[base] ?? DAY_NAMES_BY_LOCALE.en;
  const withoutAccents = deaccent(normalized);
  const targetDay = findDayOfWeek(withoutAccents, dayNames);
  if (targetDay !== undefined) {
    const currentDay = now.getDay();
    let daysUntil = targetDay - currentDay;
    if (daysUntil <= 0) {
      daysUntil += DAYS_IN_WEEK;
    }
    const nextDate = new Date(now);
    nextDate.setDate(now.getDate() + daysUntil);
    nextDate.setHours(DEFAULT_SNOOZE_HOUR, 0, 0, 0);
    return nextDate;
  }

  // Match durations before chrono so "3d" / "2w" aren't interpreted as an
  // ordinal day-of-month ("3rd" / "2nd").
  const relativeDate = parseRelativeDuration(withoutAccents, now);
  if (relativeDate) {
    return relativeDate;
  }

  const parser = CHRONO_BY_LOCALE[base] ?? CHRONO_BY_LOCALE.en;
  const dayOfMonth = parseDayOfMonth(withoutAccents, now, dayNames, parser);
  if (dayOfMonth) {
    return dayOfMonth;
  }

  const results = parser.parse(normalized, now);
  if (results.length === 0) {
    return null;
  }
  const snapped = snapDateOnlyResultToDefaultHour(results[0], now);
  const date = moveToComingWeekday(snapped, withoutAccents, results[0], now);
  return isGuess(date, normalized, results) ? null : date;
}

// 11th/12th/13th are exceptions to the "1st/2nd/3rd" pattern (teens always take "th").
const TEEN_ELEVENTH = 11;
const TEEN_TWELFTH = 12;
const TEEN_THIRTEENTH = 13;

function ordinal(day: number): string {
  const onesDigit = day % 10;
  const lastTwoDigits = day % 100;
  if (onesDigit === 1 && lastTwoDigits !== TEEN_ELEVENTH) {
    return `${day}st`;
  }
  if (onesDigit === 2 && lastTwoDigits !== TEEN_TWELFTH) {
    return `${day}nd`;
  }
  if (onesDigit === 3 && lastTwoDigits !== TEEN_THIRTEENTH) {
    return `${day}rd`;
  }
  return `${day}th`;
}

const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function isEnglish(locale: string): boolean {
  return locale.toLowerCase().startsWith('en');
}

/**
 * Formats the time of day. English keeps the compact "2pm" / "2:30pm" style;
 * other locales defer to `Intl` (e.g. Spanish "14:00").
 */
function formatTime(date: Date, locale: string): string {
  if (isEnglish(locale)) {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const period = hours >= NOON_HOUR ? 'pm' : 'am';
    const hour12 = hours % NOON_HOUR === 0 ? NOON_HOUR : hours % NOON_HOUR;
    return minutes === 0
      ? `${hour12}${period}`
      : `${hour12}:${minutes.toString().padStart(2, '0')}${period}`;
  }
  return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Formats the calendar date. English keeps the "Wed 23rd Mar" style (ordinal,
 * day before month); other locales defer to `Intl` (e.g. Spanish "mié, 23 mar").
 */
export function formatDate(date: Date, locale: string, now: Date): string {
  const includeYear = date.getFullYear() !== now.getFullYear();
  if (isEnglish(locale)) {
    const weekday = EN_WEEKDAYS[date.getDay()];
    const day = ordinal(date.getDate());
    const month = EN_MONTHS[date.getMonth()];
    const yearSuffix = includeYear ? ` ${date.getFullYear()}` : '';
    return `${weekday} ${day} ${month}${yearSuffix}`;
  }
  return date.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: includeYear ? 'numeric' : undefined,
  });
}

function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/**
 * The three i18n keys a preview can resolve to, depending on whether the parsed
 * time lands today, tomorrow, or further out. Callers supply their own set so
 * the wording fits the context (e.g. "Follow up …" vs "Reappears …").
 */
export interface PreviewKeys {
  today: string;
  tomorrow: string;
  date: string;
}

const FOLLOW_UP_PREVIEW_KEYS: PreviewKeys = {
  today: 'emailDetail.expectedReply.previewToday',
  tomorrow: 'emailDetail.expectedReply.previewTomorrow',
  date: 'emailDetail.expectedReply.previewDate',
};

/**
 * An i18n key plus its interpolation values, ready to pass to `t()`. Keeping the
 * connective words ("today at" / "a las") and word order in the translation
 * files lets the preview localize cleanly while the locale-formatted date/time
 * tokens are computed here.
 */
export interface FollowUpPreview {
  i18nKey: string;
  values: { time: string; date?: string };
}

/**
 * Parses and locale-formats a duration relative to `now`, returning an i18n key
 * + values ready for `t()`. Returns null when the input is blank or unparseable.
 *
 * `keys` selects the wording (defaults to the reply follow-up copy); the snooze
 * input passes its own "Reappears …" key set.
 */
export function humanizeDuration(
  duration: string,
  locale = 'en',
  now: Date = new Date(),
  keys: PreviewKeys = FOLLOW_UP_PREVIEW_KEYS,
): FollowUpPreview | null {
  const date = parseDurationToDate(duration, now, locale);
  if (!date) {
    return null;
  }

  const time = formatTime(date, locale);

  if (isSameDay(date, now)) {
    return { i18nKey: keys.today, values: { time } };
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (isSameDay(date, tomorrow)) {
    return { i18nKey: keys.tomorrow, values: { time } };
  }

  return { i18nKey: keys.date, values: { date: formatDate(date, locale, now), time } };
}
