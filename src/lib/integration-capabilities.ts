/** Phase-one integrations. These public links are already present in prisma/seed-services.ts.
 * A configuration flag alone must never claim that an unimplemented adapter is available.
 */
export const officialIntegrationLinks = {
  services: "https://www.ntunhs.edu.tw/p/412-1000-119.php?Lang=zh-tw",
  courseQuery: "https://system10.ntunhs.edu.tw/AcadInfoSystem/Modules/QueryCourse/QueryCourse.aspx",
  enrollment: "https://system16.ntunhs.edu.tw/myNTUNHS_coc/",
} as const;

export function integrationCapabilities() {
  return {
    phase: 1,
    schoolEnrollment: {
      enabled: false,
      state: "NOT_CONFIGURED",
      reason: "尚未取得校方正式選課介面及授權；本站不提交正式申請，也不產生校方成功或拒絕結果。",
      fallbackUrl: officialIntegrationLinks.enrollment,
      createsFormalRequest: false,
    },
    googleCalendar: {
      enabled: false,
      state: "NOT_CONFIGURED",
      reason: "尚未配置 Google Calendar OAuth 與事件同步介面；請下載 ICS 後自行匯入行事曆。",
      fallback: "ICS_DOWNLOAD",
    },
    library: {
      enabled: true,
      state: "PUBLIC_CATALOG_CONNECTED",
      holdingsAvailable:false,
      reason: "站內已整合真實公開館藏書目；即時可借狀態仍未知，不捏造館藏數量。",
      fallbackUrl: officialIntegrationLinks.services,
    },
    classroom: {
      enabled: true,
      state: "CAMPUS_ROUTES",
      floorNavigation:false,
      reason: "已整合校本部路網、定位及路線動畫；室內樓層與現場障礙尚未核實。",
      fallbackUrl: officialIntegrationLinks.services,
    },
    source: {
      linksSource: "prisma/seed-services.ts",
      linksCheckedAt: "2026-10-29T04:00:00Z",
      notice: "以上日期為既有官方入口的用途核對日期，不代表即時驗證館藏、地圖或介面可用。",
    },
  } as const;
}

export type ReferralCourse = { id?: string; name: string; code: string };

function singleLine(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
}

export function formatReferralCourseList(courses: readonly ReferralCourse[], termName?: string) {
  const title = termName ? `${singleLine(termName)}｜預排課程清單` : "預排課程清單";
  const unique = new Map<string, ReferralCourse>();
  for (const course of courses) {
    const code = singleLine(course.code), name = singleLine(course.name);
    if (!code || !name) continue;
    const key = course.id || `${code}\u0000${name}`;
    if (!unique.has(key)) unique.set(key, { code, name });
  }
  return [title, ...Array.from(unique.values(), (course, index) => `${index + 1}. ${course.code} ${course.name}`), "此清單僅供人工核對，未向校方送件，也不代表正式選課結果。"].join("\n");
}

export function classroomDemonstration(room: string) {
  const normalized = room.trim().toUpperCase();
  return {
    room: normalized,
    available: normalized === "F601",
    isDemonstration: true,
    source: "專題需求分析書 P09／F601 示例",
    documentVersionDate: "2026-11-09",
    warning: "以下為互動流程示例，非校方核實的實際樓層平面圖，不可用於導航。",
  } as const;
}
