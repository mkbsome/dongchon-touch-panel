import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 현장 PC 는 npm run dev 로 돈다. 왼쪽 아래 개발 표시가 화면을 가리지 않게 끈다
  devIndicators: false,
};

export default nextConfig;
