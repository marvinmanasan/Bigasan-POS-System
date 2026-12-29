import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import "./fonts/fonts.css";
import "./style.css";
import { explain, getLang, setLang, t, tr } from "./i18n";
import { setNative, type Native } from "./native";
import { setVault } from "./session";
import { createTries } from "./tries";
import { createLock, passwordProblem, WrongCode, WrongPassword } from "./vault";
import type { Vault } from "./vault";

// The first screen of the installed app. The records are loaded only after
// the password opened them, so nothing can show behind this screen.

type Lockbox = ReturnType<typeof createLock>;
type Prepared = ReturnType<Lockbox["prepare"]>;
type Step = "new" | "code" | "locked" | "forgot";

function Gate({
  lock,
  exists,
  done,
}: {
  lock: Lockbox;
  exists: boolean;
  done: (vault: Vault) => Promise<void>;
}) {
  const [step, go] = useState<Step>(exists ? "locked" : "new");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [prepared, setPrepared] = useState<Prepared>();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [, relabel] = useState(0);
  const [tries] = useState(() => createTries("password"));
  const [wait, setWait] = useState(tries.wait);
  useEffect(() => {
    if (!wait) return;
    const id = window.setInterval(() => setWait(tries.wait()), 500);
    return () => window.clearInterval(id);
  }, [wait, tries]);

  function open(next: Step) {
    setProblem("");
    setPassword("");
    setAgain("");
    go(next);
  }
  async function run(work: () => Promise<Vault>) {
    if (busy || tries.wait()) return;
    setBusy(true);
    setProblem("");
    try {
      const vault = await work();
      tries.right();
      await done(vault);
    } catch (error) {
      if (error instanceof WrongPassword || error instanceof WrongCode) {
        tries.wrong();
        setWait(tries.wait());
        setPassword("");
      }
      setProblem(explain(error, "Could not open the records. Try again."));
      setBusy(false);
    }
  }
  const newProblem = passwordProblem(password);
  const matches = password === again;
  const newPassword = (
    <>
      <label>
        {t("New password")}
        <input
          type="password"
          autoComplete="new-password"
          autoFocus={step === "new"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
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
      {(!!password || !!again) && (newProblem || (again && !matches)) && (
        <p className="gate-hint" role="status">
          {newProblem ? t(newProblem) : t("The passwords do not match.")}
        </p>
      )}
    </>
  );
  const lastGroup = prepared?.code.slice(-5);
  const submit = (work: () => void) => (event: FormEvent) => {
    event.preventDefault();
    work();
  };
  return (
    <main className="gate">
      <div className="panel gate-card">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Bigasan <span>POS</span>
        </div>
        {step === "new" && (
          <form
            onSubmit={submit(() => {
              if (newProblem || !matches) return;
              setPrepared(lock.prepare());
              setProblem("");
              go("code");
            })}
          >
            <h1>
              <ShieldCheck size={24} /> {t("Protect your shop")}
            </h1>
            <p>
              {t(
                "Choose a password. It locks your sales, stock and credit on this device. You type it each time you open the app.",
              )}
            </p>
            {newPassword}
            <button
              className="btn primary wide"
              disabled={!!newProblem || !matches}
            >
              {t("Next")}
            </button>
          </form>
        )}
        {step === "code" && prepared && (
          <form
            onSubmit={submit(() => {
              if (typed.trim().toUpperCase() !== lastGroup) {
                setProblem(t("That does not match the end of the code."));
                return;
              }
              void run(() => prepared.save(password));
            })}
          >
            <h1>
              <KeyRound size={24} /> {t("Write down your recovery code")}
            </h1>
            <p>
              {t(
                "Write it on paper and keep it at home, not beside this device. It opens your records if you forget the password, and it opens your backup files.",
              )}
            </p>
            <p className="gate-code" data-testid="recovery-code">
              {prepared.code}
            </p>
            <p>
              <strong>
                {t(
                  "If you lose both the password and this code, nobody can open the records. We cannot either.",
                )}
              </strong>
            </p>
            <label>
              {t("Type the last 5 characters of the code")}
              <input
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={5}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setProblem("");
                }}
              />
            </label>
            <button
              className="btn primary wide"
              disabled={busy || typed.trim().length < 5}
            >
              {busy ? t("Opening…") : t("I Wrote It Down")}
            </button>
          </form>
        )}
        {step === "locked" && (
          <form onSubmit={submit(() => void run(() => lock.unlock(password)))}>
            <h1>
              <Lock size={24} /> {t("Your shop is locked")}
            </h1>
            <label>
              {t("Password")}
              <input
                type="password"
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setProblem("");
                }}
              />
            </label>
            <button
              className="btn primary wide"
              disabled={busy || !password || wait > 0}
            >
              {busy ? t("Opening…") : t("Unlock")}
            </button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => open("forgot")}
            >
              {t("Forgot the password?")}
            </button>
          </form>
        )}
        {step === "forgot" && (
          <form
            onSubmit={submit(() => {
              if (newProblem || !matches) return;
              void run(() => lock.recover(code, password));
            })}
          >
            <h1>
              <KeyRound size={24} /> {t("Use the recovery code")}
            </h1>
            <label>
              {t("Recovery code")}
              <input
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            {newPassword}
            <button
              className="btn primary wide"
              disabled={busy || !code || !!newProblem || !matches || wait > 0}
            >
              {busy ? t("Opening…") : t("Set New Password")}
            </button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => open("locked")}
            >
              {t("Go Back")}
            </button>
          </form>
        )}
        {(problem || wait > 0) && (
          <p className="problem" role="alert">
            {wait > 0
              ? tr("Too many wrong tries. Wait {n} seconds.", { n: wait })
              : problem}
          </p>
        )}
        <button
          type="button"
          className="link gate-language"
          onClick={() => {
            setLang(getLang() === "fil" ? "en" : "fil");
            setProblem("");
            relabel((n) => n + 1);
          }}
        >
          {getLang() === "fil" ? "English" : "Filipino"}
        </button>
      </div>
    </main>
  );
}

async function findNative(): Promise<Native> {
  const computer = (window as { bigasan?: Native }).bigasan;
  if (computer) return computer;
  const { phone } = await import("./phone");
  return phone();
}

const root = createRoot(document.getElementById("root")!);
async function start() {
  const native = await findNative();
  setNative(native);
  const lock = createLock(native.deviceSecret);
  const exists = await lock.exists();
  root.render(
    <StrictMode>
      <Gate
        lock={lock}
        exists={exists}
        done={async (vault) => {
          setVault(vault);
          root.unmount();
          await import("./main");
          (await import("./guard")).startGuard();
        }}
      />
    </StrictMode>,
  );
}
start().catch(() => {
  // Without its protection the app must not open the records.
  root.render(
    <div className="loading" role="alert">
      {t(
        "The app could not start its protection. Close it and open it again. Your records were not changed.",
      )}
    </div>,
  );
});
