import { cookies } from "next/headers";
import { checkOrigin, failure, json, sessionCookie } from "@/lib/http";
import { logout, SESSION_COOKIE } from "@/lib/security";
export async function POST(request:Request) {
  try {checkOrigin(request);await logout((await cookies()).get(SESSION_COOKIE)?.value);return sessionCookie(json({ok:true}),"",new Date(0));} catch(error){return failure(error);}
}
