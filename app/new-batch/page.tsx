"use client";

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft, PlayCircle, Scale, Ruler, Thermometer, Droplets, Home, Package, AlertTriangle } from 'lucide-react';
import { clsx } from 'clsx';
import NumberStepper from '@/app/components/NumberStepper';
import MaterialPicker, { MAX_MATERIALS, deriveFromMaterials } from '@/app/components/MaterialPicker';
import { useMaterials } from '@/app/lib/panel';
import { DEFAULT_SALINITY, seasonOfMonth } from '@/app/lib/cultivars';

const CABBAGE_SIZES = [
    { id: 'S', label: 'S', desc: '2kg 미만' },
    { id: 'M', label: 'M', desc: '2~3kg' },
    { id: 'L', label: 'L', desc: '3~4kg' },
    { id: 'XL', label: 'XL', desc: '4kg+' },
];

const THIS_MONTH = new Date().getMonth() + 1;

function NewBatchContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const tankId = searchParams.get('tankId');
    const materials = useMaterials();

    const currentSeason = seasonOfMonth(THIS_MONTH);

    const [picked, setPicked] = useState<string[]>([]);
    const [blocked, setBlocked] = useState(false);  // 앞 배치가 배출 시작 전 (4-2 B)
    const [formData, setFormData] = useState({
        avgWeight: 3.0,
        cabbageSize: 'M' as string,
        firmness: 2.5,
        leafThickness: 3,
        totalQuantity: 500,
        roomTemp: 15,
        outdoorTemp: 5,
        season: currentSeason,
        initialSalinity: DEFAULT_SALINITY[currentSeason],
        waterTemp: 15,
    });
    const set = (patch: Partial<typeof formData>) => setFormData(prev => ({ ...prev, ...patch }));

    const pickedItems = materials.items.filter(m => picked.includes(m.code));
    const derived = deriveFromMaterials(pickedItems, THIS_MONTH);

    useEffect(() => {
        if (!tankId) return;
        fetch('/api/batches').then(r => (r.ok ? r.json() : {})).then((data: Record<number, { active?: boolean }>) => {
            setBlocked(Boolean(data?.[Number(tankId)]?.active));
        }).catch(() => undefined);
    }, [tankId]);

    // 입고분을 고르면 계절을 입고 월로 바꾸고, 초기 염도 기본값도 그 계절로 맞춘다
    const toggleMaterial = (code: string) => {
        const next = picked.includes(code)
            ? picked.filter(c => c !== code)
            : [...picked, code].slice(0, MAX_MATERIALS);
        setPicked(next);
        const season = deriveFromMaterials(materials.items.filter(m => next.includes(m.code)), THIS_MONTH).season;
        if (season !== formData.season) set({ season, initialSalinity: DEFAULT_SALINITY[season] || 12.0 });
    };

    const handleSubmit = async () => {
        if (blocked) {
            alert('앞 배치 배출 시작을 먼저 누르십시오');
            return;
        }
        if (picked.length === 0 && materials.items.length > 0) {
            alert('입고분을 선택해주세요.');
            return;
        }
        if (picked.length === 0 && !confirm('받은 입고분 목록이 없습니다. 입고분 없이 시작하시겠습니까?')) return;
        if (formData.firmness <= 0) {
            alert('단단함(경도)을 입력해주세요.');
            return;
        }

        try {
            const res = await fetch('/api/batches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tankId: Number(tankId),
                    cultivar: derived.variety || '미지정',
                    materialCodes: picked,
                    avgWeight: formData.avgWeight,
                    cabbageSize: formData.cabbageSize,
                    firmness: Number(formData.firmness),
                    leafThickness: formData.leafThickness,
                    totalQuantity: formData.totalQuantity,
                    roomTemp: formData.roomTemp,
                    outdoorTemp: formData.outdoorTemp,
                    season: formData.season,
                    initialSalinity: formData.initialSalinity,
                    initialWaterTemp: formData.waterTemp,
                })
            });

            if (res.status === 409) {
                const body = await res.json().catch(() => ({}));
                setBlocked(true);
                alert(body.detail || '앞 배치 배출 시작을 먼저 누르십시오');
                return;
            }
            if (!res.ok) throw new Error('Failed to create batch');

            router.push('/');
        } catch (error) {
            console.error('Error creating batch:', error);
            alert('작업 시작 중 오류가 발생했습니다.');
        }
    };

    if (!tankId) return <div className="h-screen flex items-center justify-center text-2xl text-slate-500">잘못된 접근입니다.</div>;

    const label = 'block text-lg font-bold text-slate-600 mb-3 flex items-center gap-2';

    return (
        <div className="h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200/50 px-6 py-4 flex justify-between items-center flex-shrink-0">
                <button
                    onClick={() => router.back()}
                    className="w-14 h-14 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
                >
                    <ArrowLeft className="w-8 h-8" />
                </button>
                <h1 className="text-2xl font-bold text-slate-800">
                    절임조 {tankId}번 - 새 작업
                </h1>
                <button
                    onClick={() => router.push('/')}
                    className="w-14 h-14 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
                >
                    <Home className="w-7 h-7" />
                </button>
            </header>

            {blocked && (
                <div className="bg-red-500 text-white text-xl font-bold px-6 py-3 flex items-center justify-center gap-3 flex-shrink-0">
                    <AlertTriangle className="w-7 h-7" />
                    앞 배치 배출 시작을 먼저 누르십시오
                </div>
            )}

            {/* Main */}
            <main className="flex-1 p-5 overflow-hidden">
                <div className="h-full grid grid-cols-2 gap-5">
                    {/* Left Column */}
                    <div className="flex flex-col gap-4 overflow-y-auto">
                        <MaterialPicker
                            items={materials.items}
                            selected={picked}
                            onToggle={toggleMaterial}
                            loaded={materials.loaded}
                            fetchedAt={materials.fetchedAt}
                        />

                        <section className="bg-white rounded-3xl shadow-lg p-5">
                            <h2 className="text-xl font-bold text-slate-700 mb-4">배추 크기</h2>
                            <div className="grid grid-cols-4 gap-3">
                                {CABBAGE_SIZES.map((size) => (
                                    <button
                                        key={size.id}
                                        onClick={() => set({ cabbageSize: size.id })}
                                        className={clsx(
                                            "py-5 rounded-2xl transition-all flex flex-col items-center justify-center",
                                            formData.cabbageSize === size.id
                                                ? "bg-blue-500 text-white shadow-lg shadow-blue-200"
                                                : "bg-slate-50 hover:bg-slate-100 border border-slate-200"
                                        )}
                                    >
                                        <span className="text-3xl font-black">{size.label}</span>
                                        <span className={clsx(
                                            "text-sm",
                                            formData.cabbageSize === size.id ? "text-blue-100" : "text-slate-400"
                                        )}>{size.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className="bg-white rounded-3xl shadow-lg p-5">
                            <div className="grid grid-cols-2 gap-5">
                                <div>
                                    <label className={label}><Scale className="w-5 h-5 text-slate-400" />평균 무게 (kg)</label>
                                    <NumberStepper value={formData.avgWeight} min={0.1} onChange={(v) => set({ avgWeight: v })} />
                                </div>
                                <div>
                                    <label className={label}><Ruler className="w-5 h-5 text-slate-400" />단단함 (kgf)</label>
                                    <NumberStepper value={formData.firmness} min={0.1} onChange={(v) => set({ firmness: v })} />
                                </div>
                                <div className="col-span-2">
                                    <label className={label}><Package className="w-5 h-5 text-slate-400" />투입량 (kg)</label>
                                    <NumberStepper value={formData.totalQuantity} step={10} min={0} digits={0} onChange={(v) => set({ totalQuantity: v })} />
                                </div>
                            </div>

                            <div className="mt-5">
                                <label className="block text-lg font-bold text-slate-600 mb-3">잎 두께</label>
                                <div className="grid grid-cols-5 gap-2">
                                    {[1, 2, 3, 4, 5].map((level) => (
                                        <button
                                            key={level}
                                            onClick={() => set({ leafThickness: level })}
                                            className={clsx(
                                                "py-5 rounded-2xl font-bold text-2xl transition-all",
                                                formData.leafThickness === level
                                                    ? "bg-amber-500 text-white shadow-lg shadow-amber-200"
                                                    : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                                            )}
                                        >
                                            {level}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex justify-between text-sm text-slate-400 mt-2 px-2">
                                    <span>얇음</span>
                                    <span>두꺼움</span>
                                </div>
                            </div>
                        </section>
                    </div>

                    {/* Right Column */}
                    <div className="flex flex-col gap-4 overflow-y-auto">
                        <section className="bg-white rounded-3xl shadow-lg p-5">
                            <h2 className="text-xl font-bold text-slate-700 mb-4 flex items-center gap-3">
                                <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                                    <Thermometer className="w-6 h-6 text-orange-500" />
                                </div>
                                환경 정보
                            </h2>

                            <div className="grid grid-cols-2 gap-5 mb-5">
                                <div>
                                    <label className="block text-lg font-bold text-slate-600 mb-3">실내온도 (°C)</label>
                                    <NumberStepper value={formData.roomTemp} onChange={(v) => set({ roomTemp: v })}
                                        inputClass="text-orange-600 border-orange-200 bg-orange-50" />
                                </div>
                                <div>
                                    <label className="block text-lg font-bold text-slate-600 mb-3">외부온도 (°C)</label>
                                    <NumberStepper value={formData.outdoorTemp} onChange={(v) => set({ outdoorTemp: v })} />
                                </div>
                            </div>

                            <div className="mb-5">
                                <label className="block text-lg font-bold text-slate-600 mb-3">
                                    품종 · 계절 <span className="text-base font-medium text-slate-400">입고분에서 자동</span>
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="py-4 px-3 rounded-2xl bg-green-50 border border-green-200 text-center text-xl font-bold text-green-700 truncate">
                                        {derived.variety || '입고분 선택 전'}
                                    </div>
                                    <div className="py-4 rounded-2xl font-bold text-xl text-center bg-indigo-500 text-white">
                                        {formData.season} <span className="text-base font-medium text-indigo-100">({derived.month}월 입고)</span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-5">
                                <div>
                                    <label className={label}><Droplets className="w-5 h-5 text-blue-500" />초기 염도 (%)</label>
                                    <NumberStepper value={formData.initialSalinity} min={5} onChange={(v) => set({ initialSalinity: v })}
                                        inputClass="text-blue-600 border-blue-200 bg-blue-50" />
                                </div>
                                <div>
                                    <label className={label}><Thermometer className="w-5 h-5 text-cyan-500" />수온 (°C)</label>
                                    <NumberStepper value={formData.waterTemp} onChange={(v) => set({ waterTemp: v })}
                                        inputClass="text-cyan-700 border-cyan-200 bg-cyan-50" />
                                </div>
                            </div>
                            <div className="text-sm text-slate-400 mt-2">
                                기준: 봄/가을 11-12%, 여름 10-11%, 겨울 13.5-14%
                            </div>
                        </section>

                        <div className="mt-auto space-y-3">
                            <button
                                onClick={handleSubmit}
                                disabled={blocked}
                                className={clsx(
                                    "w-full py-6 rounded-2xl font-bold text-2xl shadow-xl transition-all flex items-center justify-center gap-3",
                                    blocked ? "bg-slate-400 text-white cursor-not-allowed"
                                        : "bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-blue-300/50 active:scale-[0.98]"
                                )}
                            >
                                <PlayCircle className="w-8 h-8" />
                                작업 시작
                            </button>
                            <button
                                onClick={() => router.push('/')}
                                className="w-full py-4 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-2xl font-bold text-xl transition-all"
                            >
                                취소
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default function NewBatchPage() {
    return (
        <Suspense fallback={<div className="h-screen flex items-center justify-center text-2xl text-slate-500">로딩중...</div>}>
            <NewBatchContent />
        </Suspense>
    );
}
