import {connection} from "next/server";
import {db} from "@/lib/db";
import {publicInclude} from "@/lib/public-catalog";
import {json,failure} from "@/lib/http";
import {AppError} from "@/lib/security";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){try{await connection();const course=await db.publicCourse.findUnique({where:{id:(await params).id},include:publicInclude});if(!course)throw new AppError(404,"NOT_FOUND","找不到此公開課程快照。");return json({course});}catch(error){return failure(error);}}
