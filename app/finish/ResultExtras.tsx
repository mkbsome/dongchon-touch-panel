"use client";

// 결과 입력에서 새로 받는 값: 산출량 · 품질 등급 · 메모 (4-2 A)
import { Award, Package, StickyNote } from 'lucide-react';
import { clsx } from 'clsx';
import NumberStepper from '@/app/components/NumberStepper';

export interface ResultExtraValues {
    outputQuantity: number;
    qualityGrade: string | null;
    notes: string;
}

const GRADES = [
    { id: '상', tone: 'bg-emerald-500 shadow-emerald-200' },
    { id: '중', tone: 'bg-yellow-500 shadow-yellow-200' },
    { id: '하', tone: 'bg-red-500 shadow-red-200' },
];

export default function ResultExtras({ value, onChange }:
    { value: ResultExtraValues; onChange: (patch: Partial<ResultExtraValues>) => void }) {
    const title = "text-xl font-bold text-slate-700 mb-3 flex items-center gap-3";
    return (
        <section className="bg-white rounded-3xl shadow-lg p-5 space-y-5">
            <div>
                <h2 className={title}>
                    <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
                        <Package className="w-6 h-6 text-slate-500" />
                    </div>
                    산출량 (kg)
                </h2>
                <NumberStepper value={value.outputQuantity} step={10} min={0} digits={0}
                    onChange={(v) => onChange({ outputQuantity: v })} />
            </div>
            <div>
                <h2 className={title}>
                    <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                        <Award className="w-6 h-6 text-indigo-500" />
                    </div>
                    품질 등급
                </h2>
                <div className="grid grid-cols-3 gap-3">
                    {GRADES.map(g => (
                        <button key={g.id} type="button" onClick={() => onChange({ qualityGrade: g.id })}
                            className={clsx("py-4 rounded-2xl text-3xl font-black transition-all",
                                value.qualityGrade === g.id ? `${g.tone} text-white shadow-lg`
                                    : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100")}>
                            {g.id}
                        </button>
                    ))}
                </div>
            </div>
            <div>
                <h2 className={title}>
                    <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                        <StickyNote className="w-6 h-6 text-amber-500" />
                    </div>
                    메모
                </h2>
                <textarea value={value.notes} onChange={(e) => onChange({ notes: e.target.value })} rows={2}
                    className="w-full p-3 text-lg border-2 border-slate-200 rounded-2xl resize-none" />
            </div>
        </section>
    );
}
