import { canonicalNumberPattern } from '@shared/symbolic-vocabulary';
import {
  calcLifePath,
  parseDateOnly,
  calcBirthday,
  calcAvailableNameNumerology,
  calcPersonalYear,
} from '@soulcodex/core';

interface ResolvedNumerologyData {
  status: 'resolved';
  lifePath: number;
  birthday: number;
  expression: number | null;
  soulUrge: number | null;
  personality: number | null;
  maturity: number | null;
  personalYear: number;
  interpretations: {
    lifePath: string;
    birthday: string;
    expression: string;
    soulUrge: string;
    personality: string;
    maturity: string;
    personalYear: string;
  };
}

interface UnresolvedNumerologyData {
  status: 'unresolved';
  reason: string;
  lifePath?: undefined;
  birthday?: undefined;
  expression?: undefined;
  soulUrge?: undefined;
  personality?: undefined;
  maturity?: undefined;
  personalYear?: undefined;
  interpretations?: undefined;
}

export type NumerologyData = ResolvedNumerologyData | UnresolvedNumerologyData;

function isValidDate(dateStr: string): boolean {
  try { parseDateOnly(dateStr); return true; } catch { return false; }
}

function lifePathInterpretation(lifePath: number): string {
  const pattern = canonicalNumberPattern(lifePath);
  if (!pattern) return `Life Path ${lifePath}: deterministic number, symbolic interpretation.`;
  return `Life Path ${lifePath} is a deterministic calculation. In Soul Codex's symbolic vocabulary, it emphasizes ${pattern.drive}, with a constructive expression of ${pattern.gift} and a possible overuse pattern of ${pattern.shadow}. Treat this as a reflection prompt, not a fixed purpose or destiny.`;
}

export function calculateNumerology(fullBirthName: string | null | undefined, birthDate: string): NumerologyData {
  // Date-based numerology must remain available even when the full birth name
  // is unknown. Name-based numerology is never inferred from a display name.
  if (!isValidDate(birthDate)) {
    return {
      status: 'unresolved',
      reason: birthDate ? `Birth date "${birthDate}" is not in valid YYYY-MM-DD format or is not a real date` : 'Birth date is required',
    };
  }

  const lifePath = calcLifePath(birthDate);
  const birthday = calcBirthday(birthDate);
  const personalYear = calcPersonalYear(birthDate);

  const { expression, soulUrge, personality, maturity } = calcAvailableNameNumerology(fullBirthName, birthDate);

  const nameMissing = typeof fullBirthName !== 'string' || !fullBirthName.trim();
  const unavailable = (label: string) => `${label} unavailable: ${nameMissing ? 'full birth name was not supplied.' : 'the required name letters were missing or unsupported.'}`;

  return {
    status: 'resolved',
    lifePath,
    birthday,
    expression,
    soulUrge,
    personality,
    maturity,
    personalYear,
    interpretations: {
      lifePath: lifePathInterpretation(lifePath),
      birthday: `Birthday Number ${birthday}: a deterministic reduction of the calendar day of birth used as symbolic reflection.`,
      expression: expression === null
        ? unavailable("Expression")
        : `Expression Number ${expression}: deterministic from the supplied full birth name; interpretation is symbolic.`,
      soulUrge: soulUrge === null
        ? unavailable("Soul Urge")
        : `Soul Urge ${soulUrge}: deterministic from vowels in the supplied full birth name; interpretation is symbolic.`,
      personality: personality === null
        ? unavailable("Personality Number")
        : `Personality Number ${personality}: deterministic from consonants in the supplied full birth name; interpretation is symbolic.`,
      maturity: maturity === null
        ? unavailable("Maturity Number")
        : `Maturity Number ${maturity}: deterministic from Life Path plus Expression using the supplied full birth name; interpretation is symbolic.`,
      personalYear: `Personal Year ${personalYear}: a deterministic calendar-year cycle; its interpretation is symbolic, not a forecast.`
    }
  };
}
