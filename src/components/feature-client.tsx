'use client';
import {RecordList} from './record-list';
import {calendarInMonth,calendarOnDay} from '@/lib/calendar-ranges';
import {AvailabilityForm} from './availability-form';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useRef, useId, useEffect, type FormEvent, type ReactNode } from 'react';
import type { workspaceData } from '@/lib/workspace-data';
import type { Actor } from '@/lib/security';
import { NOTICE } from '@/lib/constants';
type Jsonify<T> = T extends Date ? string : T extends (infer U)[] ? Jsonify<U>[] : T extends object ? {
    [K in keyof T]: Jsonify<T[K]>;
} : T;
export type FeatureData = Jsonify<Awaited<ReturnType<typeof workspaceData>>>;
type Field = {
    name: string;
    label: string;
    type?: string;
    options?: [
        string,
        string
    ][];
    required?: boolean;
    min?: number;
    max?: number;
};
type Values = Record<string, unknown>;
type Execute = (action: string, body: Record<string, unknown>) => Promise<void>;
const text = (name: string, label: string, max = 150): Field => ({ name, label, max, required: true });
const long = (name: string, label: string, max = 3000): Field => ({ ...text(name, label, max), type: 'textarea' });
const check = (name: string, label: string): Field => ({ name, label, type: 'checkbox' });
const date = (name: string, label: string): Field => ({ name, label: `${label}（台北時間）`, type: 'datetime-local', required: true });
const select = (name: string, label: string, options: [
    string,
    string
][]): Field => ({ name, label, type: 'select', options, required: options[0]?.[0] !== '' });
const number = (name: string, label: string, min = 0, max = 1000): Field => ({ name, label, type: 'number', min, max, required: true });
const local = (value: string) => new Date(new Date(value).getTime() + 28800000).toISOString().slice(0, 16);
const show = (value: string) => new Date(new Date(value).getTime() + 28800000).toISOString().slice(0, 19).replace('T', ' ');
const boolState = (value: string) => (({ draft: '草稿', published: '私人發布', submitted: '待審核', approved: '已核准', rejected: '已退回', cancelled: '已取消', active: '有效', open: '待處理', processing: '處理中', closed: '已結案', pending: '待審核', success: '完成', failed: '失敗', running: '執行中' } as Record<string, string>)[value] ?? value);

const leaveStateBadge = (state: string) => {
    const map: Record<string, { bg: string; color: string }> = {
        draft: { bg: '#fef3c7', color: '#92400e' },
        submitted: { bg: '#e0f2fe', color: '#075985' },
        approved: { bg: '#dcfce7', color: '#166534' },
        rejected: { bg: '#fee2e2', color: '#991b1b' },
        cancelled: { bg: '#f1f5f9', color: '#475569' },
    };
    const style = map[state] ?? { bg: '#f1f5f9', color: '#334155' };
    return {
        display: 'inline-block',
        fontSize: '0.96rem',
        fontWeight: 700,
        padding: '0.25rem 0.7rem',
        borderRadius: '999px',
        backgroundColor: style.bg,
        color: style.color,
    };
};

const LEAVE_TYPES = [
    '事假',
    '病假',
    '公假',
    '生理假',
    '心理健康假',
    '喪假',
    '產假',
    '育嬰假',
];

const ASSEMBLY_TYPES = [
    '重大集會',
    '新生訓練',
    '班會',
    '幹部訓練',
    '其它',
];

function parseLeaveMeta(rawProofNote?: string | null) {
    const raw = rawProofNote ?? '';
    const match = raw.match(/^【([^｜】]+)(?:｜(期間有考試))?】\s*([\s\S]*)$/);
    if (!match) {
        return {
            periodKind: 'course' as 'course' | 'assembly',
            assemblyType: '重大集會',
            hasExam: false,
            cleanProof: raw,
            badgeText: '',
        };
    }
    const scope = match[1];
    const hasExam = Boolean(match[2]);
    const cleanProof = match[3] ?? '';
    if (scope.startsWith('活動集會：')) {
        const sub = scope.replace('活動集會：', '').trim() || '重大集會';
        return {
            periodKind: 'assembly' as const,
            assemblyType: sub,
            hasExam,
            cleanProof,
            badgeText: `${scope}${hasExam ? ' · 期間有考試' : ''}`,
        };
    }
    return {
        periodKind: 'course' as const,
        assemblyType: '重大集會',
        hasExam,
        cleanProof,
        badgeText: `${scope}${hasExam ? ' · 期間有考試' : ''}`,
    };
}

function formatLeaveProof(periodKind: 'course' | 'assembly', assemblyType: string, hasExam: boolean, proofNote: string) {
    const scopeTag = periodKind === 'assembly' ? `活動集會：${assemblyType}` : '一般上課';
    const examTag = hasExam ? '｜期間有考試' : '';
    const trimmed = proofNote.trim();
    return trimmed ? `【${scopeTag}${examTag}】${trimmed}` : `【${scopeTag}${examTag}】`;
}

