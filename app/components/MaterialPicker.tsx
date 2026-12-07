"use client";

// 새 배치의 원물: 사무동이 웹에 등록하고 중앙 PC 가 내려 주는 입고분에서 1~2개를 고른다 (12.07 결정).
import { CheckCircle2, Package } from 'lucide-react';
import { clsx } from 'clsx';
import { Material } from '@/app/lib/panel';
import { seasonOfMonth } from '@/app/lib/cultivars';

export const MAX_MATERIALS = 2;

// 고른 입고분에서 품종과 계절을 채운다. 계절은 먼저 들어온 입고분의 입고 월로 정한다.
export function deriveFromMaterials(picked: Material[], fallbackMonth: number) {
    const varieties = Array.from(new Set(picked.map(m => m.variety).filter(Boolean)));
    const dates = picked.map(m => m.received_date).filter(Boolean).sort();
    const month = dates.length ? Number(dates[0].slice(5, 7)) : fallbackMonth;
    return {
        variety: varieties.join(' + '),
        month,
        season: seasonOfMonth(month || fallbackMonth),
    };
}

function shortDate(iso: string): string {
    return iso && iso.length >= 10 ? `${Number(iso.slice(5, 7))}.${iso.slice(8, 10)}` : iso;
}

interface Props {
    items: Material[];
    selected: string[];
    onToggle: (code: string) => void;
    loaded: boolean;
    fetchedAt: string | null;
}

export default function MaterialPicker({ items, selected, onToggle, loaded, fetchedAt }: Props) {
    const full = selected.length >= MAX_MATERIALS;
    return (
        <section className="bg-white rounded-3xl shadow-lg p-5 flex flex-col flex-shrink-0">
            <h2 className="text-xl font-bold text-slate-700 mb-1 flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                    <Package className="w-6 h-6 text-green-500" />
                </div>
                입고분 선택
                <span className="text-base font-medium text-slate-400">최대 {MAX_MATERIALS}개 · {selected.length}개 선택</span>
            </h2>
            <div className="text-sm text-slate-400 mb-3">
                {fetchedAt ? `중앙 PC 목록 ${fetchedAt.slice(5, 16).replace('T', ' ')} 기준` : '중앙 PC 목록을 아직 받지 못함'}
            </div>
            {loaded && items.length === 0 && (
                <div className="py-6 text-center text-lg text-slate-500 bg-slate-50 rounded-2xl">
                    최근 30일 입고분이 없습니다. 입고 등록은 사무동 웹에서 합니다.
                </div>
            )}
            <div className="flex flex-col gap-2 overflow-y-auto max-h-[216px] pr-1">
                {items.map((m) => {
                    const on = selected.includes(m.code);
                    return (
                        <button
                            key={m.code}
                            type="button"
                            onClick={() => onToggle(m.code)}
                            disabled={!on && full}
                            className={clsx(
                                "min-h-[64px] px-4 py-2 rounded-2xl transition-all flex items-center gap-4 text-left",
                                on ? "bg-green-500 text-white shadow-lg shadow-green-200"
                                    : "bg-slate-50 hover:bg-slate-100 border border-slate-200",
                                !on && full && "opacity-40"
                            )}
                        >
                            <div className={clsx("w-16 text-center font-black text-xl", on ? "text-white" : "text-slate-600")}>
                                {shortDate(m.received_date)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-lg font-bold truncate">{m.variety || '품종 미기재'}</div>
                                <div className={clsx("text-sm truncate", on ? "text-green-100" : "text-slate-400")}>
                                    {[m.origin, m.supplier, m.qty_ton != null ? `${m.qty_ton}t` : null].filter(Boolean).join(' · ')}
                                </div>
                            </div>
                            {on && <CheckCircle2 className="w-7 h-7 flex-shrink-0" />}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
