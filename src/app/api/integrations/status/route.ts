import { integrationCapabilities } from "@/lib/integration-capabilities";

export async function GET() {
  return Response.json(
    { ...integrationCapabilities(), checkedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

export async function POST() {
  return Response.json(
    { error: { code: "INTEGRATION_NOT_CONFIGURED", message: "此端點只提供整合狀態，不接受正式選課申請或授權憑證。" } },
    { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } },
  );
}
