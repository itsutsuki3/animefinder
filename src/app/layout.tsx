import type { Metadata } from "next";
import "./style.css";
export const metadata: Metadata = { title: "Anime Finder", description: "気分に合うアニメを見つける" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ja"><body>{children}</body></html>; }

