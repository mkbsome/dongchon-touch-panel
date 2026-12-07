"use client";

// 메인 화면의 절임조 카드.
// 절임 중: 측정 · 배출 시작 / 배출 중: 결과 입력 · 시작 / 비어 있음: 시작 (4-2 A, B, C)
import { Clock, Sprout, PlayCircle, LogOut, FileText, ClipboardCheck } from 'lucide-react';
import { clsx } from 'clsx';
import { cultivarLabel } from '@/app/lib/cultivars';
import { TankLot } from '@/app/lib/panel';
import { lotLine } from '@/app/components/TankLots';

export interface DrainingBatch {
    batchId: number;
    batchCode?: string;
    cultivar?: string;
    startTime?: string;
    endTime?: string;
}

export interface TankStatus {
    active: boolean;
    batchCode?: string;
    cultivar?: string;
    startTime?: string;
    batchId?: string;
    draining?: DrainingBatch | null;
}

interface Props {
    tankId: number;
    status: TankStatus;
    lots: TankLot[];
    now: Date | null;
    busy: boolean;
    onStart: () => void;
    onRecord: () => void;
    onDischarge: () => void;
    onResult: (batchId: number) => void;
}

function hm(iso?: string) {
    return iso ? new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '-';
}

function elapsed(startIso: string | undefined, now: Date | null) {
    if (!startIso || !now) return '';
    const diff = now.getTime() - new Date(startIso).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}시간 ${mins}분`;
}

const btn = "w-full py-4 rounded-2xl font-bold text-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2";

export default function TankCard({ tankId, status, lots, now, busy, onStart, onRecord, onDischarge, onResult }: Props) {
    const isActive = status.active;
    const draining = status.draining ?? null;
    const isDraining = !isActive && !!draining;

    return (
        <div
            className={clsx(
                "rounded-3xl overflow-hidden transition-all flex flex-col h-full",
                isActive ? "bg-gradient-to-b from-blue-500 to-blue-600 shadow-xl shadow-blue-300/50"
                    : isDraining ? "bg-gradient-to-b from-amber-400 to-amber-500 shadow-xl shadow-amber-300/50"
                        : "bg-white border border-slate-200 shadow-lg"
            )}
        >
            {/* Tank Header */}
            <div className={clsx(
                "px-4 py-3 text-center flex-shrink-0",
                isActive ? "bg-blue-600/50" : isDraining ? "bg-amber-600/40" : "bg-slate-50"
            )}>
                <div className={clsx(
                    "text-base font-semibold tracking-wide truncate",
                    isActive ? "text-blue-100" : isDraining ? "text-amber-50" : "text-slate-400"
                )}>
                    {isActive ? (status.batchCode || '절임조') : isDraining ? `배출 중 · ${draining?.batchCode ?? ''}` : '절임조'}
                </div>
                <div className={clsx("text-6xl font-black", isActive || isDraining ? "text-white" : "text-slate-700")}>
                    {tankId}
                </div>
            </div>

            {/* Tank Content */}
            <div className="p-4 flex-1 flex flex-col">
                {isActive ? (
                    <>
                        <div className="space-y-3 flex-1">
                            <div className="bg-white/15 backdrop-blur rounded-2xl p-3 flex items-center gap-3">
                                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                                    <Clock className="w-6 h-6 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-blue-100 text-sm">경과 시간</div>
                                    <div className="text-white font-bold text-lg">{elapsed(status.startTime, now)}</div>
                                </div>
                                {draining && (
                                    <button onClick={() => onResult(draining.batchId)}
                                        className="h-14 px-3 rounded-xl bg-amber-400 text-white font-bold flex items-center gap-1 flex-shrink-0">
                                        <ClipboardCheck className="w-5 h-5" />
                                        앞 배치 결과
                                    </button>
                                )}
                            </div>
                            <div className="bg-white/15 backdrop-blur rounded-2xl p-3 flex items-center gap-3">
                                <div className="w-12 h-12 bg-green-400/30 rounded-xl flex items-center justify-center flex-shrink-0">
                                    <Sprout className="w-6 h-6 text-green-200" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-white font-bold text-lg truncate">{cultivarLabel(status.cultivar)}</div>
                                    <div className="text-blue-100 text-sm truncate">{lotLine(lots)}</div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2 mt-auto pt-3">
                            <button onClick={onRecord} className={clsx(btn, "bg-white/20 hover:bg-white/30 text-white")}>
                                <FileText className="w-5 h-5" />
                                측정
                            </button>
                            <button onClick={onDischarge} disabled={busy}
                                className={clsx(btn, "bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/30",
                                    busy && "opacity-60")}>
                                <LogOut className="w-5 h-5" />
                                배출 시작
                            </button>
                        </div>
                    </>
                ) : isDraining ? (
                    <>
                        <div className="space-y-3 flex-1">
                            <div className="bg-white/20 rounded-2xl p-3">
                                <div className="text-amber-50 text-sm">배출 시작 · {cultivarLabel(draining!.cultivar)}</div>
                                <div className="text-white font-bold text-2xl">{hm(draining!.endTime)}</div>
                            </div>
                            <div className="bg-white/20 rounded-2xl px-3 py-2 text-white text-sm font-bold truncate">
                                {lotLine(lots)}
                            </div>
                        </div>
                        <div className="space-y-2 mt-auto pt-3">
                            <button onClick={() => onResult(draining!.batchId)}
                                className={clsx(btn, "bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/30")}>
                                <ClipboardCheck className="w-5 h-5" />
                                결과 입력
                            </button>
                            <button onClick={onStart} className={clsx(btn, "bg-blue-600 hover:bg-blue-700 text-white")}>
                                <PlayCircle className="w-6 h-6" />
                                시작
                            </button>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center py-4">
                        <div className="text-slate-300 text-xl mb-3 font-medium">비어있음</div>
                        <div className="w-full mb-4 bg-slate-50 rounded-2xl px-3 py-2 text-sm text-slate-500 text-center truncate">
                            {lotLine(lots)}
                        </div>
                        <button
                            onClick={onStart}
                            className="w-full py-5 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-2xl font-bold text-xl shadow-lg shadow-blue-500/30 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                        >
                            <PlayCircle className="w-7 h-7" />
                            시작
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
