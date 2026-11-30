import { cookies } from "next/headers";
import { z } from "zod";
import { checkOrigin, failure, json, readBody, sessionCookie } from "@/lib/http";
import { createSession, passwordLogin, rateLimit, SESSION_COOKIE } from "@/lib/security";
export async function POST(request:Request) {
  try {
    checkOrigin(request);
    await rateLimit("password-login",30);
    const {username,password}=z.object({username:z.string().trim().min(1).max(60),password:z.string().min(1).max(72).refine(value=>Buffer.byteLength(value)<=72)}).strict().parse(await readBody(request));
    const actor=await passwordLogin(username,password);
    const session=await createSession(actor.id,(await cookies()).get(SESSION_COOKIE)?.value);
    return sessionCookie(json({user:{id:actor.id,displayName:actor.displayName,role:actor.role}}),session.token,session.expiresAt);
  } catch(error) {return failure(error);}
}
