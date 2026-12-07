"use client";

// 그 조로 들어온 이절 LOT 번호와 포기 수 (4-2 C). 값은 중앙 PC 에서 받는다.
import { TankLot, useTankLots } from '@/app/lib/panel';

function shortLot(lotNo: string): string {
    // LOT-20261207-004 -> 1207-004 (카드 폭에 맞춤)
    const m = /^LOT-\d{4}(\d{4})-(\d+)$/.exec(lotNo);
    return m ? `${m[1]}-${m[2]}` : lotNo;
}

// 카드 한 줄 요약: 1207-004 412 · 1207-005 96 (508포기)
export function lotLine(lots: TankLot[]): string {
    if (lots.length === 0) return '이절 LOT 없음';
    const total = lots.reduce((s, l) => s + (l.count || 0), 0);
    const each = lots.map(l => `${shortLot(l.lot_no)} ${l.count.toLocaleString()}`).join(' · ');
    return lots.length === 1 ? `이절 ${each}포기` : `이절 ${each} (${total.toLocaleString()}포기)`;
}

// 상세 화면 머리에 한 줄로
export function TankLotsInline({ tankNo }: { tankNo: number }) {
    const lots = useTankLots()[String(tankNo)] ?? [];
    const total = lots.reduce((s, l) => s + (l.count || 0), 0);
    return (
        <span className="ml-2 text-sm">
            {lots.length === 0 ? '· 이절 LOT 없음'
                : `· ${lots.map(l => l.lot_no).join(', ')} (${total.toLocaleString()}포기)`}
        </span>
    );
}
