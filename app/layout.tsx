import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource/baskervville/latin-400.css";
import "@fontsource/baskervville/latin-400-italic.css";
import "./styles.css";
export const metadata: Metadata = {
  title: { default: "Miller Compass", template: "%s · Miller Compass" },
  description:
    "Create and run checks for understanding (CFUs) at Noblesville East Middle School.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
