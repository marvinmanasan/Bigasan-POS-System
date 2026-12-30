import { Suspense, useState, type ComponentType, type FormEvent } from "react";
import {
  Languages,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Store,
  Wheat,
} from "lucide-react";
import BackupFile from "./BackupFile";
import DemoFill from "./DemoFill";
import { samplePin, sampleShop } from "./demoData";
import Recovery from "./Recovery";
import Sharing from "./Sharing";
import { setStartPage, startPage, startPages, type StartPage } from "./start";
import type { Backup } from "./backup";
import { cloudConfigured, guestCopy, sync } from "./store";
import { explain, getLang, setLang, t, tr, type Lang } from "./i18n";
import { isDemo, unnamed } from "./mode";
import { hashPin, validPin } from "./pin";
import type { Action, Shop, State } from "./ledger";

export default function Settings({
  state,
  status,
  email,
  joined,
  submit,
  guard,
  stock,
  reset,
  setup,
  AppLock,
  load,
  recovered,
  relabel,
}: {
  state: State;
  status: string;
  /** The account, while this device shares a shop. */
  email?: string;
  joined: (text: string) => void;
  submit: (action: Action) => Promise<void>;
  guard: (then: () => void) => void;
  stock: () => void;
  reset: () => void;
  setup: () => void;
  /** The lock settings of the installed app. */
  AppLock?: ComponentType<{ guard: (then: () => void) => void }>;
  load: (backup: Backup) => Promise<void>;
  recovered: () => void;
  relabel: () => void;
}) {
  const shop: Shop = state.shop ?? { name: unnamed };
  const [name, setName] = useState(shop.name);
  const [address, setAddress] = useState(shop.address ?? "");
  const [phone, setPhone] = useState(shop.phone ?? "");
  const [footer, setFooter] = useState(shop.footer ?? "");
  const [pin, setPin] = useState("");
  const [pinAgain, setPinAgain] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const lang = getLang();
  const [start, setStart] = useState(startPage);
  function chooseStart(page: StartPage) {
    setStartPage(page);
    setStart(page);
  }

  async function save(next: Shop) {
    setSaving(true);
    setProblem("");
    try {
      await submit({ type: "shop", shop: next });
    } catch (error) {
      setProblem(explain(error, "Could not save."));
    } finally {
      setSaving(false);
    }
  }
  function details(event: FormEvent) {
    event.preventDefault();
    const next: Shop = {
      ...shop,
      name,
      ...(address.trim() ? { address } : { address: undefined }),
      ...(phone.trim() ? { phone } : { phone: undefined }),
      ...(footer.trim() ? { footer } : { footer: undefined }),
    };
    guard(() => void save(next));
  }
  function changePin(event: FormEvent) {
    event.preventDefault();
    if (!validPin(pin) || pin !== pinAgain) return;
    guard(
      () =>
        void hashPin(pin)
          .then((hash) => {
            setPin("");
            setPinAgain("");
            return save({ ...shop, pin: hash });
          })
          .catch((error: unknown) =>
            setProblem(explain(error, "Could not save.")),
          ),
    );
  }
  function removePin() {
    guard(() => {
      const next = { ...shop };
      delete next.pin;
      void save(next);
    });
  }
  function choose(next: Lang) {
    setLang(next);
    relabel();
  }
  const pinMismatch = !!pinAgain && pin !== pinAgain;
  return (
    <>
      <div className="stock-head">
        <h1>{t("Settings")}</h1>
      </div>
      <section className="panel settings">
        <h2>
          <Store size={20} /> {t("Store Details")}
        </h2>
        <p>{t("Shown on receipts and in the menu.")}</p>
        <DemoFill
          fill={() => {
            setName(sampleShop.name);
            setAddress(sampleShop.address);
            setPhone(sampleShop.phone);
            setFooter(sampleShop.footer);
          }}
        />
        <form className="settings-form" onSubmit={details}>
          <label>
            {t("Store name")}
            <input
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            {t("Address")}
            <input
              maxLength={120}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <label>
            {t("Phone")}
            <input
              maxLength={20}
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label>
            {t("Receipt message")}
            <input
              maxLength={120}
              value={footer}
              placeholder="Salamat po!"
              onChange={(e) => setFooter(e.target.value)}
            />
          </label>
          <button className="btn primary" disabled={saving || !name.trim()}>
            {t("Save Store Details")}
          </button>
        </form>
        <hr />
        <h2>
          <ShieldCheck size={20} /> {t("Owner PIN")}
        </h2>
        <p>
          {shop.pin
            ? t(
                "On. The PIN is needed to see cost and profit, cancel entries, give discounts, edit prices, remove stock, export files and change settings. It locks again after 5 minutes.",
              )
            : t(
                "Off. Set a 4 to 6 digit PIN so staff cannot see profit, cancel sales or change prices.",
              )}
        </p>
        <DemoFill
          fill={() => {
            setPin(samplePin);
            setPinAgain(samplePin);
            return tr("The demo PIN is {pin}. Remember it.", {
              pin: samplePin,
            });
          }}
        />
        <form className="settings-form" onSubmit={changePin}>
          <label>
            {shop.pin ? t("New PIN") : t("PIN")}
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pin}
              aria-invalid={!!pin && !validPin(pin)}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <label>
            {t("Repeat PIN")}
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pinAgain}
              aria-invalid={pinMismatch}
              onChange={(e) => setPinAgain(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          {pinMismatch ? (
            <p className="problem" role="alert">
              {t("The PINs do not match.")}
            </p>
          ) : (
            !(validPin(pin) && pin === pinAgain) && (
              <p className="pin-hint">
                {t("Enter a 4 to 6 digit PIN in both boxes.")}
              </p>
            )
          )}
          <div className="choices">
            <button
              className="btn primary"
              disabled={saving || !validPin(pin) || pin !== pinAgain}
            >
              {shop.pin ? t("Change PIN") : t("Turn On PIN")}
            </button>
            {shop.pin && (
              <button
                type="button"
                className="btn secondary"
                disabled={saving}
                onClick={removePin}
              >
                {t("Turn Off PIN")}
              </button>
            )}
          </div>
        </form>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <hr />
        {AppLock && (
          <>
            <Suspense>
              <AppLock guard={guard} />
            </Suspense>
            <hr />
          </>
        )}
        <h2>
          <Languages size={20} /> {t("Language")}
        </h2>
        <div className="choices" role="group" aria-label={t("Language")}>
          {(
            [
              ["en", "English"],
              ["fil", "Filipino"],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              className={"btn " + (lang === code ? "primary" : "secondary")}
              aria-pressed={lang === code}
              onClick={() => choose(code)}
            >
              {label}
            </button>
          ))}
        </div>
        <hr />
        <h2>
          <MonitorPlay size={20} /> {t("First Screen")}
        </h2>
        <p>{t("The screen this device shows when the app opens.")}</p>
        <div className="choices" role="group" aria-label={t("First Screen")}>
          {startPages.map((page) => (
            <button
              key={page}
              className={"btn " + (start === page ? "primary" : "secondary")}
              aria-pressed={start === page}
              onClick={() => chooseStart(page)}
            >
              {t(page)}
            </button>
          ))}
        </div>
        <hr />
        <h2>{t("Prices & Sack Weights")}</h2>
        <p>{t("Manage each rice variety in Stock.")}</p>
        <button className="btn secondary" onClick={stock}>
          <Wheat />
          {t("Manage Stock")}
        </button>
        <hr />
        {cloudConfigured && (
          <>
            <Sharing
              state={state}
              status={status}
              email={email}
              guard={guard}
              done={joined}
            />
            <hr />
          </>
        )}
        <h2>{t("Online Copy")}</h2>
        <p>
          {t(status)}.{" "}
          {email || guestCopy
            ? t(
                email
                  ? "Changes saved online show on every device of this shop."
                  : "Only changes saved online can be recovered.",
              )
            : t("Records are saved on this device only.")}
        </p>
        {cloudConfigured && (
          <button className="btn secondary" onClick={() => void sync()}>
            <RefreshCw />
            {t("Try Again")}
          </button>
        )}
        <hr />
        <BackupFile state={state} guard={guard} load={load} />
        <hr />
        {guestCopy && !email && (
          <>
            <Recovery state={state} done={recovered} />
            <hr />
          </>
        )}
        <h2>{t("Set Up My Shop")}</h2>
        <p>
          {t(
            isDemo
              ? "Try the app with your own rice and prices. This clears the sample records."
              : "Enter the store name and all rice at once. This replaces the records that are here now.",
          )}
        </p>
        <button className="btn secondary" onClick={setup}>
          <Store size={18} />
          {t("Start Setup")}
        </button>
        <hr />
        <h2>{t(isDemo ? "Demo Store" : "Erase All Records")}</h2>
        <p>
          {t(
            isDemo
              ? email
                ? "This clears every record on every device of this shop and brings back the samples. No real payments are processed."
                : "This clears every record on this device and brings back the samples. No real payments are processed."
              : email
                ? "The shop starts empty on every device. Save a backup file first if you may need the records."
                : "The app starts empty. Save a backup file first if you may need the records.",
          )}
        </p>
        <button className="btn danger" onClick={reset}>
          {t(isDemo ? "Restore Demo Data" : "Erase All Records")}
        </button>
      </section>
    </>
  );
}
