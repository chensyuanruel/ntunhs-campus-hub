import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { meetingOverlaps, parseWeeks } from "../../src/lib/course-time.ts";
import { recommend } from "./planner.js";
const { courses } = JSON.parse(
  await readFile(new URL("../dist/courses.json", import.meta.url), "utf8"),
);
const original = courses.map((c) => ({
  ...c,
  id: c.code,
  meetings: c.schedules.map((m) => ({
    ...m,
    weeksJson: JSON.stringify(parseWeeks(c.weeksText) || []),
    periodsJson: JSON.stringify(m.periods),
    startMinute: m.periods[0].startMinute,
    endMinute: m.periods.at(-1).endMinute,
  })),
}));
const overlaps = (a, b) =>
  a.meetings.some((x) => b.meetings.some((y) => meetingOverlaps(x, y)));
const groups = Map.groupBy(original, (c) => c.department + c.grade);
let total = 0,
  empty = 0;
for (const pool of groups.values())
  for (const pref of ["regular", "late", "compact"]) {
    const list = recommend(pool, [], 20, pref, overlaps, []);
    if (!list.length) {
      empty++;
      console.log(pool[0].department, pool[0].grade, pref, pool.length);
    }
    const fixed = list.slice(0, 1);
    const next = [...fixed, ...recommend(pool, fixed, 20, pref, overlaps, [])];
    for (const plan of [list, next]) {
      assert(plan.reduce((n, c) => n + c.credits, 0) <= 20);
      assert.equal(
        new Set(plan.map((c) => c.subjectCode || c.name)).size,
        plan.length,
      );
      for (const [i, c] of plan.entries())
        assert(!plan.slice(i + 1).some((b) => overlaps(c, b)));
      total++;
    }
  }
console.log({ groups: groups.size, total, empty });
