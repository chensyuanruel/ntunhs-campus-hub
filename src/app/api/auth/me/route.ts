import { currentActor, failure, json } from "@/lib/http";
export async function GET() {try{return json({user:await currentActor()});}catch(error){return failure(error);}}
