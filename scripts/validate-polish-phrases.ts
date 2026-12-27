import assert from "node:assert/strict";
import { loadPolishPhrasePack } from "../lib/content/polish-phrase-pack";
import { readFileSync } from "node:fs";
import { parseUnitMarkdown } from "../lib/content/unit-parser";

const markdown = readFileSync("content/practice-pl-07.md", "utf8").replace(/\r\n/g, "\n");
assert.deepEqual(parseUnitMarkdown(markdown.replace(/\n/g, "\r\n")), parseUnitMarkdown(markdown),
  "Windows-authored units must load the same lessons and phrases");

const cards = loadPolishPhrasePack();
const groups = new Map<string, number>();
for (const card of cards) {
  assert.equal(card.word, card.phrase.toLowerCase());
  assert(/[а-яё]/i.test(card.meaning), "Recall prompts keep Russian meanings");
  assert(!card.meaning.includes("[no-audio]"));
  assert(card.back.includes("Użycie:") && card.back.includes("Sytuacja:") && card.back.includes("Przykład:"));
  assert.equal(card.back.split("\n").filter(line => line.startsWith("• ")).length, 4,
    "Every card compares all four variants from its lesson");
  assert(card.context !== card.phrase, "Recall situations should not just reveal the answer");
  const key = `${card.unitId}/${card.lessonIndex}`;
  groups.set(key, (groups.get(key) ?? 0) + 1);
}
assert.equal(groups.size, 10);
assert([...groups.values()].every(count => count === 4));
assert(cards.find(card => card.phrase === "Jak chcesz.")?.back.includes("sam tekst nie dowodzi"));
assert(cards.find(card => card.phrase === "Rozumiem, o co chodzi.")?.back.includes("Nie jest samo w sobie zgodą"));
console.log("Validated 40 phrase cards: 10 comparison groups, situations, examples and contextual caveats.");
