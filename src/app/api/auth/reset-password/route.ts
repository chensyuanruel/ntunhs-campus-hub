import {checkOrigin,failure,json,readBody} from '@/lib/http';
import {rateLimit} from '@/lib/security';
import {consumePasswordReset} from '@/lib/password-reset';
export async function POST(request:Request){try{checkOrigin(request);await rateLimit('password-reset-consume',20);return json(await consumePasswordReset(await readBody(request)));}catch(e){return failure(e);}}
