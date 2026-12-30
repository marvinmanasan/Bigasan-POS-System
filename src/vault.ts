import Dexie, { type Table } from "dexie";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { createId } from "./id";
import {
  deriveKey,
  fromBase64,
  newCode,
  openBytes,
  randomBytes,
  readCode,
  recoveryKey,
  seal,
  sealBytes,
  sharedKey,
  toBase64,
  unseal,
  type Sealed,
} from "./seal";

// One random key encrypts the records. That key is kept twice, each time
// encrypted: once for the password together with a secret that Windows or
// Android guards, and once for the recovery code. A copied disk is therefore
// useless without the code, even to someone who knows the password.

type VaultRecord = {
  key: "vault";
  id: string;
  /** Cost of one password guess. Stored, so that it can be raised later. */
  cost: number;
  salt: string;
  byPassword: string;
  byCode: string;
  /** Tells a wrong password from a device secret that was lost. */
  device: string;
  /** The recovery code itself, so that the owner can see it again. */
  code: Sealed;
};

class VaultDatabase extends Dexie {
  declare keys: Table<VaultRecord, "vault">;
  constructor() {
    // Written to the disk before it counts as saved, in case the power fails.
    super("bigasan-pos-vault", { chromeTransactionDurability: "strict" });
    this.version(1).stores({ keys: "key" });
  }
}

export class WrongPassword extends Error {
  constructor() {
    super("Wrong password. Try again.");
  }
}
export class WrongCode extends Error {
  constructor() {
    super("This recovery code does not match.");
  }
}
export class NewDeviceKey extends Error {
  constructor() {
    super(
      "This device lost its own key, so the password is not enough. Use the recovery code.",
    );
  }
}

const common = /^(.)\1+$|^(12345678|password|qwerty|bigasan|abcd1234)/i;
export function passwordProblem(password: string) {
  if (password.length < 8) return "Use at least 8 characters.";
  if (common.test(password))
    return "Choose a longer password that is harder to guess.";
  return "";
}

const deviceMark = (secret: Uint8Array) =>
  toBase64(deriveKey(secret, "bigasan-pos", "device mark")).slice(0, 12);

async function passwordKey(
  password: string,
  salt: string,
  cost: number,
  secret: Uint8Array,
) {
  const slow = await scryptAsync(password.normalize("NFKC"), fromBase64(salt), {
    N: cost,
    r: 8,
    p: 1,
    dkLen: 32,
  });
  const both = new Uint8Array(slow.length + secret.length);
  both.set(slow);
  both.set(secret, slow.length);
  return deriveKey(both, salt, "password");
}

const lockLabel = (id: string) => "records key " + id;

/** Opens and makes the lock of this device. */
export function createLock(
  deviceSecret: () => Promise<string>,
  cost = 2 ** 16,
) {
  const db = new VaultDatabase();
  const secret = async () => {
    const bytes = fromBase64(await deviceSecret());
    if (bytes.length !== 32)
      throw new Error("This device could not protect the records.");
    return bytes;
  };
  const saved = async () => {
    const record = await db.keys.get("vault");
    if (!record) throw new Error("Missing local records.");
    return record;
  };

  async function byPassword(id: string, key: Uint8Array, password: string) {
    const salt = toBase64(randomBytes(16));
    const device = await secret();
    return {
      cost,
      salt,
      device: deviceMark(device),
      byPassword: sealBytes(
        await passwordKey(password, salt, cost, device),
        lockLabel(id),
        key,
      ),
    };
  }
  const byCode = (id: string, key: Uint8Array, code: string) => ({
    byCode: sealBytes(recoveryKey(code, id), lockLabel(id), key),
    code: seal(key, "recovery code", readCode(code)),
  });

  async function checkPassword(record: VaultRecord, password: string) {
    const device = await secret();
    if (deviceMark(device) !== record.device) throw new NewDeviceKey();
    const key = await passwordKey(password, record.salt, record.cost, device);
    try {
      return openBytes(key, lockLabel(record.id), record.byPassword);
    } catch {
      throw new WrongPassword();
    }
  }

  function opened(record: VaultRecord, key: Uint8Array) {
    let code = unseal<string>(key, "recovery code", record.code);
    let shared = sharedKey(code);
    return {
      id: record.id,
      /** For records on this device. */
      seal: (label: string, value: unknown) => seal(key, label, value),
      open: <T>(label: string, value: Sealed) => unseal<T>(key, label, value),
      /** For records that leave this device. */
      sealShared: (label: string, value: unknown) => seal(shared, label, value),
      openShared: <T>(label: string, value: Sealed) =>
        unseal<T>(shared, label, value),
      code: () => code,
      /** Takes over the code of a shop that another device started. */
      async useCode(next: string) {
        const clean = readCode(next);
        await db.keys.update("vault", byCode(record.id, key, clean));
        code = clean;
        shared = sharedKey(clean);
      },
      /** The owner proves who they are before seeing the code. */
      async confirm(password: string) {
        await checkPassword(await saved(), password);
      },
      async changePassword(old: string, next: string) {
        await checkPassword(await saved(), old);
        await db.keys.update("vault", await byPassword(record.id, key, next));
      },
    };
  }

  return {
    exists: async () => (await db.keys.count()) > 0,
    /** Prepares a lock. Nothing is stored until the owner wrote the code down. */
    prepare() {
      const code = newCode();
      return {
        code,
        async save(password: string) {
          const id = createId();
          const key = randomBytes(32);
          const record: VaultRecord = {
            key: "vault",
            id,
            ...(await byPassword(id, key, password)),
            ...byCode(id, key, code),
          };
          // `add` refuses to replace a lock that already exists.
          await db.keys.add(record);
          return opened(record, key);
        },
      };
    },
    async unlock(password: string) {
      const record = await saved();
      return opened(record, await checkPassword(record, password));
    },
    /** Opens with the recovery code and sets a new password. */
    async recover(code: string, password: string) {
      const record = await saved();
      // An incomplete code is refused here, with its own message.
      const unlocking = recoveryKey(code, record.id);
      let key: Uint8Array;
      try {
        key = openBytes(unlocking, lockLabel(record.id), record.byCode);
      } catch {
        throw new WrongCode();
      }
      const change = await byPassword(record.id, key, password);
      await db.keys.update("vault", change);
      return opened({ ...record, ...change }, key);
    },
    close: () => db.close(),
  };
}
export type Vault = Awaited<
  ReturnType<ReturnType<typeof createLock>["unlock"]>
>;
