import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { backupFile, openBackupFile, readBackupFile } from "./file";
import type { LockedFile } from "./file";
import { createId } from "./id";
import { seed, type State } from "./ledger";
import { randomBytes, readCode, toBase64 } from "./seal";
import { openCopy, sealedCloud } from "./sealedCloud";
import type { LockedCopy, ShopCloud, SyncReply } from "./shopCloud";
import { createPosStore } from "./store";
import { createTries } from "./tries";
import {
  createLock,
  NewDeviceKey,
  passwordProblem,
  WrongCode,
  WrongPassword,
  type Vault,
} from "./vault";

const password = "bigas at kanin";
const open: { close: () => void }[] = [];
let secret = toBase64(randomBytes(32));
// A low cost keeps the tests quick. The app uses the default.
const newLock = () => {
  const lock = createLock(async () => secret, 2 ** 4);
  open.push(lock);
  return lock;
};
async function newVault() {
  const prepared = newLock().prepare();
  return { code: prepared.code, vault: await prepared.save(password) };
}
function newStore(vault: Vault | undefined, name: string, shop?: ShopCloud) {
  const store = createPosStore({
    databaseName: name,
    online: () => !!shop,
    shop,
    vault,
  });
  open.push(store);
  return store;
}
/** Everything the database wrote, as someone with the disk would see it. */
async function onDisk(name: string) {
  const db = await new Dexie(name).open();
  const rows = await Promise.all(db.tables.map((table) => table.toArray()));
  db.close();
  return JSON.stringify(rows);
}

beforeEach(async () => {
  secret = toBase64(randomBytes(32));
  await Dexie.delete("bigasan-pos-vault");
});
afterEach(() => open.splice(0).forEach((item) => item.close()));

describe("the lock", () => {
  it("opens with the password only", async () => {
    const { vault } = await newVault();
    const box = vault.seal("note", "bigas");
    const again = await newLock().unlock(password);
    expect(again.open("note", box)).toBe("bigas");
    await expect(newLock().unlock("bigas at ulam")).rejects.toThrow(
      WrongPassword,
    );
  });

  it("does not open on another device, even with the password", async () => {
    await newVault();
    secret = toBase64(randomBytes(32));
    await expect(newLock().unlock(password)).rejects.toThrow(NewDeviceKey);
  });

  it("opens with the recovery code and takes a new password", async () => {
    const { vault, code } = await newVault();
    const box = vault.seal("note", "bigas");
    secret = toBase64(randomBytes(32));
    await expect(
      newLock().recover("00000-00000-00000-00000-00000", "new password"),
    ).rejects.toThrow(WrongCode);
    await expect(newLock().recover("ABC", "new password")).rejects.toThrow(
      "25-character",
    );
    const typed = code.toLowerCase().replaceAll("-", " ").replaceAll("0", "o");
    const recovered = await newLock().recover(typed, "new password");
    expect(recovered.open("note", box)).toBe("bigas");
    await newLock().unlock("new password");
    await expect(newLock().unlock(password)).rejects.toThrow(WrongPassword);
  });

  it("changes the password only with the old one", async () => {
    const { vault } = await newVault();
    await expect(
      vault.changePassword("not the password", "new password"),
    ).rejects.toThrow(WrongPassword);
    await vault.changePassword(password, "new password");
    await newLock().unlock("new password");
  });

  it("never replaces a lock that exists", async () => {
    await newVault();
    await expect(newLock().prepare().save("another one")).rejects.toThrow();
    await newLock().unlock(password);
  });

  it("stores neither the password nor the code readably", async () => {
    const { code } = await newVault();
    const disk = await onDisk("bigasan-pos-vault");
    expect(disk).not.toContain(password);
    expect(disk).not.toContain(code);
    expect(disk).not.toContain(secret);
  });

  it("notices a changed value and a value in the wrong place", async () => {
    const { vault } = await newVault();
    const box = vault.seal("note", "bigas");
    const at = 40;
    const other = box.sealed[at] === "A" ? "B" : "A";
    const changed = box.sealed.slice(0, at) + other + box.sealed.slice(at + 1);
    expect(() => vault.open("note", { v: 1, sealed: changed })).toThrow();
    expect(() => vault.open("other note", box)).toThrow();
  });

  it("refuses passwords that are easy to guess", () => {
    for (const bad of ["short", "12345678", "aaaaaaaaaa", "password1"])
      expect(passwordProblem(bad)).not.toBe("");
    expect(passwordProblem(password)).toBe("");
    expect(() => readCode("00000-00000-00000-00000-0000U")).toThrow();
  });

  it("waits longer after each wrong try", () => {
    const saved = new Map<string, string>();
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    } as unknown as Storage;
    const tries = () => createTries("test", storage);
    for (let i = 0; i < 4; i++) tries().wrong(0);
    expect(tries().wait(0)).toBe(0);
    tries().wrong(0);
    expect(tries().wait(0)).toBe(30);
    expect(tries().wait(30_000)).toBe(0);
    tries().wrong(30_000);
    expect(tries().wait(30_000)).toBe(60);
    for (let i = 0; i < 20; i++) tries().wrong(0);
    expect(tries().wait(0)).toBe(900);
    // A clock that was set back a day must not lock the owner out for a day.
    tries().wrong(86_400_000);
    expect(tries().wait(0)).toBe(900);
    expect(tries().wait(900_000)).toBe(0);
    tries().right();
    expect(tries().wait(0)).toBe(0);
  });
});

