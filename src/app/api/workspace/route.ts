import {listRecords} from '@/lib/record-lists';
import {venueAvailability} from '@/lib/availability';
import { currentActor, json, failure, privateHeaders } from '@/lib/http';
import { workspaceData, exportPersonal, resourceKinds } from '@/lib/workspace-data';
import { affectedCourses } from '@/lib/leave-actions';
import { db } from '@/lib/db';
import { AppError } from '@/lib/security';
export async function GET(request: Request) { try {
    const params = new URL(request.url).searchParams;
    const view = params.get('view') ?? '';
    if (Object.hasOwn(resourceKinds,view)) {
        let actor = null;
        try {
            actor = await currentActor();
        }
        catch (e) {
            if (!(e instanceof AppError && e.status === 401))
                throw e;
        }
        return json(actor ? await workspaceData(view, actor) : { resources: await db.campusResource.findMany({ where: { kind: resourceKinds[view], published: true }, orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }] }), favorites: [] });
    }
    const actor = await currentActor();
    if(view==='records')return json(await listRecords(actor,Object.fromEntries([...params.entries()].filter(([key])=>key!=='view'))));
    if(view==='availability')return json(await venueAvailability(Object.fromEntries([...params.entries()].filter(([key])=>key!=='view'))));
    if(view==='portfolio-export'){const result=await workspaceData('portfolio',actor);return new Response(JSON.stringify({format:'campus-portfolio-v1',notice:'私人學習歷程，非官方學籍資料。',entries:result.entries,earned:result.earned,target:result.target},null,2),{headers:{...privateHeaders,'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename=campus-portfolio.json'}});}
    if (view === 'export')
        return new Response(JSON.stringify(await exportPersonal(actor), null, 2), { headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="campus-personal.json"' } });
    if (view === 'affected') {
        const start = new Date(params.get('start') ?? ''), end = new Date(params.get('end') ?? '');
        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
            throw new AppError(422, 'INVALID_DATE', '請先填寫起訖時間。');
        return json({ courses: await affectedCourses(actor, start, end) });
    }
    return json(await workspaceData(view, actor));
}
catch (error) {
    return failure(error);
} }
