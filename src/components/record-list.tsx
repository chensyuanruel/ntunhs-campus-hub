'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';

type Row = {
  id: string;
  createdAt: string;
  title?: string;
  message?: string;
  href?: string;
  readAt?: string | null;
  type?: string;
  action?: string;
  actorId?: string | null;
  targetId?: string | null;
  userId?: string;
  status?: string;
  summary?: string;
};

const labels: Record<string, string> = {
  ASSIGNMENT: '作業',
  REVIEW: '審核',
  RESERVATION: '預約',
  FEEDBACK: '回饋',
};

const show = (d: string) =>
  new Date(Date.parse(d) + 28800000).toISOString().slice(0, 19).replace('T', ' ');

export function RecordList({
  kind,
  initial,
  total: initialTotal,
}: {
  kind: 'notifications' | 'audit' | 'jobs';
  initial: Row[];
  total: number;
}) {
  const [rows, setRows] = useState(initial);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [unread, setUnread] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pages = Math.max(1, Math.ceil(total / 50));

  async function load(next = 1) {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({
        view: 'records',
        kind,
        q,
        page: String(next),
        type,
        unread: unread ? '1' : '',
      });
      const response = await fetch(`/api/workspace?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? '查詢失敗');
      setRows(data.rows);
      setPage(data.page);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : '查詢失敗');
    } finally {
      setBusy(false);
    }
  }

  async function read(id?: string) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/workspace/notification-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? '更新失敗');
      setMessage('已更新本站通知。');
      await load(page);
    } catch (e) {
      setError(e instanceof Error ? e.message : '更新失敗');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="workspace-panel">
      <h2>
        {kind === 'notifications'
          ? '所有本站通知'
          : kind === 'audit'
          ? '完整稽核紀錄'
          : '完整同步紀錄'}
      </h2>
      <form
        className="feature-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void load();
        }}
      >
        <fieldset disabled={busy} style={{ rowGap: '0.75rem' }}>
          <div className="feature-field" style={{ display: 'grid', gap: '0.2rem', margin: 0 }}>
            <label htmlFor={`records-${kind}`} style={{ fontWeight: 700, margin: 0 }}>
              搜尋全部紀錄
            </label>
            <input
              id={`records-${kind}`}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={100}
              placeholder="輸入關鍵字"
            />
          </div>

          {kind === 'notifications' && (
            <div className="feature-field" style={{ display: 'grid', gap: '0.2rem', margin: 0 }}>
              <label htmlFor="notice-type" style={{ fontWeight: 700, margin: 0 }}>
                通知類型
              </label>
              <select
                id="notice-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="">全部</option>
                {Object.entries(labels).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            style={{
              gridColumn: '1 / -1',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: '1rem',
              paddingTop: '0.15rem',
            }}
          >
            {kind === 'notifications' && (
              <label
                style={{
                  display: 'inline-flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  margin: 0,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                <input
                  type="checkbox"
                  checked={unread}
                  onChange={(e) => setUnread(e.target.checked)}
                  style={{ width: '1.15rem', height: '1.15rem', margin: 0, flexShrink: 0 }}
                />
                <span>只看未讀</span>
              </label>
            )}

            <button className="button" style={{ margin: 0 }}>
              {busy ? '查詢中…' : '查詢全部紀錄'}
            </button>

            {kind === 'notifications' && (
              <button
                type="button"
                className="subtle-button"
                disabled={busy}
                onClick={() => void read()}
                style={{ margin: 0 }}
              >
                全部標為已讀
              </button>
            )}
          </div>
        </fieldset>
      </form>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-success">
          {message}
        </p>
      )}

      <p>
        共 {total} 筆 · 第 {page}／{pages} 頁
      </p>

      {rows.map((row) => (
        <article className="feature-item" key={row.id}>
          {kind === 'notifications' ? (
            <>
              <h3>
                {row.readAt ? '已讀' : '未讀'} · {row.title}
              </h3>
              <p>
                {labels[row.type ?? ''] ?? row.type} · {show(row.createdAt)}
              </p>
              <p>{row.message}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                {row.href && <Link href={row.href}>查看相關內容 →</Link>}
                {!row.readAt && (
                  <button
                    className="subtle-button"
                    disabled={busy}
                    onClick={() => void read(row.id)}
                  >
                    標為已讀
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>
              {show(row.createdAt)} · {row.action ?? row.status} · {row.actorId ?? row.userId} ·{' '}
              {row.targetId ?? row.summary}
            </p>
          )}
        </article>
      ))}

      {!rows.length && <p className="empty-note">沒有符合條件的紀錄。</p>}

      <nav className="pagination" aria-label="紀錄分頁">
        <button
          className="subtle-button"
          disabled={busy || page <= 1}
          onClick={() => void load(page - 1)}
        >
          上一頁
        </button>
        <button
          className="subtle-button"
          disabled={busy || page >= pages}
          onClick={() => void load(page + 1)}
        >
          下一頁
        </button>
      </nav>
    </section>
  );
}