/**
 * Классификация казахских букв для образовательной игры.
 * Правильные ответы вычисляются ТОЛЬКО здесь, обычным TypeScript-кодом.
 * AI не является источником правильных ответов.
 */

export type LetterKind = "V" | "C";

/** Гласные (по правилам проекта: и и у считаются гласными). */
export const KAZAKH_VOWELS: readonly string[] = [
  "а", "ә", "е", "ё", "и", "о", "ө", "ұ", "ү", "ы", "і", "э", "ю", "я", "у",
];

/** Согласные. */
export const KAZAKH_CONSONANTS: readonly string[] = [
  "б", "в", "г", "ғ", "д", "ж", "з", "й", "к", "қ", "л", "м", "н", "ң",
  "п", "р", "с", "т", "ф", "х", "һ", "ц", "ч", "ш", "щ",
];

const VOWEL_SET = new Set(KAZAKH_VOWELS);
const CONSONANT_SET = new Set(KAZAKH_CONSONANTS);

/** Недопустимые символы: ь и ъ не имеют самостоятельного звука. */
const FORBIDDEN = new Set(["ь", "ъ"]);

export class InvalidWordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidWordError";
  }
}

/**
 * Нормализует слово: lowercase → NFC → латинская i → кириллическая і.
 * Единственное разрешённое преобразование визуально похожих символов — латинская i.
 */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFC")
    .replace(/i/g, "і");
}

/**
 * Классифицирует каждую букву слова как V (гласная) или C (согласная).
 * Бросает InvalidWordError при недопустимом символе.
 */
export function classifyWord(word: string): LetterKind[] {
  if (typeof word !== "string") {
    throw new InvalidWordError("Сөз мәтін болуы керек.");
  }
  const normalized = normalizeWord(word);
  if (normalized.length === 0) {
    throw new InvalidWordError("Сөз бос болмауы керек.");
  }
  const result: LetterKind[] = [];
  for (const char of normalized) {
    if (FORBIDDEN.has(char)) {
      throw new InvalidWordError(`«${char}» әрпі ойын сөзінде қолданылмайды.`);
    }
    if (VOWEL_SET.has(char)) {
      result.push("V");
    } else if (CONSONANT_SET.has(char)) {
      result.push("C");
    } else {
      throw new InvalidWordError(`«${char}» таңбасы жарамсыз. Тек қазақ кириллицасы қолданылады.`);
    }
  }
  return result;
}

/** true, если слово проходит classifyWord без ошибки. */
export function isKazakhGameWord(word: string): boolean {
  try {
    classifyWord(word);
    return true;
  } catch {
    return false;
  }
}

/** Возвращает классификацию или null (без броска) — удобно для UI. */
export function tryClassifyWord(word: string): LetterKind[] | null {
  try {
    return classifyWord(word);
  } catch {
    return null;
  }
}
