export type PeriodSlot = { period: number; startMinute: number; endMinute: number };
// Public NTUNHS period table, also used by the existing timetable. Times are Taipei local minutes.
export const COURSE_PERIODS: PeriodSlot[] = [
  [1,490,540],[2,550,600],[3,610,660],[4,670,720],[5,760,810],[6,820,870],[7,880,930],
  [8,940,990],[9,1000,1050],[10,1060,1110],[11,1115,1165],[12,1170,1220],[13,1225,1275],[14,1280,1330],
].map(([period,startMinute,endMinute]) => ({period,startMinute,endMinute}));
export const normalizeSearch = (value: string) => value.normalize('NFKC').toLocaleLowerCase('zh-TW').replace(/[\s\p{P}\p{S}]+/gu, '');

export function withinOneEdit(left: string, right: string) {
  const a = Array.from(left), b = Array.from(right);
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + Number(i < a.length || j < b.length) <= 1;
}

function fuzzyContains(query: string, text: string) {
  const q = Array.from(query), target = Array.from(text);
  if (q.length < 3 || target.length < q.length - 1) return false;
  for (let offset = 0; offset <= target.length - Math.max(1, q.length - 1); offset++) {
    for (const size of [q.length - 1, q.length, q.length + 1]) {
      if (offset + size <= target.length && withinOneEdit(query, target.slice(offset, offset + size).join(''))) return true;
    }
  }
  return false;
}

export function courseSearchScore(input: string, course: { name: string; code: string; sourceTeachers?: string }) {
  const query = normalizeSearch(input);
  if (!query) return 0;
  const name = normalizeSearch(course.name), code = normalizeSearch(course.code), teacher = normalizeSearch(course.sourceTeachers ?? '');
  if ([name, code, teacher].includes(query)) return 0;
  if ([name, code, teacher].some(value => value.startsWith(query))) return 10;
  if ([name, code, teacher].some(value => value.includes(query))) return 20;
  // Numeric course identifiers are never fuzzily reinterpreted as a different identifier.
  if (!/^\d+$/.test(query) && (fuzzyContains(query, name) || fuzzyContains(query, teacher))) return 30;
  return null;
}

export type SearchMeeting = { weekday: number; startMinute: number; endMinute: number; periodsJson?: string; weeksJson?: string };
export function parseFreeSlots(raw: string) {
  if (!raw) return [];
  const values = raw.split(',');
  if (values.length > 98 || values.some(value => !/^[1-7]:(?:[1-9]|1[0-4])$/.test(value))) throw new Error('空堂格格式不正確。');
  return [...new Set(values)].sort((a,b) => { const [ad,ap] = a.split(':').map(Number), [bd,bp] = b.split(':').map(Number); return ad - bd || ap - bp; });
}

export function availabilityMatch(course: { meetings: SearchMeeting[]; scheduleVerified?: boolean }, cells: ReadonlySet<string>) {
  if (!cells.size) return { matches: false, unknown: false, reason: '請先勾選至少一個空堂格。' };
  if (course.scheduleVerified === false || !course.meetings.length) return { matches: false, unknown: true, reason: '授課時段或週次未確認，無法保證全部符合空堂。' };
  for (const meeting of course.meetings) {
    if (meeting.weekday < 1 || meeting.weekday > 7) return { matches: false, unknown: true, reason: '上課星期未確認。' };
    let periods: PeriodSlot[];
    try {
      const weeks = meeting.weeksJson ? JSON.parse(meeting.weeksJson) : null;
      if (!Array.isArray(weeks) || !weeks.length || weeks.some((week: unknown) => !Number.isInteger(week) || Number(week) < 1 || Number(week) > 18)) return { matches: false, unknown: true, reason: '授課週次未確認。' };
      const raw = meeting.periodsJson ? JSON.parse(meeting.periodsJson) : null;
      if (raw !== null && (!Array.isArray(raw) || !raw.length)) return { matches: false, unknown: true, reason: '授課節次未確認。' };
      const source = raw ?? COURSE_PERIODS.filter(slot => slot.startMinute >= meeting.startMinute && slot.endMinute <= meeting.endMinute);
      periods = source.map((period: PeriodSlot) => COURSE_PERIODS.find(slot => slot.startMinute === period.startMinute && slot.endMinute === period.endMinute)).filter(Boolean) as PeriodSlot[];
      if (!periods.length || periods.length !== source.length || (!raw && (periods[0].startMinute !== meeting.startMinute || periods.at(-1)!.endMinute !== meeting.endMinute))) return { matches: false, unknown: true, reason: '時段與學期節次表無法完整對照。' };
    } catch { return { matches: false, unknown: true, reason: '授課節次資料無法解析。' }; }
    for (const period of periods) if (!cells.has(`${meeting.weekday}:${period.period}`)) return { matches: false, unknown: false, reason: `星期${meeting.weekday}第${period.period}節未列入你的空堂。` };
  }
  return { matches: true, unknown: false, reason: '所有授課時段均落入所選空堂。' };
}
