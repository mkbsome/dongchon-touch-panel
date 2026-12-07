"use client";

// 중앙 PC 연결 설정과 상태. 주소를 바꾸면 패널 백엔드가 panel_settings.json 에 남긴다.
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home, RefreshCw, Save, Server } from 'lucide-react';
import { clsx } from 'clsx';
import { PanelStatus } from '@/app/lib/panel';

function fmt(iso: string | null | undefined) {
    return iso ? iso.slice(0, 19).replace('T', ' ') : '-';
}

export default function SettingsPage() {
    const router = useRouter();
    const [status, setStatus] = useState<PanelStatus | null>(null);
    const [url, setUrl] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const load = async (fillUrl = false) => {
        try {
            const res = await fetch('/api/panel/status', { cache: 'no-store' });
            if (!res.ok) return;
            const data: PanelStatus = await res.json();
            setStatus(data);
            if (fillUrl) setUrl(data.ccs_url);
        } catch {
            setMessage('패널 백엔드에 연결하지 못했습니다');
        }
    };

    useEffect(() => {
        const first = setTimeout(() => load(true), 0);
        const t = setInterval(() => load(false), 5000);
        return () => { clearTimeout(first); clearInterval(t); };
    }, []);

    const save = async () => {
        setBusy(true);
        try {
            const res = await fetch('/api/panel/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ccs_url: url }),
            });
            const data = await res.json();
            setMessage(res.ok ? `저장함: ${data.ccs_url}` : (data.detail || '저장 실패'));
            await load(false);
        } finally {
            setBusy(false);
        }
    };

    const syncNow = async () => {
        setBusy(true);
        try {
            const res = await fetch('/api/panel/sync', { method: 'POST' });
            const data = await res.json();
            setMessage(data.error ? `보내지 못함: ${data.error}` : `보냄 ${data.sent}건 · 거부 ${data.rejected}건`);
            await load(false);
        } finally {
            setBusy(false);
        }
    };

    const row = (label: string, value: ReactNode, warn = false) => (
        <div className="flex justify-between items-center py-3 border-b border-slate-100 text-lg">
            <span className="text-slate-500">{label}</span>
            <span className={clsx('font-bold', warn ? 'text-red-600' : 'text-slate-800')}>{value}</span>
        </div>
    );

    return (
        <div className="h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col overflow-hidden">
            <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200/50 px-6 py-4 flex justify-between items-center flex-shrink-0">
                <button onClick={() => router.back()} className="w-14 h-14 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-2xl">
                    <ArrowLeft className="w-8 h-8" />
                </button>
                <h1 className="text-2xl font-bold text-slate-800">중앙 PC 연결</h1>
                <button onClick={() => router.push('/')} className="w-14 h-14 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-2xl">
                    <Home className="w-7 h-7" />
                </button>
            </header>

            <main className="flex-1 p-5 overflow-y-auto grid grid-cols-2 gap-5 content-start">
                <section className="bg-white rounded-3xl shadow-lg p-6">
                    <h2 className="text-xl font-bold text-slate-700 mb-4 flex items-center gap-3">
                        <Server className="w-6 h-6 text-slate-500" /> 중앙 PC 주소
                    </h2>
                    <input
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="http://192.168.0.10:8600"
                        className="w-full h-16 px-4 text-2xl font-bold border-2 border-slate-200 rounded-2xl"
                    />
                    <div className="grid grid-cols-2 gap-3 mt-4">
                        <button onClick={save} disabled={busy}
                            className="py-4 rounded-2xl bg-blue-500 text-white text-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                            <Save className="w-6 h-6" /> 주소 저장
                        </button>
                        <button onClick={syncNow} disabled={busy}
                            className="py-4 rounded-2xl bg-emerald-500 text-white text-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                            <RefreshCw className="w-6 h-6" /> 지금 보내기
                        </button>
                    </div>
                    {message && <div className="mt-4 text-lg text-slate-600">{message}</div>}
                </section>

                <section className="bg-white rounded-3xl shadow-lg p-6">
                    <h2 className="text-xl font-bold text-slate-700 mb-2">상태</h2>
                    {status ? (
                        <>
                            {row('연결', status.online ? '연결됨' : '끊김', !status.online)}
                            {row('마지막 연결', fmt(status.last_ok_at))}
                            {row('시계 차이 (중앙 PC - 패널)', `${status.clock_offset_sec.toFixed(1)}초`, status.clock_warn)}
                            {row('시계 잰 때', fmt(status.clock_measured_at))}
                            {row('보낼 기록', `${status.events.pending}건`, status.events.pending > 0)}
                            {row('보낸 기록', `${status.events.sent}건`)}
                            {row('거부된 기록', `${status.events.rejected}건`, status.events.rejected > 0)}
                            {status.last_error && row('마지막 오류', <span className="text-sm">{status.last_error.slice(0, 80)}</span>, true)}
                            {status.rejected_recent.map(r => (
                                <div key={r.event_id} className="text-sm text-red-600 mt-1">{r.event_id}: {r.reason}</div>
                            ))}
                        </>
                    ) : <div className="text-lg text-slate-400">불러오는 중</div>}
                </section>
            </main>
        </div>
    );
}
