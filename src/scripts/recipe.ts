// Ingredient ticks (remembered per recipe on this device) and a keep-screen-on
// button. Both degrade quietly: ticks still work without storage, and the
// button only appears where the Wake Lock API exists.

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

export function initRecipe() {
  const slug = document.querySelector<HTMLElement>('.recipe')?.dataset.slug;
  if (!slug) return;
  initTicks(slug);
  initWakeLock();
}
