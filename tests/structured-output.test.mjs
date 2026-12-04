import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { extractJsonObject, parseStructuredOutput, generateStructured, StructuredOutputError } from "../src/lib/ai/structured-output.ts";
const schema = z.object({ sections: z.array(z.object({ title: z.string().min(1) })).length(2) });
const valid = { sections: [{ title: 'Quotes " and { braces }' }, { title: "Екінші бөлім" }] };

test("extracts fenced JSON with prose and delimiters inside strings", () => {
  assert.deepEqual(parseStructuredOutput(`Міне:\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``, schema, "stop"), valid);
});
test("rejects empty, truncated, malformed, wrong schema and filtered outputs", () => {
  for (const text of ["", "text", '{"sections":[', '{"sections":[]}', '{bad}']) {
    assert.throws(() => parseStructuredOutput(text, schema, "stop"), StructuredOutputError);
  }
  for (const reason of ["length", "max_tokens", "content_filter", "tool_calls"]) {
    assert.throws(() => parseStructuredOutput(JSON.stringify(valid), schema, reason), StructuredOutputError);
  }
  assert.throws(() => extractJsonObject("x".repeat(1_000_001)), StructuredOutputError);
});
test("retries invalid output once and preserves validation", async () => {
  const calls = [];
  const result = await generateStructured({ schema, signal: new AbortController().signal,
    complete: async repair => { calls.push(repair); return { content: repair ? JSON.stringify(valid) : "bad", finishReason: "stop" }; },
  });
  assert.deepEqual(calls, [false, true]);
  assert.deepEqual(result, valid);
});
test("does not retry provider payment or rate-limit errors", async () => {
  let calls = 0;
  const outage = new Error("HTTP 429");
  await assert.rejects(generateStructured({ schema, signal: new AbortController().signal, complete: async () => { calls++; throw outage; } }), error => error === outage);
  assert.equal(calls, 1);
});
test("stops before transport when aborted and after two invalid responses", async () => {
  const controller = new AbortController(); controller.abort(); let calls = 0;
  await assert.rejects(generateStructured({ schema, signal: controller.signal, complete: async () => { calls++; return {}; } }), { name: "AbortError" });
  assert.equal(calls, 0);
  await assert.rejects(generateStructured({ schema, signal: new AbortController().signal, complete: async () => { calls++; return { content: "{}", finishReason: "stop" }; } }), StructuredOutputError);
  assert.equal(calls, 2);
});
test("quality checks trigger repair and cannot be skipped", async () => {
  let checks = 0;
  await assert.rejects(generateStructured({ schema, signal: new AbortController().signal,
    complete: async () => ({ content: JSON.stringify(valid), finishReason: "stop" }),
    validate: () => { checks++; throw new Error("Wrong count"); },
  }), /Wrong count/);
  assert.equal(checks, 2);
});
