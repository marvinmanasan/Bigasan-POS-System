import { useState } from "react";
import { WandSparkles } from "lucide-react";
import { hasSamples } from "./demoData";
import { t } from "./i18n";
import { isDemo } from "./mode";
import { getSnapshot } from "./store";

/**
 * Fills the form it sits in with fictional values. It saves nothing: whoever
 * demonstrates still taps the real button. It hides once the shop has its own
 * records, so samples never mix with them.
 */
export default function DemoFill({
  fill,
}: {
  /** Fills the fields. A returned text tells what was filled in. */
  fill: () => string | void;
}) {
  const [note, setNote] = useState("");
  const { state } = getSnapshot();
  if (!isDemo || !state || !hasSamples(state)) return null;
  return (
    <div className="demo-fill no-print">
      <button type="button" onClick={() => setNote(fill() ?? "")}>
        <WandSparkles size={18} aria-hidden="true" />
        {t("Fill Demo Data")}
      </button>
      <span aria-live="polite">{note}</span>
    </div>
  );
}
