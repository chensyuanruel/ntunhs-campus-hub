'use client';
import { useState } from 'react';
import Link from 'next/link';
export function EnrollButton({ courseId }: {
    courseId: string;
}) { const [message, setMessage] = useState(''), [busy, setBusy] = useState(false); return <div className="feature-item"><p>加入本站學習清單後可使用測試作業與請假。這不會變更你的校方選課。</p><button className="subtle-button" disabled={busy} onClick={async () => { setBusy(true); try {
    const r = await fetch('/api/workspace/enroll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId }) });
    const d = await r.json();
    setMessage(r.ok ? d.message : d.error?.message);
}
catch {
    setMessage('連線失敗，請重試。');
}
finally {
    setBusy(false);
} }}>加入本站學習清單</button> <Link href="/learning">前往學習工作區</Link>{message && <p role="status">{message}</p>}</div>; }
