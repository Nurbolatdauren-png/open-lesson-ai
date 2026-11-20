import { z } from "zod";

const stageSchema = z.object({
  phase: z.enum(["Сабақтың басы", "Сабақтың ортасы", "Сабақтың соңы"]),
  title: z.string().trim().min(1).max(180),
  minutes: z.number().int().min(1).max(120),
  teacherAction: z.string().trim().min(1).max(2000),
  studentAction: z.string().trim().min(1).max(2000),
  assessment: z.string().trim().min(1).max(1200),
  descriptors: z.string().trim().max(1200).optional().default(""),
  differentiation: z.string().trim().max(1200).optional().default(""),
  reflection: z.string().trim().max(1200).optional().default(""),
  resources: z.string().trim().max(500).optional().default(""),
});

export const lessonPlanOutputSchema = z.object({
  stages: z.array(stageSchema).min(5).max(16),
});

export type LessonOutputProblemKind = "json" | "schema" | "quality" | "finish_reason";

export class LessonOutputProblem extends Error {
  readonly kind: LessonOutputProblemKind;
  readonly validationErrors: string[];

  constructor(
    kind: LessonOutputProblemKind,
    validationErrors: string[],
  ) {
    super(kind);
    this.name = "LessonOutputProblem";
    this.kind = kind;
    this.validationErrors = validationErrors;
  }
}

function extractJsonObject(text: string) {
  let candidate = text.trim().replace(/^\uFEFF/, "");
  const fenced = candidate.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) candidate = fenced[1].trim();

  const start = candidate.indexOf("{");
  if (start < 0) throw new LessonOutputProblem("json", ["$: JSON объект табылмады"]);

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < candidate.length; index += 1) {
    const character = candidate[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "\"") inString = false;
      continue;
    }
    if (character === "\"") inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return candidate.slice(start, index + 1);
    }
  }
  throw new LessonOutputProblem("json", ["$: JSON объект толық емес немесе жабылмаған"]);
}

function qualityProblems(stages: z.infer<typeof stageSchema>[], duration: number) {
  const errors: string[] = [];
  if (stages.reduce((sum, stage) => sum + stage.minutes, 0) !== duration) {
    errors.push("stages: кезең минуттарының қосындысы жалпы ұзақтыққа тең емес");
  }
  const phases = new Set(stages.map((stage) => stage.phase));
  if (phases.size !== 3) {
    errors.push("stages: сабақтың үш фазасы да қамтылуы керек");
  }
  const titles = stages.map((stage) => stage.title.trim().toLocaleLowerCase());
  if (new Set(titles).size !== titles.length) {
    errors.push("stages: кезең атаулары қайталанбауы керек");
  }
  return errors;
}

export function validateLessonPlanOutput(
  content: string,
  finishReason: string | null,
  duration: number,
) {
  if (finishReason === "content_filter" || finishReason === "tool_calls") {
    throw new LessonOutputProblem("finish_reason", [`$: finish_reason=${finishReason}`]);
  }
  let value: unknown;
  try {
    value = JSON.parse(extractJsonObject(content));
  } catch (error) {
    if (error instanceof LessonOutputProblem) throw error;
    throw new LessonOutputProblem("json", ["$: жауап жарамды JSON емес"]);
  }
  const parsed = lessonPlanOutputSchema.safeParse(value);
  if (!parsed.success) {
    const validationErrors = parsed.error.issues.slice(0, 12).map((issue) => {
      const path = issue.path.length ? issue.path.map(String).join(".") : "$";
      return `${path}: ${issue.message}`.slice(0, 240);
    });
    throw new LessonOutputProblem("schema", validationErrors);
  }
  const errors = qualityProblems(parsed.data.stages, duration);
  if (errors.length) throw new LessonOutputProblem("quality", errors);
  return parsed.data;
}
