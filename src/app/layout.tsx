import './globals.css';
import 'leaflet/dist/leaflet.css';
import { Inter } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  weight: ['300','400','600','800'],
  display: 'swap',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="min-h-screen overflow-x-hidden">
        <div className="bg-grid" />
        <div className="app-root">{children}</div>
      </body>
    </html>
  );
}
