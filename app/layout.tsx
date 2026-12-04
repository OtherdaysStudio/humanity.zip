// The site's pages are plain HTML (public/index.html and app/corpus); this layout serves only Next's 404 page.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
