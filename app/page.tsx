"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { History, CheckCircle, AlertTriangle } from 'lucide-react';
import TankCard, { TankStatus } from '@/app/components/TankCard';
import { useCorrectedNow, useTankLots } from '@/app/lib/panel';

interface Toast {
    text: string;
    sub: string;
    tone: 'ok' | 'error';
}

export default function Home() {
    const router = useRouter();
    const now = useCorrectedNow(60000);
    const lots = useTankLots(30000);
    const [tankStatuses, setTankStatuses] = useState<Record<number, TankStatus>>({});
    const [busyTank, setBusyTank] = useState<number | null>(null);
    const [toast, setToast] = useState<Toast | null>(null);

    const fetchStatus = useCallback(async () => {
        try {
            const res = await fetch('/api/batches');
            if (res.ok) {
                const data = await res.json();
                setTankStatuses(data);
            }
        } catch (error) {
            console.error('Failed to fetch tank status:', error);
        }
    }, []);

    useEffect(() => {
        const first = setTimeout(fetchStatus, 0);
        const interval = setInterval(fetchStatus, 30000);
        return () => { clearTimeout(first); clearInterval(interval); };
    }, [fetchStatus]);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 2500);
        return () => clearTimeout(t);
    }, [toast]);

    // 배출 시작: 한 번 누르면 시각만 찍는다. 결과는 나중에 「결과 입력」에서 (4-2 A)
    const handleDischarge = async (tankId: number) => {
        setBusyTank(tankId);
        try {
            const res = await fetch('/api/batches/discharge', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tankId }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || '배출 시작 기록 실패');
            const at = new Date(data.endTime).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
            setToast({ text: `절임조 ${tankId} 배출 시작 ${at}`, sub: data.batchCode, tone: 'ok' });
            await fetchStatus();
        } catch (error) {
            console.error('Error discharging batch:', error);
            setToast({ text: `절임조 ${tankId} 배출 시작을 기록하지 못했습니다`, sub: String((error as Error).message), tone: 'error' });
        } finally {
            setBusyTank(null);
        }
    };

    const TOP_TANKS = [1, 2, 3];
    const BOTTOM_TANKS = [4, 5, 6, 7];

    const renderPicklingTank = (tankId: number) => (
        <TankCard
            key={tankId}
            tankId={tankId}
            status={tankStatuses[tankId] || { active: false }}
            lots={lots[String(tankId)] ?? []}
            now={now}
            busy={busyTank === tankId}
            onStart={() => router.push(`/new-batch?tankId=${tankId}`)}
            onRecord={() => router.push(`/record?tankId=${tankId}`)}
            onDischarge={() => handleDischarge(tankId)}
            onResult={(batchId) => router.push(`/finish?tankId=${tankId}&batchId=${batchId}`)}
        />
    );

    return (
        <div className="h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200/50 px-8 py-4 flex-shrink-0">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-black text-slate-800 tracking-tight">
                            절임 공정 관리
                        </h1>
                        <p className="text-slate-500 text-base font-medium mt-0.5">
                            동촌에프에스 품질 관리 시스템
                        </p>
                    </div>
                    <div className="flex items-center gap-5">
                        <button
                            onClick={() => router.push('/history')}
                            className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-6 py-3 rounded-2xl font-bold text-lg shadow-lg shadow-indigo-500/30 transition-all active:scale-[0.98]"
                        >
                            <History className="w-6 h-6" />
                            기록 조회
                        </button>
                        <div className="bg-white rounded-2xl px-6 py-3 shadow-lg border border-slate-100">
                            <div className="text-3xl font-black text-slate-800">
                                {now ? now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                            </div>
                            <div className="text-sm text-slate-500 text-center">
                                {now ? now.toLocaleDateString('ko-KR', {
                                    month: 'long',
                                    day: 'numeric',
                                    weekday: 'short'
                                }) : '-'}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 p-5 overflow-hidden flex flex-col gap-5">
                {/* Top Row: 절임조 1, 2, 3 */}
                <div className="flex-1 grid grid-cols-3 gap-5">
                    {TOP_TANKS.map(renderPicklingTank)}
                </div>

                {/* Bottom Row: 절임조 4, 5, 6, 7 */}
                <div className="flex-1 grid grid-cols-4 gap-5">
                    {BOTTOM_TANKS.map(renderPicklingTank)}
                </div>
            </main>

            {/* 누른 결과를 크게 2초 넘게 보여 준다 */}
            {toast && (
                <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
                    <div className={`px-12 py-8 rounded-3xl shadow-2xl text-white text-center ${toast.tone === 'ok' ? 'bg-orange-500' : 'bg-red-600'}`}>
                        <div className="flex items-center justify-center gap-3 text-4xl font-black">
                            {toast.tone === 'ok' ? <CheckCircle className="w-10 h-10" /> : <AlertTriangle className="w-10 h-10" />}
                            {toast.text}
                        </div>
                        {toast.sub && <div className="mt-2 text-xl font-bold opacity-90">{toast.sub}</div>}
                    </div>
                </div>
            )}
        </div>
    );
}
