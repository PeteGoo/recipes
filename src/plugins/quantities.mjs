// Finds the amounts in an ingredient line that should change when the number
// of servings changes, and wraps each in <span class="q" data-q="…">.
//
// An amount is scaled when it starts the line ("2 garlic cloves"), has a unit
// after it ("415ml", "1 tbsp"), or follows "or" or a comma ("2 small (or 1
// large)"). Temperatures, percentages, ratios, lengths, times, "per person"
// and "of about" sizes, and pack sizes after × ("1 × 400g tin") are left alone.

const FRACTIONS = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 };
const NUM = String.raw`(?:\d+(?:\.\d+)?(?:\s?[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])`;
const AMOUNT = new RegExp(`(${NUM})(?:\\s?[–-]\\s?(${NUM}))?`, 'g');
const UNIT = /^\s?(kg|g|ml|mL|l|L|tsp|tbsp|cups?|oz|lb)(?![A-Za-z])/;
const NOT_SCALED_AFTER = /^[\s-]?(°|%|:|\/|cm\b|mm\b|mins?\b|minutes?\b|hours?\b|hrs?\b|inch|per\b)/;

export function parseNumber(s) {
  const m = /^(\d+(?:\.\d+)?)?\s?([½¼¾⅓⅔⅛])?$/.exec(s.trim());
  if (!m || (!m[1] && !m[2])) return NaN;
  return (m[1] ? Number(m[1]) : 0) + (m[2] ? FRACTIONS[m[2]] : 0);
}

/** Splits one text value into text and quantity nodes. */
export function splitAmounts(value, atStart) {
  const out = [];
  let last = 0;
  const lead = value.length - value.trimStart().length;
  for (const m of value.matchAll(AMOUNT)) {
    const start = m.index;
    const end = start + m[0].length;
    const before = value.slice(0, start);
    const after = value.slice(end);
    if (/[A-Za-z0-9.]$/.test(before)) continue; // part of a word or number
    if (/[×x≈]\s?$/.test(before) || /\bof( about)?\s$/i.test(before)) continue;
    const unitMatch = UNIT.exec(after);
    const unit = unitMatch?.[1] ?? '';
    if (NOT_SCALED_AFTER.test(unitMatch ? after.slice(unitMatch[0].length) : after)) continue;
    const first = atStart && start === lead;
    if (!(first || unit || /(\bor|,)\s$/.test(before))) continue;
    const a = parseNumber(m[1]);
    const b = m[2] ? parseNumber(m[2]) : NaN;
    if (!Number.isFinite(a) || a <= 0) continue;
    if (start > last) out.push({ type: 'text', value: value.slice(last, start) });
    out.push({
      type: 'element',
      tagName: 'span',
      properties: { className: ['q'], dataQ: Number.isFinite(b) ? `${a}|${b}` : String(a), dataUnit: unit },
      children: [{ type: 'text', value: m[0] }],
    });
    last = end;
  }
  if (last < value.length) out.push({ type: 'text', value: value.slice(last) });
  return out;
}

/** Marks amounts in an ingredient's content nodes (text inside bold etc. included). */
export function markQuantities(nodes) {
  let atStart = true;
  const walk = (list) =>
    list.flatMap((node) => {
      if (node.type === 'text') {
        const parts = splitAmounts(node.value, atStart);
        if (node.value.trim()) atStart = false;
        return parts;
      }
      if (node.type === 'element' && node.tagName !== 'a' && node.tagName !== 'code') {
        node.children = walk(node.children ?? []);
      } else if (node.type === 'element') {
        atStart = false;
      }
      return [node];
    });
  return walk(nodes);
}
