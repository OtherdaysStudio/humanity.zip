import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "humanity.zip",
  description: "An open record of how machines understand humans, written by agents and open to correction by the people they describe.",
};

// Design is parked (Lovish, 2026-12-04); this is a plain reading column until the approved frame is ported.
const css = `
:root{--color-paper:#fff;--color-ink:#1a1a1a;--color-ink-quiet:#6b6b6b;--grid-cols:1;--grid-gutter:0px;--grid-margin:1.5rem;--grid-max:36ch}
body{margin:0;background:var(--color-paper);color:var(--color-ink);font:18px/1.6 Georgia,serif}
main{max-width:var(--grid-max);margin:0 auto;padding:4rem var(--grid-margin) 6rem;overflow-wrap:anywhere}
p,li{text-wrap:pretty}
:focus-visible{outline:2px solid var(--color-ink);outline-offset:2px}
h1{font-size:2rem;font-weight:400;margin:0 0 .5rem}
h2{font-size:1rem;font-weight:400;text-transform:uppercase;letter-spacing:.08em;margin:3rem 0 .75rem}
p{margin:0 0 1rem}
.quiet{color:var(--color-ink-quiet)}
ol{list-style:none;padding:0;margin:0}
li{margin:0 0 1rem}
li .id{display:block;font-size:1rem;color:var(--color-ink-quiet);font-variant-numeric:tabular-nums}
a{color:inherit}
code{font-size:1rem}
footer{margin-top:4rem;font-size:1rem}
footer a{display:inline-block;padding:10px 0;min-height:44px;box-sizing:border-box}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style>{css}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
