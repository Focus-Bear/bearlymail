import en from 'locales/en.json';
import es from 'locales/es.json';

/**
 * The inbox has Triage / Action / Follow Up tabs and Can wait / Get on it /
 * Oh sh$t priority levels. The help and marketing copy once described the old
 * "Process" tab and a 1–5 star rating (#542); this keeps that from coming back.
 */
const STALE_WORKFLOW_PATTERNS: readonly RegExp[] = [
  /\bProcess tab\b/i,
  /\b(?:move|moves|moved) to (?:the )?Process\b/i,
  /\bTriage → Process\b/i,
  /\b1\s*[-–]\s*5 stars?\b/i,
  /\bpestaña Proceso\b/i,
  /\bse mueven a Proceso\b/i,
];

/** The one deliberate mention, telling returning users the tab was renamed. */
const RENAME_NOTE = /used to be called Process/;

type LocaleTree = { [key: string]: string | LocaleTree };

function collectStrings(tree: LocaleTree, path: string[] = []): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[[...path, key].join('.'), value]] : collectStrings(value, [...path, key])
  );
}

const userFacingSections = (locale: LocaleTree) =>
  collectStrings({ help: locale.help, landing: locale.landing, onboarding: locale.onboarding } as LocaleTree);

describe.each([
  ['en', en as LocaleTree],
  ['es', es as LocaleTree],
])('%s help, tour and landing copy', (_lang, locale) => {
  it('never describes the retired Process tab or star ratings', () => {
    const stale = userFacingSections(locale).filter(
      ([, text]) => !RENAME_NOTE.test(text) && STALE_WORKFLOW_PATTERNS.some(pattern => pattern.test(text))
    );
    expect(stale).toEqual([]);
  });
});
