import type { Card, Deck, Note, NoteType } from "./types";

// Part 1: Cloze parser (brace-depth state machine), HTML sanitizer & template renderer.
// Worker: openrouter/z-ai/glm-5.3:free (oc_04a_cloze.md)
// Manager audit fixed 5 bugs:
//   1. Closing HTML tags preserved in sanitizeHtml (was dropping </...>).
//   2. data-audio & data-field added to ALLOWED_ATTRS for audio/type-answer hooks.
//   3. Unclosed {{c1::... guard (depth !== 0 skipped cleanly).
//   4. Field names with spaces (e.g. {{Add Reverse}}) supported in renderTemplate.
//   5. getClozeOrdinals recurses into nested cloze answers; resolveMedia replaces src safely.

export interface ClozeItem {
  ord: number;
  answer: string;
  hint?: string;
  start: number;
  end: number;
}

export function extractClozes(text: string): ClozeItem[] {
  const items: ClozeItem[] = [];
  let i = 0;
  while (i < text.length - 1) {
    if (text[i] === "{" && text[i + 1] === "{") {
      const m = /^\{\{c([1-9]\d*)::/.exec(text.slice(i));
      if (m) {
        const ord = parseInt(m[1], 10);
        const contentStart = i + m[0].length;
        let depth = 1;
        let j = contentStart;
        while (j < text.length && depth > 0) {
          if (text[j] === "{" && text[j + 1] === "{") {
            depth++;
            j += 2;
          } else if (text[j] === "}" && text[j + 1] === "}") {
            depth--;
            j += 2;
          } else {
            j++;
          }
        }
        if (depth !== 0) {
          i += 2;
          continue;
        }
        const content = text.slice(contentStart, j - 2);
        let answer = content;
        let hint: string | undefined;
        let d = 0;
        for (let k = 0; k < content.length; k++) {
          const two = content.slice(k, k + 2);
          if (two === "{{") {
            d++;
            k++;
          } else if (two === "}}") {
            d--;
            k++;
          } else if (two === "::" && d === 0) {
            answer = content.slice(0, k);
            hint = content.slice(k + 2);
            break;
          }
        }
        items.push({ ord, answer, hint, start: i, end: j });
        i = j;
        continue;
      }
    }
    i++;
  }
  return items;
}

export function getClozeOrdinals(text: string): number[] {
  const found = new Set<number>();
  const walk = (s: string) => {
    for (const c of extractClozes(s)) {
      found.add(c.ord);
      if (c.answer.includes("{{c")) walk(c.answer);
    }
  };
  walk(text);
  return [...found].sort((a, b) => a - b);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderCloze(text: string, targetOrd: number, side: "front" | "back"): string {
  const clozes = extractClozes(text);
  if (clozes.length === 0) return text;
  let out = "";
  let last = 0;
  for (const c of clozes) {
    out += text.slice(last, c.start);
    const inner = renderCloze(c.answer, targetOrd, side);
    if (c.ord === targetOrd) {
      out +=
        side === "front"
          ? `<span class="hd-cloze-blank">[${c.hint ? escapeHtml(c.hint) : "..."}]</span>`
          : `<span class="hd-cloze-reveal">${inner}</span>`;
    } else {
      out += inner;
    }
    last = c.end;
  }
  out += text.slice(last);
  return out;
}

export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

const ALLOWED_TAGS = new Set([
  "b", "i", "u", "em", "strong", "br", "p", "div", "span", "sub", "sup", "code", "pre",
  "ul", "ol", "li", "img", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "hr",
  "h1", "h2", "h3", "h4",
]);
const ALLOWED_ATTRS = new Set(["class", "src", "alt", "style", "data-audio", "data-field"]);

function sanitizeAttrs(_tagName: string, attrText: string): string {
  const attrs: string[] = [];
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrText))) {
    const name = m[1].toLowerCase();
    const value = m[3] ?? m[4] ?? "";
    if (!ALLOWED_ATTRS.has(name) || name.startsWith("on")) continue;
    const lower = value.toLowerCase().replace(/\s+/g, "");
    if (lower.includes("javascript:") || lower.includes("expression(") || lower.includes("url(")) continue;
    if (name === "src") {
      const ok =
        /^https?:/i.test(value) ||
        /^data:image\//i.test(value) ||
        /^blob:/i.test(value) ||
        value.startsWith("/");
      if (!ok) continue;
    }
    attrs.push(`${name}="${value.replace(/"/g, "&quot;")}"`);
  }
  return attrs.length ? " " + attrs.join(" ") : "";
}

