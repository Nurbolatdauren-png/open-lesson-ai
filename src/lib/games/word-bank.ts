import { classifyWord, normalizeWord } from "../kazakh-letters.ts";

export type GameCategory =
  | "аралас"
  | "жануарлар"
  | "жемістер мен көкөністер"
  | "мектеп"
  | "табиғат"
  | "тағам"
  | "көлік"
  | "үй мен отбасы";

export type BankCategory = Exclude<GameCategory, "аралас">;

export interface BankWord {
  word: string;
  emoji: string;
  category: BankCategory;
  grades: number[];
}

/**
 * Встроенный банк казахских слов для начальной школы.
 * Каждое слово проходит classifyWord. Правильные ответы вычисляются кодом, не AI.
 */
export const WORD_BANK: readonly BankWord[] = [
  // жануарлар
  { word: "сиыр", emoji: "🐄", category: "жануарлар", grades: [1, 2] },
  { word: "мысық", emoji: "🐱", category: "жануарлар", grades: [1, 2] },
  { word: "ит", emoji: "🐶", category: "жануарлар", grades: [1] },
  { word: "қой", emoji: "🐑", category: "жануарлар", grades: [1, 2] },
  { word: "жылқы", emoji: "🐴", category: "жануарлар", grades: [1, 2, 3] },
  { word: "түйе", emoji: "🐫", category: "жануарлар", grades: [1, 2, 3] },
  { word: "аю", emoji: "🐻", category: "жануарлар", grades: [1, 2] },
  { word: "қоян", emoji: "🐰", category: "жануарлар", grades: [1, 2] },
  { word: "піл", emoji: "🐘", category: "жануарлар", grades: [1, 2] },
  { word: "арыстан", emoji: "🦁", category: "жануарлар", grades: [2, 3, 4] },
  { word: "балық", emoji: "🐟", category: "жануарлар", grades: [1, 2, 3] },
  { word: "құс", emoji: "🐦", category: "жануарлар", grades: [1, 2] },
  { word: "тауық", emoji: "🐔", category: "жануарлар", grades: [1, 2, 3] },
  { word: "қасқыр", emoji: "🐺", category: "жануарлар", grades: [2, 3, 4] },
  { word: "түлкі", emoji: "🦊", category: "жануарлар", grades: [1, 2, 3] },
  { word: "ешкі", emoji: "🐐", category: "жануарлар", grades: [1, 2] },
  { word: "көбелек", emoji: "🦋", category: "жануарлар", grades: [2, 3, 4] },
  { word: "ара", emoji: "🐝", category: "жануарлар", grades: [1, 2] },
  { word: "қоңыз", emoji: "🪲", category: "жануарлар", grades: [2, 3] },
  { word: "жылан", emoji: "🐍", category: "жануарлар", grades: [2, 3] },
  { word: "тасбақа", emoji: "🐢", category: "жануарлар", grades: [2, 3, 4] },
  { word: "бақа", emoji: "🐸", category: "жануарлар", grades: [1, 2] },
  { word: "үйрек", emoji: "🦆", category: "жануарлар", grades: [1, 2, 3] },
  { word: "қаз", emoji: "🪿", category: "жануарлар", grades: [1, 2] },
  { word: "бүркіт", emoji: "🦅", category: "жануарлар", grades: [3, 4] },
  { word: "жапалақ", emoji: "🦉", category: "жануарлар", grades: [3, 4] },
  { word: "торғай", emoji: "🐦", category: "жануарлар", grades: [2, 3, 4] },
  { word: "көгершін", emoji: "🕊️", category: "жануарлар", grades: [3, 4] },
  { word: "қарға", emoji: "🐦‍⬛", category: "жануарлар", grades: [2, 3] },
  { word: "сауысқан", emoji: "🐦", category: "жануарлар", grades: [3, 4] },
  { word: "тышқан", emoji: "🐭", category: "жануарлар", grades: [2, 3, 4] },
  { word: "тиін", emoji: "🐿️", category: "жануарлар", grades: [2, 3] },
  { word: "кірпі", emoji: "🦔", category: "жануарлар", grades: [1, 2, 3] },
  { word: "борсық", emoji: "🦡", category: "жануарлар", grades: [3, 4] },
  { word: "бұғы", emoji: "🦌", category: "жануарлар", grades: [2, 3] },
  { word: "елік", emoji: "🦌", category: "жануарлар", grades: [2, 3] },
  { word: "арқар", emoji: "🐏", category: "жануарлар", grades: [3, 4] },
  { word: "киік", emoji: "🦌", category: "жануарлар", grades: [2, 3] },
  { word: "барыс", emoji: "🐆", category: "жануарлар", grades: [2, 3, 4] },
  { word: "жолбарыс", emoji: "🐅", category: "жануарлар", grades: [3, 4] },
  { word: "аққу", emoji: "🦢", category: "жануарлар", grades: [2, 3] },
  { word: "шошқа", emoji: "🐷", category: "жануарлар", grades: [2, 3] },
  { word: "қошқар", emoji: "🐏", category: "жануарлар", grades: [2, 3, 4] },
  { word: "лақ", emoji: "🐐", category: "жануарлар", grades: [1, 2] },
  { word: "бота", emoji: "🐫", category: "жануарлар", grades: [1, 2] },
  { word: "құлын", emoji: "🐴", category: "жануарлар", grades: [2, 3] },
  { word: "бұзау", emoji: "🐄", category: "жануарлар", grades: [2, 3] },
  { word: "қозы", emoji: "🐑", category: "жануарлар", grades: [1, 2] },
  { word: "күшік", emoji: "🐶", category: "жануарлар", grades: [1, 2, 3] },
  { word: "бөкен", emoji: "🦌", category: "жануарлар", grades: [3, 4] },
  { word: "сазан", emoji: "🐟", category: "жануарлар", grades: [2, 3, 4] },
  { word: "шаян", emoji: "🦂", category: "жануарлар", grades: [2, 3] },
  { word: "өрмекші", emoji: "🕷️", category: "жануарлар", grades: [3, 4] },
  { word: "құмырсқа", emoji: "🐜", category: "жануарлар", grades: [3, 4] },
  { word: "шыбын", emoji: "🪰", category: "жануарлар", grades: [2, 3] },
  { word: "маса", emoji: "🦟", category: "жануарлар", grades: [1, 2] },
  { word: "құрт", emoji: "🐛", category: "жануарлар", grades: [1, 2] },
  { word: "ұлу", emoji: "🐌", category: "жануарлар", grades: [2, 3] },
  { word: "құндыз", emoji: "🦫", category: "жануарлар", grades: [3, 4] },
  { word: "қабан", emoji: "🐗", category: "жануарлар", grades: [2, 3] },

  // жемістер мен көкөністер
  { word: "алма", emoji: "🍎", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "алмұрт", emoji: "🍐", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "қауын", emoji: "🍈", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "қарбыз", emoji: "🍉", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "жүзім", emoji: "🍇", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "лимон", emoji: "🍋", category: "жемістер мен көкөністер", grades: [2, 3] },
  { word: "қияр", emoji: "🥒", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "сәбіз", emoji: "🥕", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "банан", emoji: "🍌", category: "жемістер мен көкөністер", grades: [1, 2, 3] },
  { word: "мандарин", emoji: "🍊", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "шабдалы", emoji: "🍑", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "өрік", emoji: "🍑", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "шие", emoji: "🍒", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "құлпынай", emoji: "🍓", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "ананас", emoji: "🍍", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "киви", emoji: "🥝", category: "жемістер мен көкөністер", grades: [2, 3] },
  { word: "құрма", emoji: "🌴", category: "жемістер мен көкөністер", grades: [2, 3] },
  { word: "інжір", emoji: "🫒", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "анар", emoji: "🍎", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "жаңғақ", emoji: "🥜", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "картоп", emoji: "🥔", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "пияз", emoji: "🧅", category: "жемістер мен көкөністер", grades: [1, 2] },
  { word: "сарымсақ", emoji: "🧄", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "қызанақ", emoji: "🍅", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "бұрыш", emoji: "🫑", category: "жемістер мен көкөністер", grades: [2, 3] },
  { word: "қызылша", emoji: "🫜", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "орамжапырақ", emoji: "🥬", category: "жемістер мен көкөністер", grades: [4] },
  { word: "қызғалдақ", emoji: "🌷", category: "табиғат", grades: [3, 4] },
  { word: "жүгері", emoji: "🌽", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "бұршақ", emoji: "🫛", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "асқабақ", emoji: "🎃", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "баклажан", emoji: "🍆", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "балдырған", emoji: "🌿", category: "табиғат", grades: [3, 4] },
  { word: "қарақат", emoji: "🫐", category: "жемістер мен көкөністер", grades: [2, 3, 4] },
  { word: "бүлдірген", emoji: "🍓", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "мойыл", emoji: "🫐", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "долана", emoji: "🍒", category: "жемістер мен көкөністер", grades: [3, 4] },
  { word: "зімбір", emoji: "🫚", category: "тағам", grades: [3, 4] },

  // мектеп
  { word: "мектеп", emoji: "🏫", category: "мектеп", grades: [1, 2, 3] },
  { word: "кітап", emoji: "📖", category: "мектеп", grades: [1, 2, 3] },
  { word: "қалам", emoji: "✏️", category: "мектеп", grades: [1, 2, 3] },
  { word: "доп", emoji: "⚽", category: "мектеп", grades: [1, 2] },
  { word: "дәптер", emoji: "📓", category: "мектеп", grades: [1, 2, 3] },
  { word: "сынып", emoji: "🏫", category: "мектеп", grades: [1, 2, 3] },
  { word: "тақта", emoji: "📋", category: "мектеп", grades: [1, 2, 3] },
  { word: "парта", emoji: "🪑", category: "мектеп", grades: [1, 2, 3] },
  { word: "орындық", emoji: "🪑", category: "мектеп", grades: [2, 3, 4] },
  { word: "сөмке", emoji: "🎒", category: "мектеп", grades: [1, 2, 3] },
  { word: "сызғыш", emoji: "📏", category: "мектеп", grades: [2, 3, 4] },
  { word: "өшіргіш", emoji: "🧽", category: "мектеп", grades: [3, 4] },
  { word: "қарындаш", emoji: "✏️", category: "мектеп", grades: [2, 3, 4] },
  { word: "бояу", emoji: "🎨", category: "мектеп", grades: [1, 2] },
  { word: "қылқалам", emoji: "🖌️", category: "мектеп", grades: [3, 4] },
  { word: "қағаз", emoji: "📄", category: "мектеп", grades: [1, 2, 3] },
  { word: "желім", emoji: "🧴", category: "мектеп", grades: [1, 2, 3] },
  { word: "қайшы", emoji: "✂️", category: "мектеп", grades: [1, 2, 3] },
  { word: "сабақ", emoji: "📚", category: "мектеп", grades: [1, 2, 3] },
  { word: "мұғалім", emoji: "👩‍🏫", category: "мектеп", grades: [2, 3, 4] },
  { word: "оқушы", emoji: "🧑‍🎓", category: "мектеп", grades: [1, 2, 3] },
  { word: "қоңырау", emoji: "🔔", category: "мектеп", grades: [2, 3, 4] },
  { word: "глобус", emoji: "🌍", category: "мектеп", grades: [2, 3, 4] },
  { word: "карта", emoji: "🗺️", category: "мектеп", grades: [1, 2, 3] },
  { word: "бор", emoji: "🖍️", category: "мектеп", grades: [1, 2] },
  { word: "қаламсап", emoji: "🖊️", category: "мектеп", grades: [3, 4] },
  { word: "есеп", emoji: "🔢", category: "мектеп", grades: [1, 2] },
  { word: "әліппе", emoji: "🔤", category: "мектеп", grades: [1, 2, 3] },
  { word: "кітапхана", emoji: "📚", category: "мектеп", grades: [3, 4] },
  { word: "спортзал", emoji: "🏀", category: "мектеп", grades: [3, 4] },
  { word: "асхана", emoji: "🍽️", category: "мектеп", grades: [2, 3, 4] },
  { word: "кезеқ", emoji: "📝", category: "мектеп", grades: [2, 3] },
  { word: "баға", emoji: "💯", category: "мектеп", grades: [1, 2] },
  { word: "күнделік", emoji: "📔", category: "мектеп", grades: [3, 4] },
  { word: "қап", emoji: "👝", category: "мектеп", grades: [1, 2] },
  { word: "қобдиша", emoji: "🗃️", category: "мектеп", grades: [3, 4] },

  // табиғат
  { word: "күн", emoji: "☀️", category: "табиғат", grades: [1, 2] },
  { word: "ай", emoji: "🌙", category: "табиғат", grades: [1, 2] },
  { word: "жұлдыз", emoji: "⭐", category: "табиғат", grades: [2, 3, 4] },
  { word: "гүл", emoji: "🌸", category: "табиғат", grades: [1, 2] },
  { word: "ағаш", emoji: "🌳", category: "табиғат", grades: [1, 2] },
  { word: "су", emoji: "💧", category: "табиғат", grades: [1] },
  { word: "от", emoji: "🔥", category: "табиғат", grades: [1] },
  { word: "қар", emoji: "❄️", category: "табиғат", grades: [1, 2] },
  { word: "жаңбыр", emoji: "🌧️", category: "табиғат", grades: [2, 3, 4] },
  { word: "бұлт", emoji: "☁️", category: "табиғат", grades: [1, 2, 3] },
  { word: "жел", emoji: "🌬️", category: "табиғат", grades: [1, 2] },
  { word: "тау", emoji: "⛰️", category: "табиғат", grades: [1, 2] },
  { word: "тас", emoji: "🪨", category: "табиғат", grades: [1, 2] },
  { word: "өзен", emoji: "🏞️", category: "табиғат", grades: [1, 2] },
  { word: "көл", emoji: "🏞️", category: "табиғат", grades: [1, 2] },
  { word: "теңіз", emoji: "🌊", category: "табиғат", grades: [2, 3] },
  { word: "орман", emoji: "🌲", category: "табиғат", grades: [2, 3] },
  { word: "дала", emoji: "🌾", category: "табиғат", grades: [1, 2] },
  { word: "шөл", emoji: "🏜️", category: "табиғат", grades: [1, 2] },
  { word: "құм", emoji: "🏖️", category: "табиғат", grades: [1, 2] },
  { word: "топырақ", emoji: "🟤", category: "табиғат", grades: [2, 3, 4] },
  { word: "шөп", emoji: "🌿", category: "табиғат", grades: [1, 2] },
  { word: "жапырақ", emoji: "🍃", category: "табиғат", grades: [2, 3, 4] },
  { word: "бұта", emoji: "🌳", category: "табиғат", grades: [1, 2] },
  { word: "бұтақ", emoji: "🌿", category: "табиғат", grades: [2, 3] },
  { word: "тамыр", emoji: "🌱", category: "табиғат", grades: [2, 3] },
  { word: "дән", emoji: "🌾", category: "табиғат", grades: [1, 2] },
  { word: "тұқым", emoji: "🌱", category: "табиғат", grades: [2, 3] },
  { word: "мұз", emoji: "🧊", category: "табиғат", grades: [1, 2] },
  { word: "тұман", emoji: "🌫️", category: "табиғат", grades: [2, 3] },
  { word: "кемпірқосақ", emoji: "🌈", category: "табиғат", grades: [4] },
  { word: "найзағай", emoji: "⚡", category: "табиғат", grades: [3, 4] },
  { word: "дауыл", emoji: "🌪️", category: "табиғат", grades: [2, 3] },
  { word: "арал", emoji: "🏝️", category: "табиғат", grades: [1, 2] },
  { word: "жаға", emoji: "🏖️", category: "табиғат", grades: [1, 2] },
  { word: "толқын", emoji: "🌊", category: "табиғат", grades: [2, 3, 4] },
  { word: "бұлақ", emoji: "⛲", category: "табиғат", grades: [2, 3] },
  { word: "сарқырама", emoji: "🏞️", category: "табиғат", grades: [3, 4] },
  { word: "шың", emoji: "🏔️", category: "табиғат", grades: [1, 2] },
  { word: "шатқал", emoji: "🏞️", category: "табиғат", grades: [3, 4] },
  { word: "үңгір", emoji: "🕳️", category: "табиғат", grades: [2, 3] },
  { word: "қия", emoji: "🧗", category: "табиғат", grades: [1, 2] },
  { word: "көкжиек", emoji: "🌅", category: "табиғат", grades: [3, 4] },
  { word: "таң", emoji: "🌅", category: "табиғат", grades: [1, 2] },
  { word: "кеш", emoji: "🌆", category: "табиғат", grades: [1, 2] },
  { word: "түн", emoji: "🌃", category: "табиғат", grades: [1, 2] },
  { word: "жарық", emoji: "💡", category: "табиғат", grades: [2, 3] },
  { word: "көлеңке", emoji: "👤", category: "табиғат", grades: [3, 4] },
  { word: "ауа", emoji: "🌬️", category: "табиғат", grades: [1, 2] },

  // тағам
  { word: "нан", emoji: "🍞", category: "тағам", grades: [1, 2] },
  { word: "сүт", emoji: "🥛", category: "тағам", grades: [1, 2] },
  { word: "жұмыртқа", emoji: "🥚", category: "тағам", grades: [3, 4] },
  { word: "ет", emoji: "🍖", category: "тағам", grades: [1] },
  { word: "май", emoji: "🧈", category: "тағам", grades: [1, 2] },
  { word: "ірімшік", emoji: "🧀", category: "тағам", grades: [2, 3, 4] },
  { word: "қаймақ", emoji: "🥛", category: "тағам", grades: [2, 3, 4] },
  { word: "айран", emoji: "🥛", category: "тағам", grades: [2, 3] },
  { word: "қымыз", emoji: "🥛", category: "тағам", grades: [2, 3] },
  { word: "шұбат", emoji: "🥛", category: "тағам", grades: [2, 3] },
  { word: "сорпа", emoji: "🍲", category: "тағам", grades: [2, 3] },
  { word: "көже", emoji: "🥣", category: "тағам", grades: [1, 2] },
  { word: "ботқа", emoji: "🥣", category: "тағам", grades: [1, 2] },
  { word: "палау", emoji: "🍚", category: "тағам", grades: [2, 3] },
  { word: "күріш", emoji: "🍚", category: "тағам", grades: [2, 3] },
  { word: "макарон", emoji: "🍝", category: "тағам", grades: [3, 4] },
  { word: "қуырдақ", emoji: "🍳", category: "тағам", grades: [3, 4] },
  { word: "манты", emoji: "🥟", category: "тағам", grades: [2, 3] },
  { word: "самса", emoji: "🥟", category: "тағам", grades: [2, 3] },
  { word: "бауырсақ", emoji: "🍩", category: "тағам", grades: [3, 4] },
  { word: "шелпек", emoji: "🫓", category: "тағам", grades: [2, 3, 4] },
  { word: "тоқаш", emoji: "🥖", category: "тағам", grades: [2, 3] },
  { word: "бәліш", emoji: "🥧", category: "тағам", grades: [2, 3] },
  { word: "торт", emoji: "🎂", category: "тағам", grades: [1, 2] },
  { word: "кәмпит", emoji: "🍬", category: "тағам", grades: [2, 3, 4] },
  { word: "шоколад", emoji: "🍫", category: "тағам", grades: [3, 4] },
  { word: "бал", emoji: "🍯", category: "тағам", grades: [1, 2] },
  { word: "тосап", emoji: "🍓", category: "тағам", grades: [2, 3] },
  { word: "қант", emoji: "🍬", category: "тағам", grades: [1, 2] },
  { word: "тұз", emoji: "🧂", category: "тағам", grades: [1, 2] },
  { word: "шай", emoji: "🍵", category: "тағам", grades: [1, 2] },
  { word: "шырын", emoji: "🧃", category: "тағам", grades: [2, 3] },
  { word: "компот", emoji: "🥤", category: "тағам", grades: [2, 3, 4] },
  { word: "қатық", emoji: "🥛", category: "тағам", grades: [2, 3] },
  { word: "сүзбе", emoji: "🧀", category: "тағам", grades: [2, 3] },
  { word: "қазы", emoji: "🌭", category: "тағам", grades: [1, 2] },
  { word: "шұжық", emoji: "🌭", category: "тағам", grades: [2, 3] },
  { word: "кеспе", emoji: "🍜", category: "тағам", grades: [2, 3] },
  { word: "балмұздақ", emoji: "🍦", category: "тағам", grades: [3, 4] },
  { word: "піспенан", emoji: "🍪", category: "тағам", grades: [3, 4] },
  { word: "құймақ", emoji: "🥞", category: "тағам", grades: [2, 3, 4] },
  { word: "ұн", emoji: "🌾", category: "тағам", grades: [1, 2] },

  // көлік
  { word: "ұшақ", emoji: "✈️", category: "көлік", grades: [1, 2] },
  { word: "пойыз", emoji: "🚆", category: "көлік", grades: [2, 3] },
  { word: "көлік", emoji: "🚗", category: "көлік", grades: [2, 3] },
  { word: "автобус", emoji: "🚌", category: "көлік", grades: [2, 3, 4] },
  { word: "трамвай", emoji: "🚊", category: "көлік", grades: [3, 4] },
  { word: "троллейбус", emoji: "🚎", category: "көлік", grades: [4] },
  { word: "велосипед", emoji: "🚲", category: "көлік", grades: [3, 4] },
  { word: "мотоцикл", emoji: "🏍️", category: "көлік", grades: [3, 4] },
  { word: "қайық", emoji: "🚣", category: "көлік", grades: [2, 3, 4] },
  { word: "кеме", emoji: "🚢", category: "көлік", grades: [1, 2] },
  { word: "тікұшақ", emoji: "🚁", category: "көлік", grades: [3, 4] },
  { word: "трактор", emoji: "🚜", category: "көлік", grades: [2, 3, 4] },
  { word: "жүк", emoji: "🚚", category: "көлік", grades: [1, 2] },
  { word: "такси", emoji: "🚕", category: "көлік", grades: [2, 3] },
  { word: "метро", emoji: "🚇", category: "көлік", grades: [2, 3] },
  { word: "арба", emoji: "🛒", category: "көлік", grades: [1, 2] },
  { word: "шана", emoji: "🛷", category: "көлік", grades: [1, 2] },
  { word: "зымыран", emoji: "🚀", category: "көлік", grades: [3, 4] },
  { word: "сал", emoji: "🛶", category: "көлік", grades: [1, 2] },
  { word: "доңғалақ", emoji: "🛞", category: "көлік", grades: [3, 4] },
  { word: "жол", emoji: "🛣️", category: "көлік", grades: [1, 2] },
  { word: "көпір", emoji: "🌉", category: "көлік", grades: [2, 3] },
  { word: "бағдаршам", emoji: "🚦", category: "көлік", grades: [3, 4] },
  { word: "бензин", emoji: "⛽", category: "көлік", grades: [3, 4] },
  { word: "вокзал", emoji: "🚉", category: "көлік", grades: [3, 4] },
  { word: "әуежай", emoji: "🛫", category: "көлік", grades: [3, 4] },
  { word: "айлақ", emoji: "⚓", category: "көлік", grades: [2, 3] },

  // үй мен отбасы
  { word: "үй", emoji: "🏠", category: "үй мен отбасы", grades: [1] },
  { word: "қолшатыр", emoji: "☂️", category: "үй мен отбасы", grades: [3, 4] },
  { word: "ана", emoji: "👩", category: "үй мен отбасы", grades: [1, 2] },
  { word: "әке", emoji: "👨", category: "үй мен отбасы", grades: [1, 2] },
  { word: "ата", emoji: "👴", category: "үй мен отбасы", grades: [1, 2] },
  { word: "әже", emoji: "👵", category: "үй мен отбасы", grades: [1, 2] },
  { word: "аға", emoji: "👦", category: "үй мен отбасы", grades: [1, 2] },
  { word: "әпке", emoji: "👧", category: "үй мен отбасы", grades: [1, 2] },
  { word: "іні", emoji: "👦", category: "үй мен отбасы", grades: [1, 2] },
  { word: "қарындас", emoji: "👧", category: "үй мен отбасы", grades: [3, 4] },
  { word: "бала", emoji: "🧒", category: "үй мен отбасы", grades: [1, 2] },
  { word: "отбасы", emoji: "👨‍👩‍👧", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "шаңырақ", emoji: "🏠", category: "үй мен отбасы", grades: [3, 4] },
  { word: "есік", emoji: "🚪", category: "үй мен отбасы", grades: [1, 2] },
  { word: "терезе", emoji: "🪟", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "қабырға", emoji: "🧱", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "төбе", emoji: "🏠", category: "үй мен отбасы", grades: [1, 2] },
  { word: "еден", emoji: "🟫", category: "үй мен отбасы", grades: [1, 2] },
  { word: "бөлме", emoji: "🚪", category: "үй мен отбасы", grades: [2, 3] },
  { word: "асүй", emoji: "🍳", category: "үй мен отбасы", grades: [1, 2, 3] },
  { word: "жатынбөлме", emoji: "🛏️", category: "үй мен отбасы", grades: [4] },
  { word: "төсек", emoji: "🛏️", category: "үй мен отбасы", grades: [2, 3] },
  { word: "жастық", emoji: "🛌", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "көрпе", emoji: "🛏️", category: "үй мен отбасы", grades: [2, 3] },
  { word: "жапқыш", emoji: "🧣", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "кілем", emoji: "🟥", category: "үй мен отбасы", grades: [2, 3] },
  { word: "үстел", emoji: "🪑", category: "үй мен отбасы", grades: [2, 3] },
  { word: "шкаф", emoji: "🗄️", category: "үй мен отбасы", grades: [2, 3] },
  { word: "айна", emoji: "🪞", category: "үй мен отбасы", grades: [1, 2] },
  { word: "сағат", emoji: "🕐", category: "үй мен отбасы", grades: [2, 3] },
  { word: "шам", emoji: "💡", category: "үй мен отбасы", grades: [1, 2] },
  { word: "теледидар", emoji: "📺", category: "үй мен отбасы", grades: [4] },
  { word: "тоңазытқыш", emoji: "🧊", category: "үй мен отбасы", grades: [4] },
  { word: "кіржуғыш", emoji: "🧺", category: "үй мен отбасы", grades: [4] },
  { word: "шаңсорғыш", emoji: "🧹", category: "үй мен отбасы", grades: [4] },
  { word: "үтік", emoji: "🔥", category: "үй мен отбасы", grades: [1, 2, 3] },
  { word: "ыдыс", emoji: "🍽️", category: "үй мен отбасы", grades: [1, 2] },
  { word: "тәрелке", emoji: "🍽️", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "кесе", emoji: "🥣", category: "үй мен отбасы", grades: [1, 2] },
  { word: "қасық", emoji: "🥄", category: "үй мен отбасы", grades: [2, 3] },
  { word: "шанышқы", emoji: "🍴", category: "үй мен отбасы", grades: [3, 4] },
  { word: "пышақ", emoji: "🔪", category: "үй мен отбасы", grades: [2, 3] },
  { word: "қазан", emoji: "🍲", category: "үй мен отбасы", grades: [2, 3] },
  { word: "таба", emoji: "🍳", category: "үй мен отбасы", grades: [1, 2] },
  { word: "шәйнек", emoji: "🫖", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "стақан", emoji: "🥛", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "сүлгі", emoji: "🧻", category: "үй мен отбасы", grades: [2, 3] },
  { word: "сабын", emoji: "🧼", category: "үй мен отбасы", grades: [2, 3] },
  { word: "тарақ", emoji: "🪮", category: "үй мен отбасы", grades: [2, 3] },
  { word: "киім", emoji: "👕", category: "үй мен отбасы", grades: [1, 2] },
  { word: "көйлек", emoji: "👗", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "шалбар", emoji: "👖", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "аяқкиім", emoji: "👟", category: "үй мен отбасы", grades: [3, 4] },
  { word: "бөрік", emoji: "🎩", category: "үй мен отбасы", grades: [2, 3] },
  { word: "қолғап", emoji: "🧤", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "шарф", emoji: "🧣", category: "үй мен отбасы", grades: [1, 2] },
  { word: "сөре", emoji: "🗄️", category: "үй мен отбасы", grades: [1, 2] },
  { word: "қорап", emoji: "📦", category: "үй мен отбасы", grades: [2, 3] },
  { word: "кілт", emoji: "🔑", category: "үй мен отбасы", grades: [1, 2] },
  { word: "құлып", emoji: "🔒", category: "үй мен отбасы", grades: [2, 3] },
  { word: "бесік", emoji: "🛏️", category: "үй мен отбасы", grades: [2, 3] },
  { word: "ойыншық", emoji: "🧸", category: "үй мен отбасы", grades: [3, 4] },
  { word: "қуыршақ", emoji: "🪆", category: "үй мен отбасы", grades: [3, 4] },
  { word: "сурет", emoji: "🖼️", category: "үй мен отбасы", grades: [2, 3] },
  { word: "гүлзар", emoji: "🌷", category: "үй мен отбасы", grades: [3, 4] },
  { word: "аула", emoji: "🏡", category: "үй мен отбасы", grades: [1, 2] },
  { word: "қоршау", emoji: "🚧", category: "үй мен отбасы", grades: [2, 3, 4] },
  { word: "баспалдақ", emoji: "🪜", category: "үй мен отбасы", grades: [4] },
  { word: "шатыр", emoji: "⛺", category: "үй мен отбасы", grades: [2, 3] },
];

