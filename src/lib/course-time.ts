export type TimeMeeting = {
    id?: string;
    weekday: number;
    startMinute: number;
    endMinute: number;
    campus: string;
    room: string;
    weeksJson?: string;
    periodsJson?: string;
};
const offset = 8 * 3600000;
export const taipeiDay = (date: Date) => new Date(date.getTime() + offset).toISOString().slice(0, 10);
export function parseWeeks(text: string): number[] | null {
    if (text === '全18週')
        return Array.from({ length: 18 }, (_, i) => i + 1);
    const match = /^第([0-9,，~～、\s]+)週$/.exec(text);
    if (!match)
        return null;
    const out = new Set<number>();
    for (const part of match[1].replace(/[，、]/g, ',').split(',')) {
        const p = part.trim();
        const range = /^(\d+)[~～](\d+)$/.exec(p);
        if (range) {
            const a = Number(range[1]), b = Number(range[2]);
            if (a < 1 || b > 18 || a > b)
                return null;
            for (let n = a; n <= b; n++)
                out.add(n);
        }
        else if (/^\d+$/.test(p)) {
            const n = Number(p);
            if (n < 1 || n > 18)
                return null;
            out.add(n);
        }
        else
            return null;
    }
    return [...out].sort((a, b) => a - b);
}
export function weeksOf(m: TimeMeeting) { return m.weeksJson ? JSON.parse(m.weeksJson) as number[] : Array.from({ length: 18 }, (_, i) => i + 1); }
export function periodsOf(m: TimeMeeting) { return m.periodsJson ? JSON.parse(m.periodsJson) as {
    startMinute: number;
    endMinute: number;
}[] : [{ startMinute: m.startMinute, endMinute: m.endMinute }]; }
export function weeksOverlap(a: TimeMeeting, b: TimeMeeting) { const other = new Set(weeksOf(b)); return weeksOf(a).some(n => other.has(n)); }
export function meetingOverlaps(a: TimeMeeting, b: TimeMeeting) { return a.weekday === b.weekday && weeksOverlap(a, b) && periodsOf(a).some(x => periodsOf(b).some(y => x.startMinute < y.endMinute && y.startMinute < x.endMinute)); }
export type TimeTerm = {
    startAt: Date | string;
    endAt: Date | string;
    weekStartAt?: Date | string | null;
    excludedDatesJson?: string;
};
export function meetingOccurrences(m: TimeMeeting, term: TimeTerm) {
    const start = new Date(term.startAt).getTime(), end = new Date(term.endAt).getTime(), excluded = new Set<string>(JSON.parse(term.excludedDatesJson ?? '[]'));
    const anchor = term.weekStartAt ? new Date(term.weekStartAt).getTime() : start - ((new Date(start + offset).getUTCDay()) * 86400000);
    const result: {
        start: Date;
        end: Date;
        week: number;
    }[] = [];
    for (const week of weeksOf(m)) {
        const day = anchor + ((week - 1) * 7 + (m.weekday % 7)) * 86400000;
        for (const p of periodsOf(m)) {
            const begin = new Date(day + p.startMinute * 60000), finish = new Date(day + p.endMinute * 60000);
            if (begin.getTime() >= start && finish.getTime() <= end && !excluded.has(taipeiDay(begin)))
                result.push({ start: begin, end: finish, week });
        }
    }
    return result;
}
export function intersects(start: Date, end: Date, otherStart: Date, otherEnd: Date) { return start < otherEnd && otherStart < end; }
