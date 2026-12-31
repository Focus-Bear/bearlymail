import type { ParsedResult } from "chrono-node";
import * as chrono from "chrono-node";

import { SNOOZE_CONSTANTS } from "../constants/snooze-constants";
import { MILLISECONDS } from "../constants/time-constants";

// Day names (accent-stripped, lowercase) per supported UI language, in
// Date.getDay() order. English is the default; Spanish mirrors the locales the
// client ships translations for.
const DAY_NAMES_BY_LOCALE: { [locale: string]: string[] } = {
  en: [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ],
  es: [
    "domingo",
    "lunes",
    "martes",
    "miercoles",
    "jueves",
    "viernes",
    "sabado",
  ],
};
const DAY_ABBREVIATION_LENGTH = 3;

// chrono ships locale-specific parsers; fall back to the default (English) one.
const CHRONO_BY_LOCALE: { [locale: string]: chrono.Chrono } = {
  en: chrono.en.casual,
  es: chrono.es.casual,
};

const NUMBER_AND_WORD_REGEX = /^(\d+)\s*([a-z]+)$/;

interface ClockTime {
  hours: number;
  minutes: number;
}

const DEFAULT_SNOOZE_TIME: ClockTime = {
  hours: SNOOZE_CONSTANTS.DEFAULT_SNOOZE_HOUR,
  minutes: 0,
};
/** A phrase that names one of these is more than a clock time: "June at 9am". */
const DATE_PARTS = ["day", "month", "weekday"] as const;
/** Words that move the day when chrono skips them: "Monday week", "Monday in fifteen days". */
const DAY_CHANGING_REGEX =
  /\b(?:days|weeks?|fortnight|months?|dias|semanas?|mes)\b/;

// Day-of-month shorthand chrono doesn't parse on its own: "15th", "the 15th",
// "on the 15th", "the 15", "Monday the 15th", and in Spanish "el 15", "día 15"
// and "lunes 15", with or without a time ("the 15th at 9am"). Any other bare
// number is left alone so it can't be mistaken for a duration or a time. Mirrors
// the client parser (client/src/utils/parseDuration.ts).
const DAY_OF_MONTH_REGEX =
  /^(?:on\s+)?(the\s+|(?:el\s+)?dia\s+|el\s+)?(?:([a-z]+),?\s+(the\s+)?)?(\d{1,2})(st|nd|rd|th)?(?:,?\s+(.+))?$/;
/**
 * A Spanish day of the month. chrono takes the 15 of "lunes 15 por la tarde" as an hour,
 * but it is one only in "viernes 10 de la mañana", "viernes 17 h" or "viernes 9 am".
 */
const SPANISH_DAY_REGEX =
  /\b(?:el|dia|dom|lun|mar|mie|jue|vie|sab)[a-z]*,? \d{1,2}\b(?![:.]\d| (?:h|hs|hrs|horas?|[ap]\.? ?m|de la|del)\b)/;
const MIN_DAY_OF_MONTH = 1;
/** A past or sub-hour follow-up target still schedules a follow-up an hour out. */
const MIN_FOLLOW_UP_HOURS = 1;
const MAX_DAY_OF_MONTH = 31;
/** Months to look ahead for a day that exists (e.g. "31st" typed in April). */
const DAY_OF_MONTH_LOOKAHEAD_MONTHS = 12;

// Common shorthand chrono doesn't recognise on its own. chrono parses
// "tomorrow"/"tmr"/"tmrw" but not "tom"/"tomo", so an unaliased "tom" would hit
// the 1-hour fallback and the email would resurface almost immediately. Map
// these to a canonical word chrono understands. Mirrors the client's parser
// (client/src/utils/parseDuration.ts).
const WORD_ALIASES: { [alias: string]: string } = {
  tom: "tomorrow",
  tomo: "tomorrow",
  tomorow: "tomorrow",
  "2morrow": "tomorrow",
  "2moro": "tomorrow",
  tod: "today",
  // chrono reads only "tomorrow" in these, a day early. It knows "the day after tomorrow".
  "day after tomorrow": "overmorrow",
  "pasado mañana": "en 2 días",
  "pasado manana": "en 2 días",
};

const ALIAS_REGEX =
  /\b(tom|tomo|tomorow|2morrow|2moro|tod|(?:the )?day after tomorrow|pasado ma[ñn]ana)\b/g;

