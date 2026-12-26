import { meetingOccurrences, type TimeTerm } from "./course-time";
import { NOTICE } from "./constants";
import type { Meeting } from "./planner-rules";

export type ExportPlan = {
  id: string;
  name: string;
  status: string;
  term: TimeTerm & { name: string };
  items: {
    course: {
      id: string;
      code: string;
      name: string;
      credits: number;
      sourceTeachers?: string;
      meetings: (Meeting & { id: string })[];
      teaching: { teacher: { displayName: string } }[];
    };
  }[];
};

const offset = 8 * 3600 * 1000;
const MERGE_GAP_MS = 20 * 60 * 1000; // 20 分鐘內視為連續節次（含 10 分鐘下課）

export function escapeIcs(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export function foldLine(value: string) {
  let current = "",
    out = "";
  for (const char of value) {
    if (Buffer.byteLength(current + char) > 75) {
      out += current + "\r\n";
      current = " ";
    }
    current += char;
  }
  return out + current;
}

const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").slice(0, 15);

export function calendarIcs(plan: ExportPlan, now = new Date()) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NTUNHS Campus Hub//Private Simulation//ZH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(plan.name + "（本站模擬）")}`,
    "X-WR-TIMEZONE:Asia/Taipei",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Taipei",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0800",
    "TZOFFSETTO:+0800",
    "TZNAME:CST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  // 先收集所有單節上課時段，再合併同一門課、同教室的連續節次
  for (const item of plan.items) {
    const slots = item.course.meetings
      .flatMap((m) =>
        meetingOccurrences(m, plan.term).map((occurrence) => ({
          begin: occurrence.start.getTime(),
          finish: occurrence.end.getTime(),
          location: `${m.campus}／${m.room}`,
          meetingId: m.id,
        }))
      )
      .sort((a, b) => a.begin - b.begin);

    const merged: typeof slots = [];
    for (const slot of slots) {
      const prev = merged[merged.length - 1];
      if (
        prev &&
        prev.location === slot.location &&
        Math.floor((prev.begin + offset) / 86400000) === Math.floor((slot.begin + offset) / 86400000) &&
        slot.begin - prev.finish <= MERGE_GAP_MS
      ) {
        prev.finish = Math.max(prev.finish, slot.finish);
      } else {
        merged.push({ ...slot });
      }
    }

    for (const event of merged) {
      lines.push(
        "BEGIN:VEVENT",
        `UID:${item.course.id}-${event.meetingId}-${stamp(new Date(event.begin))}@campus-hub.local`,
        `DTSTAMP:${stamp(now)}Z`,
        `DTSTART;TZID=Asia/Taipei:${stamp(new Date(event.begin + offset))}`,
        `DTEND;TZID=Asia/Taipei:${stamp(new Date(event.finish + offset))}`,
        `SUMMARY:${escapeIcs(item.course.name + "（本站規劃）")}`,
        `LOCATION:${escapeIcs(event.location)}`,
        `DESCRIPTION:${escapeIcs(NOTICE + "\n" + (item.course.sourceTeachers ?? "來源未列"))}`,
        "END:VEVENT"
      );
    }
  }

  const untimed = plan.items.filter((i) => !i.course.meetings.length).map((i) => i.course.name);
  if (untimed.length) lines.push(`X-CAMPUS-UNTIMED:${escapeIcs(untimed.join("、"))}`);
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function backupJson(plan: ExportPlan) {
  return {
    format: "campus-hub-plan-v1",
    notice: NOTICE,
    timezone: "Asia/Taipei",
    plan: {
      id: plan.id,
      name: plan.name,
      status: plan.status,
      term: plan.term,
      courses: plan.items.map((i) => ({
        id: i.course.id,
        code: i.course.code,
        name: i.course.name,
        credits: i.course.credits,
        sourceTeachers: i.course.sourceTeachers,
        meetings: i.course.meetings,
        teaching: i.course.teaching,
      })),
    },
    totalCredits: plan.items.reduce((sum, i) => sum + i.course.credits, 0),
  };
}