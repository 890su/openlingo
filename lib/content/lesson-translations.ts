import type { UnitLesson } from "./types";
import { extractSrsWords } from "../srs-words";

/** Use the lesson's own translations when creating review cards. */
export function getLessonTranslations(lesson: UnitLesson): Map<string, string> {
  const translations = new Map<string, string>();
  const add = (word: string, translation: string) => {
    translations.set(word.trim().toLowerCase(), translation);
  };
  for (const exercise of lesson.exercises) {
    if (exercise.type === "matching-pairs") {
      for (const pair of exercise.pairs) add(pair.left, pair.right);
    }
    if (exercise.type === "translation") {
      add(exercise.answer, exercise.sentence);
      for (const alternative of exercise.acceptAlso) add(alternative, exercise.sentence);
    }
  }
  return translations;
}

/** Review each phrase once per lesson; any mistake keeps it due for practice. */
export function collectLessonWordPractice(
  lesson: UnitLesson,
  results: { exerciseIndex: number; correct: boolean; userAnswer: string }[],
) {
  const translations = getLessonTranslations(lesson);
  const words = new Map<string, { word: string; translation: string; correct: boolean }>();
  for (const result of results) {
    if (result.userAnswer === "[skipped]") continue;
    const exercise = lesson.exercises[result.exerciseIndex];
    if (!exercise || exercise.type === "flashcard-review") continue;
    for (const raw of extractSrsWords(exercise)) {
      const word = raw.trim().toLowerCase();
      const previous = words.get(word);
      words.set(word, {
        word,
        translation: translations.get(word) ?? "",
        correct: result.correct && (previous?.correct ?? true),
      });
    }
  }
  return [...words.values()];
}
