import { expect, it } from "vitest";
import { checkBackup } from "./backup";
import { backupFile, readBackupFile } from "./file";
import { apply, emptyShop, openShop, type State } from "./ledger";
import { report } from "./reportData";

const rice = {
  name: "Dinorado",
  retail: 6_000,
  wholesale: 6_000,
  sack: 50_000,
  low: 20_000,
  stock: 100_000,
};

it("starts with nothing, and an empty shop survives a backup", () => {
  const empty = emptyShop();
  expect(Object.values(empty).flat()).toEqual([]);
  const file = readBackupFile(backupFile(empty)) as { state: State };
  expect(file.state.rice).toEqual([]);
  expect(
    checkBackup({
      state: empty,
      savedAt: new Date().toISOString(),
      revision: 1,
      sameDevice: null,
    }).state,
  ).toEqual(empty);
});

it("shows reports before the first sale", () => {
  const today = "2026-12-30";
  expect(() => report(emptyShop(), today, today)).not.toThrow();
});

it("takes the first rice either way", () => {
  const added = apply(emptyShop(), { type: "addRice", rice });
  expect(added.rice).toHaveLength(1);
  expect(added.rice[0].stock).toBe(100_000);
  expect(openShop({ name: "Aling Rosa" }, [rice]).rice).toHaveLength(1);
});
