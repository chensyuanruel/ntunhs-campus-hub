import { cookies } from "next/headers";
import { z } from "zod";
import { checkOrigin, failure, json, readBody, sessionCookie } from "@/lib/http";
import { AppError, createSession, demoAllowed, demoLogin, rateLimit, SESSION_COOKIE } from "@/lib/security";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    if (!demoAllowed() || !["localhost","127.0.0.1","[::1]"].includes(new URL(`http://${request.headers.get("host")}`).hostname)) throw new AppError(403,"DEMO_DISABLED","僅限本機開發環境使用示範登入。");
    await rateLimit("demo-login");
    const {accountId}=z.object({accountId:z.enum(["student-a","student-b","teacher-a","teacher-b","admin"])}).strict().parse(await readBody(request));
    const actor=await demoLogin(accountId);
    const session=await createSession(actor.id,(await cookies()).get(SESSION_COOKIE)?.value);
    return sessionCookie(json({user:actor}),session.token,session.expiresAt);
  } catch(error) {return failure(error);}
}
