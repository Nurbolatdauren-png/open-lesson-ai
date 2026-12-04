import assert from "node:assert/strict";
import { test } from "node:test";
import { quizSetupSchema } from "../src/lib/education.ts";
import { validateSourceQuestions, validateTopicQuestions } from "../src/lib/question-generator.ts";
import { toPublicQuestion, gradeResponse } from "../src/lib/realtime-quiz.ts";
import { createQuizGuestCookie, readQuizGuestParticipantId } from "../src/lib/realtime-quiz-guest.ts";
const setup = { title:"Дроби",subject:"Математика",grade:"5",topic:"Дроби",learningObjective:"Сравнить дроби",questionCount:1,difficulty:"Орташа",timeLimitSeconds:60,questionTypes:["Бір дұрыс жауап"],pointsPerQuestion:1,sourceText:"",sourceName:"" };
const question = { id:"q-1",type:"Бір дұрыс жауап",prompt:"Дроби: выберите половину.",options:[{id:"A",text:"1/2"},{id:"B",text:"1/3"}],correctAnswers:["A"],explanation:"Одна из двух равных частей.",difficulty:"Орташа",points:1,evidence:"AI draft: teacher review required.",sourceName:"" };
test("legacy quizzes remain source-grounded by default; topic mode is explicit", () => {
  assert.equal(quizSetupSchema.parse(setup).generationMode,"source");
  assert.equal(quizSetupSchema.parse({...setup,generationMode:"topic"}).generationMode,"topic");
  assert.throws(() => validateSourceQuestions([question],setup));
  assert.equal(validateTopicQuestions([question]).length,1);
});
test("source evidence cannot be fabricated and correct option IDs must exist", () => {
  const source = "Материал по теме Дроби. ".repeat(20);
  assert.throws(() => validateSourceQuestions([question],{...setup,sourceText:source}));
  assert.throws(() => validateTopicQuestions([{...question,correctAnswers:["X"]}]));
  assert.throws(() => validateTopicQuestions([{...question,options:[question.options[0],question.options[0]]}]));
  assert.throws(() => validateTopicQuestions([{...question,correctAnswers:["A","B"]}]));
});
test("public quiz payload contains no keys, evidence, explanations or points", () => {
  const publicQuestion = toPublicQuestion(question);
  assert.deepEqual(Object.keys(publicQuestion).sort(),["id","type","prompt","options","difficulty"].sort());
  assert.equal(gradeResponse(question,["A"]).points,1);
  assert.equal(gradeResponse(question,["B"]).points,0);
  assert.equal(gradeResponse(question,["A","B"]).correct,false);
});
test("guest cookie is httpOnly, scoped to quiz API, room-bound and tamper resistant", () => {
  const previous = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY="test-key-only";
  try {
    const code="ABCDEF1234", id="123e4567-e89b-42d3-a456-426614174000";
    const cookie=createQuizGuestCookie(code,id);
    assert.match(cookie,/HttpOnly; SameSite=Lax/);
    assert.match(cookie,/Path=\/api\/quiz-sessions/);
    const request=new Request("https://quiz.invalid",{headers:{cookie}});
    assert.equal(readQuizGuestParticipantId(request,code),id);
    assert.equal(readQuizGuestParticipantId(request,"ABCDEF1235"),null);
    assert.equal(readQuizGuestParticipantId(new Request("https://quiz.invalid",{headers:{cookie:cookie.replace(id,"123e4567-e89b-42d3-a456-426614174001")}}),code),null);
  } finally {
    if(previous===undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY=previous;
  }
});
