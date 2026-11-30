import "server-only";
import { redirect } from "next/navigation";
import { currentActor } from "./http";
import { AppError } from "./security";
export async function pageActor(){
 try{return await currentActor();}catch(error){if(error instanceof AppError&&error.status===401)redirect("/login");throw error;}
}
