// Ingredient ticks (remembered per recipe on this device), a servings stepper
// that rescales ingredient amounts, and a keep-screen-on button. All degrade
// quietly: without JavaScript the page shows the recipe as written, ticks
// still work without storage, and the screen button only appears where the
// Wake Lock API exists.

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__recipes_probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function initTicks(slug: string) {
  const boxes = [...document.querySelectorAll<HTMLInputElement>('input.tick')];
  const reset = document.getElementById('reset') as HTMLButtonElement | null;
  if (!boxes.length || !reset) return;
  const store = storage();
  const key = `ticks:${slug}`;

  let saved: string[] = [];
  try {
    saved = JSON.parse(store?.getItem(key) ?? '[]');
  } catch {
    saved = [];
  }
  for (const b of boxes) b.checked = saved.includes(b.dataset.key ?? '');

  const update = () => {
    const ticked = boxes.filter((b) => b.checked).map((b) => b.dataset.key ?? '');
    reset.hidden = ticked.length === 0;
    try {
      if (ticked.length) store?.setItem(key, JSON.stringify(ticked));
      else store?.removeItem(key);
    } catch {
      /* storage full or blocked: ticks still work for this visit */
    }
  };
  for (const b of boxes) b.addEventListener('change', update);
  reset.addEventListener('click', () => {
    for (const b of boxes) b.checked = false;
    update();
    boxes[0]?.focus();
  });
  update();
}

function initWakeLock() {
  const button = document.getElementById('wake') as HTMLButtonElement | null;
  if (!button || !('wakeLock' in navigator)) return;
  button.hidden = false;
  let lock: WakeLockSentinel | null = null;
  let wanted = false;

  const show = () => button.setAttribute('aria-pressed', String(wanted && lock !== null));
  const acquire = async () => {
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => {
        lock = null;
        show();
      });
    } catch {
      lock = null; // e.g. battery saver; the button stays off
      wanted = false;
    }
    show();
  };

  button.addEventListener('click', async () => {
    wanted = !wanted;
    if (wanted) await acquire();
    else {
      await lock?.release();
      lock = null;
      show();
    }
  });
  // The browser drops the lock when the tab is hidden; take it back on return.
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible' && !lock) void acquire();
  });
}

const GLYPHS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };

/**
 * Writes a scaled amount the way a recipe would: grams and millilitres to a
 * sensible round number, kilograms and litres to two decimal places, spoons
 * and cups to the nearest quarter, and counts (garlic cloves, lemons) to the
 * nearest half, or whole number from 3 up.
 */
export function formatAmount(v: number, unit: string): string {
  if (unit === 'g' || unit === 'ml' || unit === 'mL') {
    if (v >= 100) return String(Math.round(v / 5) * 5);
    if (v >= 10) return String(Math.round(v));
    return String(Math.max(0.5, Math.round(v * 2) / 2));
  }
  if (unit === 'kg' || unit === 'l' || unit === 'L') {
    return String(Math.max(0.05, Math.round(v * 20) / 20));
  }
  const step = unit ? (v >= 4 ? 0.5 : 0.25) : v >= 3 ? 1 : 0.5;
  const r = Math.max(step, Math.round(v / step) * step);
  const whole = Math.floor(r);
  const glyph = GLYPHS[String(r - whole)] ?? '';
  return `${whole || ''}${glyph}`;
}

function initServings(slug: string) {
  const box = document.querySelector<HTMLElement>('.serves[data-base]');
  const out = document.getElementById('serves');
  const fewer = document.getElementById('fewer') as HTMLButtonElement | null;
  const more = document.getElementById('more') as HTMLButtonElement | null;
  const word = document.getElementById('serves-word');
  const back = document.getElementById('serves-reset') as HTMLButtonElement | null;
  const base = Number(box?.dataset.base);
  if (!box || !out || !fewer || !more || !word || !back || !(base > 0)) return;

  const amounts = [...document.querySelectorAll<HTMLElement>('.part-ingredients .q')].map((el) => ({
    el,
    text: el.textContent ?? '',
    values: (el.dataset.q ?? '').split('|').map(Number),
    unit: el.dataset.unit ?? '',
  }));
  const heading = document.querySelector('.part-ingredients h2');
  const note = document.createElement('p');
  note.className = 'scale-note';
  note.hidden = true;
  heading?.after(note);

  const store = storage();
  const key = `serves:${slug}`;
  let n = Number(store?.getItem(key)) || base;

  const show = () => {
    out.textContent = String(n);
    word.textContent = n === 1 ? 'serving' : 'servings';
    fewer.disabled = n <= 1;
    more.disabled = n >= 99;
    back.hidden = n === base;
    const factor = n / base;
    for (const a of amounts) {
      a.el.textContent =
        factor === 1 ? a.text : a.values.map((v) => formatAmount(v * factor, a.unit)).join('–');
      a.el.classList.toggle('scaled', factor !== 1);
    }
    note.hidden = factor === 1;
    note.textContent = `Amounts scaled for ${n}. The method still describes the original ${base}.`;
    try {
      if (n === base) store?.removeItem(key);
      else store?.setItem(key, String(n));
    } catch {
      /* storage blocked: the scaling still works for this visit */
    }
  };

  fewer.hidden = more.hidden = false;
  fewer.addEventListener('click', () => {
    n = Math.max(1, n - 1);
    show();
  });
  more.addEventListener('click', () => {
    n = Math.min(99, n + 1);
    show();
  });
  back.addEventListener('click', () => {
    n = base;
    show();
    more.focus();
  });
  show();
}

export function initRecipe() {
  const slug = document.querySelector<HTMLElement>('.recipe')?.dataset.slug;
  if (!slug) return;
  initTicks(slug);
  initServings(slug);
  initWakeLock();
}
