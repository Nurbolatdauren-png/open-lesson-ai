import {
  quizQuestionSchema,
  quizSetupSchema,
  type QuizQuestion,
  type QuizSetup,
} from "@/lib/education";

export class QuestionGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionGenerationError";
  }
}

function sentencesFrom(sourceText: string) {
  return sourceText
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .flatMap((paragraph) => paragraph.split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length >= 35 && sentence.length <= 900);
}

function splitSentence(sentence: string) {
  const words = sentence.split(/\s+/);
  const splitAt = Math.max(3, Math.min(words.length - 2, Math.floor(words.length * 0.58)));
  return {
    prefix: words.slice(0, splitAt).join(" "),
    suffix: words.slice(splitAt).join(" "),
  };
}

function chooseDifficulty(setup: QuizSetup, index: number): "Жеңіл" | "Орташа" | "Күрделі" {
  if (setup.difficulty !== "Аралас") return setup.difficulty;
  return (["Жеңіл", "Орташа", "Күрделі"] as const)[index % 3];
}

function buildQuestion(
  setup: QuizSetup,
  sourceName: string,
  evidence: string,
  type: QuizSetup["questionTypes"][number],
  index: number,
  sentences: string[],
): QuizQuestion {
  const id = `q-${index + 1}`;
  const header = `${setup.subject}, ${setup.grade}-сынып · ${setup.topic}\nОқу мақсаты: ${setup.learningObjective}\n`;
  const points = setup.pointsPerQuestion;
  const difficulty = chooseDifficulty(setup, index);
  const { prefix, suffix } = splitSentence(evidence);

  if (type === "Бір дұрыс жауап") {
    const distractors = sentences
      .filter((sentence) => sentence !== evidence)
      .map((sentence) => splitSentence(sentence).suffix)
      .filter((candidate, candidateIndex, all) => candidate.length > 10 && all.indexOf(candidate) === candidateIndex)
      .slice(0, 3);
    if (distractors.length < 3) {
      throw new QuestionGenerationError("Бір дұрыс жауабы бар сұраққа кемінде төрт мазмұнды үзінді қажет. Толығырақ оқу материалын жүктеңіз.");
    }
    const options = [suffix, ...distractors].map((text, optionIndex) => ({
      id: String.fromCharCode(65 + optionIndex),
      text,
    }));
    return {
      id,
      type,
      prompt: `${header}Дереккөздегі осы сөйлемнің нақты жалғасын таңдаңыз: «${prefix} …»`,
      options,
      correctAnswers: ["A"],
      explanation: "А жауабы бастапқы дереккөздегі сөйлемнің дәл жалғасы.",
      difficulty,
      points,
      evidence,
      sourceName,
    };
  }

  if (type === "Бірнеше дұрыс жауап") {
    const exactQuotes = sentences.filter((sentence) => sentence !== evidence).slice(0, 2);
    if (exactQuotes.length < 2) {
      throw new QuestionGenerationError("Бірнеше дұрыс жауапқа кемінде үш дерек үзіндісі қажет. Толығырақ материал жүктеңіз.");
    }
    return {
      id,
      type,
      prompt: `${header}Дереккөзден дәл берілген үзінділердің барлығын таңдаңыз.`,
      options: [
        { id: "A", text: evidence },
        { id: "B", text: exactQuotes[0] },
        { id: "C", text: "Бұл сөйлем берілген дереккөзде кездеспейді." },
        { id: "D", text: exactQuotes[1] },
      ],
      correctAnswers: ["A", "B", "D"],
      explanation: "А, B және D нұсқалары дереккөзден алынған сөзбе-сөз сөйлемдер; C мәтінде жоқ.",
      difficulty,
      points,
      evidence: [evidence, ...exactQuotes].join("\n"),
      sourceName,
    };
  }

  if (type === "Дұрыс / бұрыс") {
    const isTrue = index % 2 === 0;
    const claim = isTrue
      ? evidence
      : `Бұл толық сөйлем дереккөзде дәл осы түрде кездеспейді: ${prefix} [мәтінде жоқ жалғасы]`;
    const answerId = isTrue ? "true" : "false";
    return {
      id,
      type,
      prompt: `${header}Тұжырым дереккөзде дәл берілген бе?\n«${claim}»`,
      options: [
        { id: "true", text: "Дұрыс" },
        { id: "false", text: "Бұрыс" },
      ],
      correctAnswers: [answerId],
      explanation: isTrue
        ? "Тұжырым дереккөздегі сөйлеммен сәйкес келеді."
        : "Тұжырымның жалғасы дереккөзден алынбаған.",
      difficulty,
      points,
      evidence,
      sourceName,
    };
  }

  if (type === "Қысқа жауап" || type === "Бос орынды толтыру") {
    const answer = suffix.replace(/[.!?;:,]+$/, "").trim();
    return {
      id,
      type,
      prompt: `${header}Дереккөздегі сөйлемді дәл толықтырыңыз:\n«${prefix} ____»`,
      options: [],
      correctAnswers: [answer],
      explanation: "Жауап бастапқы материалдағы сөйлемнің дәл жалғасы.",
      difficulty,
      points,
      evidence,
      sourceName,
    };
  }

  const pairs = [evidence, ...sentences.filter((sentence) => sentence !== evidence).slice(0, 1)];
  if (pairs.length < 2) {
    throw new QuestionGenerationError("Сәйкестендіру сұрағына кемінде екі үзінді қажет.");
  }
  const left = pairs.map((sentence, pairIndex) => ({
    id: `L${pairIndex + 1}`,
    text: `Үзінді ${pairIndex + 1}: ${splitSentence(sentence).prefix}`,
  }));
  const right = pairs.map((sentence, pairIndex) => ({
    id: `R${pairIndex + 1}`,
    text: `Жалғасы ${pairIndex + 1}: ${splitSentence(sentence).suffix}`,
  })).reverse();
  return {
    id,
    type,
    prompt: `${header}Әр үзіндіні оның дереккөздегі нақты жалғасымен сәйкестендіріңіз. Жауап үлгісі: L1–R2.`,
    options: [...left, ...right],
    correctAnswers: pairs.map((_, pairIndex) => `L${pairIndex + 1}–R${pairIndex + 1}`),
    explanation: "Әр жұп бастапқы материалдағы бір сөйлемді толық қалпына келтіреді.",
    difficulty,
    points,
    evidence: pairs.join("\n"),
    sourceName,
  };
}

