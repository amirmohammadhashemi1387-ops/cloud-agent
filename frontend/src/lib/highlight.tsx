import type { ReactNode } from "react";

const KEYWORDS = new Set((
  "abstract as async await break case catch class const continue def default defer del delete do elif else enum except export extends " +
  "false final finally fn for from func function go if implements import in instanceof interface is lambda let match mod new nil none null " +
  "of or and not package pass private protected public pub raise return self static struct super switch this throw true try type typeof " +
  "undefined use var void while with yield select insert update create table where join group order by limit into values set echo fi then done " +
  "True False None"
).split(" "));

const HASH_COMMENT = new Set(["py", "python", "sh", "bash", "shell", "zsh", "yaml", "yml", "toml", "rb", "ruby", "dockerfile", "ini", "conf"]);
const DASH_COMMENT = new Set(["sql"]);
const NO_COMMENT = new Set(["json", "csv", "txt", "text"]);

function commentPattern(lang: string): string {
  if (NO_COMMENT.has(lang)) return "(?!)";
  if (HASH_COMMENT.has(lang)) return "#[^\\n]*";
  if (DASH_COMMENT.has(lang)) return "--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/";
  if (lang === "html" || lang === "xml") return "<!--[\\s\\S]*?-->";
  return "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/";
}

/** Small, dependency-free highlighter: comments, strings, numbers, keywords, calls. */
export function highlight(code: string, rawLang: string): ReactNode[] {
  const lang = rawLang.toLowerCase();
  const re = new RegExp(
    `(${commentPattern(lang)})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_$][\\w$]*)(\\s*\\()?|([{}()[\\],;:.=<>+\\-*/%!&|^~?]+)`,
    "g",
  );
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const [full, com, str, num, word, call, punct] = m;
    if (com) out.push(<span key={i++} className="syn-com">{full}</span>);
    else if (str) out.push(<span key={i++} className="syn-str">{full}</span>);
    else if (num) out.push(<span key={i++} className="syn-num">{full}</span>);
    else if (word) {
      if (KEYWORDS.has(word)) out.push(<span key={i++} className="syn-kw">{word}</span>, call ?? "");
      else if (call) out.push(<span key={i++} className="syn-fn">{word}</span>, call);
      else out.push(word);
    } else if (punct) out.push(<span key={i++} className="syn-punct">{full}</span>);
    else out.push(full);
    last = m.index + full.length;
    if (full.length === 0) re.lastIndex++;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
