import { db, client } from "../lib/db";
import { course, unit } from "../lib/db/schema";
import { loadLearningPrograms } from "../lib/content/learning-programs";
import { inArray } from "drizzle-orm";

try {
  const programs = loadLearningPrograms();
  await db.transaction(async tx => {
    const existingCourses = await tx.select({ createdBy: course.createdBy }).from(course)
      .where(inArray(course.id, programs.map(p => p.course.id!)));
    const existingUnits = await tx.select({ createdBy: unit.createdBy }).from(unit)
      .where(inArray(unit.id, programs.flatMap(p => p.units.map(u => u.parsed.id!))));
    if ([...existingCourses, ...existingUnits].some(row => row.createdBy !== null)) {
      throw new Error("A practice content ID belongs to user-authored content; import aborted");
    }
    for (const program of programs) {
      const c = program.course;
      const courseValues = {
        title: c.courseTitle, sourceLanguage: c.sourceLanguage,
        targetLanguage: c.targetLanguage, level: c.level,
        visibility: "public", published: true,
      };
      await tx.insert(course).values({ id: c.id!, ...courseValues })
        .onConflictDoUpdate({ target: course.id, set: { ...courseValues, updatedAt: new Date() } });
      for (const { parsed: u, markdown } of program.units) {
        const values = {
          courseId: c.id!, title: u.title, description: u.description,
          icon: u.icon, color: u.color, markdown,
          targetLanguage: u.targetLanguage!, sourceLanguage: u.sourceLanguage,
          level: u.level, visibility: "public",
        };
        await tx.insert(unit).values({ id: u.id!, ...values })
          .onConflictDoUpdate({ target: unit.id, set: { ...values, updatedAt: new Date() } });
      }
      console.log(`${c.courseTitle}: ${program.units.length} units imported`);
    }
  });
  console.log("Practice programs imported; content IDs and existing progress preserved.");
} finally {
  await client.end();
}