function LeaveApplicationForm({
    execute,
    fixed,
    initialValues,
    submitLabel = '建立假單並自動比對課程',
    onDone,
}: {
    execute: Execute;
    fixed?: Record<string, unknown>;
    initialValues?: {
        type?: string;
        startAt?: string;
        endAt?: string;
        reason?: string;
        proofNote?: string;
    };
    submitLabel?: string;
    onDone?: () => void;
}) {
    const parsed = parseLeaveMeta(initialValues?.proofNote);
    const [periodKind, setPeriodKind] = useState<'course' | 'assembly'>(parsed.periodKind);
    const [assemblyType, setAssemblyType] = useState(parsed.assemblyType);
    const [leaveType, setLeaveType] = useState(() => {
        const rawType = (initialValues?.type ?? '事假').replace('（本站測試）', '');
        return LEAVE_TYPES.includes(rawType) ? rawType : '事假';
    });
    const [startAt, setStartAt] = useState(initialValues?.startAt ?? '');
    const [endAt, setEndAt] = useState(initialValues?.endAt ?? '');
    const [reason, setReason] = useState(initialValues?.reason ?? '');
    const [hasExam, setHasExam] = useState(parsed.hasExam);
    const [proofNote, setProofNote] = useState(parsed.cleanProof);
    const [busy, setBusy] = useState(false);
    const keyRef = useRef('');
    const prefix = useId();

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!keyRef.current && !fixed?.id) {
            keyRef.current = crypto.randomUUID();
        }
        const payload: Record<string, unknown> = {
            ...fixed,
            type: leaveType,
            startAt: startAt ? new Date(`${startAt}:00+08:00`).toISOString() : '',
            endAt: endAt ? new Date(`${endAt}:00+08:00`).toISOString() : '',
            reason,
            proofNote: formatLeaveProof(periodKind, assemblyType, hasExam, proofNote),
        };
        if (!fixed?.id) {
            payload.requestKey = keyRef.current;
        }
        setBusy(true);
        try {
            await execute('leave-save', payload);
            keyRef.current = '';
            if (!fixed?.id) {
                setReason('');
                setProofNote('');
                setHasExam(false);
            }
            onDone?.();
        } catch {
            // 錯誤訊息由外層 execute 統一顯示
        } finally {
            setBusy(false);
        }
    }

    function handleReset() {
        keyRef.current = '';
        setPeriodKind('course');
        setAssemblyType('重大集會');
        setLeaveType('事假');
        setStartAt('');
        setEndAt('');
        setReason('');
        setHasExam(false);
        setProofNote('');
    }

    const labelStyle = {
        display: 'block',
        fontWeight: 700,
        fontSize: '1.14rem',
        color: '#0f172a',
        marginBottom: '0.45rem',
    };

    const controlStyle = {
        width: '100%',
        fontSize: '1.12rem',
        padding: '0.68rem 0.85rem',
        minHeight: '3.1rem',
        boxSizing: 'border-box' as const,
    };

    return (
        <form className="feature-form" onSubmit={handleSubmit} onChange={() => { keyRef.current = ''; }}>
            <fieldset disabled={busy} style={{ display: 'grid', gap: '1.25rem', border: 'none', padding: 0, margin: 0 }}>
                {/* 第一列：期間/活動類別 ＋ 假別（等寬兩欄對齊） */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.1rem' }}>
                    <div style={{ margin: 0 }}>
                        <label htmlFor={`${prefix}-period`} style={labelStyle}>
                            期間／活動類別 *
                        </label>
                        <select
                            id={`${prefix}-period`}
                            value={periodKind}
                            onChange={(e) => setPeriodKind(e.target.value as 'course' | 'assembly')}
                            style={controlStyle}
                        >
                            <option value="course">一般上課</option>
                            <option value="assembly">活動（集會）</option>
                        </select>
                    </div>

                    {periodKind === 'assembly' && (
                        <div style={{ margin: 0 }}>
                            <label htmlFor={`${prefix}-assembly`} style={labelStyle}>
                                集會活動項目 *
                            </label>
                            <select
                                id={`${prefix}-assembly`}
                                value={assemblyType}
                                onChange={(e) => setAssemblyType(e.target.value)}
                                style={controlStyle}
                            >
                                {ASSEMBLY_TYPES.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div style={{ margin: 0 }}>
                        <label htmlFor={`${prefix}-type`} style={labelStyle}>
                            假別 *
                        </label>
                        <select
                            id={`${prefix}-type`}
                            value={leaveType}
                            onChange={(e) => setLeaveType(e.target.value)}
                            style={controlStyle}
                        >
                            {LEAVE_TYPES.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {periodKind === 'course' && (
                    <p
                        style={{
                            fontSize: '1.04rem',
                            color: '#0f766e',
                            backgroundColor: '#f0fdfa',
                            padding: '0.68rem 1rem',
                            borderRadius: '0.5rem',
                            border: '1px solid #99f6e4',
                            margin: 0,
                        }}
                    >
                        提醒：若需請「班會」或全校集會，請將上方類別切換為「活動（集會）」並選擇對應項目。
                    </p>
                )}

                {/* 第二列：請假開始時間 ＋ 請假結束時間（等寬兩欄對齊） */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.1rem' }}>
                    <div style={{ margin: 0 }}>
                        <label htmlFor={`${prefix}-start`} style={labelStyle}>
                            請假開始時間（台北時間） *
                        </label>
                        <input
                            id={`${prefix}-start`}
                            type="datetime-local"
                            value={startAt}
                            onChange={(e) => setStartAt(e.target.value)}
                            required
                            style={controlStyle}
                        />
                    </div>

                    <div style={{ margin: 0 }}>
                        <label htmlFor={`${prefix}-end`} style={labelStyle}>
                            請假結束時間（台北時間） *
                        </label>
                        <input
                            id={`${prefix}-end`}
                            type="datetime-local"
                            value={endAt}
                            onChange={(e) => setEndAt(e.target.value)}
                            required
                            style={controlStyle}
                        />
                    </div>
                </div>

                {/* 第三列：請假期間是否有考試（圓圈與文字強制同一橫列 inline-flex） */}
                <div style={{ margin: 0 }}>
                    <span style={labelStyle}>請假期間是否有考試？ *</span>
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '1.85rem',
                            alignItems: 'center',
                            padding: '0.78rem 1rem',
                            borderRadius: '0.5rem',
                            backgroundColor: '#f8fafc',
                            border: '1px solid #cbd5e1',
                        }}
                    >
                        <label
                            htmlFor={`${prefix}-exam-no`}
                            style={{
                                display: 'inline-flex',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: '0.55rem',
                                fontSize: '1.12rem',
                                fontWeight: 600,
                                color: '#0f172a',
                                cursor: 'pointer',
                                margin: 0,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            <input
                                id={`${prefix}-exam-no`}
                                type="radio"
                                name={`${prefix}-exam`}
                                checked={!hasExam}
                                onChange={() => setHasExam(false)}
                                style={{ width: '1.22rem', height: '1.22rem', margin: 0, flexShrink: 0 }}
                            />
                            <span>否（無考試）</span>
                        </label>

                        <label
                            htmlFor={`${prefix}-exam-yes`}
                            style={{
                                display: 'inline-flex',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: '0.55rem',
                                fontSize: '1.12rem',
                                fontWeight: 600,
                                color: hasExam ? '#b91c1c' : '#0f172a',
                                cursor: 'pointer',
                                margin: 0,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            <input
                                id={`${prefix}-exam-yes`}
                                type="radio"
                                name={`${prefix}-exam`}
                                checked={hasExam}
                                onChange={() => setHasExam(true)}
                                style={{ width: '1.22rem', height: '1.22rem', margin: 0, flexShrink: 0 }}
                            />
                            <span>是（有期中／期末或隨堂考試）</span>
                        </label>
                    </div>
                </div>

                {/* 第四列：請假事由 */}
                <div style={{ margin: 0 }}>
                    <label htmlFor={`${prefix}-reason`} style={labelStyle}>
                        請假事由（至少 5 個字） *
                    </label>
                    <textarea
                        id={`${prefix}-reason`}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        required
                        minLength={5}
                        maxLength={1000}
                        rows={3}
                        placeholder="請具體說明請假原因（例如：身體不適前往診所就醫休養）"
                        style={{ ...controlStyle, minHeight: '5.8rem', lineHeight: 1.55 }}
                    />
                </div>

                {/* 第五列：證明說明 */}
                <div style={{ margin: 0 }}>
                    <label htmlFor={`${prefix}-proof`} style={labelStyle}>
                        證明說明或連結備註（選填）
                    </label>
                    <textarea
                        id={`${prefix}-proof`}
                        value={proofNote}
                        onChange={(e) => setProofNote(e.target.value)}
                        maxLength={450}
                        rows={2}
                        placeholder="可填寫就醫日期、公假文號或模擬證明說明（請勿上傳或填寫真實醫療診斷個資）"
                        style={{ ...controlStyle, minHeight: '4.4rem', lineHeight: 1.55 }}
                    />
                </div>

                {/* 操作按鈕 */}
                <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.35rem' }}>
                    <button className="button" style={{ fontSize: '1.14rem', fontWeight: 700, padding: '0.75rem 1.45rem' }}>
                        {busy ? '正在建立假單…' : submitLabel}
                    </button>
                    {!fixed?.id && (
                        <button
                            type="button"
                            className="subtle-button"
                            onClick={handleReset}
                            style={{ fontSize: '1.1rem', padding: '0.75rem 1.2rem' }}
                        >
                            清除重填
                        </button>
                    )}
                </div>
            </fieldset>
        </form>
    );
}

function Empty({ children = '目前沒有資料。' }: {
    children?: ReactNode;
}) { return <p className="empty-note">{children}</p>; }
function Panel({ title, children }: {
    title: string;
    children: ReactNode;
}) { return <section className="workspace-panel"><h2>{title}</h2>{children}</section>; }
function Form({ action, fields, values = {}, fixed = {}, label = '儲存本站資料', execute, requestKey = false }: {
    action: string;
    fields: Field[];
    values?: Values;
    fixed?: Record<string, unknown>;
    label?: string;
    execute: Execute;
    requestKey?: boolean;
}) { const [busy, setBusy] = useState(false); const key = useRef(''); const prefix = useId(); async function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const form = e.currentTarget; const fd = new FormData(form); const data: Record<string, unknown> = { ...fixed }; for (const f of fields) {
    const raw = String(fd.get(f.name) ?? '');
    data[f.name] = f.type === 'checkbox' ? fd.has(f.name) : f.type === 'number' ? Number(raw) : f.type === 'datetime-local' ? raw ? new Date(`${raw}:00+08:00`).toISOString() : '' : raw;
} if (requestKey) {
    if (!key.current)
        key.current = crypto.randomUUID();
    data.requestKey = key.current;
} setBusy(true); try {
    await execute(action, data);
    key.current = '';
    if (!fixed.id)
        form.reset();
}
catch { }
finally {
    setBusy(false);
} } return <form className="feature-form" onSubmit={submit} onChange={() => { key.current = ''; }}><fieldset disabled={busy}>{fields.map(f => <div className="feature-field" key={f.name}><label htmlFor={`${prefix}-${f.name}`}>{f.label}</label>{f.type === 'textarea' ? <textarea id={`${prefix}-${f.name}`} name={f.name} required={f.required} maxLength={f.max} defaultValue={String(values[f.name] ?? '')} rows={4}/> : f.type === 'select' ? <select id={`${prefix}-${f.name}`} name={f.name} defaultValue={String(values[f.name] ?? f.options?.[0]?.[0] ?? '')} required={f.required}>{f.options?.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : f.type === 'checkbox' ? <input id={`${prefix}-${f.name}`} type="checkbox" name={f.name} defaultChecked={Boolean(values[f.name])}/> : <input id={`${prefix}-${f.name}`} name={f.name} type={f.type ?? 'text'} required={f.required} min={f.min} max={f.type === 'number' ? f.max : undefined} maxLength={f.type === 'number' ? undefined : f.max} defaultValue={String(values[f.name] ?? '')}/>}</div>)}<button className="button">{busy ? '儲存中…' : label}</button></fieldset></form>; }
function Act({ execute, action, body, children, danger = false }: {
    execute: Execute;
    action: string;
    body: Record<string, unknown>;
    children: ReactNode;
    danger?: boolean;
}) { const [busy, setBusy] = useState(false); return <button className={danger ? 'danger-button' : 'subtle-button'} disabled={busy} onClick={async () => { if (danger && !confirm('確定刪除這筆本站資料？'))
    return; setBusy(true); try {
    await execute(action, body);
}
catch { }
finally {
    setBusy(false);
} }}>{busy ? '處理中…' : children}</button>; }
export function FeatureClient({ view, actor, initial, now,detail=false,detailId }: {
    view: string;
    actor: Actor | null;
    initial: FeatureData;
    now: string;
    detail?:boolean;
    detailId?:string;
}) {
    const router = useRouter();
    const [data, setData] = useState(initial), [error, setError] = useState(''), [message, setMessage] = useState(''), [q, setQ] = useState(''), [category, setCategory] = useState(''), [favoritesOnly, setFavoritesOnly] = useState(false), [calendarView, setCalendarView] = useState('list'), [month, setMonth] = useState(local(now).slice(0, 7));
    async function reload() { const r = await fetch(`/api/workspace?view=${view}`); const d = await r.json(); if (!r.ok)
        throw new Error(d.error?.message ?? '載入失敗');
        if (detailId) {
            for (const key of ['resources', 'entries', 'requests', 'learningCourses']) {
                if (d[key]) d[key] = d[key].filter((row: {id:string}) => row.id === detailId);
            }
            if (d.learningResources) d.learningResources = d.learningResources.filter((row:{category:string}) => row.category === detailId);
        }
        setData(d); }
    const execute: Execute = async (action, body) => { setError(''); setMessage(''); try {
        const r = await fetch(`/api/workspace/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const result = await r.json();
        if (!r.ok)
            throw new Error(result.error?.message ?? '暫時無法完成，請稍後重試。');
        setMessage(result.message);
        if (result.result?.signedOut) {
            router.push('/login');
            router.refresh();
            return;
        }
        if (detailId && (action === 'portfolio-delete' || action === 'unenroll')) {
            router.replace(`/${view}`);
            router.refresh();
            return;
        }
        await reload();
    }
    catch (e) {
        setError(e instanceof Error ? e.message : '操作失敗');
        throw e;
    } };
    const filter = (title: string, kind = '') => (!q || title.toLowerCase().includes(q.toLowerCase())) && (!category || kind === category);
    const search = (categories: string[] = []) => <div className="feature-filters"><label>搜尋<input value={q} onChange={e => setQ(e.target.value)} placeholder="輸入關鍵字"/></label>{categories.length > 0 && <label>分類<select value={category} onChange={e => setCategory(e.target.value)}><option value="">全部分類</option>{[...new Set(categories)].map(c => <option key={c}>{c}</option>)}</select></label>}<button className="subtle-button" onClick={() => { setQ(''); setCategory(''); setFavoritesOnly(false); }}>清除條件</button></div>;
    return <><p className="form-notice">{NOTICE}。請勿填入學校密碼、真實診斷文件或敏感學籍資料。</p><div className="feature-links"><Link href="/courses">公開課程</Link><Link href="/learning">作業學習</Link><Link href="/portfolio">學習歷程</Link><Link href="/leave">請假</Link><Link href="/notifications">通知</Link><Link href="/portal">官方入口</Link><Link href="/sync">本站同步</Link></div>{error && <p role="alert" className="form-error">{error} 請保留輸入，修正後重試。<button type="button" className="subtle-button" onClick={async()=>{try{await reload();setError('');}catch(e){setError(e instanceof Error?e.message:'載入失敗');}}}>重新載入伺服器最新資料</button></p>}{message && <p role="status" className="form-success">{message}</p>}
 {view !== 'admin' && data.resources && <>{search(data.resources.map(r => r.category))}<label className="feature-toggle"><input type="checkbox" checked={favoritesOnly} onChange={e => setFavoritesOnly(e.target.checked)}/>只看我的收藏</label>{view === 'map' && <p className="hint">校區地址附官方來源；下列方塊僅為位置示意，不是導航地圖。</p>}<div className="catalog-grid">{data.resources.filter(r => filter(`${r.title} ${r.description} ${r.campus}`, r.category) && (!favoritesOnly || data.favorites?.includes(r.id))).map(r => <article className="catalog-card" key={r.id}><span className="status-pill">{r.sourceStatus === 'VERIFIED' ? '已核實來源' : r.sourceStatus === 'UNVERIFIED' ? '待核實' : '本站測試資料'} · {r.category}{r.pinned ? ' · 置頂' : ''}</span><h2><Link href={`/${view}/${r.id}`}>{r.title}</Link></h2>{r.address && <p className="map-point">◎ {r.campus} · {r.address}</p>}<details><summary>查看詳情</summary><p className="preserve-lines">{r.description}</p>{r.sourceUrl && <p>來源：<a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{new URL(r.sourceUrl).hostname}（離站）</a></p>}<p>查核日期：{r.verifiedAt ? show(r.verifiedAt) : '尚未核實'}</p></details>{r.url && r.sourceStatus === 'VERIFIED' ? <a className="subtle-button" href={r.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">前往 {new URL(r.url).hostname}（新分頁離站）</a> : r.url ? <p className="hint">連結待核實，暫不啟用。</p> : null}{actor ? <Act execute={execute} action="favorite" body={{ id: r.id, favorite: !data.favorites?.includes(r.id) }}>{data.favorites?.includes(r.id) ? '取消收藏' : '收藏'}</Act> : <Link href="/login">登入後收藏</Link>}</article>)}</div>{!data.resources.some(r => filter(`${r.title} ${r.description} ${r.campus}`, r.category) && (!favoritesOnly || data.favorites?.includes(r.id))) && <Empty>沒有符合條件的資源，請清除篩選。</Empty>}</>}
 {view === 'learning' && data.learningCourses && <>{search()}<p className="hint">課名與授課教師來自公開資料。本站測試授課帳號另行分配，與校方教師身分無關。僅支援文字及 HTTPS 作品網址，不支援檔案上傳。</p>{data.learningCourses.filter(c => filter(c.name)).map(c => <Panel key={c.id} title={c.name}><p><Link href={`/learning/${c.id}`}>課程工作區詳情 →</Link></p><p>{actor?.role==='STUDENT'&&<Act execute={execute} action="unenroll" body={{courseId:c.id}}>移出本站學習清單（歷史紀錄保留）</Act>}</p><p>{c.sourceTeachers}（公開教師資料） · <Link href={`/courses/${c.id}`}>課程詳情</Link></p><p>本站測試教師：{c.teaching.map(t => t.teacher.displayName).join('、') || '尚未指派'}</p><h3>本站課程公告與教材</h3>{data.learningResources?.filter(r=>r.category===c.id).map(r=><article className="feature-item" key={r.id}><strong>{r.kind==='COURSE_MATERIAL'?'教材':'課程公告'} · {r.title} · {r.published?'已發布':'已下架'}</strong><p className="preserve-lines">{r.description}</p>{r.url&&<a href={r.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">開啟 {new URL(r.url).hostname}（離站）</a>}{actor?.role==='TEACHER'&&<details><summary>編輯課程內容</summary><Form key={r.version} execute={execute} action="learning-resource-save" fixed={{id:r.id,version:r.version,courseId:c.id}} fields={learningResourceFields} values={{type:r.kind==='COURSE_MATERIAL'?'MATERIAL':'ANNOUNCEMENT',title:r.title,content:r.description,url:r.url,published:r.published}}/></details>}</article>)}{!data.learningResources?.some(r=>r.category===c.id)&&<p>目前沒有本站公告或教材。正式教材請至官方 iClass 查看。</p>}{actor?.role==='TEACHER'&&<details><summary>新增課程公告／教材</summary><Form execute={execute} action="learning-resource-save" fixed={{courseId:c.id}} fields={learningResourceFields} values={{published:true}} label="新增本站課程內容"/></details>}{actor?.role === 'TEACHER' && <details><summary>建立本站作業</summary><Form execute={execute} action="assignment-create" fixed={{ courseId: c.id }} fields={[text('title', '作業名稱'), long('instructions', '作業說明', 4000), date('dueAt', '截止時間'), number('maxScore', '滿分', 1, 1000), check('allowLate', '允許首次逾期繳交'), check('allowResubmitAfterReview', '允許評閱後重交（截止前）')]} values={{ maxScore: 100, allowLate: true }} label="建立本站作業"/></details>}{!c.assignments.length && <Empty>目前沒有本站作業。管理員可先指派本站測試教師。</Empty>}{c.assignments.map(a => <article className="feature-item" key={a.id}><h3>{a.title}</h3><p>截止 {show(a.dueAt)} · 滿分 {a.maxScore} · {actor?.role === 'STUDENT' ? a.state : `${a.submissions.length} 筆繳交版本`}</p><p className="preserve-lines">{a.instructions}</p><p className="hint">{a.allowLate ? '允許首次逾期繳交' : '不收逾期繳交'}；{a.allowResubmitAfterReview ? '評閱後仍可於截止前重交' : '評閱後不開放重交'}。每次版本獨立保留。</p>{actor?.role === 'STUDENT' && <Form execute={execute} action="submit-assignment" fixed={{ assignmentId: a.id }} fields={[long('text', '作業文字', 4000), { name: 'url', label: '作品 HTTPS 網址（可留空）', type: 'url', max: 2000 }]} requestKey label="繳交本站作業"/>}{actor?.role === 'TEACHER' && <details><summary>修改作業設定</summary><Form key={a.version} execute={execute} action="assignment-edit" fixed={{ id: a.id, version: a.version, courseId: c.id }} fields={[text('title', '作業名稱'), long('instructions', '說明', 4000), date('dueAt', '截止時間'), number('maxScore', '滿分', 1, 1000), check('allowLate', '允許首次逾期繳交'), check('allowResubmitAfterReview', '評閱後可重交')]} values={{ ...a, dueAt: local(a.dueAt) }}/></details>}<details><summary>繳交與歷史版本（{a.submissions.length}）</summary>{a.submissions.map(s => <div className="feature-item" key={s.id}><strong>{s.user.displayName} · 版本 {s.revision}</strong><p>{show(s.submittedAt)}</p><p className="preserve-lines">{s.text}</p>{s.url && <a href={s.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">開啟作品（{new URL(s.url).hostname}，離站）</a>}{s.grade && <p>本站評分 {s.grade.score}／{a.maxScore} · 評語：{s.grade.feedback}</p>}{actor?.role === 'TEACHER' && <Form execute={execute} key={s.grade?.version ?? 0} action="grade-submission" fixed={{ submissionId: s.id, version: s.grade?.version ?? 0 }} fields={[number('score', '本站分數', 0, a.maxScore), long('feedback', '評語', 2000)]} values={{ score: s.grade?.score ?? 0, feedback: s.grade?.feedback ?? '' }} label="儲存本站評閱"/>}</div>)}</details></article>)}</Panel>)}{!data.learningCourses.length && <Empty>尚未加入本站學習課程。可從公開課程詳情加入。</Empty>}</>}
 {view === 'portfolio' && data.entries && <><Panel title="非官方學分進度"><p>獨立本站採認資料：{data.earned}／{data.target} 學分。規劃方案與作業分數不計入；不代表學校畢業審查。</p><Link href="/preferences">調整示範目標</Link><p><a download href="/api/workspace?view=portfolio-export" className="subtle-button">只匯出私人歷程 JSON</a></p></Panel>{!detail&&<Panel title="新增私人歷程"><Form execute={execute} action="portfolio-save" fields={portfolioFields(data)} values={{ date: local(now), courseId: '', state: 'draft', type: '課程成果' }} label="新增歷程"/></Panel>}{search(['課程成果', '證照', '活動', '反思'])}{data.entries.filter(e => filter(`${e.title} ${e.content} ${e.tagsJson}`, e.type)).map(e => <Panel key={e.id} title={e.title}><Link href={`/portfolio/${e.id}`}>查看這筆歷程 →</Link><p>{e.type} · {show(e.date)} · {boolState(e.state)} · 僅本人可見</p><p className="preserve-lines">{e.content}</p><p>標籤：{JSON.parse(e.tagsJson).join('、') || '無'}</p>{e.url && <a href={e.url} target="_blank" rel="noopener noreferrer">作品連結（離站）</a>}<details><summary>編輯歷程</summary><Form key={e.version} execute={execute} action="portfolio-save" fixed={{ id: e.id, version: e.version }} fields={portfolioFields(data)} values={{ ...e, tags: JSON.parse(e.tagsJson).join(','), date: local(e.date), courseId: e.courseId ?? '' }}/></details><Act danger execute={execute} action="portfolio-delete" body={{ id: e.id, version: e.version }}>刪除歷程</Act></Panel>)}{!data.entries.length && <Empty>先記下第一份學習成果。</Empty>}</>}
 {view === 'leave' && data.requests && (
   <div style={{ fontSize: '1.1rem' }}>
     {!detail && (
       <section className="workspace-panel" style={{ padding: '1.5rem' }}>
         <h2 style={{ fontSize: '1.5rem', marginTop: 0, marginBottom: '0.45rem' }}>請假申請表</h2>
         <p style={{ fontSize: '1.08rem', color: '#475569', marginBottom: '1.25rem' }}>
           整合校務系統假別與集會類別：填寫請假時段並建立假單後，系統會自動帶出該時段內受影響的課程供確認送審。
         </p>
         <LeaveApplicationForm execute={execute} />
       </section>
     )}

     {data.requests.map((r) => {
       const cleanType = r.type.replace('（本站測試）', '');
       const meta = parseLeaveMeta(r.proofNote);
       return (
         <section className="workspace-panel" key={r.id} style={{ padding: '1.45rem' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '0.75rem' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
               <h2 style={{ fontSize: '1.45rem', margin: 0 }}>{cleanType}</h2>
               <span style={leaveStateBadge(r.state)}>{r.outcome || boolState(r.state)}</span>
               {meta.badgeText && (
                 <span
                   style={{
                     fontSize: '0.94rem',
                     fontWeight: 700,
                     padding: '0.24rem 0.7rem',
                     borderRadius: '999px',
                     backgroundColor: meta.hasExam ? '#fee2e2' : '#f1f5f9',
                     color: meta.hasExam ? '#991b1b' : '#334155',
                     border: meta.hasExam ? '1px solid #fca5a5' : '1px solid #cbd5e1',
                   }}
                 >
                   {meta.badgeText}
                 </span>
               )}
             </div>
             <Link href={`/leave/${r.id}`} style={{ fontSize: '1.04rem', fontWeight: 600 }}>
               假單詳情頁 →
             </Link>
           </div>

           <div style={{ padding: '0.9rem 1.1rem', borderRadius: '0.6rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '0.95rem' }}>
             <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0f172a' }}>
               請假時段：{show(r.startAt)} ～ {show(r.endAt)}
             </div>
             <p className="preserve-lines" style={{ fontSize: '1.1rem', color: '#334155', margin: '0.45rem 0 0' }}>
               請假事由：{r.reason}
             </p>
             {meta.cleanProof && (
               <p style={{ fontSize: '1.04rem', color: '#475569', margin: '0.4rem 0 0' }}>
                 證明備註：{meta.cleanProof}
               </p>
             )}
           </div>

           {r.state === 'draft' && (
             <div style={{ marginBottom: '0.95rem' }}>
               <LeaveSubmit
                 id={r.id}
                 version={r.version}
                 start={r.startAt}
                 end={r.endAt}
                 isAssembly={meta.periodKind === 'assembly'}
                 assemblyLabel={meta.assemblyType}
                 execute={execute}
                 cancelAction={
                   <Act execute={execute} action="leave-cancel" body={{ id: r.id, version: r.version }}>
                     取消申請
                   </Act>
                 }
               />
               <details style={{ marginTop: '0.95rem' }}>
                 <summary style={{ fontSize: '1.05rem', cursor: 'pointer', color: '#475569', fontWeight: 600 }}>
                   修改假單內容（假別、集會類別、考試狀態或時間）
                 </summary>
                 <div style={{ marginTop: '0.85rem' }}>
                   <LeaveApplicationForm
                     key={r.version}
                     execute={execute}
                     fixed={{ id: r.id, version: r.version, requestKey: r.requestKey }}
                     initialValues={{
                       type: cleanType,
                       startAt: local(r.startAt),
                       endAt: local(r.endAt),
                       reason: r.reason,
                       proofNote: r.proofNote ?? '',
                     }}
                     submitLabel="儲存修改並重新比對"
                   />
                 </div>
               </details>
             </div>
           )}

           {r.state === 'submitted' && (
             <div style={{ marginBottom: '0.95rem' }}>
               <Act execute={execute} action="leave-cancel" body={{ id: r.id, version: r.version }}>
                 撤回請假申請
               </Act>
             </div>
           )}

           {r.state === 'rejected' && (
             <details style={{ marginBottom: '0.95rem' }}>
               <summary style={{ fontSize: '1.05rem', cursor: 'pointer', fontWeight: 600 }}>重新編輯並另提申請</summary>
               <div style={{ marginTop: '0.85rem' }}>
                 <LeaveApplicationForm
                   execute={execute}
                   initialValues={{
                     type: cleanType,
                     startAt: local(r.startAt),
                     endAt: local(r.endAt),
                     reason: r.reason,
                     proofNote: r.proofNote ?? '',
                   }}
                   submitLabel="建立新假單"
                 />
               </div>
             </details>
           )}

           {r.reviews.length > 0 && (
             <div style={{ marginTop: '0.85rem', display: 'grid', gap: '0.5rem' }}>
               <strong style={{ fontSize: '1.08rem', color: '#0f172a' }}>授課教師審核進度：</strong>
               {r.reviews.map((v) => (
                 <div
                   key={v.id}
                   style={{
                     padding: '0.68rem 0.95rem',
                     borderRadius: '0.55rem',
                     backgroundColor: '#f8fafc',
                     border: '1px solid #cbd5e1',
                     fontSize: '1.04rem',
                     display: 'flex',
                     justifyContent: 'space-between',
                     alignItems: 'center',
                     flexWrap: 'wrap',
                     gap: '0.5rem',
                   }}
                 >
                   <span>
                     <strong>{v.course.name}</strong> · 授課教師：{v.teacher.displayName}
                     {v.reason ? `（備註：${v.reason}）` : ''}
                   </span>
                   <span style={leaveStateBadge(v.status)}>
                     {boolState(v.status)} {v.decidedAt ? `· ${show(v.decidedAt)}` : ''}
                   </span>
                 </div>
               ))}
             </div>
           )}

           <details style={{ marginTop: '0.85rem' }}>
             <summary style={{ fontSize: '1rem', color: '#64748b', cursor: 'pointer' }}>查看處理紀錄時間軸</summary>
             <ol style={{ fontSize: '1rem', color: '#475569', marginTop: '0.45rem' }}>
               {r.timeline.map((t) => (
                 <li key={t.id}>
                   {show(t.createdAt)} · {t.actorLabel} · {t.action} {t.note}
                 </li>
               ))}
             </ol>
           </details>
         </section>
       );
     })}

     {!data.requests.length && <Empty>尚無請假申請紀錄，填寫上方表單即可開始。</Empty>}
   </div>
 )}
 {view === 'review-leave' && data.reviews && <>{data.reviews.map(r => <Panel key={r.id} title={r.course.name}><p>{r.request.user.displayName} · {show(r.request.startAt)} 至 {show(r.request.endAt)} · {boolState(r.status)}／假單{boolState(r.request.state)}</p><p>{r.request.reason}</p><p>{r.request.proofNote}</p>{r.status === 'pending' && r.request.state === 'submitted' ? <Form execute={execute} action="leave-review" fixed={{ id: r.id, version: r.version }} fields={[select('decision', '本課程審核結果', [['approved', '通過'], ['rejected', '退回']]), { name: 'reason', label: '審核備註（退回必填至少3字）', type: 'textarea', max: 1000 }]} label="送出此課程的本站審核"/> : <p>{r.reason}</p>}</Panel>)}{!data.reviews.length && <Empty>目前沒有分配給你的審核項目。</Empty>}</>}
 {view === 'reservations' && data.venues && <><AvailabilityForm venues={data.venues}/><Panel title="建立本站測試預約"><p>全部場地為本站測試空間，並非校方可用場地。時段最多8小時，僅能預約未來時間。</p><ul>{data.venues.map(v => <li key={v.id}>{v.name} · 容量{v.capacity}人 · {Math.floor(v.openStartMinute / 60)}:{String(v.openStartMinute % 60).padStart(2, '0')}–{Math.floor(v.openEndMinute / 60)}:{String(v.openEndMinute % 60).padStart(2, '0')} · {v.campus}</li>)}</ul><Form execute={execute} action="reserve" fields={[select('venueId', '測試場地', data.venues.map(v => [v.id, v.name])), text('title', '預約用途'), number('participants', '人數', 1, 500), date('startAt', '開始'), date('endAt', '結束')]} requestKey label="建立本站預約"/></Panel><Panel title="查詢已占用時段"><p>下列有效預約只顯示場地與時間，不公開預約者或用途。其餘開放時段可嘗試預約，送出時會再次檢查。</p>{search()}{data.busy?.filter(b => filter(data.venues?.find(v => v.id === b.venueId)?.name ?? '')).slice(0, 100).map((b, i) => <p key={i}>{data.venues?.find(v => v.id === b.venueId)?.name} · {show(b.startAt)}–{show(b.endAt)}</p>)}{!data.busy?.length && <Empty>目前沒有已占用的未來時段。</Empty>}</Panel><Panel title="我的預約">{data.reservations?.map(r => <article key={r.id} className="feature-item"><h3>{r.venue.name} · {r.title}</h3><p>{show(r.startAt)}–{show(r.endAt)} · {boolState(r.state)}</p>{r.state === 'active' && <Act execute={execute} action="reservation-cancel" body={{ id: r.id, version: r.version }}>取消此本站預約</Act>}</article>)}{!data.reservations?.length && <Empty />}</Panel></>}
 {view === 'feedback' && data.feedbacks && <><Panel title="新增本站回饋"><p>只有本站管理員可見，不會寄信或送交校方。</p><Form execute={execute} action="feedback-create" fields={[select('category', '分類', [['功能建議', '功能建議'], ['問題回報', '問題回報'], ['其他', '其他']]), text('title', '標題'), long('content', '內容')]} requestKey label="儲存本站回饋"/></Panel><Panel title="我的回饋歷史">{data.feedbacks.map(f => <article key={f.id} className="feature-item"><h3>{f.title} · {boolState(f.state)}</h3><p>{f.content}</p>{f.replies.map(r => <p key={r.id}>本站管理員 {r.authorLabel}：{r.content} · {show(r.createdAt)}</p>)}</article>)}{!data.feedbacks.length && <Empty />}</Panel></>}
 {view==='notifications'&&data.notifications&&<RecordList kind="notifications" initial={data.notifications} total={data.notificationTotal??0}/>}
 {view === 'calendar' && data.events && <><Panel title="新增個人事件"><Form execute={execute} action="event-save" fields={eventFields} values={{ category: '個人' }} label="新增個人事件"/></Panel><div className="feature-filters"><label>月份<input type="month" value={month} onChange={e => setMonth(e.target.value)}/></label><div><label htmlFor="calendar-view">檢視</label><select id="calendar-view" value={calendarView} onChange={e => setCalendarView(e.target.value)}><option value="list">清單</option><option value="month">月份</option></select></div></div>{search(['個人', '學習', '活動', '作業期限', '場地預約'])}{calendarView === 'month' ? <CalendarMonth rows={calendarRows(data).filter(e => filter(e.title, e.category))} month={month}/> : <div>{calendarRows(data).filter(e => calendarInMonth(e.startAt,e.endAt,month) && filter(e.title, e.category)).map(e => <article className={`workspace-panel calendar-${e.category === '作業期限' ? 'assignment' : e.category === '場地預約' ? 'reservation' : 'personal'}`} key={e.id}><span className="status-pill">{e.category}</span><h3>{e.title}</h3><p>{show(e.startAt)}{e.endAt ? `–${show(e.endAt)}` : ''}</p><p>{e.description}</p>{e.editable && <><details><summary>編輯個人事件</summary><Form execute={execute} key={e.version} action="event-save" fields={eventFields} fixed={{ id: e.id, version: e.version }} values={{ ...e, startAt: local(e.startAt), endAt: local(e.endAt) }}/></details><Act execute={execute} action="event-delete" body={{ id: e.id, version: e.version }} danger>刪除事件</Act></>}</article>)}</div>}{!calendarRows(data).some(e => calendarInMonth(e.startAt,e.endAt,month) && filter(e.title, e.category)) && <Empty>本月沒有符合條件的事件。</Empty>}</>}
 {view === 'preferences' && data.preference && <><Panel title="本站偏好"><Form key={data.preference.version} execute={execute} action="preferences-save" fixed={{ version: data.preference.version }} fields={[select('avatarColor', '頭像色', [['green', '綠色'], ['blue', '藍色'], ['purple', '紫色'], ['orange', '橘色']]), { name: 'departmentName', label: '系所備註（僅本站）', max: 100 }, number('grade', '年級', 1, 7), number('graduationTarget', '非官方學分目標', 1, 300), select('preferredPlanId', '偏好課表', [['', '不指定'], ...(data.plans ?? []).map(p => [p.id, p.name] as [
                string,
                string
            ])]), check('notifyAssignments', '接收本站作業通知'), check('notifyReviews', '接收本站審核通知')]} values={data.preference}/></Panel><Panel title="更新本站密碼"><p>僅供獨立本站帳號，示範帳號不使用密碼。更新後需重新登入。請勿輸入學校密碼。</p><Form execute={execute} action="password-change" fields={[{ name: 'currentPassword', label: '目前本站密碼', type: 'password', required: true, max: 72 }, { name: 'newPassword', label: '新本站密碼（至少12字）', type: 'password', required: true, max: 72 }]} label="更新並登出"/></Panel><Panel title="個人資料處理"><a download className="button" href="/api/workspace?view=export">匯出本站個人 JSON</a><details><summary>刪除自己的獨立本站帳號</summary><p>此動作不可復原。私人歷程與方案會刪除；作業、假單與回饋內容會清除，保留去識別的審核與稽核關係。既有備份依保留政策清除，詳見隱私說明。共用示範帳號不可刪除。</p><Form execute={execute} action="account-delete" fields={[text('confirmation', '請輸入：刪除我的本站資料'), { name: 'password', label: '目前本站密碼', type: 'password', required: true, max: 72 }]} label="刪除我的本站帳號"/></details></Panel></>}
 {view === 'sync' && data.jobs && <><Panel title="同步本站待辦通知"><p>由本站伺服器讀取你的作業期限並建立去重通知。只處理本站資料，不向學校私人系統發出請求。</p><Act execute={execute} action="sync" body={{ requestKey: crypto.randomUUID() }}>執行本站同步</Act><button className="subtle-button" onClick={()=>{void reload().catch(()=>setError("載入工作狀態失敗，請重試。"));}}>重新載入工作狀態</button><p className="hint">處理中的工作不會重複執行；超過5分鐘仍未完成，可重新載入後重試。</p></Panel>{data.jobs.map(j => <Panel key={j.id} title={`本站工作 · ${boolState(j.status)}`}><p>{show(j.createdAt)} · 第{j.attempt}次 · 本站作業期限與通知</p><p>{j.summary}</p>{(j.status === 'failed'||(j.status==='running'&&Date.parse(j.updatedAt)+300000<=Date.parse(now))) && <Act execute={execute} action="sync" body={{ requestKey: crypto.randomUUID(), retryId: j.id }}>重試此本站工作</Act>}</Panel>)}</>}
 {view === 'admin' && data.users && <AdminUI data={data} execute={execute} q={q} search={search}/>}</>;
}
function portfolioFields(data: FeatureData): Field[] { return [select('type', '類型', [['課程成果', '課程成果'], ['證照', '證照'], ['活動', '活動'], ['反思', '反思']]), text('title', '標題'), date('date', '成果日期'), long('content', '說明'), { name: 'tags', label: '標籤（以逗號分隔）', max: 200 }, { name: 'url', label: 'HTTPS 作品網址（可留空）', type: 'url', max: 2000 }, select('courseId', '關聯課程', [['', '不關聯'], ...(data.portfolioCourses ?? []).map(c => [c.id, c.name] as [
            string,
            string
        ])]), select('state', '狀態（僅本人可見）', [['draft', '草稿'], ['published', '私人發布']])]; }
const eventFields: Field[] = [text('title', '事件名稱'), select('category', '分類', [['個人', '個人'], ['學習', '學習'], ['活動', '活動']]), { name: 'description', label: '說明', type: 'textarea', max: 2000 }, date('startAt', '開始'), date('endAt', '結束')];

function LeaveSubmit({
    id,
    version,
    start,
    end,
    isAssembly,
    assemblyLabel,
    execute,
    cancelAction,
}: {
    id: string;
    version: number;
    start: string;
    end: string;
    isAssembly?: boolean;
    assemblyLabel?: string;
    execute: Execute;
    cancelAction?: ReactNode;
}) {
    const [courses, setCourses] = useState<{ id: string; name: string }[]>([]);
    const [selected, setSelected] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    async function checkAffectedCourses() {
        setLoading(true);
        setError('');
        try {
            const p = new URLSearchParams({ view: 'affected', start, end });
            const r = await fetch(`/api/workspace?${p}`);
            const data = await r.json();
            if (!r.ok) throw new Error(data.error?.message);
            setCourses(data.courses);
            setSelected(data.courses.map((c: { id: string }) => c.id));
        } catch (e) {
            setError(e instanceof Error ? e.message : '比對受影響課程失敗');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void checkAffectedCourses();
    }, [start, end]);

    return (
        <div
            style={{
                padding: '1rem 1.2rem',
                borderRadius: '0.65rem',
                backgroundColor: isAssembly ? '#eff6ff' : '#f0fdf4',
                border: isAssembly ? '1.5px solid #93c5fd' : '1.5px solid #86efac',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                <strong style={{ fontSize: '1.1rem', color: isAssembly ? '#1e3a8a' : '#064e3b' }}>
                    {isAssembly ? `活動（集會：${assemblyLabel}）與同步時段課程比對：` : '受影響課程自動比對結果：'}
                </strong>
                <button
                    type="button"
                    className="subtle-button"
                    disabled={loading}
                    onClick={() => void checkAffectedCourses()}
                    style={{ fontSize: '0.98rem', padding: '0.35rem 0.75rem' }}
                >
                    {loading ? '比對中…' : '重新比對課表'}
                </button>
            </div>

            {error && (
                <p role="alert" className="form-error" style={{ marginBottom: '0.5rem' }}>
                    {error}
                </p>
            )}

            {loading ? (
                <p style={{ fontSize: '1.04rem', color: '#475569', margin: 0 }}>正在比對請假時段內的學習課程…</p>
            ) : courses.length > 0 ? (
                <>
                    <p style={{ fontSize: '1.02rem', color: '#334155', margin: '0 0 0.6rem' }}>
                        已自動勾選此時段內有指派授課教師的課程（可依需求取消勾選）：
                    </p>
                    <div style={{ display: 'grid', gap: '0.45rem', marginBottom: '0.95rem' }}>
                        {courses.map((c) => (
                            <label
                                key={c.id}
                                style={{
                                    display: 'inline-flex',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: '0.6rem',
                                    padding: '0.58rem 0.85rem',
                                    borderRadius: '0.5rem',
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '1.08rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    width: '100%',
                                    boxSizing: 'border-box',
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(c.id)}
                                    onChange={(e) =>
                                        setSelected(e.target.checked ? [...selected, c.id] : selected.filter((v) => v !== c.id))
                                    }
                                    style={{ width: '1.18rem', height: '1.18rem', margin: 0, flexShrink: 0 }}
                                />
                                <span>{c.name}</span>
                            </label>
                        ))}
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <Act execute={execute} action="leave-submit" body={{ id, version, courseIds: selected }}>
                            <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>送出請假申請（{selected.length} 門課程）</span>
                        </Act>
                        {cancelAction}
                    </div>
                </>
            ) : (
                <div>
                    <p style={{ fontSize: '1.04rem', color: '#475569', margin: '0 0 0.7rem' }}>
                        {isAssembly
                            ? `此「${assemblyLabel}」時段內未與一般修課衝堂（目前僅需有指派教師的課程可送線上審核，若需請集會假可將該時段班會／導師課程加入學習清單）。`
                            : '此請假時段內沒有與你「學習課程清單」中有指派教師的課程重疊。請確認請假日期時間，或先至'}
                        {!isAssembly && <Link href="/courses" style={{ fontWeight: 600 }}>公開課程</Link>}
                        {!isAssembly && '加入學習課程。'}
                    </p>
                    {cancelAction}
                </div>
            )}
        </div>
    );
}

function calendarRows(data: FeatureData) { return [...(data.events ?? []).map(e => ({ ...e, editable: !!e.userId })), ...(data.assignments ?? []).map(a => ({ id: `assignment-${a.id}`, title: `${a.course.name}：${a.title}`, category: '作業期限', description: '本站作業截止時間', startAt: a.dueAt, endAt: '', version: 0, editable: false })), ...(data.reservations ?? []).map(r => ({ id: `reservation-${r.id}`, title: r.venue.name, category: '場地預約', description: '本站測試預約', startAt: r.startAt, endAt: r.endAt, version: 0, editable: false }))].sort((a, b) => a.startAt.localeCompare(b.startAt)); }
const resourceFields: Field[] = [select('kind', '服務類別', [['ANNOUNCEMENT', '校園公告'], ['PORTAL', '官方入口'], ['MAP', '地圖點位'], ['LIBRARY', '圖書資源'], ['LIFE', '生活服務']]), text('title', '標題'), text('category', '分類', 80), long('description', '說明'), { name: 'url', label: '目的 HTTPS 網址', type: 'url', max: 2000 }, { name: 'sourceUrl', label: '來源 HTTPS 網址', type: 'url', max: 2000 }, select('sourceStatus', '來源狀態', [['TEST', '本站測試內容'], ['UNVERIFIED', '待核實（連結不啟用）'], ['VERIFIED', '已人工核實（須填來源與日期）']]), { name: 'verifiedAt', label: '查核時間（台北時間）', type: 'datetime-local' }, { name: 'campus', label: '校區', max: 100 }, { name: 'address', label: '地址（未核實請勿作導航）', max: 200 }, check('pinned', '置頂'), check('published', '公開於本站')];
const venueFields: Field[] = [text('name', '測試場地名稱', 100), long('description', '說明', 2000), number('capacity', '容量', 1, 500), text('campus', '校區分類', 100), number('openStartMinute', '開放起點（午夜起算分鐘，例如480=08:00）', 0, 1439), number('openEndMinute', '開放終點（例如1260=21:00）', 1, 1440), check('active', '開放本站預約')];
function AdminUI({ data, execute, q, search }: {
    data: FeatureData;
    execute: Execute;
    q: string;
    search: (categories?: string[]) => ReactNode;
}) {
    const [tab, setTab] = useState('resources');
    const matched = (s: string) => s.toLowerCase().includes(q.toLowerCase());
    return <><Panel title="管理概覽"><p>帳號{data.users?.length} · 公開課程{data.adminCourses?.length} · 服務資源{data.resources?.length} · 場地{data.venues?.length} · 回饋{data.feedbacks?.length}</p><Link href="/admin/planner-rules">調整本站選課規則</Link><p className="hint">課程來源欄位由公開快照維護，不提供編造校方課程的功能。可調整本站顯示、備註與測試教師分配。稽核與同步紀錄可搜尋全部紀錄並分頁。</p><label>管理項目<select value={tab} onChange={e => setTab(e.target.value)}>{[['resources', '公告與資源'], ['users', '使用者與角色'], ['courses', '公開課程與測試教師'], ['completed', '獨立本站採認資料'],['reviewers','待審教師調整'], ['venues', '測試場地'], ['feedback', '回饋處理'], ['jobs', '同步紀錄'], ['audit', '稽核紀錄']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label></Panel>{!["jobs","audit"].includes(tab)&&search()}
 {tab === 'resources' && <><Panel title="新增公告／資源"><Form execute={execute} action="resource-save" fields={resourceFields} values={{ published: true, sourceStatus: 'TEST' }} label="新增本站資源"/></Panel>{data.resources?.filter(r => matched(`${r.title} ${r.kind}`)).map(r => <Panel key={r.id} title={`${r.title} · ${r.published ? '已發布' : '已下架'}`}><details><summary>修改、置頂或下架</summary><Form key={r.version} execute={execute} action="resource-save" fixed={{ id: r.id, version: r.version }} fields={resourceFields} values={{ ...r, verifiedAt: r.verifiedAt ? local(r.verifiedAt) : '' }}/></details></Panel>)}</>}
 {tab === 'users' && <><Panel title="建立獨立本站帳號"><p>請自行把本站帳號交給朋友；不寄送郵件，不使用學校密碼。</p><Form execute={execute} action="account-create" fields={[text('username', '帳號（3–40字，小寫英文、數字、連字號）', 40), text('displayName', '顯示名稱', 60), select('role', '本站角色', [['STUDENT', '學生'], ['TEACHER', '教師'], ['ADMIN', '管理員']]), { name: 'password', label: '本站初始密碼（至少12字）', type: 'password', required: true, max: 72 }]} label="建立本站帳號"/></Panel>{data.users?.filter(u => matched(`${u.username} ${u.displayName}`)).map(u => <Panel key={u.id} title={u.displayName}><p>{u.username}{u.isDemo?" · 示範身分（正式環境不可登入）":" · 獨立本站帳號"}</p><Form key={u.version} execute={execute} action="user-save" fixed={{ id: u.id, version: u.version }} fields={[select('role', '本站角色', [['STUDENT', '學生'], ['TEACHER', '教師'], ['ADMIN', '管理員']]), check('active', '啟用帳號')]} values={u} label="儲存角色與啟停"/></Panel>)}</>}
 {tab === 'courses' && <><Panel title="指派本站測試教師"><p>只影響本站作業與審核權限，不改動公開課程的授課教師姓名。課程識別碼可從下列搜尋結果複製。</p><Form execute={execute} action="teacher-assign" fields={[select('teacherId', '本站教師', (data.users ?? []).filter(u => u.role === 'TEACHER' && u.active).map(u => [u.id, u.displayName])), text('courseId', '公開課程識別碼', 80), check('assigned', '指派（取消勾選則移除）')]} values={{ assigned: true }} label="儲存本站授課分配"/></Panel>{data.adminCourses?.filter(c => matched(`${c.code} ${c.name}`)).slice(0, 30).map(c => <Panel key={c.id} title={c.name}><p>識別碼：<code>{c.id}</code></p><Form execute={execute} key={c.version} action="course-admin" fixed={{ id: c.id, version: c.version }} fields={[check('active', '於本站顯示'), { name: 'adminNote', label: '本站管理備註（非校方資料）', type: 'textarea', max: 1000 }]} values={c}/></Panel>)}</>}
 {tab === 'completed' && <Panel title="獨立本站採認資料"><p>手動輸入的本站測試修課紀錄，不是官方成績。僅同時勾選通過及採認才計入進度；相同採認鍵取最高學分一次。作業分數與規劃方案不計入。</p><Form execute={execute} action="completed-save" fields={[select('userId', '本站學生', (data.users ?? []).filter(u => u.role === 'STUDENT' && u.active).map(u => [u.id, u.displayName])), text('courseId', '公開課程識別碼', 80), number('score', '本站修課分數', 0, 100), check('passed', '本站測試通過'), check('recognized', '計入本站測試進度'), { name: 'recognitionKey', label: '採認鍵（留空使用科目代號）', max: 80 }]} label="儲存獨立本站修課紀錄"/></Panel>}
 {tab==='reviewers'&&<Panel title="重新分配待審教師"><p>先在課程管理將新教師指派至課程，再調整下列待審項目。每筆調整保留時間軸並通知學生。</p>{data.pendingReviews?.map(r=><article className="feature-item" key={r.id}><h3>{r.course.name}</h3><p>目前本站教師：{r.teacher.displayName} · 假單編號 {r.requestId}</p><Form key={r.version} execute={execute} action="review-reassign" fixed={{id:r.id,version:r.version}} fields={[select('teacherId','新的本站審核教師',(data.users??[]).filter(u=>u.role==='TEACHER'&&u.active&&r.course.teaching.some(t=>t.teacherId===u.id)).map(u=>[u.id,u.displayName]))]} values={{teacherId:r.teacherId}} label="重新分配此待審項目"/></article>)}{!data.pendingReviews?.length&&<Empty>目前沒有待審項目。</Empty>}</Panel>}
 {tab === 'venues' && <><Panel title="新增本站測試場地"><Form execute={execute} action="venue-save" fields={venueFields} values={{ capacity: 10, openStartMinute: 480, openEndMinute: 1260, active: true }}/></Panel>{data.venues?.filter(v => matched(v.name)).map(v => <Panel key={v.id} title={v.name}><details><summary>編輯或停止新預約</summary><Form key={v.version} execute={execute} action="venue-save" fields={venueFields} fixed={{ id: v.id, version: v.version }} values={v}/></details></Panel>)}</>}
 {tab === 'feedback' && data.feedbacks?.filter(f => matched(`${f.title} ${f.content}`)).map(f => <Panel key={f.id} title={f.title}><p>{f.content} · {boolState(f.state)}</p>{f.replies.map(r => <p key={r.id}>{r.authorLabel}：{r.content}</p>)}<Form key={f.version} execute={execute} action="feedback-reply" fixed={{ id: f.id, version: f.version }} fields={[select('state', '處理狀態', [['open', '待處理'], ['processing', '處理中'], ['closed', '結案']]), long('content', '本站回覆（不寄信）', 2000)]} values={{ state: f.state }} label="儲存本站回覆"/></Panel>)}
 {tab==='jobs'&&<RecordList kind="jobs" initial={data.jobs??[]} total={data.jobTotal??0}/>}
 {tab==='audit'&&<RecordList kind="audit" initial={data.audits??[]} total={data.auditTotal??0}/>}
</>;
}
function CalendarMonth({ rows, month }: {
    rows: ReturnType<typeof calendarRows>;
    month: string;
}) { const days = new Date(`${month}-01T00:00:00+08:00`); const offset = new Date(days.getTime() + 28800000).getUTCDay(); const [year, m] = month.split('-').map(Number); const count = new Date(Date.UTC(year, m, 0)).getUTCDate(); return <div className="month-scroll" role="region" aria-label="可水平捲動的月份日曆" tabIndex={0}><div className="month-grid">{['日', '一', '二', '三', '四', '五', '六'].map(d => <strong className="month-heading" key={d}>星期{d}</strong>)}{Array.from({ length: offset }, (_, i) => <div key={`blank-${i}`} aria-hidden="true"/>)}{Array.from({ length: count }, (_, i) => { const day = `${month}-${String(i + 1).padStart(2, '0')}`; const events = rows.filter(r => calendarOnDay(r.startAt,r.endAt,day)); return <section className="month-cell" key={day}><h3>{i + 1}日</h3>{events.map(e => <details key={e.id}><summary>{e.category} · {e.title}</summary><p>{show(e.startAt)}</p><p>{e.description}</p><p>編輯個人事件請切換清單。</p></details>)}</section>; })}</div></div>; }

const learningResourceFields:Field[]=[select('type','內容類型',[['ANNOUNCEMENT','本站課程公告'],['MATERIAL','本站教材連結']]),text('title','內容標題'),long('content','內容說明'),{name:'url',label:'HTTPS教材或作品網址（可留空）',type:'url',max:2000},check('published','發布至本站修課學生')];