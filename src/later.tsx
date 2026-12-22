import { useEffect, useState, type ComponentType } from "react";
import { t } from "./i18n";

const waiting: (() => Promise<unknown>)[] = [];

/**
 * A screen kept out of the first download, so the app opens sooner. Once it
 * is loaded it renders at once, without a loading step in between.
 */
export function later<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
) {
  let Ready: ComponentType<P> | undefined;
  let loading: Promise<void> | undefined;
  const get = () =>
    (loading ??= load().then(
      (module) => {
        Ready = module.default;
      },
      (error: unknown) => {
        loading = undefined;
        throw error;
      },
    ));
  waiting.push(get);
  return function Later(props: P) {
    const [, show] = useState(0);
    const [failed, fail] = useState(false);
    useEffect(() => {
      if (Ready) return;
      let open = true;
      get().then(
        () => open && show(1),
        () => open && fail(true),
      );
      return () => {
        open = false;
      };
    }, []);
    if (Ready) return <Ready {...props} />;
    // A newer version can replace the files of a tab that stayed open.
    return failed ? (
      <div className="empty" role="alert">
        <p>{t("This screen could not open. Reload the app to continue.")}</p>
        <button
          className="btn primary"
          onClick={() => window.location.reload()}
        >
          {t("Reload")}
        </button>
      </div>
    ) : (
      <p className="empty" role="status">
        {t("Opening…")}
      </p>
    );
  };
}

/** Loads every remaining screen, so the next tap never waits. */
export function loadRest() {
  // A failure here is harmless: opening the screen tries again.
  for (const get of waiting) get().catch(() => {});
}
