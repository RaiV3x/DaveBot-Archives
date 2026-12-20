// The mainland server's December dates apply even on a device in another time zone.
const offset = 8 * 3_600_000;
const day = 86_400_000;
export function isChristmas(now) {
  const date = new Date(now + offset);
  return date.getUTCMonth() === 11 && date.getUTCDate() >= 20 && date.getUTCDate() <= 28;
}

export function observeChristmas(apply) {
  let timer;
  let previous;
  function sync() {
    window.clearTimeout(timer);
    const now = Date.now();
    const active = isChristmas(now);
    if (active !== previous) {
      previous = active;
      apply(active);
    }
    timer = window.setTimeout(sync, day - (now + offset) % day);
  }
  sync();
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('pageshow', sync);
    document.removeEventListener('visibilitychange', sync);
  };
}