describe("encrypted records", () => {
  const profile = (name: string) =>
    ({ type: "profile", profile: { name, phone: "0917 000 0000" } }) as const;

  it("keeps names and amounts off the disk and reads them back", async () => {
    const { vault } = await newVault();
    const name = createId();
    const store = newStore(vault, name);
    await store.init();
    await store.dispatch(profile("Aling Nena"));
    const { state } = store.getSnapshot();
    store.close();
    const disk = await onDisk(name);
    for (const word of ["Aling Nena", "Dinorado", "customers", "total"])
      expect(disk).not.toContain(word);

    const again = newStore(await newLock().unlock(password), name);
    await again.init();
    expect(again.getSnapshot().state).toEqual(state);
  });

  it("does not accept a readable row that something else wrote", async () => {
    const { vault } = await newVault();
    const name = createId();
    const plain = newStore(undefined, name);
    await plain.init();
    plain.close();
    await expect(newStore(vault, name).init()).rejects.toThrow();
  });

  it("does not open without the lock", async () => {
    const { vault } = await newVault();
    const name = createId();
    const store = newStore(vault, name);
    await store.init();
    store.close();
    await expect(newStore(undefined, name).init()).rejects.toThrow();
  });

  it("writes a backup file that needs the recovery code", async () => {
    const { vault, code } = await newVault();
    const text = backupFile(seed(), Date.now(), vault);
    expect(text).not.toContain("Dinorado");
    const file = readBackupFile(text) as LockedFile;
    const opened = await openBackupFile(file, code);
    expect(opened.state.rice).toEqual(seed().rice);
    await expect(
      openBackupFile(file, "00000-00000-00000-00000-00000"),
    ).rejects.toThrow("does not match");
  });
});

describe("encrypted online records", () => {
  /** Remembers what the server receives. */
  function server() {
    let copy: State | undefined;
    const changes: SyncReply["changes"] = [];
    const cloud: ShopCloud = {
      read: async () =>
        copy
          ? { seq: 1, state: copy, savedAt: new Date().toISOString() }
          : null,
      async start(state) {
        copy = state;
        return true;
      },
      async sync(_device, after, sent) {
        for (const { id, at, action } of sent)
          if (!changes.some((c) => c.id === id))
            changes.push({ id, at, action, seq: changes.length + 2 });
        return {
          seq: changes.length + 1,
          copySeq: 1,
          replacedSeq: 1,
          changes: changes.filter((c) => c.seq > after),
        };
      },
      replace: async () => 0,
      saveCopy: async () => {},
    };
    return { cloud, changes, seen: () => JSON.stringify([copy, changes]) };
  }

  it("shares between two devices, and the server reads nothing", async () => {
    const online = server();
    const { vault: first, code } = await newVault();
    const computer = newStore(
      first,
      createId(),
      sealedCloud(online.cloud, first),
    );
    await computer.init();
    await computer.join("owner@example.com", null);

    // The phone has its own lock and takes over the code of the shop.
    await Dexie.delete("bigasan-pos-vault");
    const { vault: second } = await newVault();
    const locked = (await online.cloud.read()) as unknown as LockedCopy;
    await expect(openCopy(locked, second.code())).rejects.toThrow(
      "does not match",
    );
    const copy = await openCopy(locked, code);
    await second.useCode(code);
    const phone = newStore(
      second,
      createId(),
      sealedCloud(online.cloud, second),
    );
    await phone.init();
    await phone.join("owner@example.com", copy);

    await computer.dispatch({
      type: "profile",
      profile: { name: "Aling Nena" },
    });
    await computer.sync();
    await phone.sync();
    expect(phone.getSnapshot().state?.customers).toContain("Aling Nena");
    expect(online.changes).toHaveLength(1);
    for (const word of ["Aling Nena", "Dinorado", "profile", "customers"])
      expect(online.seen()).not.toContain(word);

    // The server cannot give a change another time.
    online.changes[0].at += 1;
    await expect(
      sealedCloud(online.cloud, second).sync(createId(), 1, []),
    ).rejects.toThrow();
  });
});
