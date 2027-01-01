/** Fetch an itinerary URL and try to extract SS list */
export interface ParsedSS {
  name: string;  // e.g. "SS1 多久A"
  time: string;  // e.g. "09:30"
}

export async function fetchAndParse(url: string): Promise<ParsedSS[]> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      Accept: 'text/html,application/xhtml+xml,*/*',
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  return parseHTML(html);
}

function stripHTML(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Try several regex strategies to find SS entries with times */
function parseHTML(html: string): ParsedSS[] {
  const text = stripHTML(html);

  // Strategy 1: "SS1 ステージ名 09:30" or "SS01 ステージ名 09:30"
  const results: ParsedSS[] = [];
  const p1 = /\bSS\s*0*(\d{1,2})\s+([^\d][^0-9:]{2,24}?)\s+(\d{1,2}:\d{2})\b/g;
  for (const m of text.matchAll(p1)) {
    results.push({ name: `SS${m[1].padStart(2,'0')} ${m[2].trim()}`, time: m[3] });
  }
  if (results.length) return dedup(results);

  // Strategy 2: time appears before SS label  "09:30 SS1 ステージ名"
  const p2 = /\b(\d{1,2}:\d{2})\s+SS\s*0*(\d{1,2})\s+([^\d][^0-9:\n]{2,24})/g;
  for (const m of text.matchAll(p2)) {
    results.push({ name: `SS${m[2].padStart(2,'0')} ${m[3].trim()}`, time: m[1] });
  }
  if (results.length) return dedup(results);

  // Strategy 3: minimal — just "SS1" and nearest time
  const p3 = /\bSS\s*0*(\d{1,2})\b[\s\S]{0,60}?(\d{1,2}:\d{2})/g;
  for (const m of text.matchAll(p3)) {
    results.push({ name: `SS${m[1].padStart(2,'0')}`, time: m[2] });
  }
  return dedup(results);
}

function dedup(list: ParsedSS[]): ParsedSS[] {
  const seen = new Set<string>();
  return list.filter(e => {
    const k = e.name.slice(0, 4);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
