import { createHash, randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { z } from "zod";
import { db } from "./db";
import type { Prisma, Role } from "@/generated/prisma/client";
export {NOTICE} from "./constants";
export const SESSION_COOKIE = "campus_session";
export const publicUserSelect = { id: true, username: true, displayName: true, role: true, version: true, adminScope: true } as const;
export type Actor = Omit<Prisma.UserGetPayload<{ select: typeof publicUserSelect }>,"adminScope"> & {adminScope?:string};
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export function demoAllowed(env: { NODE_ENV?: string; APP_ENV?: string; DEMO_AUTH?: string } = process.env) {
  return env.NODE_ENV === "development" && env.DEMO_AUTH === "true" && ["local", "test"].includes(env.APP_ENV ?? "");
}
export function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export async function actorForToken(token?: string): Promise<Actor> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new AppError(401,"UNAUTHENTICATED","請先登入本站帳號。");
  const session = await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { ...publicUserSelect, active: true, isDemo: true, passwordResetRequired: true } } } });
  if (!session || session.expiresAt <= new Date() || !session.user.active || session.user.passwordResetRequired || (session.user.isDemo && !demoAllowed())) throw new AppError(401,"UNAUTHENTICATED","登入已失效，請重新登入。");
  const { id, username, displayName, role, version, adminScope } = session.user;
  return { id, username, displayName, role, version, adminScope };
}
export function requireRole(actor: Actor, roles: Role[]) {
  if (!roles.includes(actor.role) || (actor.role==="ADMIN"&&actor.adminScope==="COURSE")) throw new AppError(403,"FORBIDDEN","此帳號沒有操作權限。");
}
export function requireCourseAdmin(actor:Actor){if(actor.role!=="ADMIN"||!["SYSTEM","COURSE"].includes(actor.adminScope??"SYSTEM"))throw new AppError(403,"FORBIDDEN","此帳號沒有課程管理權限。");}
export async function createSession(userId: string, oldToken?: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await db.$transaction(async tx => {
    if (oldToken) await tx.session.deleteMany({ where: { tokenHash: hashToken(oldToken) } });
    await tx.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
    await tx.auditLog.create({ data: { actorId: userId, action: "LOGIN" } });
  });
  return { token, expiresAt };
}
export async function logout(token?: string) {
  if (!token) return;
  await db.$transaction(async tx => {
    const session = await tx.session.findUnique({ where: { tokenHash: hashToken(token) } });
    if (session) {
      await tx.session.delete({ where: { id: session.id } });
      await tx.auditLog.create({ data: { actorId: session.userId, action: "LOGOUT" } });
    }
  });
}
export async function rateLimit(scope: string, limit = 60) {
  const window = Math.floor(Date.now() / 60000);
  const key = `${scope}:${window}`;
  const record = await db.rateLimitBucket.upsert({ where: { key }, create: { key, expiresAt: new Date((window+2)*60000) }, update: { count: { increment: 1 } } });
  if (record.count > limit) throw new AppError(429,"RATE_LIMITED","操作過於頻繁，請稍後再試。");
  await db.rateLimitBucket.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
export async function demoLogin(accountId: string) {
  if (!demoAllowed()) throw new AppError(403,"DEMO_DISABLED","此環境已停用示範登入。");
  const user = await db.user.findFirst({ where: { id: accountId, isDemo: true, active: true }, select: publicUserSelect });
  if (!user) throw new AppError(422,"INVALID_ACCOUNT","請選擇有效的示範帳號。");
  return user;
}
let placeholder: Promise<string> | undefined;
export async function passwordLogin(username: string, password: string) {
  const user = await db.user.findUnique({ where: { username } });
  // A real hash is used even for unknown users to reduce username timing differences.
  placeholder ??= hash(randomBytes(32).toString('hex'),12);
  const dummy = await placeholder;
  const valid = Buffer.byteLength(password)<=72 && await compare(password, user?.passwordHash ?? dummy);
  if (!user || !user.active || user.passwordResetRequired || user.isDemo || !user.passwordHash || !valid) throw new AppError(401,"INVALID_CREDENTIALS","本站帳號或密碼不正確。");
  return user;
}
export async function ownProfile(actor: Actor, id: string) {
  if (actor.id !== id) throw new AppError(403,"FORBIDDEN","只能查看與修改自己的私人資料。");
  const profile = await db.user.findUnique({ where: { id }, select: { ...publicUserSelect, privateNote: true } });
  if (!profile) throw new AppError(404,"NOT_FOUND","找不到此資料。");
  return profile;
}
export const profileSchema = z.object({ displayName: z.string().trim().min(1,"請填寫顯示名稱").max(40), privateNote: z.string().max(500), version: z.number().int().positive() }).strict();
export async function updateProfile(actor: Actor, id: string, input: unknown) {
  if (actor.id !== id) throw new AppError(403,"FORBIDDEN","只能修改自己的私人資料。");
  const data = profileSchema.parse(input);
  return db.$transaction(async tx => {
    const result = await tx.user.updateMany({ where: { id, version: data.version, active: true }, data: { displayName: data.displayName, privateNote: data.privateNote, version: { increment: 1 } } });
    if (result.count !== 1) throw new AppError(409,"VERSION_CONFLICT","資料已變更，請重新載入後再儲存。輸入內容仍保留於此表單。");
    await tx.auditLog.create({ data: { actorId: actor.id, action: "PROFILE_UPDATED", targetId: id } });
    return tx.user.findUniqueOrThrow({ where: { id }, select: { ...publicUserSelect, privateNote: true } });
  });
}
export async function assignedCourse(actor: Actor, id: string) {
  requireRole(actor,["TEACHER"]);
  const assignment = await db.teachingAssignment.findUnique({ where: { teacherId_courseId: { teacherId: actor.id, courseId: id } }, include: { course: { include: { meetings: true } } } });
  if (!assignment) throw new AppError(403,"FORBIDDEN","只能查看分配給自己的模擬課程。");
  return assignment.course;
}

export function effectiveAdminWhere(){return {role:"ADMIN" as const,adminScope:"SYSTEM",active:true,passwordResetRequired:false,...(demoAllowed()?{}:{isDemo:false})};}

export async function requireSystemAdminNow(actor:Actor,client:Prisma.TransactionClient=db){if(!await client.user.findFirst({where:{id:actor.id,...effectiveAdminWhere()},select:{id:true}}))throw new AppError(403,"FORBIDDEN","系統管理權限已變更，請重新登入。");}
