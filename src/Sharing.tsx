import { useState, type FormEvent } from "react";
import { MonitorSmartphone } from "lucide-react";
import {
  forgetAccount,
  joinShop,
  leaveShop,
  openAccount,
  unlockCopy,
} from "./store";
import type { LockedCopy, ShopCopy } from "./shopCloud";
import type { State } from "./ledger";
import { explain, t, tr } from "./i18n";
import { isDemo, unnamed } from "./mode";

type Step =
  | { kind: "start" }
  | { kind: "form"; isNew: boolean }
  | { kind: "code"; email: string; copy: LockedCopy }
  | { kind: "confirm"; email: string; copy: ShopCopy | null; code?: string }
  | { kind: "leave" };

/** Sign-in for a shop that the phone and the computer use together. */
export default function Sharing({
  state,
  status,
  email,
  guard,
  done,
}: {
  state: State;
  status: string;
  email?: string;
  guard: (then: () => void) => void;
  done: (text: string) => void;
}) {
  const [step, go] = useState<Step>({ kind: "start" });
  const [address, setAddress] = useState(email ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const signedOut = status.endsWith("Sign in again");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(explain(error, "Could not connect. Try again."));
    } finally {
      setBusy(false);
    }
  }
  function open(next: Step) {
    setProblem("");
    setPassword("");
    go(next);
  }
  function submit(event: FormEvent, isNew: boolean) {
    event.preventDefault();
    const account = address.trim().toLowerCase();
    void run(async () => {
      const copy = await openAccount(account, password, isNew);
      if (email) return open({ kind: "start" });
      if (!copy || !("sealed" in copy.state))
        return open({
          kind: "confirm",
          email: account,
          copy: copy as ShopCopy | null,
        });
      // Encrypted. This device can open it only if it has the same code.
      const locked = copy as LockedCopy;
      open(
        await unlockCopy(locked).then(
          (opened) => ({ kind: "confirm", email: account, copy: opened }),
          () => ({ kind: "code", email: account, copy: locked }),
        ),
      );
    });
  }
  const goBack = (
    <button
      type="button"
      className="btn secondary"
      disabled={busy}
      onClick={() => {
        void forgetAccount();
        open({ kind: "start" });
      }}
    >
      {t("Go Back")}
    </button>
  );

  const form = (isNew: boolean) => (
    <form className="settings-form" onSubmit={(e) => submit(e, isNew)}>
      <label>
        {t("Email")}
        <input
          required
          type="email"
          autoComplete="username"
          value={address}
          readOnly={!!email}
          onChange={(e) => setAddress(e.target.value)}
        />
      </label>
      <label>
        {t("Password")}
        <input
          required
          type="password"
          minLength={isNew ? 8 : undefined}
          autoComplete={isNew ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {isNew && (
        <p className="pin-hint">
          {t(
            "At least 8 characters. Write it down, because you need it on the other device.",
          )}
        </p>
      )}
      <div className="choices">
        <button className="btn primary" disabled={busy}>
          {isNew ? t("Create Account") : t("Sign In")}
        </button>
        {!email && (
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={() => open({ kind: "start" })}
          >
            {t("Go Back")}
          </button>
        )}
      </div>
    </form>
  );

  return (
    <div className="sharing">
      <h2>
        <MonitorSmartphone size={20} /> {t("Use Phone and Computer Together")}
      </h2>
      {step.kind === "leave" ? (
        <>
          <p>
            {t(
              isDemo
                ? "The shop stays online and on your other devices. This device goes back to the sample records."
                : "The shop stays online and on your other devices. This device starts empty again.",
            )}
          </p>
          <div className="choices">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => open({ kind: "start" })}
            >
              {t("Go Back")}
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await leaveShop();
                  done("Sharing stopped");
                })
              }
            >
              {t("Yes, Stop Sharing")}
            </button>
          </div>
        </>
      ) : step.kind === "code" ? (
        <form
          className="settings-form"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              const copy = await unlockCopy(step.copy, code);
              open({ kind: "confirm", email: step.email, copy, code });
              setCode("");
            });
          }}
        >
          <p className="pin-hint">
            {t(
              "This shop is encrypted. Type the recovery code of the device that started it. That code then also works for this device.",
            )}
          </p>
          <label>
            {t("Recovery code")}
            <input
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <div className="choices">
            <button className="btn primary" disabled={busy}>
              {t("Next")}
            </button>
            {goBack}
          </div>
        </form>
      ) : step.kind === "confirm" ? (
        <>
          <p>
            <strong>
              {step.copy
                ? t("Open your shop on this device?")
                : t("Put the records of this device online?")}
            </strong>
          </p>
          <p>
            {step.copy
              ? tr(
                  "The records of {shop} will replace the {receipts} receipts on this device. Save a backup file first if you need them.",
                  {
                    shop: step.copy.state.shop?.name ?? unnamed,
                    receipts: state.sales.length,
                  },
                )
              : tr(
                  "This account has no shop yet. It will start with the {receipts} receipts on this device.",
                  { receipts: state.sales.length },
                )}
          </p>
          <div className="choices">
            {goBack}
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await joinShop(step.email, step.copy, step.code);
                  done("This device now shares your shop");
                })
              }
            >
              {step.copy ? t("Open My Shop") : t("Share This Shop")}
            </button>
          </div>
        </>
      ) : email ? (
        <>
          <p>{tr("This device shares records as {email}.", { email })}</p>
          {signedOut ? (
            <>
              <p>{t("Sign in again so this device can send its records.")}</p>
              {form(false)}
            </>
          ) : (
            <>
              <p>
                {t(
                  "On your other device, open Settings here in the app and choose Sign In with this email.",
                )}
              </p>
              <button
                className="btn secondary"
                onClick={() => guard(() => open({ kind: "leave" }))}
              >
                {t("Stop Sharing on This Device")}
              </button>
            </>
          )}
        </>
      ) : step.kind === "form" ? (
        form(step.isNew)
      ) : (
        <>
          <p>
            {t(
              "Sign in with the same email on each device. Sales, stock and credit then show on all of them. You can still sell without internet.",
            )}
          </p>
          <div className="choices">
            <button
              className="btn primary"
              onClick={() => guard(() => open({ kind: "form", isNew: true }))}
            >
              {t("Create Account")}
            </button>
            <button
              className="btn secondary"
              onClick={() => guard(() => open({ kind: "form", isNew: false }))}
            >
              {t("Sign In")}
            </button>
          </div>
        </>
      )}
      {busy && <p role="status">{t("Connecting…")}</p>}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
