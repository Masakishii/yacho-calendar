import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 予定・図面はブラウザの localStorage のみ。サーバー処理を置かず静的配信する。
  output: 'export',
};

export default nextConfig;
