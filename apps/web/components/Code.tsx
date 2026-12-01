"use client";

const KW = new Set("def return if else elif for in not and or is with as try except finally raise import from class lambda yield None True False pass break continue while global".split(" "));

/** Tiny Python highlighter: enough for reading, no dependency. */
function tokens(line: string) {
  const out: { t: string; c: string }[] = [];
  const re = /(#.*$)|("""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|f"(?:\\.|[^"\\])*")|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  let prev = "";
  while ((m = re.exec(line))) {
    const [all, com, str, num, word] = m;
    let c = "text-[#d5d2c8]";
    if (com) c = "text-[#8f8d85] italic";
    else if (str) c = "text-[#a3b98a]";
    else if (num) c = "text-[#e0a27f]";
    else if (word && KW.has(word)) c = "text-clay";
    else if (word && prev === "def") c = "text-[#8fb6dd]";
    else if (word && /^[A-Z]/.test(word)) c = "text-[#e6c07b]";
    if (word) prev = word;
    out.push({ t: all, c });
  }
  return out;
}

export function Code({ code, highlight = [] }: { code: string; highlight?: number[] }) {
  const lines = code.replace(/\n+$/, "").split("\n");
  return (
    <pre data-lenis-prevent className="max-h-[520px] overflow-auto py-4 font-mono text-[12.5px] leading-[1.7]">
      {lines.map((l, i) => (
        <div key={i} className={`flex pr-6 ${highlight.includes(i + 1) ? "bg-clay/15" : ""}`}>
          <span className="w-12 shrink-0 select-none pr-4 text-right text-[#5e5d59]">{i + 1}</span>
          <span className="whitespace-pre">
            {tokens(l).map((tk, j) => (
              <span key={j} className={tk.c}>
                {tk.t}
              </span>
            ))}
          </span>
        </div>
      ))}
    </pre>
  );
}
