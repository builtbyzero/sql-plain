import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "sql-plain · explain any SQL query in plain English",
  description:
    "Paste a SQL query, get a structured plain-English explanation. Free. By builtbyzero.",
  openGraph: {
    title: "sql-plain",
    description: "Explain any SQL query in plain English.",
    url: "https://sql-plain.builtbyzero.com",
    siteName: "sql-plain",
    type: "website",
  },
  twitter: { card: "summary", title: "sql-plain", description: "Explain any SQL query in plain English." },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90' font-family='monospace' fill='%23818cf8'%3E⌘%3C/text%3E%3C/svg%3E",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
