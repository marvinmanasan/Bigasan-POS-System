/** Free wrong tries before the first wait. */
const free = 5;
const firstWait = 30_000;
const longestWait = 15 * 60_000;
type Count = { wrong: number; until: number };

/** Slows down guessing. The count survives closing and reopening the app. */
export function createTries(name: string, storage: Storage = localStorage) {
  const key = "bigasan-pos.tries." + name;
  const read = (): Count => {
    try {
      const saved = JSON.parse(storage.getItem(key) ?? "") as Count;
      if (Number.isFinite(saved.wrong) && Number.isFinite(saved.until))
        return saved;
    } catch {
      // No wrong tries yet.
    }
    return { wrong: 0, until: 0 };
  };
  const write = (next: Count) => {
    try {
      storage.setItem(key, JSON.stringify(next));
    } catch {
      // The slow password check still limits guessing.
    }
  };
  return {
    /** Seconds until the next try. */
    wait(now = Date.now()) {
      const { wrong, until } = read();
      if (until - now > longestWait) {
        // The clock was set back. Do not lock the owner out until it catches up.
        write({ wrong, until: now + longestWait });
        return longestWait / 1000;
      }
      return Math.ceil(Math.max(0, until - now) / 1000);
    },
    wrong(now = Date.now()) {
      const wrong = read().wrong + 1;
      const wait =
        wrong < free
          ? 0
          : Math.min(longestWait, firstWait * 2 ** (wrong - free));
      write({ wrong, until: now + wait });
    },
    right: () => write({ wrong: 0, until: 0 }),
  };
}
