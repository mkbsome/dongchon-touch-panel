import { NextResponse } from 'next/server';

const API_BASE = process.env.BACKEND_URL || 'http://localhost:8001';
const ALLOWED = new Set(['status', 'materials', 'tank-lots', 'settings', 'sync']);

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ path: string[] }> };

// 중앙 PC 상태 · 입고분 · 이절 LOT · 주소 설정을 백엔드에서 그대로 가져온다
async function forward(request: Request, ctx: Ctx, method: string) {
    const { path } = await ctx.params;
    const name = path.join('/');
    if (!ALLOWED.has(name)) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    try {
        const init: RequestInit = { method, cache: 'no-store' };
        if (method !== 'GET') {
            init.headers = { 'Content-Type': 'application/json' };
            init.body = await request.text();
        }
        const res = await fetch(`${API_BASE}/api/panel/${name}`, init);
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Backend error:', error);
        return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
    }
}

export async function GET(request: Request, ctx: Ctx) {
    return forward(request, ctx, 'GET');
}

export async function PUT(request: Request, ctx: Ctx) {
    return forward(request, ctx, 'PUT');
}

export async function POST(request: Request, ctx: Ctx) {
    return forward(request, ctx, 'POST');
}
