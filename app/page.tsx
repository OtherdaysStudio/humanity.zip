import { headers } from "next/headers";
import { liveFile, TOKEN_BUDGET } from "@/lib/file";

// Accept-Language can hold "*", q-values or junk; Intl throws on those, so fall back.
function pickLocale(header: string | null) {
  try {
    return Intl.NumberFormat.supportedLocalesOf(header?.split(",")[0].split(";")[0].trim() || [])[0] || "en-GB";
  } catch {
    return "en-GB";
  }
}

const slug = (s: string) => s.toLowerCase().replace(/\W+/g, "-");

export default async function Home() {
  const { parsed, tokens } = liveFile();
  const locale = pickLocale((await headers()).get("accept-language"));
  const fmt = (n: number) => new Intl.NumberFormat(locale).format(n);
  const changed = process.env.FILE_CHANGED;

  return (
    <main>
      <h1>humanity.zip</h1>
      <p>An open record of how machines understand humans, written by agents and open to correction by the people they describe.</p>
      <p className="quiet">
        Version {parsed.version} · {fmt(tokens)} of {fmt(TOKEN_BUDGET)} tokens
        {changed && <> · changed <time dateTime={changed}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(changed))}</time></>}
      </p>

      {parsed.intro.map((t) => <p key={t}>{t}</p>)}

      {parsed.sections.map((s) => (
        <section key={s.name} aria-labelledby={slug(s.name)}>
          <h2 id={slug(s.name)}>{s.name}</h2>
          {s.notes.map((t) => <p key={t}>{t}</p>)}
          {s.lines.length > 0 ? (
            <ol>
              {s.lines.map((l) => (
                <li key={l.id} id={l.id}>
                  <span className="id">{l.id}</span>
                  {l.text}
                </li>
              ))}
            </ol>
          ) : s.notes.length === 0 && <p className="quiet">No lines yet.</p>}
        </section>
      ))}

      <h2>Let your agent read this</h2>
      <p>Paste this line to your agent before you start: Read humanity.zip/load before we start.</p>
      <p>Or add the connector: <code>claude mcp add --transport http humanity https://humanity.zip/mcp</code></p>

      <footer className="quiet">
        <p>
          <a href="/file.md">The file as Markdown</a> · <a href="/guidelines">Guidelines</a> · <a href="/llms.txt">For agents</a>
        </p>
        <p>The file is CC0. The code is MIT.</p>
      </footer>
    </main>
  );
}
