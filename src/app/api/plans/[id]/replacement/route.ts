import { z } from 'zod';
import { checkOrigin, currentActor, failure, json, readBody } from '@/lib/http';
import { rateLimit } from '@/lib/security';
import { replacementPreview, replacePlanCourses } from '@/lib/plan-replacement';
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  try {
    const courseId = z.string().min(1).max(80).parse(new URL(request.url).searchParams.get('courseId'));
    return json(await replacementPreview(await currentActor(), (await params).id, courseId));
  } catch (error) { return failure(error); }
}
export async function POST(request: Request, { params }: Context) {
  try {
    checkOrigin(request); const actor = await currentActor(); await rateLimit(`replace:${actor.id}`, 30);
    const input = z.object({ version: z.number().int().positive(), courseId: z.string().min(1).max(80), previewToken: z.string().regex(/^[a-f0-9]{64}$/) }).strict().parse(await readBody(request));
    return json({ plan: await replacePlanCourses(actor, (await params).id, input), message: '本站試排已原子替換，未送交學校。' });
  } catch (error) { return failure(error); }
}
