import { NextResponse } from 'next/server';

const API_BASE = process.env.BACKEND_URL || 'http://localhost:8001';

// POST: 배출 시작 (누른 시각만 찍고 조를 「배출 중」으로)
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const res = await fetch(`${API_BASE}/api/batches/discharge`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tank_id: body.tankId ?? body.tank_id }),
        });
        const data = await res.json();
        if (!res.ok) {
            return NextResponse.json(data, { status: res.status });
        }
        return NextResponse.json({
            id: String(data.id),
            batchCode: data.batch_code,
            tankId: data.tank_id,
            status: data.status,
            endTime: data.end_time,
        });
    } catch (error) {
        console.error('Backend error:', error);
        return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
    }
}
