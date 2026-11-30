import "server-only";
import { cookies } from "next/headers";
import { NextResponse, connection } from "next/server";
import { ZodError } from "zod";
import { AppError, actorForToken, SESSION_COOKIE } from "./security";
export const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" };
export async function currentActor() { await connection(); return actorForToken((await cookies()).get(SESSION_COOKIE)?.value); }
export function json(data: unknown, status=200) { return NextResponse.json(data,{status,headers:privateHeaders}); }
export function failure(error: unknown) {
  if (error instanceof AppError) return json({error:{code:error.code,message:error.message}},error.status);
  if(error&&typeof error==="object"&&"code"in error){if(error.code==="P2025")return json({error:{code:"NOT_FOUND",message:"找不到這筆本站資料。"}},404);if(error.code==="P2002")return json({error:{code:"DUPLICATE",message:"資料已存在，請重新載入確認。"}},409);}
  if (error instanceof ZodError) return json({error:{code:"VALIDATION_FAILED",message:"欄位格式不正確，請檢查後重試。"}},422);
  return json({error:{code:"INTERNAL_ERROR",message:"暫時無法完成操作，請稍後重試。"}},500);
}
export function checkOrigin(request: Request) {
  const expected = process.env.APP_ORIGIN;
  if (!expected || request.headers.get("origin") !== expected || request.headers.get("host") !== new URL(expected).host) throw new AppError(403,"INVALID_ORIGIN","請從本站頁面進行操作。");
  const site = request.headers.get("sec-fetch-site");
  if (site && !["same-origin","none"].includes(site)) throw new AppError(403,"INVALID_ORIGIN","不接受跨網站操作。");
}
export const MAX_BODY_BYTES=24*1024;
export async function readBody(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError(415,"UNSUPPORTED_MEDIA","請使用 JSON 格式。");
  if (Number(request.headers.get("content-length") ?? 0)>MAX_BODY_BYTES) throw new AppError(413,"TOO_LARGE","內容過長。");
  const text=await request.text();
  if (Buffer.byteLength(text)>MAX_BODY_BYTES) throw new AppError(413,"TOO_LARGE","內容過長。");
  try { return JSON.parse(text); } catch { throw new AppError(422,"INVALID_JSON","資料格式不正確。"); }
}
export function sessionCookie(response: NextResponse, token: string, expires: Date) {
  response.cookies.set(SESSION_COOKIE,token,{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/",expires});
  return response;
}
