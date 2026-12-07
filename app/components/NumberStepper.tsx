"use client";

// - / 입력 / + 한 줄. 화면마다 반복되던 모양을 그대로 옮겼다.
import { clsx } from 'clsx';

interface Props {
    value: number;
    onChange: (v: number) => void;
    step?: number;
    min?: number;
    digits?: number;
    size?: 'sm' | 'md' | 'lg';
    inputClass?: string;
}

export default function NumberStepper({ value, onChange, step = 0.1, min, digits = 1, size = 'md', inputClass }: Props) {
    const clamp = (v: number) => (min !== undefined ? Math.max(min, v) : v);
    const fix = (v: number) => Number(v.toFixed(digits));
    const btn = size === 'lg'
        ? 'w-16 h-16 text-3xl rounded-2xl bg-slate-100 hover:bg-slate-200 transition-all active:scale-95'
        : size === 'sm' ? 'w-10 h-10 text-lg rounded-xl bg-white border border-slate-200'
            : 'w-14 h-14 text-2xl rounded-2xl bg-slate-100 hover:bg-slate-200';
    const box = size === 'lg' ? 'h-16 text-4xl border-2 rounded-2xl'
        : size === 'sm' ? 'h-10 text-lg font-bold border rounded-xl bg-white' : 'h-14 text-2xl border-2 rounded-2xl';
    return (
        <div className={clsx('flex items-center', size === 'sm' ? 'gap-1' : 'gap-2')}>
            <button
                type="button"
                onClick={() => onChange(clamp(fix(value - step)))}
                className={clsx(btn, 'flex-shrink-0 font-bold text-slate-600')}
            >-</button>
            <input
                type="number"
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className={clsx(box, 'flex-1 min-w-0 text-center', size !== 'sm' && 'font-black',
                    inputClass ?? 'text-slate-700 border-slate-200')}
            />
            <button
                type="button"
                onClick={() => onChange(fix(value + step))}
                className={clsx(btn, 'flex-shrink-0 font-bold text-slate-600')}
            >+</button>
        </div>
    );
}
