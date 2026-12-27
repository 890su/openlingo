import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { loadLearningPrograms } from "./learning-programs";

const noteSchema = z.object({
  usage: z.string().min(20), context: z.string().min(15),
  example: z.string().min(10), exampleTranslation: z.string().min(10),
});

export interface PolishPhraseCard {
  word: string;
  phrase: string;
  meaning: string;
  context: string;
  back: string;
  example: string;
  unitId: string;
  lessonIndex: number;
}

/** Definitions are linked to the exact variants taught in Polish units 07–11. */
export function loadPolishPhrasePack(): PolishPhraseCard[] {
  const notes = z.record(noteSchema).parse(JSON.parse(readFileSync(
    path.join(process.cwd(), "content/polish-phrase-notes.json"), "utf8",
  )));
  const program = loadLearningPrograms().find(item => item.course.targetLanguage === "pl");
  assert(program);
  const cards: PolishPhraseCard[] = [];
  for (const { parsed: unit } of program.units) {
    if (!/^practice-pl-(07|08|09|10|11)$/.test(unit.id!)) continue;
    unit.lessons.forEach((lesson, lessonIndex) => {
      const matching = lesson.exercises.find(exercise => exercise.type === "matching-pairs");
      assert(matching?.type === "matching-pairs");
      const comparisons = matching.pairs.map(pair => {
        assert(notes[pair.left], `Missing usage note: ${pair.left}`);
        return `• ${pair.left} — ${notes[pair.left].usage}`;
      }).join("\n");
      for (const pair of matching.pairs) {
        const note = notes[pair.left];
        const meaning = pair.right.replace(/\s*\[no-audio\]/g, "").trim();
        cards.push({
          word: pair.left.trim().toLowerCase(), phrase: pair.left, meaning,
          context: note.context, example: note.example,
          unitId: unit.id!, lessonIndex,
          back: `${meaning}\n\nUżycie: ${note.usage}\n\nSytuacja: ${note.context}\n\nPorównaj warianty:\n${comparisons}\n\nPrzykład: ${note.example}\n${note.exampleTranslation}`,
        });
      }
    });
  }
  assert.equal(cards.length, 40);
  assert.equal(new Set(cards.map(card => card.word)).size, 40);
  assert.equal(Object.keys(notes).length, cards.length);
  return cards;
}
