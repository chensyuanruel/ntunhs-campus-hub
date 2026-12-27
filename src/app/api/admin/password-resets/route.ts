import {checkOrigin,currentActor,failure,json,readBody} from '@/lib/http';
import {rateLimit} from '@/lib/security';
import {issuePasswordReset} from '@/lib/password-reset';
export async function POST(request:Request){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`reset-issue:${actor.id}`,10);return json(await issuePasswordReset(actor,await readBody(request)));}catch(e){return failure(e);}}
