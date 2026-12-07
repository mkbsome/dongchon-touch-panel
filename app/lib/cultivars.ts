// 예전 배치는 품종을 코드(bulam3 등)로 저장했다. 새 배치는 입고분의 품종 이름을 그대로 쓴다.
export const CULTIVAR_NAMES: Record<string, string> = {
    'bulam3': '불암3호',
    'bulamplus': '불암플러스',
    'hwiparam': '휘파람골드',
    'hwimori': '휘모리',
    'cheongomabi': '천고마비',
    'giwunchan': '기운찬',
    'cheongmyung': '청명가을',
    'hwanggeumstar': '황금스타',
    'other': '기타',
};

export function cultivarLabel(value?: string | null): string {
    if (!value) return '-';
    return CULTIVAR_NAMES[value] || value;
}

export function seasonOfMonth(month: number): string {
    if (month >= 3 && month <= 5) return '봄';
    if (month >= 6 && month <= 8) return '여름';
    if (month >= 9 && month <= 11) return '가을';
    return '겨울';
}

export const DEFAULT_SALINITY: Record<string, number> = {
    '봄': 11.5,
    '여름': 10.5,
    '가을': 11.5,
    '겨울': 13.5,
};
