import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseCourseMarkdown } from "./course-parser";
import { parseUnitMarkdown } from "./unit-parser";

/** Only the authored practice programs, independent of sample/upstream content. */
export function loadLearningPrograms() {
  const dir = path.join(process.cwd(), "content");
  return ["en", "pl"].map(language => {
    const course = parseCourseMarkdown(readFileSync(path.join(dir, `practice-${language}-course.md`), "utf8"));
    assert(course.id && course.id.startsWith("practice-"));
    const units = readdirSync(dir)
      .filter(name => new RegExp(`^practice-${language}-\\d{2}\\.md$`).test(name))
      .sort()
      .map(filename => {
        const markdown = readFileSync(path.join(dir, filename), "utf8");
        const parsed = parseUnitMarkdown(markdown);
        assert.equal(parsed.id, filename.replace(/\.md$/, ""));
        assert.equal(parsed.courseId, course.id);
        assert.equal(parsed.targetLanguage, language);
        assert.equal(parsed.sourceLanguage, "ru");
        assert(parsed.lessons.length > 0);
        return { parsed, markdown };
      });
    assert(units.length > 0);
    return { course, units };
  });
}
