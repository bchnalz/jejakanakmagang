// Plain text with paragraphs; web addresses become links. No HTML from users is ever rendered.
const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

function Baris({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-semibold text-salmon-700 underline underline-offset-2">
            {p}
          </a>
        ) : (
          p
        ),
      )}
    </>
  );
}

export function TeksKarya({ isi }: { isi: string }) {
  const paragraf = isi.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-ink lg:text-base">
      {paragraf.map((p, i) => (
        <p key={i} className="whitespace-pre-line break-words">
          <Baris text={p} />
        </p>
      ))}
    </div>
  );
}
