import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import type { Backup } from "./backup";
import { download } from "./csv";
import { backupFile, readBackupFile } from "./file";
import { day, kg, stamp } from "./format";
import { explain, t, tr } from "./i18n";
import type { State } from "./ledger";

export default function BackupFile({
  state,
  guard,
  load,
}: {
  state: State;
  guard: (then: () => void) => void;
  load: (backup: Backup) => Promise<void>;
}) {
  const [backup, setBackup] = useState<Backup>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  async function choose(file: File | undefined) {
    setBackup(undefined);
    setError("");
    if (!file) return;
    try {
      setBackup(readBackupFile(await file.text()));
    } catch (reason) {
      setError(explain(reason, "Could not read this file."));
    }
  }
  async function confirm() {
    if (!backup) return;
    setBusy(true);
    setError("");
    try {
      await load(backup);
    } catch (reason) {
      setError(explain(reason, "Could not save. Try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>{t("Backup File")}</h2>
      <p>
        {t(
          "Save all records to one file and keep it on a USB or another phone. Anyone with the file can read the records.",
        )}
      </p>
      <div className="choices">
        <button
          className="btn secondary"
          onClick={() =>
            guard(() =>
              download(
                `bigasan-backup-${day(Date.now())}.json`,
                backupFile(state),
                "application/json",
              ),
            )
          }
        >
          <Download size={18} />
          {t("Save Backup File")}
        </button>
        <button
          className="btn secondary"
          onClick={() => guard(() => picker.current?.click())}
        >
          <Upload size={18} />
          {t("Open Backup File")}
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label={t("Open Backup File")}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            // Allow picking the same file again.
            event.target.value = "";
          }}
        />
      </div>
      {backup && (
        <div className="notice" role="status">
          <strong>{backup.state.shop?.name}</strong>
          <p>
            {tr("Saved {date} · {receipts} receipts · {weight} of rice", {
              date: stamp(Date.parse(backup.savedAt)),
              receipts: backup.state.sales.length,
              weight: kg(backup.state.rice.reduce((n, r) => n + r.stock, 0)),
            })}
          </p>
          <p>
            {t(
              "Loading this file replaces every record on this device. This cannot be undone.",
            )}
          </p>
          <div className="choices">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => setBackup(undefined)}
            >
              {t("Go Back")}
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() => guard(() => void confirm())}
            >
              {t("Replace Records")}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
    </>
  );
}
