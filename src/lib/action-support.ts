import { z } from "zod";
import { db } from "./db";
import { AppError, type Actor } from "./security";
import type { Prisma } from "@/generated/prisma/client";
export const completedMessage = "本站模擬完成，未送交學校";
export const dateSchema = z.string().datetime({ offset: true });
export function validRange(start: Date, end: Date) { if (!(start < end))
    throw new AppError(422, "INVALID_RANGE", "開始時間必須早於結束時間。"); }
export function own(actor: Actor, userId: string) { if (actor.id !== userId)
    throw new AppError(403, "FORBIDDEN", "只能操作自己的私人紀錄。"); }
export function versionCheck(actual: number, expected: number) { if (actual !== expected)
    throw new AppError(409, "VERSION_CONFLICT", "資料已更新，請重新載入後再操作。輸入內容會保留。"); }
export const publicUser = { id: true, displayName: true, username: true, role: true } as const;
const hosts = ["github.com", "gitlab.com", "docs.google.com", "drive.google.com", "notion.so", "www.notion.so", "figma.com", "www.figma.com", "www.canva.com", "canva.com", "youtube.com", "www.youtube.com", "youtu.be", "doi.org", "ntunhs.ent.sirsi.net"];
export function allowedHttps(value: string) { if (!value)
    return true; try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && (u.hostname === "ntunhs.edu.tw" || u.hostname.endsWith(".ntunhs.edu.tw") || u.hostname.endsWith(".github.io") || hosts.includes(u.hostname));
}
catch {
    return false;
} }
export const linkSchema = z.string().max(2000).refine(allowedHttps, "請使用支援的 HTTPS 作品網址或校方網域。");
export async function audit(tx: Prisma.TransactionClient, actor: Actor, action: string, targetId?: string) { await tx.auditLog.create({ data: { actorId: actor.id, action, targetId } }); }
export async function notify(tx: Prisma.TransactionClient, userId: string, eventKey: string, type: string, title: string, href: string, message = completedMessage) {
    const recipient=await tx.user.findUnique({where:{id:userId},select:{active:true,deletedAt:true}});if(!recipient?.active||recipient.deletedAt)return;
    const prefs = await tx.userPreference.findUnique({ where: { userId } });
    if ((type === "ASSIGNMENT" && prefs?.notifyAssignments === false) || (type === "REVIEW" && prefs?.notifyReviews === false))
        return;
    await tx.notification.upsert({ where: { userId_eventKey: { userId, eventKey } }, update: {}, create: { userId, eventKey, type, title, message, href } });
}
export async function enrolled(actor: Actor, courseId: string) { const found = await db.enrollment.findUnique({ where: { userId_courseId: { userId: actor.id, courseId } } }); if (!found)
    throw new AppError(403, "FORBIDDEN", "這門課不在你的本站學習工作區。"); }
