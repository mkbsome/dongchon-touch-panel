"use client";

// 중앙 PC 관련 상태를 화면에서 쓰는 훅. 값은 패널 백엔드가 중앙 PC 에서 받아 보관한 것이다.
import { useEffect, useState } from 'react';

export interface PanelStatus {
    ccs_url: string;
    online: boolean;
    last_ok_at: string | null;
    last_error: string | null;
    clock_offset_sec: number;
    clock_measured_at: string | null;
    clock_warn: boolean;
    clock_warn_sec: number;
    now: string;
    events: { pending: number; sent: number; rejected: number };
    rejected_recent: { event_id: string; reason: string | null }[];
}

export interface Material {
    code: string;
    received_date: string;
    variety: string;
    origin?: string;
    supplier?: string;
    qty_ton?: number;
}

export interface TankLot {
    lot_no: string;
    count: number;
}

export type TankLotMap = Record<string, TankLot[]>;

async function getJson<T>(url: string): Promise<T | null> {
    try {
        const res = await fetch(url, { cache: 'no-store' });
        return res.ok ? ((await res.json()) as T) : null;
    } catch {
        return null;
    }
}

function usePolling<T>(url: string, intervalMs: number): T | null {
    const [data, setData] = useState<T | null>(null);
    useEffect(() => {
        let alive = true;
        const load = async () => {
            const d = await getJson<T>(url);
            if (alive && d) setData(d);
        };
        load();
        const t = setInterval(load, intervalMs);
        return () => { alive = false; clearInterval(t); };
    }, [url, intervalMs]);
    return data;
}

export function usePanelStatus(intervalMs = 15000): PanelStatus | null {
    return usePolling<PanelStatus>('/api/panel/status', intervalMs);
}

export function useTankLots(intervalMs = 30000): TankLotMap {
    const d = usePolling<{ tanks: TankLotMap }>('/api/panel/tank-lots', intervalMs);
    return d?.tanks ?? {};
}

export function useMaterials(): { items: Material[]; fetchedAt: string | null; loaded: boolean } {
    const d = usePolling<{ items: Material[]; fetched_at: string | null }>('/api/panel/materials', 60000);
    return { items: d?.items ?? [], fetchedAt: d?.fetched_at ?? null, loaded: d !== null };
}

// 중앙 PC 시계로 보정한 현재 시각. 차이는 백엔드가 주기적으로 잰다.
export function useCorrectedNow(tickMs = 60000): Date | null {
    const status = usePanelStatus(60000);
    const offsetMs = (status?.clock_offset_sec ?? 0) * 1000;
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        const update = () => setNow(new Date(Date.now() + offsetMs));
        update();
        const t = setInterval(update, tickMs);
        return () => clearInterval(t);
    }, [offsetMs, tickMs]);
    return now;
}
