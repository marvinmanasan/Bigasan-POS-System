import { useState } from "react";
import { CloudDownload, KeyRound } from "lucide-react";
import {
  canRecover,
  issueCode,
  readBackup,
  recover,
  cloudConfigured,
} from "./store";
import type { State } from "./ledger";
import type { Backup } from "./backup";
import { stamp, kg } from "./format";

export default function Recovery({
  state,
  done,
}: {
  state: State;
  done: () => void;
}) {
  const [mode, setMode] = useState<"closed" | "create" | "restore">("closed");
  const [code, setCode] = useState("");
  const [backup, preview] = useState<Backup>();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  function open(next: typeof mode) {
    setCode("");
    preview(undefined);
    fail("");
    setMode(next);
  }
  async function run(work: () => Promise<void>) {
    setBusy(true);
    fail("");
    try {
      await work();
    } catch (e) {
      fail(
        e instanceof Error
          ? e.message
          : "Could not reach the backup. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!cloudConfigured)
    return <p>Set up online saving to recover records on another device.</p>;
  return (
    <div className="recovery">
      <h2>Backup & Recovery</h2>
      {mode === "closed" ? (
        <>
          <p>
            Keep a private code outside this device. It opens the latest online
            copy if you lose this browser.
          </p>
          <div className="choices">
            <button className="btn secondary" onClick={() => open("create")}>
              <KeyRound />
              Recovery Code
            </button>
            <button className="btn secondary" onClick={() => open("restore")}>
              <CloudDownload />
              Recover Records
            </button>
          </div>
        </>
      ) : mode === "create" ? (
        code ? (
          <>
            <p>
              Save this code in a password manager now. Anyone with it can read
              this demo. It will disappear when you leave.
            </p>
            <input
              readOnly
              aria-label="Private recovery code"
              value={code}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="choices">
              <button
                className="btn secondary"
                onClick={() =>
                  void run(async () => {
                    await navigator.clipboard.writeText(code);
                    setCopied(true);
                  })
                }
              >
                {copied ? "Copied" : "Copy Code"}
              </button>
              <button className="btn primary" onClick={() => open("closed")}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              Creating a code replaces any previous code for this online copy.
              Save the new one right away.
            </p>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  setCopied(false);
                  setCode(await issueCode());
                })
              }
            >
              Create New Code
            </button>
          </>
        )
      ) : !canRecover() ? (
        <p>
          This browser already has records. To keep them safe, open the demo in
          a fresh browser profile and recover there.
        </p>
      ) : (
        <>
          <p>
            Use a fresh browser and stop selling on the old device. Only records
            saved online can be recovered.
          </p>
          <label>
            Recovery code
            <input
              autoComplete="off"
              type="password"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                preview(undefined);
                fail("");
              }}
              disabled={busy}
            />
          </label>
          {backup ? (
            <>
              <p>
                Saved {stamp(Date.parse(backup.savedAt))} ·{" "}
                {backup.state.sales.length} receipts ·{" "}
                {kg(backup.state.rice.reduce((n, r) => n + r.stock, 0))} of rice
              </p>
              <p>
                Replace the sample records here? After recovery, create a code
                for this browser’s online copy.
              </p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    try {
                      await recover(code, backup, state);
                      done();
                    } finally {
                      preview(undefined);
                    }
                  })
                }
              >
                Confirm Recovery
              </button>
            </>
          ) : (
            <button
              className="btn primary"
              disabled={busy || !code}
              onClick={() =>
                void run(async () => preview(await readBackup(code)))
              }
            >
              Preview Backup
            </button>
          )}
        </>
      )}
      {mode !== "closed" && !(mode === "create" && code) && (
        <button
          className="btn secondary"
          disabled={busy}
          onClick={() => open("closed")}
        >
          Cancel
        </button>
      )}
      {busy && <p role="status">Checking online copy…</p>}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
    </div>
  );
}
