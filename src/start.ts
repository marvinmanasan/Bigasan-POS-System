const key = "bigasan-pos.start";
export const startPages = ["Home", "Sell Rice"] as const;
export type StartPage = (typeof startPages)[number];

/** The screen this device opens on. */
export function startPage(): StartPage {
  try {
    return localStorage.getItem(key) === "Sell Rice" ? "Sell Rice" : "Home";
  } catch {
    return "Home";
  }
}

export function setStartPage(page: StartPage) {
  try {
    localStorage.setItem(key, page);
  } catch {
    // The app still works if the browser blocks saving preferences.
  }
}
