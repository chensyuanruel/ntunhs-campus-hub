import { test } from "node:test";
import assert from "node:assert/strict";
import { classroomDemonstration, formatReferralCourseList, integrationCapabilities, officialIntegrationLinks } from "../src/lib/integration-capabilities";
import { GET, POST } from "../src/app/api/integrations/status/route";

test("phase-one integrations never claim school submission, holdings or Google sync", () => {
  const capabilities = integrationCapabilities();
  assert.equal(capabilities.phase, 1);
  assert.equal(capabilities.schoolEnrollment.enabled, false);
  assert.equal(capabilities.schoolEnrollment.createsFormalRequest, false);
  assert.equal(capabilities.googleCalendar.enabled, false);
  assert.equal(capabilities.library.enabled, true);
  assert.match(capabilities.library.reason, /未知/);
  assert.equal(capabilities.library.holdingsAvailable,false);
  assert.equal(capabilities.classroom.enabled,true);
  assert.equal(capabilities.classroom.floorNavigation,false);
  assert.equal("holdingsCount" in capabilities.library, false);
  assert.equal("referenceNumber" in capabilities.schoolEnrollment, false);
});

test("official referrals stay on the existing school HTTPS origins", () => {
  for (const url of Object.values(officialIntegrationLinks)) {
    const parsed = new URL(url);
    assert.equal(parsed.protocol, "https:");
    assert.ok(parsed.hostname.endsWith(".ntunhs.edu.tw"));
    assert.equal(parsed.username, "");
    assert.equal(parsed.password, "");
  }
});

test("copyable referral preserves distinct classes and de-duplicates repeated offerings", () => {
  const text = formatReferralCourseList([
    { id: "a", code: "SAD01-A", name: "系統分析與設計" },
    { id: "a", code: "SAD01-A", name: "系統分析與設計" },
    { id: "b", code: "SAD01-B", name: "系統分析與設計" },
  ], "115-1");
  assert.equal(text.split("\n").filter(line => /^\d+\./.test(line)).length, 2);
  assert.match(text, /SAD01-A/);
  assert.match(text, /SAD01-B/);
  assert.match(text, /未向校方送件/);
});

test("copied course fields cannot inject extra lines or a false result status", () => {
  const text = formatReferralCourseList([{ code: "ABC\n123", name: "課程\r\n名稱" }], "115\n1");
  assert.equal(text.split("\n").length, 3);
  assert.match(text, /ABC 123 課程 名稱/);
  assert.match(text, /不代表正式選課結果/);
});

test("classroom example is explicitly labelled and unknown rooms stay unverified", () => {
  const example = classroomDemonstration(" f601 ");
  assert.equal(example.available, true);
  assert.equal(example.isDemonstration, true);
  assert.match(example.warning, /非校方核實/);
  assert.equal(classroomDemonstration("F906").available, false);
  assert.equal(classroomDemonstration("").available, false);
});

test("live status endpoint distinguishes the check time from historical link verification", async () => {
  const started = Date.now();
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.schoolEnrollment.enabled, false);
  assert.ok(Date.parse(body.checkedAt) >= started);
  assert.equal(body.source.linksCheckedAt, "2026-10-29T04:00:00Z");
});

test("status endpoint refuses a submission instead of creating a formal result", async () => {
  const response = await POST();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
  const body = await response.json();
  assert.equal(body.error.code, "INTEGRATION_NOT_CONFIGURED");
  assert.equal("requestId" in body, false);
  assert.equal("referenceNumber" in body, false);
});
