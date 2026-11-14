import type { QuizQuestion } from "@/lib/education";

export type PublicQuizQuestion = Omit<QuizQuestion, "correctAnswers" | "explanation" | "evidence" | "sourceName">;

export function toPublicQuestion(question: QuizQuestion): PublicQuizQuestion {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    options: question.options,
    difficulty: question.difficulty,
    points: question.points,
  };
}

export function gradeResponse(question: QuizQuestion, response: string[]) {
  let correct: boolean;
  if (question.type === "Қысқа жауап" || question.type === "Бос орынды толтыру") {
    const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("kk");
    correct = response.length === 1 && normalize(response[0]) === normalize(question.correctAnswers[0]);
  } else {
    const actual = [...new Set(response)].sort();
    const expected = [...new Set(question.correctAnswers)].sort();
    correct = actual.length === expected.length && actual.every((answer, index) => answer === expected[index]);
  }
  return {
    correct,
    points: correct ? question.points : 0,
    explanation: question.explanation,
    correctAnswers: question.correctAnswers,
  };
}

