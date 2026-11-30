import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
const db=new PrismaClient({adapter:new PrismaBetterSqlite3({url:process.env.DATABASE_URL??"file:./prisma/dev.db"})});
async function main(){
 const username=process.env.NEW_USERNAME;const password=process.env.NEW_PASSWORD;const role=process.env.NEW_ROLE??"STUDENT";
 if(!username||!/^[a-z0-9-]{3,40}$/.test(username)||!password||password.length<12||Buffer.byteLength(password)>72||!["STUDENT","TEACHER","ADMIN"].includes(role))throw new Error("請透過環境提供 NEW_USERNAME、12 字元以上且不超過 72 bytes 的 NEW_PASSWORD 與有效 NEW_ROLE。請勿使用學校帳密。");
 await db.$transaction(async tx=>{const user=await tx.user.create({data:{id:randomUUID(),username,displayName:username,passwordHash:await hash(password,12),role:role as "STUDENT"|"TEACHER"|"ADMIN",isDemo:false}});await tx.auditLog.create({data:{actorId:user.id,action:"ACCOUNT_CREATED_CLI",targetId:user.id}});});
 console.log("已建立獨立本站帳號；未顯示或保存明文密碼。");
}
main().finally(()=>db.$disconnect());
