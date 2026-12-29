import { useState, useSyncExternalStore, type FormEvent } from "react";
import { FolderOpen, KeyRound, Lock } from "lucide-react";
import { stamp } from "./format";
import {
  getBackupStatus,
  lockAfter,
  lockChoices,
  lockNow,
  onBackup,
  setLockAfter,
} from "./guard";
import { explain, t, tr } from "./i18n";
import { getNative } from "./native";
import { openedVault } from "./session";
import { createTries } from "./tries";
import { passwordProblem, WrongPassword } from "./vault";

/** Settings of the lock. Shown in the installed app only. */
export default function AppLock({
  guard,
}: {
  guard: (then: () => void) => void;
}) {
  const vault = openedVault()!;
  const native = getNative()!;
  const backup = useSyncExternalStore(onBackup, getBackupStatus);
  const [after, setAfter] = useState(lockAfter);
  const [form, setForm] = useState<"" | "password" | "code">("");
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [tries] = useState(() => createTries("password"));

  function open(which: typeof form) {
    setForm(which);
    setOld("");
    setNext("");
    setAgain("");
    setCode("");
    setMessage("");
    setProblem("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const wait = tries.wait();
    if (wait) {
      setProblem(tr("Too many wrong tries. Wait {n} seconds.", { n: wait }));
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      if (form === "code") {
        await vault.confirm(old);
        setCode(vault.code());
      } else {
        await vault.changePassword(old, next);
        open("");
        setMessage(t("Password changed"));
      }
      tries.right();
    } catch (error) {
      if (error instanceof WrongPassword) tries.wrong();
      setProblem(explain(error, "Could not save."));
    } finally {
      setOld("");
      setBusy(false);
    }
  }
  const newProblem = form === "password" && !!next && passwordProblem(next);
  return (
    <div className="app-lock">
      <h2>
        <Lock size={20} /> {t("App Lock")}
      </h2>
      <p>
        {t(
          "The records on this device are encrypted. The app locks when nobody uses it.",
        )}
      </p>
      <div className="choices" role="group" aria-label={t("Lock after")}>
        {lockChoices.map((minutes) => (
          <button
            key={minutes}
            className={"btn " + (after === minutes ? "primary" : "secondary")}
            aria-pressed={after === minutes}
            onClick={() => {
              setLockAfter(minutes);
              setAfter(minutes);
            }}
          >
            {tr("{n} minutes", { n: minutes })}
          </button>
        ))}
        <button className="btn secondary" onClick={lockNow}>
          <Lock size={18} />
          {t("Lock Now")}
        </button>
      </div>
      {form === "" ? (
        <div className="choices mt">
          <button
            className="btn secondary"
            onClick={() => guard(() => open("password"))}
          >
            {t("Change Password")}
          </button>
          <button
            className="btn secondary"
            onClick={() => guard(() => open("code"))}
          >
            <KeyRound size={18} />
            {t("Show Recovery Code")}
          </button>
        </div>
      ) : code ? (
        <div className="notice mt">
          <p className="gate-code">{code}</p>
          <p>{t("Write it on paper. Do not take a photo of it.")}</p>
          <div className="choices">
            <button className="btn secondary" onClick={() => open("")}>
              {t("Hide Code")}
            </button>
          </div>
        </div>
      ) : (
        <form className="settings-form" onSubmit={(e) => void submit(e)}>
          <label>
            {t("Current password")}
            <input
              type="password"
              autoFocus
              autoComplete="current-password"
              value={old}
              onChange={(e) => setOld(e.target.value)}
            />
          </label>
          {form === "password" && (
            <>
              <label>
                {t("New password")}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                />
              </label>
              <label>
                {t("Repeat password")}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={again}
                  onChange={(e) => setAgain(e.target.value)}
                />
              </label>
              {(newProblem || (!!again && next !== again)) && (
                <p className="pin-hint">
                  {newProblem
                    ? t(newProblem)
                    : t("The passwords do not match.")}
                </p>
              )}
            </>
          )}
          <div className="choices">
            <button
              className="btn primary"
              disabled={
                busy ||
                !old ||
                (form === "password" &&
                  (!next || !!newProblem || next !== again))
              }
            >
              {form === "password" ? t("Change Password") : t("Show Code")}
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => open("")}
            >
              {t("Go Back")}
            </button>
          </div>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <hr />
      <h2>{t("Automatic Backup")}</h2>
      <p>
        {backup.failed
          ? t("The last backup file could not be saved. The app tries again.")
          : backup.at
            ? tr("Last saved {date}. One encrypted file per day.", {
                date: stamp(backup.at),
              })
            : t("The first backup file is saved in a moment.")}{" "}
        {t(
          "Copy these files to a USB often. They help if this device breaks or is stolen.",
        )}
      </p>
      {native.showBackups && (
        <button
          className="btn secondary"
          onClick={() => void native.showBackups!()}
        >
          <FolderOpen size={18} />
          {t("Open Backup Folder")}
        </button>
      )}
    </div>
  );
}
