// Bounded beam search. Keep existing selections, explore one section per subject.
export function recommend(pool, fixed, limit, preference, overlaps, stars) {
  const groups = new Map();
  const key = (c) => c.subjectCode || c.name;
  const weight = (c) =>
    Number(/必修/.test(c.courseType)) * 10000 +
    Number(stars.includes(c.id)) * 250 +
    c.credits * 30 -
    c.meetings.reduce(
      (n, m) =>
        n +
        (preference === "late" && m.startMinute < 600 ? 90 : 0) +
        (m.weekday > 5 ? 35 : 0),
      0,
    );
  for (const c of pool) {
    if (
      !c.meetings.length ||
      c.meetings.length !== c.schedules.length ||
      fixed.some((f) => key(f) === key(c) || overlaps(c, f))
    )
      continue;
    if (!groups.has(key(c))) groups.set(key(c), []);
    groups.get(key(c)).push(c);
  }
  let beam = [
    { list: [], credits: fixed.reduce((s, c) => s + c.credits, 0), score: 0 },
  ];
  for (const options of [...groups.values()].sort(
    (a, b) => weight(b[0]) - weight(a[0]),
  )) {
    const next = [...beam];
    for (const plan of beam)
      for (const c of options) {
        const credits = plan.credits + c.credits;
        if (credits > limit || plan.list.some((f) => overlaps(c, f))) continue;
        const list = [...plan.list, c],
          days = new Map();
        for (const course of [...fixed, ...list])
          for (const m of course.meetings) {
            if (!days.has(m.weekday)) days.set(m.weekday, new Set());
            for (const p of m.periods) days.get(m.weekday).add(+p.period);
          }
        let gaps = 0;
        for (const slots of days.values())
          gaps += Math.max(...slots) - Math.min(...slots) + 1 - slots.size;
        const score =
          list.reduce((s, f) => s + weight(f), 0) -
          days.size * (preference === "compact" ? 60 : 8) -
          gaps * 4;
        next.push({ list, credits, score });
      }
    beam = next.sort((a, b) => b.score - a.score).slice(0, 64);
  }
  return (beam.find((plan) => plan.list.length) ?? beam[0]).list;
}
