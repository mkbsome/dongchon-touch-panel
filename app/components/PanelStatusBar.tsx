"use client";

// 모든 화면 왼쪽 아래에 겹쳐 보이는 중앙 PC 상태.
// 연결 여부, 보내지 못한 기록 수, 시계 차이(기준 5초 초과)를 보여 주고 누르면 설정 화면으로 간다.
// 화면 제목과 단추를 가리지 않도록 위쪽 띠 대신 이 자리에 모았다.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertTriangle, Wifi, WifiOff } from 'lucide-react';
import { clsx } from 'clsx';
import { usePanelStatus } from '@/app/lib/panel';

function signed(sec: number): string {
    const s = Math.round(sec);
    return `${s > 0 ? '+' : ''}${s}초`;
}

export default function PanelStatusBar() {
    const status = usePanelStatus(15000);
    const pathname = usePathname();
    if (!status || pathname === '/settings') return null;

    const pending = status.events.pending;
    const rejected = status.events.rejected;
    const warn = status.clock_warn || pending > 0 || rejected > 0;

    return (
        <Link
            href="/settings"
            className={clsx(
                "fixed bottom-1 left-1 z-50 px-3 py-1.5 rounded-xl font-bold shadow flex items-center gap-1.5",
                !status.online ? "bg-red-600 text-white text-base"
                    : warn ? "bg-amber-500 text-white text-base"
                        : "bg-white/70 text-slate-500 text-sm"
            )}
        >
            {status.online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {status.online ? '중앙 PC 연결' : '중앙 PC 끊김'}
            {status.clock_warn && (
                <span className="flex items-center gap-1">
                    · <AlertTriangle className="w-4 h-4" /> 패널 시계 {signed(status.clock_offset_sec)} 차이 (보정해 기록)
                </span>
            )}
            {pending > 0 && <span>· 보낼 기록 {pending}건</span>}
            {rejected > 0 && <span>· 거부 {rejected}건</span>}
        </Link>
    );
}
