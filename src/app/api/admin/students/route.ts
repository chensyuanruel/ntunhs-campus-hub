import {checkOrigin,currentActor,failure,json,readBody} from '@/lib/http';
import {rateLimit} from '@/lib/security';
import {studentAccess} from '@/lib/student-access';
export async function POST(request:Request) {
  try {
    checkOrigin(request);
    const actor=await currentActor();
    await rateLimit('student-access:'+actor.id,10);
    return json(await studentAccess(actor,await readBody(request)));
  } catch(error) {return failure(error);}
}
