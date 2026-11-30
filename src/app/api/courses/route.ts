import { connection } from "next/server";
import { catalog } from "@/lib/catalog";
import { json,failure } from "@/lib/http";
export async function GET(request:Request){try{await connection();return json(await catalog(Object.fromEntries(new URL(request.url).searchParams)));}catch(error){return failure(error);}}
