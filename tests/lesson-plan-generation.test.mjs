import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import {
  LessonOutputProblem,
  validateLessonPlanOutput,
} from "../src/lib/ai/lesson-plan-output.ts";
import {
  createLareperCompletionWithMetadata,
  LareperCompletionError,
  LareperError,
  parseLareperJsonObject,
} from "../src/lib/ai/lareper.ts";
import { quizSetupSchema } from "../src/lib/education.ts";
import { validateSourceQuestions } from "../src/lib/question-generator.ts";

const originalFetch = globalThis.fetch;
const originalEnvironment = {
  AI_PROVIDER: process.env.AI_PROVIDER,
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
};

function validStages() {
  return [
    { phase: "Сабақтың басы", title: "Қызығушылықты ояту", minutes: 5, teacherAction: "Тақырыпқа кіріспе сұрақ қояды.", studentAction: "Болжамын айтады.", assessment: "Ауызша жауапты бақылайды.", descriptors: "Тақырыпқа қатысты болжам айтады және сұрақ қояды.", differentiation: "Қолдау үшін тірек сөздер, кеңейту үшін мысал сұралады.", reflection: "Бүгінгі болжамы мен алдыңғы білімін салыстырады.", resources: "Тақта" },
    { phase: "Сабақтың ортасы", title: "Жаңа ұғым", minutes: 10, teacherAction: "Ұғымды түсіндіреді.", studentAction: "Мысалды талдайды.", assessment: "Түсіну сұрақтары.", descriptors: "Ұғымды дұрыс атайды және мысалдан негізгі белгіні анықтайды.", differentiation: "Қолдау үлгісі және күрделірек мысал нұсқасы ұсынылады.", reflection: "Ұғымды өз сөзімен түсіндіріп, түсініксіз тұсты белгілейді.", resources: "Оқулық" },
    { phase: "Сабақтың ортасы", title: "Жұптық тапсырма", minutes: 10, teacherAction: "Жұптарға тапсырма береді.", studentAction: "Жауапты бірге құрастырады.", assessment: "Дескриптор бойынша тексереді.", descriptors: "Жауапты дәлелмен негіздейді және жұптасының пікірін бағалайды.", differentiation: "Тірек қадамдары және қосымша талдау тапсырмасы беріледі.", reflection: "Жұпта ең пайдалы ойды және келесі қадамды айтады.", resources: "Карточка" },
    { phase: "Сабақтың соңы", title: "Бекіту", minutes: 10, teacherAction: "Қорытынды тапсырма ұсынады.", studentAction: "Негізгі ойды жазады.", assessment: "Жауаптарды жинақтайды.", descriptors: "Негізгі ұғымды анықтайды және жауабын бір дәлелмен негіздейді.", differentiation: "Қысқа сөйлем үлгісі немесе кеңейтілген қорытынды нұсқасы беріледі.", reflection: "Оқу мақсатына жеткендігін және сұрағын нақты жазады.", resources: "Дәптер" },
    { phase: "Сабақтың соңы", title: "Рефлексия", minutes: 10, teacherAction: "Рефлексия сұрағын қояды.", studentAction: "Өз оқуын бағалайды.", assessment: "Өзін-өзі бағалау.", descriptors: "Бір ілгерілеу және бір келесі қадамды нақты атайды.", differentiation: "Тірек сөйлем немесе ауызша рефлексия нұсқасы ұсынылады.", reflection: "Бүгін білдім және келесі сабақта қарастырамын пункттерін толтырады.", resources: "" },
  ];
}

function openAiResponse(content, finishReason = "stop") {
  return Response.json({
    model: "deepseek-v4.1-flash",
    choices: [{ finish_reason: finishReason, message: { content } }],
  });
}