function baseLocale(locale: string): string {
  return locale.toLowerCase().split("-")[0];
}

/** Strips diacritics so "mié"/"sáb" match the accent-free day-name keys. */
function deaccent(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

/**
 * Adds whole calendar months to a date at the default snooze hour. Day-of-month
 * overflow rolls forward (e.g. Jan 31 + 1 month → early March), which is fine for
 * a follow-up reminder.
 */
function addMonths(from: Date, months: number): Date {
  const result = new Date(from);
  result.setMonth(result.getMonth() + months);
  result.setHours(SNOOZE_CONSTANTS.DEFAULT_SNOOZE_HOUR, 0, 0, 0);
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
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth() + offset,
      day,
      time.hours,
      time.minutes,
      0,
      0,
    );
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
  const index = dayNames.findIndex(
    (name) => word === name || word === name.slice(0, DAY_ABBREVIATION_LENGTH),
  );
  return index === -1 ? undefined : index;
}

/** "9am" / "at 9" / "a las 9" → its hours and minutes; null when `text` says anything else. */
function parseClockTime(
  text: string,
  now: Date,
  parser: chrono.Chrono,
): ClockTime | null {
  const [result] = parser.parse(text, now);
  if (!result) {
    return null;
  }
  // chrono leaves out the "at" of "at noon" and the "a" of "a las 9".
  const isReadInFull = ["", "at ", "a "].some(
    (prefix) => text === `${prefix}${result.text}`,
  );
  const isClockTimeOnly =
    isReadInFull &&
    result.start.isCertain("hour") &&
    !DATE_PARTS.some((part) => result.start.isCertain(part));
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
function parseDayOfMonth(
  text: string,
  now: Date,
  dayNames: string[],
  parser: chrono.Chrono,
): Date | null {
  const match = text.match(DAY_OF_MONTH_REGEX);
  if (!match) {
    return null;
  }
  const [, article, dayName, the, day, suffix, timeText] = match;
  // "Fri 12" may be Friday at 12, but "viernes 12" is always a date.
  const isSpanishDate =
    dayName !== undefined && dayNames === DAY_NAMES_BY_LOCALE.es;
  const isDate = isSpanishDate || Boolean(article ?? the ?? suffix);
  if (!isDate) {
    return null;
  }
  // "el 15 por la mañana", "el 15 a las 9 de la mañana". But "viernes 10 de la mañana" is a time.
  const clockTime = timeText?.replace(
    /^por la manana ?| (?:de|por) la manana$/,
    "",
  );
  const time = clockTime
    ? parseClockTime(clockTime, now, parser)
    : DEFAULT_SNOOZE_TIME;
  if (!time) {
    return null;
  }
  const date = nextDayOfMonth(now, parseInt(day, 10), time);
  // "Monday the 16th" when the 16th is a Tuesday: one of the two is wrong.
  const isOnNamedDay =
    dayName === undefined ||
    date?.getDay() === findDayOfWeek(dayName, dayNames);
  return isOnNamedDay ? date : null;
}

function addCalendarDays(from: Date, days: number): Date {
  const result = new Date(from);
  result.setDate(result.getDate() + days);
  result.setHours(SNOOZE_CONSTANTS.DEFAULT_SNOOZE_HOUR, 0, 0, 0);
  return result;
}

interface DurationUnit {
  words: string[];
  addTo: (from: Date, amount: number) => Date;
}

// What people type after a number, short ("3d") or as a word ("3 days",
// "3 días" once the accent is stripped). A bare "m" is always minutes; months
// need "mo" or the word. Mirrors the client's parser
// (client/src/utils/parseDuration.ts).
const DURATION_UNITS: DurationUnit[] = [
  {
    words: ["m", "min", "mins", "minute", "minutes", "minuto", "minutos"],
    addTo: (from, amount) =>
      new Date(from.getTime() + amount * MILLISECONDS.MINUTE),
  },
  {
    words: ["h", "hr", "hrs", "hour", "hours", "hora", "horas"],
    addTo: (from, amount) =>
      new Date(from.getTime() + amount * MILLISECONDS.HOUR),
  },
  { words: ["d", "day", "days", "dia", "dias"], addTo: addCalendarDays },
  {
    words: ["w", "week", "weeks", "semana", "semanas"],
    addTo: (from, amount) =>
      addCalendarDays(from, amount * SNOOZE_CONSTANTS.DAYS_IN_WEEK),
  },
  { words: ["mo", "month", "months", "mes", "meses"], addTo: addMonths },
];

/** "3d" / "3 days" → that long after `now`; null when `text` says anything else. */
function parseRelativeDuration(text: string, now: Date): Date | null {
  const [, amount, word] = text.match(NUMBER_AND_WORD_REGEX) ?? [];
  const unit = DURATION_UNITS.find(({ words }) => words.includes(word));
  return unit ? unit.addTo(now, parseInt(amount, 10)) : null;
}

/**
 * chrono fills a date-only phrase ("tomorrow", "next week", "in 2 days") with
 * the reference clock time, so "tomorrow" typed at 16:29 means "tomorrow at
 * 16:29" rather than the start of the day. Snap those to the same default hour
 * the day-name and "3d"/"2w" paths already use.
 *
 * Only phrases that carried the clock across untouched are snapped: an explicit
 * time ("5pm", "tomorrow at 9am") is certain, and a phrase chrono gave its own
 * implied hour ("tonight" → 22:00, "next monday" → 12:00) already means
 * something specific and must be left alone — snapping those could even move
 * the result into the past.
 */
function snapDateOnlyResultToDefaultHour(
  result: ParsedResult,
  now: Date,
): Date {
  const parsed = result.start.date();
  const carriedReferenceClock =
    parsed.getHours() === now.getHours() &&
    parsed.getMinutes() === now.getMinutes();
  const isLaterDay = parsed.toDateString() !== now.toDateString();
  if (!result.start.isCertain("hour") && carriedReferenceClock && isLaterDay) {
    parsed.setHours(SNOOZE_CONSTANTS.DEFAULT_SNOOZE_HOUR, 0, 0, 0);
  }
  return parsed;
}

/**
 * chrono takes a weekday as the nearest one, so "Mon 9am" typed on a Wednesday
 * was two days ago; people mean the one to come, unless they say "last Monday".
 * A clock time on its own ("1pm" typed at 3pm) stays in the past, so a form can
 * say that it has passed.
 */
function moveToComingWeekday(
  date: Date,
  text: string,
  result: ParsedResult,
  now: Date,
): Date {
  const isWeekdayOnly =
    result.start.isCertain("weekday") && !result.start.isCertain("day");
  const isPastMeant = /\b(?:last|pasado|ultimo)\b/.test(text);
  if (!isWeekdayOnly || date > now || isPastMeant) {
    return date;
  }
  const comingWeekday = new Date(date);
  comingWeekday.setDate(date.getDate() + SNOOZE_CONSTANTS.DAYS_IN_WEEK);
  return comingWeekday;
}

/** Does this part of a text name a month, day or day name that `date` doesn't have? */
function namesOtherDay({ start }: ParsedResult, date: Date): boolean {
  const own = {
    day: date.getDate(),
    month: date.getMonth() + 1,
    weekday: date.getDay(),
  };
  return DATE_PARTS.some(
    (part) => start.isCertain(part) && start.get(part) !== own[part],
  );
}

/**
 * chrono reads the "mañana" of "a las 9 de la mañana" as tomorrow, but after "la"
 * it always means the morning.
 */
function isMorning({ index, text: word }: ParsedResult, text: string): boolean {
  return /^ma[ñn]ana$/.test(word) && text.endsWith(" la ", index);
}

/**
 * chrono skips what it can't read: "3 days 9am" is just "9am" to it and "Monday
 * week" just "Monday". `date` comes from the first part that it read, so it is a
 * guess when a word that moves the day was skipped (not "this week") or when a later
 * part names another day ("next week Friday", "Monday in July"). A skipped number
 * counts too, unless it is the very day of `date` ("9am Monday the 5th") or chrono
 * is certain of the day anyway ("tomorrow 9").
 */
function isGuess(
  date: Date,
  text: string,
  [result, ...others]: ParsedResult[],
): boolean {
  const skipped = deaccent(text.replace(result.text, ""))
    .replace(/this week|esta semana/, "")
    .trim();
  // "Monday next" is the coming Monday, "Monday after next" isn't.
  const isAfterNext = text.includes("after next") && skipped.includes("next");
  const [, day] = skipped.match(/^(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?$/) ?? [];
  const isNumberWrong = /\d/.test(skipped)
    ? Number(day) !== date.getDate()
    : SPANISH_DAY_REGEX.test(deaccent(text));
  return (
    isAfterNext ||
    DAY_CHANGING_REGEX.test(skipped) ||
    others.some(
      (other) => !isMorning(other, text) && namesOtherDay(other, date),
    ) ||
    (isNumberWrong && !result.start.isCertain("day"))
  );
}

/**
 * Parses a free-text duration/time into an absolute Date.
 *
 * Supports the same syntax as the snooze input so that snooze and reply
 * follow-up reminders behave identically:
 *   - day names ("mon"/"monday"/"lun", "wed"/"mié") → next occurrence at the default hour
 *   - natural language ("tomorrow", "5pm", "next Monday" / "mañana", "próximo lunes")
 *     via chrono's locale-specific parser
 *   - relative durations ("4h", "90m", "3d", "2w", "3 days", "2 weeks")
 *   - months: "3mo" or "3 months" (bare "m" is always minutes)
 *   - day of month ("15th", "the 15th", "on the 15th") → next occurrence at the
 *     default hour, or at the time that follows it ("the 15th 9am")
 *
 * Falls back to one hour from `now` when the input cannot be parsed.
 *
 * @param duration Raw user-entered duration string.
 * @param now Reference time; injectable for deterministic tests.
 * @param locale UI language (e.g. "en", "es"); selects day names + chrono parser.
 */
export function parseDurationToDate(
  duration: string,
  now: Date = new Date(),
  locale = "en",
): Date {
  const trimmed = duration.toLowerCase().trim().replace(/\s+/g, " ");
  const normalized = trimmed
    .replace(ALIAS_REGEX, (match) => WORD_ALIASES[match] ?? match)
    // chrono reads only the 17 of "17:30h" and nothing of "a las 17h".
    .replace(/(:\d{2})h(?:r?s)?\b/g, "$1 h")
    .replace(/\b(at|a las?) (\d{1,2}) ?h(?:r?s|oras?)?\b/g, "$1 $2:00");
  const base = baseLocale(locale);
  const dayNames = DAY_NAMES_BY_LOCALE[base] ?? DAY_NAMES_BY_LOCALE.en;

  const withoutAccents = deaccent(normalized);
  const targetDay = findDayOfWeek(withoutAccents, dayNames);
  if (targetDay !== undefined) {
    const currentDay = now.getDay();
    let daysUntil = targetDay - currentDay;

    if (daysUntil <= 0) {
      daysUntil += SNOOZE_CONSTANTS.DAYS_IN_WEEK;
    }

    const nextDate = new Date(now);
    nextDate.setDate(now.getDate() + daysUntil);
    nextDate.setHours(SNOOZE_CONSTANTS.DEFAULT_SNOOZE_HOUR, 0, 0, 0);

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
  const [result] = results;
  if (result) {
    const date = moveToComingWeekday(
      snapDateOnlyResultToDefaultHour(result, now),
      withoutAccents,
      result,
      now,
    );
    if (!isGuess(date, normalized, results)) {
      return date;
    }
  }

  return new Date(now.getTime() + MILLISECONDS.HOUR);
}

/**
 * Converts a free-text duration into a whole number of hours from `now`,
 * for use as an expected-reply / follow-up window.
 *
 * Always returns at least 1 (a past or sub-hour target still schedules a
 * follow-up an hour out), matching the integer-hours contract the reply
 * follow-up pipeline expects.
 *
 * @param duration Raw user-entered duration string.
 * @param now Reference time; injectable for deterministic tests.
 * @param locale UI language (e.g. "en", "es"); selects day names + chrono parser.
 */
export function durationToHours(
  duration: string,
  now: Date = new Date(),
  locale = "en",
): number {
  return hoursUntil(parseDurationToDate(duration, now, locale), now);
}

/**
 * Whole hours from `now` until `target`, rounded up and never below 1 — the
 * integer-hours contract the reply follow-up pipeline expects.
 */
export function hoursUntil(target: Date, now: Date): number {
  const hours = Math.ceil(
    (target.getTime() - now.getTime()) / MILLISECONDS.HOUR,
  );
  return Math.max(MIN_FOLLOW_UP_HOURS, hours);
}
