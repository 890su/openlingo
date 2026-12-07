import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { supportedLanguages } from "../lib/languages";
import { parseUnitMarkdown } from "../lib/content/unit-parser";

const dictionarySchema = z.array(z.object({
  word: z.string().trim().min(1),
  english_translation: z.string().trim().min(1),
  pos: z.string().min(1),
  cefr_level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  example_sentence_native: z.string().min(1),
  example_sentence_english: z.string().min(1),
  gender: z.enum(["masculine", "feminine", "neuter"]).optional(),
  useful_for_flashcard: z.boolean(),
})).min(60);

const polish = dictionarySchema.parse(JSON.parse(readFileSync("words/polish.json", "utf8")));
assert.equal(new Set(polish.map(w => w.word.normalize("NFC").toLowerCase())).size, polish.length,
  "Duplicate Polish dictionary headwords");
assert(polish.some(w => /[ąćęłńóśźż]/.test(w.word)), "Polish diacritics must survive encoding");

for (const language of ["en", "pl"]) {
  const filename = supportedLanguages[language];
  assert(filename, `Missing supported language: ${language}`);
  const words = JSON.parse(readFileSync(`words/${filename}.json`, "utf8"));
  assert(words.length > 0, `Empty ${language} dictionary`);
  const unit = parseUnitMarkdown(readFileSync(`content/${filename}-a1-russian.md`, "utf8"));
  assert.equal(unit.targetLanguage, language);
  assert.equal(unit.sourceLanguage, "ru");
  assert.equal(unit.lessons.length, 3);
  assert.equal(unit.lessons.flatMap(l => l.exercises).length, 9);
  for (const lesson of unit.lessons) {
    for (const exercise of lesson.exercises) {
      if (exercise.type === "multiple-choice") {
        assert(exercise.choices[exercise.correctIndex], "Choice answer must exist");
      }
      if (exercise.type === "fill-in-the-blank") {
        assert(exercise.sentence.includes("___"), "Fill-in exercise needs a blank");
      }
    }
  }
}
console.log(`Validated English and Polish lessons; ${polish.length} original Polish starter entries.`);