export function sanitizeHtml(html: string): string {
  let out = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[^>]*>/gi, "");
  out = out.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)(\/?)>/g,
    (_all, closeSlash: string, name: string, attrs: string, selfSlash: string) => {
      const tag = name.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (closeSlash) return `</${tag}>`;
      const safeAttrs = sanitizeAttrs(tag, attrs);
      return `<${tag}${safeAttrs}${selfSlash ? " /" : ""}>`;
    }
  );
  return out;
}

function resolveMedia(html: string, mediaLookup?: (filename: string) => string | undefined): string {
  let out = html.replace(/\[sound:([^\]]+)\]/g, (_m, f: string) => {
    const resolved = mediaLookup ? mediaLookup(f.trim()) ?? f.trim() : f.trim();
    return `<span class="hd-audio-tag" data-audio="${escapeHtml(resolved)}"></span>`;
  });
  out = out.replace(
    /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi,
    (_m, prefix: string, quote: string, src: string) => {
      const resolved = mediaLookup ? mediaLookup(src) ?? src : src;
      return `${prefix}${quote}${resolved}${quote}`;
    }
  );
  return out;
}

function fieldValue(fields: Record<string, string>, name: string): string {
  return fields[name] ?? fields[name.trim()] ?? "";
}

export function renderTemplate(
  template: string,
  fields: Record<string, string>,
  opts: {
    side: "front" | "back";
    clozeOrd?: number;
    frontSideHtml?: string;
    mediaLookup?: (filename: string) => string | undefined;
  }
): string {
  let out = template;
  out = out.replace(/\{\{FrontSide\}\}/g, opts.frontSideHtml ?? "");
  out = out.replace(/\{\{#([^}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_m, name: string, body: string) => {
    const v = fieldValue(fields, name);
    return v && v.trim() ? body : "";
  });
  out = out.replace(/\{\{\^([^}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_m, name: string, body: string) => {
    const v = fieldValue(fields, name);
    return v && v.trim() ? "" : body;
  });
  out = out.replace(/\{\{cloze:([^}]+)\}\}/g, (_m, name: string) => {
    const raw = fieldValue(fields, name);
    return opts.clozeOrd != null ? renderCloze(raw, opts.clozeOrd, opts.side) : raw;
  });
  out = out.replace(/\{\{hint:([^}]+)\}\}/g, (_m, name: string) => {
    const raw = fieldValue(fields, name);
    return opts.side === "front" && opts.clozeOrd != null
      ? renderCloze(raw, opts.clozeOrd, "front")
      : stripHtml(raw);
  });
  out = out.replace(/\{\{text:([^}]+)\}\}/g, (_m, name: string) => stripHtml(fieldValue(fields, name)));
  out = out.replace(/\{\{type:([^}]+)\}\}/g, (_m, name: string) => {
    const cleanName = name.trim();
    if (opts.side === "front") {
      return `<span class="hd-type-target" data-field="${escapeHtml(cleanName)}"></span>`;
    }
    const expected = stripHtml(fieldValue(fields, name));
    return expected ? `<span class="hd-type-expected">${escapeHtml(expected)}</span>` : "";
  });
  out = out.replace(/\{\{([^#/^:{}]+)\}\}/g, (_m, name: string) => fieldValue(fields, name));
  out = resolveMedia(out, opts.mediaLookup);
  return sanitizeHtml(out);
}

// Part 2: LCS Answer Diff, Anki Search AST, CSV/TSV Parser & Smart Card Generator.
// Worker: openrouter/z-ai/glm-5.3:free (oc_04b_search.md)
// Manager audit fixed 6 bugs:
//   1. Removed duplicate/bogus part1 import.
//   2. matchesIs mapped to exact Card/Note fields (state, queue, marked, lapses).
//   3. flag:N now actually compares ctx.card.flag === f.
//   4. prop:ivl mapped to card.interval.
//   5. added:N uses createdAt instead of createdMs.
//   6. generateCardsFromText dropped stateful /g flag; tokenizeGroup handles key:"quoted value".

export interface DiffChar {
  ch: string;
  status: "match" | "missing" | "extra";
}

export function computeAnswerDiff(
  expected: string,
  actual: string,
  caseSensitive = false
): { expectedParts: DiffChar[]; actualParts: DiffChar[]; accuracy: number; exact: boolean } {
  const norm = (s: string) => {
    const t = caseSensitive ? s : s.toLowerCase();
    return t.length > 256 ? t.slice(0, 256) : t;
  };
  const E = norm(expected);
  const A = norm(actual);
  const n = E.length;
  const m = A.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = E[i] === A[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const expectedParts: DiffChar[] = [];
  const actualParts: DiffChar[] = [];
  let i = 0;
  let j = 0;
  let matched = 0;
  while (i < n && j < m) {
    if (E[i] === A[j]) {
      expectedParts.push({ ch: expected[i] ?? E[i], status: "match" });
      actualParts.push({ ch: actual[j] ?? A[j], status: "match" });
      i++;
      j++;
      matched++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      expectedParts.push({ ch: expected[i] ?? E[i], status: "missing" });
      i++;
    } else {
      actualParts.push({ ch: actual[j] ?? A[j], status: "extra" });
      j++;
    }
  }
  while (i < n) expectedParts.push({ ch: expected[i++] ?? "", status: "missing" });
  while (j < m) actualParts.push({ ch: actual[j++] ?? "", status: "extra" });
  const denom = Math.max(n, m, 1);
  const accuracy = Math.round((matched / denom) * 100);
  const exact = n === m && matched === n;
  return { expectedParts, actualParts, accuracy, exact };
}

export interface SearchContext {
  card: Card;
  note: Note;
  deck: Deck;
  noteType?: NoteType;
  nowMs: number;
  todayDayIndex: number;
}

type Predicate = (ctx: SearchContext) => boolean;

function lower(s: string): string {
  return s.toLowerCase();
}

function tokenizeGroup(group: string): Predicate[] {
  const terms: { text: string; negated: boolean }[] = [];
  const re = /(-?)(?:([a-zA-Z]+):"([^"]*)"|"([^"]*)"|(\S+))/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(group)) !== null) {
    const negated = match[1] === "-";
    const text =
      match[2] !== undefined
        ? `${match[2]}:${match[3] ?? ""}`
        : match[3] !== undefined
          ? match[3]
          : match[4] !== undefined
            ? match[4]
            : match[5] ?? "";
    if (!text) continue;
    terms.push({ text, negated });
  }
  return terms.map(({ text, negated }) => {
    const pred = buildTermPredicate(text);
    return negated ? (ctx: SearchContext) => !pred(ctx) : pred;
  });
}

function haystack(ctx: SearchContext): string {
  const fieldText = Object.values(ctx.note.fields ?? {})
    .map((v) => stripHtml(String(v ?? "")))
    .join("\n");
  return [fieldText, (ctx.note.tags ?? []).join(" "), ctx.deck?.name ?? ""].join("\n").toLowerCase();
}

function fieldLookup(ctx: SearchContext, name: string): string | undefined {
  const fields = ctx.note.fields ?? {};
  const key = Object.keys(fields).find((k) => lower(k) === lower(name));
  if (key === undefined) return undefined;
  return stripHtml(String(fields[key] ?? ""));
}

function matchesIs(kind: string, ctx: SearchContext): boolean {
  const c = ctx.card;
  const active =
    c.queue !== "suspended" &&
    c.queue !== "buried_sibling" &&
    c.queue !== "buried_user";
  switch (kind) {
    case "new":
      return c.state === "new";
    case "learn":
    case "learning":
      return c.state === "learning" || c.state === "relearning";
    case "review":
      return c.state === "review";
    case "due":
      return (
        active &&
        ((c.state === "review" && c.due <= ctx.todayDayIndex) ||
          ((c.state === "learning" || c.state === "relearning") && c.due <= ctx.nowMs))
      );
    case "suspended":
      return c.queue === "suspended";
    case "buried":
      return c.queue === "buried_sibling" || c.queue === "buried_user";
    case "leech":
      return c.lapses >= 8 || (ctx.note.tags ?? []).some((t) => lower(t).includes("leech"));
    case "marked":
      return c.marked === true || (ctx.note.tags ?? []).some((t) => lower(t) === "marked");
    default:
      return false;
  }
}

function matchesProp(expr: string, ctx: SearchContext): boolean {
  const m = /^(ivl|lapses|ease|reps)(>=|<=|>|<|=)(.+)$/.exec(expr);
  if (!m) return false;
  const [, prop, op, rawVal] = m;
  const val = Number(rawVal);
  if (Number.isNaN(val)) return false;
  const actual =
    prop === "ivl"
      ? ctx.card.interval
      : prop === "lapses"
        ? ctx.card.lapses
        : prop === "ease"
          ? ctx.card.ease
          : ctx.card.reps;
  if (!Number.isFinite(actual)) return false;
  switch (op) {
    case ">=":
      return actual >= val;
    case "<=":
      return actual <= val;
    case ">":
      return actual > val;
    case "<":
      return actual < val;
    default:
      return actual === val;
  }
}

function buildTermPredicate(term: string): Predicate {
  const colon = term.indexOf(":");
  if (colon > 0) {
    const key = lower(term.slice(0, colon));
    const value = term.slice(colon + 1);
    if (value) {
      switch (key) {
        case "deck":
          return (ctx) => lower(ctx.deck?.name ?? "").includes(lower(value));
        case "tag":
          return (ctx) => (ctx.note.tags ?? []).some((t) => lower(t).includes(lower(value)));
        case "note":
        case "notetype":
          return (ctx) => lower(ctx.noteType?.name ?? "").includes(lower(value));
        case "is":
          return (ctx) => matchesIs(lower(value), ctx);
        case "flag": {
          const f = Number(value);
          return (ctx) => !Number.isNaN(f) && f >= 0 && f <= 7 && ctx.card.flag === f;
        }
        case "prop":
          return (ctx) => matchesProp(lower(value), ctx);
        case "added": {
          const days = Number(value);
          if (Number.isNaN(days)) return () => false;
          return (ctx) => {
            const created = ctx.note.createdAt ?? ctx.card.createdAt;
            if (typeof created !== "number") return false;
            return ctx.nowMs - created <= days * 86_400_000;
          };
        }
        default:
          return (ctx) => {
            const v = fieldLookup(ctx, key);
            return v !== undefined && lower(v).includes(lower(value));
          };
      }
    }
  }
  const needle = lower(term);
  return (ctx) => haystack(ctx).includes(needle);
}

export function matchesSearchQuery(rawQuery: string, ctx: SearchContext): boolean {
  const query = rawQuery.trim();
  if (!query) return true;
  const orGroups = query.split(/\s+OR\s+/i);
  return orGroups.some((group) => {
    const preds = tokenizeGroup(group);
    if (preds.length === 0) return true;
    return preds.every((p) => p(ctx));
  });
}

export function parseDelimited(
  text: string,
  delimiter: "\t" | "," | ";" | "auto" = "auto"
): { rows: string[][]; detectedDelimiter: string } {
  const body = text.replace(/^\uFEFF/, "");
  let sep: string = delimiter === "auto" ? "" : delimiter;
  const lines = body.split(/\r\n|\n|\r/);
  while (lines.length > 0 && /^#(separator|html|tags column)/i.test(lines[0] ?? "")) {
    const header = lines.shift() ?? "";
    const sepMatch = /^#separator:\s*(.+)$/i.exec(header);
    if (sepMatch) {
      const v = sepMatch[1].trim();
      const map: Record<string, string> = { tab: "\t", comma: ",", semicolon: ";" };
      sep = map[lower(v)] ?? v;
    }
  }
  if (!sep) {
    const sample = lines.slice(0, 20).join("\n");
    const counts: Record<string, number> = { "\t": 0, ",": 0, ";": 0 };
    let inQuotes = false;
    for (let i = 0; i < sample.length; i++) {
      const ch = sample[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && ch in counts) counts[ch]++;
    }
    sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "\t";
  }
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    if (row.length > 1 || (row[0] ?? "") !== "") rows.push(row);
    row = [];
  };
  const chars = lines.join("\n");
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (inQuotes) {
      if (ch === '"') {
        if (chars[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === sep) pushField();
    else if (ch === "\n") pushRow();
    else if (ch !== "\r") field += ch;
  }
  if (field !== "" || row.length > 0) pushRow();
  return { rows, detectedDelimiter: sep };
}

export function exportCardsToCsv(
  rows: { deck: string; noteType: string; front: string; back: string; tags: string[] }[],
  delimiter: "\t" | "," = "\t"
): string {
  const esc = (s: string) => {
    const v = String(s ?? "");
    return /["\r\n]/.test(v) || v.includes(delimiter) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const out = rows.map((r) =>
    [r.deck, r.noteType, r.front, r.back, r.tags.join(" ")].map(esc).join(delimiter)
  );
  return out.join("\r\n") + (out.length > 0 ? "\r\n" : "");
}

export function generateCardsFromText(
  rawText: string,
  maxCards = 20
): { kind: "basic" | "cloze"; front: string; back: string; tags: string[] }[] {
  const cards: { kind: "basic" | "cloze"; front: string; back: string; tags: string[] }[] = [];
  const text = rawText.replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const qaRe = /^\s*(?:Q|Question)\s*[:.]\s*(.+?)\s*\n+\s*(?:A|Answer)\s*[:.]\s*(.+)$/i;
  for (let i = 0; i < lines.length && cards.length < maxCards; i++) {
    const line = (lines[i] ?? "").trim();
    if (!line) continue;
    const qa = qaRe.exec(`${line}\n${(lines[i + 1] ?? "").trim()}`);
    if (qa) {
      cards.push({ kind: "basic", front: qa[1], back: qa[2], tags: ["auto"] });
      i++;
      continue;
    }
    const td = /^\s*(.{1,80}?)\s*[:：]\s*(.{2,})\s*$/.exec(line);
    if (td && !/^(https?|ftp)$/i.test(td[1])) {
      cards.push({ kind: "basic", front: td[1].trim(), back: td[2].trim(), tags: ["auto"] });
      continue;
    }
    const dash = /^\s*(.{1,80}?)\s+[-–—]{1,2}\s+(.{2,})\s*$/.exec(line);
    if (dash) {
      cards.push({ kind: "basic", front: dash[1].trim(), back: dash[2].trim(), tags: ["auto"] });
      continue;
    }
  }
  const boldRe = /\*\*([^*]{2,80})\*\*/g;
  const sentenceRe = /[^.!?\n]+[.!?]?/;
  let m: RegExpExecArray | null;
  while (cards.length < maxCards && (m = boldRe.exec(text)) !== null) {
    const term = m[1].trim();
    const start = m.index + m[0].length;
    const window = text.slice(start, start + 200);
    const s = sentenceRe.exec(window);
    const back = s && s[0].trim() ? s[0].trim() : "";
    const full = text.slice(Math.max(0, m.index - 80), start + (back ? back.length : 0));
    const cloze = full.replace(m[0], "{{c1::" + term + "}}").trim();
    cards.push({ kind: "cloze", front: cloze, back: back || term, tags: ["auto", "cloze"] });
  }
  return cards.slice(0, maxCards);
}