function verifyQuestions(questions: QuizQuestion[], setup: QuizSetup, sourceText: string) {
  const parsed = questions.map((question) => quizQuestionSchema.parse(question));
  validateAnswerKeys(parsed);
  const source = normalizeText(sourceText);
  for (const question of parsed) {
    if (!question.prompt.toLocaleLowerCase("kk").includes(setup.topic.toLocaleLowerCase("kk"))) {
      throw new QuestionGenerationError("Сапа тексеруі сұрақ тақырыбының сәйкес еместігін анықтады.");
    }
    const evidenceParts = question.evidence.split("\n").map(normalizeText).filter(Boolean);
    if (evidenceParts.some((evidence) => !source.includes(evidence))) {
      throw new QuestionGenerationError("Сапа тексеруі сұрақ дәлелінің жүктелген материалдан алынбағанын анықтады.");
    }
    const optionIds = new Set(question.options.map((option) => option.id));
    if (question.type !== "Қысқа жауап" && question.type !== "Бос орынды толтыру" && question.type !== "Сәйкестендіру") {
      if (question.correctAnswers.some((answer) => !optionIds.has(answer))) {
        throw new QuestionGenerationError("Сапа тексеруі жауап кілтін тексере алмады.");
      }
    }
  }
  return parsed;
}

export function generateSourceQuestions(
  rawSetup: QuizSetup,
  sourceName = "Жүктелген оқу материалы",
): QuizQuestion[] {
  const setup = quizSetupSchema.parse(rawSetup);
  const sourceText = setup.sourceText.trim();
  if (sourceText.length < 160) {
    throw new QuestionGenerationError("Нақты тақырыпқа сай сұрақ құрастыру үшін DOCX/PDF оқу материалын жүктеңіз немесе мәтін үзіндісін енгізіңіз.");
  }
  const sentences = sentencesFrom(sourceText);
  if (sentences.length < setup.questionCount) {
    throw new QuestionGenerationError("Материалда сұрақ жасауға жеткілікті толық сөйлем табылмады.");
  }
  const normalizedSource = normalizeText(sourceText);
  const relevantTopicWords = setup.topic
    .toLocaleLowerCase("kk")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 5);
  if (relevantTopicWords.length && !relevantTopicWords.some((word) => normalizedSource.includes(word))) {
    throw new QuestionGenerationError("Материалдан берілген тақырыпқа қатысты сөз табылмады. Тақырыпты тексеріңіз немесе басқа оқу материалын жүктеңіз.");
  }
  const questions = Array.from({ length: setup.questionCount }, (_, index) => {
    const type = setup.questionTypes[index % setup.questionTypes.length];
    return buildQuestion(setup, sourceName || setup.sourceName, sentences[index % sentences.length], type, index, sentences);
  });
  return verifyQuestions(questions, setup, sourceText);
}

export function validateSourceQuestions(
  questions: QuizQuestion[],
  rawSetup: QuizSetup,
) {
  const setup = quizSetupSchema.parse(rawSetup);
  if (setup.sourceText.trim().length < 160) {
    throw new QuestionGenerationError("Сұрақтарды тексеру үшін оқу материалы жеткіліксіз.");
  }
  return verifyQuestions(questions, setup, setup.sourceText);
}

function normalizeText(text: string) {
  return text.replace(/\s+/g, " ").trim().toLocaleLowerCase("kk");
}

export function validateQuizQuestions(questions: QuizQuestion[]) {
  return quizQuestionSchema.array().min(1).safeParse(questions);
}

function validateAnswerKeys(questions: QuizQuestion[]) {
  for (const question of questions) {
    const ids = question.options.map(option => option.id);
    if (new Set(ids).size !== ids.length || new Set(question.correctAnswers).size !== question.correctAnswers.length) {
      throw new QuestionGenerationError("Жауап нұсқалары немесе кілттері қайталанады.");
    }
    if (["Бір дұрыс жауап", "Бірнеше дұрыс жауап", "Дұрыс / бұрыс"].includes(question.type)) {
      if (ids.length < 2 || question.correctAnswers.some(answer => !ids.includes(answer)) ||
        (question.type !== "Бірнеше дұрыс жауап" && question.correctAnswers.length !== 1) ||
        (question.type === "Бірнеше дұрыс жауап" && question.correctAnswers.length < 2)) {
        throw new QuestionGenerationError("Сұрақтың жауап кілті жарамсыз.");
      }
    }
    if (question.type === "Сәйкестендіру") {
      for (const answer of question.correctAnswers) {
        const pair = answer.split(/[–—]/).map(part => part.trim());
        if (pair.length !== 2 || pair[0] === pair[1] || pair.some(id => !ids.includes(id))) {
          throw new QuestionGenerationError("Сәйкестендіру жұптары жарамсыз.");
        }
      }
    }
  }
}

export function validateTopicQuestions(questions: QuizQuestion[]) {
  const parsed = quizQuestionSchema.array().min(1).parse(questions);
  validateAnswerKeys(parsed);
  return parsed;
}