beforeEach(() => {
  process.env.AI_PROVIDER = "openai";
  process.env.OPENAI_BASE_URL = "https://lareper.store/v1";
  process.env.OPENAI_MODEL = "deepseek-v4.1-flash";
  process.env.OPENAI_API_KEY = "mock-only";
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("valid JSON passes the stage and duration checks", () => {
  const result = validateLessonPlanOutput(JSON.stringify({ stages: validStages() }), "stop", 45);
  assert.equal(result.stages.length, 5);
});

test("JSON in a Markdown fence and surrounding prose is extracted", () => {
  const output = `Міне жоспар:\n\`\`\`json\n${JSON.stringify({ stages: validStages() })}\n\`\`\``;
  assert.equal(validateLessonPlanOutput(output, "stop", 45).stages.length, 5);
});

test("shared Lareper JSON parser removes Markdown fences and surrounding prose", () => {
  const value = { sections: [{ title: "Кіріспе", content: "Қысқаша мазмұн" }] };
  assert.deepEqual(
    parseLareperJsonObject(`Нәтиже:\n\`\`\`json\n${JSON.stringify(value)}\n\`\`\``),
    value,
  );
});

test("empty, malformed, and truncated JSON are classified as parse errors", () => {
  for (const output of ["", "{bad json}", "{\"stages\":["]) {
    assert.throws(
      () => validateLessonPlanOutput(output, "length", 45),
      (error) => error instanceof LessonOutputProblem && error.kind === "json",
    );
  }
});

test("missing required stage fields are rejected by the existing schema", () => {
  const stages = validStages();
  delete stages[0].assessment;
  assert.throws(
    () => validateLessonPlanOutput(JSON.stringify({ stages }), "stop", 45),
    (error) => error instanceof LessonOutputProblem && error.kind === "schema",
  );
});

test("descriptors, differentiation, and reflection are optional so a complete stage is not rejected", () => {
  const stages = validStages();
  delete stages[0].reflection;
  const result = validateLessonPlanOutput(JSON.stringify({ stages }), "stop", 45);
  assert.equal(result.stages[0].reflection, "");
});

test("test questions can be validated without a source document", () => {
  const setup = quizSetupSchema.parse({
    title: "Галогендер",
    subject: "Биология",
    grade: "9",
    topic: "Галогендер",
    learningObjective: "Галогендердің қасиеттерін түсінеді",
    questionCount: 1,
    difficulty: "Орташа",
    timeLimitSeconds: 600,
    questionTypes: ["Бір дұрыс жауап"],
    pointsPerQuestion: 1,
  });
  const questions = validateSourceQuestions([{
    id: "q-1",
    type: "Бір дұрыс жауап",
    prompt: "Галогендер тақырыбында олардың ортақ қасиетін көрсетіңіз.",
    options: [{ id: "A", text: "Белсенді металдар" }, { id: "B", text: "Белсенді бейметалдар" }],
    correctAnswers: ["B"],
    explanation: "Галогендер активті бейметалдарға жатады.",
    difficulty: "Орташа",
    points: 1,
    evidence: "Пән бойынша негізделген қысқаша дәлел.",
    sourceName: "",
  }], setup);
  assert.equal(questions.length, 1);
});

test("duration and all three lesson phases remain quality requirements", () => {
  assert.throws(
    () => validateLessonPlanOutput(JSON.stringify({ stages: validStages() }), "stop", 44),
    (error) => error instanceof LessonOutputProblem && error.kind === "quality",
  );
});

test("the Lareper request uses the configured endpoint and returns safe metadata", async () => {
  const content = JSON.stringify({ stages: validStages() });
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://lareper.store/v1/chat/completions");
    assert.equal(new Headers(options.headers).get("authorization"), "Bearer mock-only");
    const body = JSON.parse(options.body);
    assert.equal(body.model, "deepseek-v4.1-flash");
    assert.deepEqual(body.response_format, { type: "json_object" });
    return openAiResponse(content, "length");
  };
  const result = await createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }], { json: true });
  assert.equal(result.content, content);
  assert.equal(result.finishReason, "length");
  assert.equal(result.contentLength, content.length);
  assert.equal(result.httpStatus, 200);
  assert.equal(result.model, "deepseek-v4.1-flash");
});

test("text-part responses are joined and empty content is not treated as a valid plan", async () => {
  globalThis.fetch = async () => Response.json({
    choices: [{ finish_reason: "stop", message: { content: [{ type: "text", text: "part one " }, { type: "text", text: "part two" }] } }],
  });
  const result = await createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]);
  assert.equal(result.content, "part one part two");

  globalThis.fetch = async () => openAiResponse("", "stop");
  const empty = await createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]);
  assert.equal(empty.contentLength, 0);
  assert.throws(
    () => validateLessonPlanOutput(empty.content, empty.finishReason, 45),
    (error) => error instanceof LessonOutputProblem && error.kind === "json",
  );
});

test("HTTP errors are surfaced without making a real network request", async () => {
  globalThis.fetch = async () => Response.json({ error: { message: "rate limited" } }, { status: 429 });
  await assert.rejects(
    createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]),
    (error) => error instanceof LareperError && error.status === 429,
  );
});

test("invalid provider JSON is reported with status and model but without body content", async () => {
  globalThis.fetch = async () => new Response("{invalid", { status: 200 });
  await assert.rejects(
    createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]),
    (error) => error instanceof LareperCompletionError &&
      error.httpStatus === 200 &&
      error.model === "deepseek-v4.1-flash" &&
      error.validationErrors.length > 0,
  );
});

test("malformed provider envelopes carry safe response diagnostics", async () => {
  globalThis.fetch = async () => Response.json({ unexpected: "shape" });
  await assert.rejects(
    createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]),
    (error) => error instanceof LareperCompletionError &&
      error.httpStatus === 200 &&
      error.model === "deepseek-v4.1-flash" &&
      error.validationErrors.length > 0,
  );
});

test("timeouts propagate instead of becoming successful empty outputs", async () => {
  globalThis.fetch = async () => {
    throw new DOMException("mock timeout", "TimeoutError");
  };
  await assert.rejects(
    createLareperCompletionWithMetadata([{ role: "user", content: "local mock" }]),
    (error) => error instanceof DOMException && error.name === "TimeoutError",
  );
});