/** Проверка банка при импорте в dev — бросает, если слово не проходит classifyWord. */
function assertBankValid() {
  const seen = new Set<string>();
  for (const entry of WORD_BANK) {
    const normalized = normalizeWord(entry.word);
    if (seen.has(normalized)) {
      throw new Error(`WORD_BANK duplicate: ${entry.word}`);
    }
    seen.add(normalized);
    classifyWord(entry.word);
    if (!entry.emoji) throw new Error(`WORD_BANK missing emoji: ${entry.word}`);
    if (!entry.grades.length) throw new Error(`WORD_BANK missing grades: ${entry.word}`);
  }
}

// Валидация выполняется один раз при загрузке модуля (дёшево, ~250 слов).
assertBankValid();

export interface PickOptions {
  category: GameCategory;
  grade: number;
  count: number;
  exclude: string[];
}

/**
 * Выбирает слова из банка: фильтр по категории/классу, exclude, дедуп, добор.
 * Никогда не бросает; возвращает до count слов.
 */
export function pickBankWords(opts: PickOptions): { word: string; emoji: string }[] {
  const excludeSet = new Set(opts.exclude.map((w) => normalizeWord(w)));
  const seen = new Set<string>();
  const result: { word: string; emoji: string }[] = [];

  const matchesCategory = (entry: BankWord) =>
    opts.category === "аралас" || entry.category === opts.category;
  const matchesGrade = (entry: BankWord) => entry.grades.includes(opts.grade);

  const tryAdd = (entry: BankWord) => {
    const normalized = normalizeWord(entry.word);
    if (seen.has(normalized) || excludeSet.has(normalized)) return;
    seen.add(normalized);
    result.push({ word: entry.word, emoji: entry.emoji });
  };

  // 1. Категория + класс
  const primary = WORD_BANK.filter((e) => matchesCategory(e) && matchesGrade(e));
  shuffle(primary);
  for (const entry of primary) {
    if (result.length >= opts.count) break;
    tryAdd(entry);
  }
  // 2. Любая категория того же класса
  if (result.length < opts.count) {
    const sameGrade = WORD_BANK.filter((e) => matchesGrade(e));
    shuffle(sameGrade);
    for (const entry of sameGrade) {
      if (result.length >= opts.count) break;
      tryAdd(entry);
    }
  }
  // 3. Любые слова
  if (result.length < opts.count) {
    const all = [...WORD_BANK];
    shuffle(all);
    for (const entry of all) {
      if (result.length >= opts.count) break;
      tryAdd(entry);
    }
  }
  return result;
}

function shuffle<T>(array: T[]) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}
