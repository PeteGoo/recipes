// Search, tag filter and sort for the home page. Without JavaScript the page
// is still a full alphabetical list, and the tag chips link to tag pages.

type Pagefind = {
  init?: () => Promise<void>;
  search: (q: string) => Promise<{ results: { data: () => Promise<{ url: string }> }[] } | null>;
};

let pagefind: Promise<Pagefind | null> | undefined;
function loadPagefind(): Promise<Pagefind | null> {
  const url = '/pagefind/pagefind.js';
  pagefind ??= import(/* @vite-ignore */ url)
    .then(async (pf: Pagefind) => {
      await pf.init?.();
      return pf;
    })
    .catch(() => null);
  return pagefind;
}

export function initHome() {
  const list = document.getElementById('cards');
  const input = document.getElementById('q') as HTMLInputElement | null;
  const sort = document.getElementById('sort') as HTMLSelectElement | null;
  const count = document.getElementById('count');
  const empty = document.getElementById('empty');
  if (!list || !input || !sort || !count || !empty) return;

  const cards = [...list.querySelectorAll<HTMLLIElement>('.card')];
  const chips = [...document.querySelectorAll<HTMLAnchorElement>('.chip[data-tag]')];
  const params = new URLSearchParams(location.search);
  let tag = params.get('tag') ?? '';
  let query = params.get('q') ?? '';
  let matches: Set<string> | null = null; // slugs from search, null = no search
  let searchRun = 0;

  input.value = query;
  sort.value = params.get('sort') === 'new' ? 'new' : 'az';

  function render() {
    let shown = 0;
    for (const card of cards) {
      const tags = (card.dataset.tags ?? '').split(' ');
      const visible = (!tag || tags.includes(tag)) && (!matches || matches.has(card.dataset.slug ?? ''));
      card.hidden = !visible;
      if (visible) shown++;
    }
    count!.textContent = String(shown);
    empty!.hidden = shown > 0;
    for (const chip of chips) {
      if (chip.dataset.tag === tag) chip.setAttribute('aria-current', 'true');
      else chip.removeAttribute('aria-current');
    }
    const next = new URLSearchParams();
    if (query) next.set('q', query);
    if (tag) next.set('tag', tag);
    if (sort!.value === 'new') next.set('sort', 'new');
    const qs = next.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  function applySort() {
    const key = sort!.value;
    const ordered = [...cards].sort((a, b) =>
      key === 'new'
        ? Number(b.dataset.time) - Number(a.dataset.time)
        : (a.dataset.title ?? '').localeCompare(b.dataset.title ?? ''),
    );
    list!.append(...ordered);
  }

  async function search() {
    const run = ++searchRun;
    const q = query.trim();
    if (!q) {
      matches = null;
      return render();
    }
    // Instant title match while the index loads, then the full-text result.
    const lower = q.toLowerCase();
    matches = new Set(cards.filter((c) => c.dataset.title?.includes(lower)).map((c) => c.dataset.slug ?? ''));
    render();
    const pf = await loadPagefind();
    if (!pf || run !== searchRun) return;
    const res = await pf.search(q);
    if (!res || run !== searchRun) return;
    const urls = await Promise.all(res.results.map((r) => r.data().then((d) => d.url)));
    if (run !== searchRun) return;
    for (const u of urls) matches.add(new URL(u, location.origin).pathname.replace(/^\/|\/$/g, ''));
    render();
  }

  let timer: number | undefined;
  input.addEventListener('focus', () => void loadPagefind(), { once: true });
  input.addEventListener('input', () => {
    query = input.value;
    clearTimeout(timer);
    timer = window.setTimeout(search, 120);
  });
  sort.addEventListener('change', () => {
    applySort();
    render();
  });
  for (const chip of chips) {
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      tag = chip.dataset.tag === tag ? '' : chip.dataset.tag ?? '';
      render();
    });
  }
  document.querySelector('[data-clear]')?.addEventListener('click', (e) => {
    e.preventDefault();
    tag = '';
    query = input.value = '';
    matches = null;
    render();
  });

  applySort();
  if (query) void search();
  else render();
}
