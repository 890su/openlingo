import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inArray } from "drizzle-orm";
import { db, client } from "../lib/db";
import { course, unit } from "../lib/db/schema";
import { parseCourseMarkdown } from "../lib/content/course-parser";
import { parseUnitMarkdown } from "../lib/content/unit-parser";
import { getLessonTranslations } from "../lib/content/lesson-translations";
import { extractSrsWords } from "../lib/srs-words";

try {
  const programs = ["de", "es"].map(language => {
    const c = parseCourseMarkdown(readFileSync(`content/a1-${language}-course.md`, "utf8"));
    assert(c.id && c.level === "A1" && c.targetLanguage === language && c.sourceLanguage === "ru");
    const units = [1, 2, 3].map(number => {
      const id = `a1-${language}-${String(number).padStart(2, "0")}`;
      const markdown = readFileSync(`content/${id}.md`, "utf8");
      const parsed = parseUnitMarkdown(markdown);
      assert.equal(parsed.id, id);
      assert.equal(parsed.courseId, c.id);
      assert.equal(parsed.level, "A1");
      assert.equal(parsed.targetLanguage, language);
      assert.equal(parsed.sourceLanguage, "ru");
      assert.equal(parsed.lessons.length, 2);
      for (const lesson of parsed.lessons) {
        assert(lesson.description?.includes("Мини-диалог:"));
        assert.deepEqual(lesson.exercises.map(exercise => exercise.type), [
          "matching-pairs", "multiple-choice", "multiple-choice", "word-bank",
          "translation", "translation", "fill-in-the-blank", "flashcard-review",
        ]);
        const translations = getLessonTranslations(lesson);
        for (const exercise of lesson.exercises) {
          for (const word of extractSrsWords(exercise)) assert(translations.get(word.trim().toLowerCase()));
          if (exercise.type === "multiple-choice") {
            assert.equal(new Set(exercise.choices).size, 3);
            assert(exercise.choices[exercise.correctIndex]);
          }
          if (exercise.type === "word-bank") {
            const tiles = [...exercise.words];
            for (const word of exercise.answer) {
              const index = tiles.indexOf(word); assert(index >= 0); tiles.splice(index, 1);
            }
            assert(tiles.length >= 2);
            assert(exercise.noAudio?.includes("text"));
          }
          if (exercise.type === "fill-in-the-blank") {
            assert.equal(exercise.sentence.match(/___/g)?.length, 1);
            assert.equal(exercise.sentence.replace("___", exercise.blank).toLowerCase(), extractSrsWords(exercise)[0]);
          }
          if (exercise.type === "translation") assert(exercise.noAudio?.includes("sentence"));
          if (exercise.type === "flashcard-review") {
            assert(exercise.front.includes("самооценка"));
            assert(exercise.back.includes("Возможный ответ"));
          }
        }
      }
      return { parsed, markdown };
    });
    console.log(`${c.courseTitle}: 3 units, 6 lessons, 48 exercises validated.`);
    return { course: c, units };
  });
  if (!process.argv.includes("--check")) {
    await db.transaction(async tx => {
      const ids = programs.flatMap(p => p.units.map(u => u.parsed.id!));
      const owners = [
        ...await tx.select({ createdBy: course.createdBy }).from(course).where(inArray(course.id, programs.map(p => p.course.id!))),
        ...await tx.select({ createdBy: unit.createdBy }).from(unit).where(inArray(unit.id, ids)),
      ];
      assert(owners.every(row => row.createdBy === null), "An A1 content ID belongs to user-authored material");
      for (const program of programs) {
        const c = program.course;
        const values = { title: c.courseTitle, sourceLanguage: "ru", targetLanguage: c.targetLanguage, level: "A1", visibility: "public", published: true };
        await tx.insert(course).values({ id: c.id!, ...values })
          .onConflictDoUpdate({ target: course.id, set: { ...values, updatedAt: new Date() } });
        for (const { parsed: u, markdown } of program.units) {
          const values = { courseId: c.id!, title: u.title, description: u.description, icon: u.icon, color: u.color,
            markdown, targetLanguage: u.targetLanguage!, sourceLanguage: "ru", level: "A1", visibility: "public" };
          await tx.insert(unit).values({ id: u.id!, ...values })
            .onConflictDoUpdate({ target: unit.id, set: { ...values, updatedAt: new Date() } });
        }
      }
    });
    console.log("German and Spanish A1 programs imported; other courses and progress unchanged.");
  }
} finally {
  await client.end();
}
