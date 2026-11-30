import {connection} from "next/server";
import {publicCatalog} from "@/lib/public-catalog";
import {json,failure} from "@/lib/http";
export async function GET(request:Request){try{await connection();return json(await publicCatalog(Object.fromEntries(new URL(request.url).searchParams)));}catch(error){return failure(error);}}
