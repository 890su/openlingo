import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { supportedLanguages } from "../lib/languages";
import { parseUnitMarkdown } from "../lib/content/unit-parser";
import { loadLearningPrograms } from "../lib/content/learning-programs";
import { getLessonTranslations, collectLessonWordPractice } from "../lib/content/lesson-translations";
import { extractSrsWords } from "../lib/srs-words";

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

const programs = loadLearningPrograms();
for (const { course, units } of programs) {
  const expectedUnits = course.targetLanguage === "pl" ? 11 : 6;
  assert.equal(units.length, expectedUnits);
  assert.equal(new Set(units.map(u => u.parsed.id)).size, expectedUnits);
  for (const { parsed: unit } of units) {
    assert.equal(unit.lessons.length, 2);
    if (course.targetLanguage === "pl" && Number(unit.id?.slice(-2)) > 6) {
      for (const lesson of unit.lessons) {
        assert(lesson.description && lesson.description.length > 300);
        assert.deepEqual(lesson.exercises.map(e => e.type), [
          "matching-pairs", "multiple-choice", "multiple-choice", "multiple-choice",
          "word-bank", "translation", "flashcard-review", "flashcard-review",
        ]);
        const translations = getLessonTranslations(lesson);
        for (const exercise of lesson.exercises) {
          for (const word of extractSrsWords(exercise)) {
            assert(translations.get(word.trim().toLowerCase()), `Missing phrase translation: ${word}`);
          }
          if (exercise.type === "multiple-choice") {
            assert.equal(new Set(exercise.choices).size, 3);
            assert(exercise.choices[exercise.correctIndex]);
          }
          if (exercise.type === "word-bank") {
            const tiles = [...exercise.words];
            for (const word of exercise.answer) {
              const index = tiles.indexOf(word);
              assert(index >= 0, `Missing word tile: ${word}`);
              tiles.splice(index, 1);
            }
            assert(tiles.length >= 2);
            assert(exercise.noAudio?.includes("text"));
          }
          if (exercise.type === "translation") assert(exercise.noAudio?.includes("sentence"));
          if (exercise.type === "flashcard-review") {
            assert(exercise.front.includes("samoocena"));
            assert(exercise.back.includes("Przykładowa odpowiedź"));
          }
        }
      }
      continue;
    }
    for (const lesson of unit.lessons) {
      assert(lesson.description && lesson.description.length > 100, "Missing learner explanation");
      assert.deepEqual(lesson.exercises.map(e => e.type),
        ["matching-pairs", "word-bank", "translation", "translation", "flashcard-review"]);
      const translations = getLessonTranslations(lesson);
      const tracked = collectLessonWordPractice(lesson, [
        { exerciseIndex: 0, correct: true, userAnswer: "matched" },
        { exerciseIndex: 1, correct: false, userAnswer: "wrong word order" },
        { exerciseIndex: 2, correct: true, userAnswer: "[skipped]" },
        { exerciseIndex: 4, correct: true, userAnswer: "Good" },
      ]);
      const bank = lesson.exercises[1];
      assert.equal(bank.type, "word-bank");
      const phrase = extractSrsWords(bank)[0];
      assert.equal(tracked.filter(p => p.word === phrase).length, 1, "A repeated phrase must be reviewed once");
      assert.equal(tracked.find(p => p.word === phrase)?.correct, false, "A later mistake must not be hidden by an earlier success");
      for (const exercise of lesson.exercises) {
        for (const word of extractSrsWords(exercise)) {
          assert(translations.get(word.trim().toLowerCase()), `Review card without a translation: ${word}`);
        }
        if (exercise.type === "word-bank") {
          const available = [...exercise.words];
          for (const word of exercise.answer) {
            const i = available.indexOf(word);
            assert(i >= 0, `Cannot assemble answer: missing tile ${word}`);
            available.splice(i, 1);
          }
          assert(available.length >= 2, "Expected distractor tiles");
          assert(exercise.noAudio?.includes("text"), "Do not read a Russian prompt as the target language");
        }
        if (exercise.type === "translation") {
          assert(exercise.noAudio?.includes("sentence"));
        }
        if (exercise.type === "flashcard-review") {
          assert(exercise.front.includes(course.targetLanguage === "pl" ? "samoocena" : "самооценка"));
          assert(exercise.back.includes(course.targetLanguage === "pl" ? "Przykładowa odpowiedź" : "Возможный ответ"));
        }
      }
    }
  }
  const lessons = units.flatMap(u => u.parsed.lessons);
  console.log(`${course.courseTitle}: ${units.length} topics, ${lessons.length} lessons, ${lessons.flatMap(l => l.exercises).length} exercises; all review phrases translated.`);
}
