import { test } from "node:test";
import assert from "node:assert/strict";
import { gameDocumentSchema, normalizeAnswer, readyGames, shuffled } from "../src/lib/games.ts";

test("ready games validate and reject duplicate answers after normalization", () => {
  for (const {game} of readyGames) assert.equal(gameDocumentSchema.safeParse(game).success,true);
  const game = structuredClone(readyGames[0].game);
  game.items[1].answer = `  ${game.items[0].answer.toUpperCase()}  `;
  assert.equal(gameDocumentSchema.safeParse(game).success,false);
  assert.equal(normalizeAnswer("  ЗАТ   есім "),"зат есім");
});
test("shuffle preserves all questions without mutating the source", () => {
  const source=[1,2,3,4];
  const result=shuffled(source,()=>0);
  assert.deepEqual(source,[1,2,3,4]);
  assert.deepEqual([...result].sort(),source);
  assert.notDeepEqual(result,source);
});
