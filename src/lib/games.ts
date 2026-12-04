import { z } from "zod";

export const gameModes = ["quiz", "words", "matching", "arena"] as const;
export type GameMode = (typeof gameModes)[number];
export const gameDocumentSchema = z.object({
  documentType: z.literal("Ойын"),
  title: z.string().trim().min(1).max(160),
  subject: z.string().trim().max(120),
  mode: z.enum(gameModes),
  seconds: z.number().int().min(10).max(300),
  items: z.array(z.object({
    prompt: z.string().trim().min(1).max(500),
    answer: z.string().trim().min(1).max(120),
  })).min(2).max(40),
}).superRefine((game, ctx) => {
  const answers = game.items.map(item => normalizeAnswer(item.answer));
  if (new Set(answers).size !== answers.length) ctx.addIssue({code:"custom", path:["items"], message:"Жауаптар қайталанбауы керек / Ответы должны различаться"});
});
export type GameDocument = z.infer<typeof gameDocumentSchema>;
export const modeLabels: Record<GameMode, { kk: string; ru: string }> = {
  quiz: { kk: "Білім бәйгесі", ru: "Викторина" },
  words: { kk: "Сөзді тап", ru: "Угадай слово" },
  matching: { kk: "Сәйкестендіру", ru: "Найди пару" },
  arena: { kk: "Арена", ru: "Арена" },
};
export function normalizeAnswer(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("kk");
}
export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export const readyGames: Array<{ id: string; game: GameDocument }> = [
  { id: "nature", game: { documentType:"Ойын", title:"Табиғат әлемі", subject:"Жаратылыстану", mode:"matching", seconds:60, items:[
    {prompt:"Жердің табиғи серігі",answer:"Ай"}, {prompt:"Өсімдікке жарық беретін жұлдыз",answer:"Күн"},
    {prompt:"Судың қатты күйі",answer:"Мұз"}, {prompt:"Өсімдіктің жер астындағы мүшесі",answer:"Тамыр"},
    {prompt:"Адамның тыныс алу мүшесі",answer:"Өкпе"}, {prompt:"Судың газ күйі",answer:"Бу"},
  ]}},
  { id: "math", game: { documentType:"Ойын", title:"Математика аренасы", subject:"Математика", mode:"arena", seconds:30, items:[
    {prompt:"7 × 8 = ?",answer:"56"}, {prompt:"144 ÷ 12 = ?",answer:"12"}, {prompt:"15 + 27 = ?",answer:"42"},
    {prompt:"9² = ?",answer:"81"}, {prompt:"100 − 36 = ?",answer:"64"}, {prompt:"7 × 9 = ?",answer:"63"},
  ]}},
  { id: "language", game: { documentType:"Ойын", title:"Тіл білімін тексер", subject:"Қазақ тілі", mode:"words", seconds:60, items:[
    {prompt:"Заттың атын білдіретін сөз табы",answer:"Зат есім"}, {prompt:"Заттың сынын білдіретін сөз табы",answer:"Сын есім"},
    {prompt:"Қимылды білдіретін сөз табы",answer:"Етістік"}, {prompt:"Заттың санын білдіретін сөз табы",answer:"Сан есім"},
  ]}},
];
