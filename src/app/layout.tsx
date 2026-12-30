import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#146c43',
};

export const metadata: Metadata = {
  title: '野帳カレンダー（測量野帳実寸印刷・豆図ライト）',
  description: '測量野帳サイズ（91×160/165mm）実寸トンボ印刷・3モード切替・豆図ライト搭載カレンダー',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
