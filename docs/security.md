# Installed app and security

The browser demo keeps its records readable in the browser. The installed app for Windows and Android encrypts them. Both use the same screens and rules.

## What the owner sees

1. On the first start, choose a password and write down the recovery code. The app opens only after the end of the code was typed.
2. The app starts empty, without the made-up records of the browser demo. Choose **Set Up My Shop** to enter the rice, prices and stock, or **Use the shop of my other device** to sign in to a shared one.
3. The app asks for the password each time it opens. It locks after 5, 15 or 60 minutes without use, and when Windows is locked or goes to sleep.
4. A forgotten password is replaced with the recovery code. If both are lost, nobody can open the records.
5. An encrypted backup file is saved every day. On Windows the files are in `Documents\Bigasan POS Backups`, on Android in `Download/Bigasan POS Backups`. The last 60 days stay. Copy them to a USB.

To bring records over from the browser demo, choose **Save Backup File** in the browser and **Open Backup File** in the installed app. Delete the browser's file afterwards, because it is not encrypted.

**Erase All Records** in Settings empties the app again.

## What is protected

| Situation                                                 | Result                                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Someone copies the disk or the app's folder               | The records stay unreadable, even with the password. The key also needs this device.      |
| Someone opens the app without the password                | Only the lock screen shows. After 5 wrong tries each new try waits longer, to 15 minutes. |
| Someone finds a backup file or USB                        | It opens only with the recovery code.                                                     |
| Someone reads the Supabase database or its traffic        | They see times, sizes and order of changes. Sales, names and amounts are encrypted.       |
| Someone changes a stored record, backup or online change  | It no longer opens. It is never shown as a correct record.                                |
| The computer breaks or is stolen                          | Open a backup file or the shared shop on a new device with the recovery code.             |
| Another page or program tries to use the app's own window | The app loads only its own files and answers only its own page.                           |

## The online address and key

The app needs the address of the Supabase project and its publishable key. Someone technical can read both from the installed app, so they are kept out of the public repository but are not a secret. The database rules protect the records: without the owner's sign-in nothing can be read, one account cannot reach another, and the records are encrypted before they are sent. The secret key of Supabase opens everything. Never put it in the app, in GitHub or in a chat.

While new sign-ups are open, a stranger with the key can create an account of their own and fill the free storage. Turn off **Allow anonymous sign-ins**, which the installed app never uses. Turn off **Allow new users to sign up** once the owner's account exists.

## What is not protected

- **An open app.** Anyone at an unlocked screen can use it. The owner PIN hides profit and settings from staff, but it does not separate employees. Everyone uses one password.
- **A computer with a virus.** A program that runs as the same Windows user can record the keyboard or read memory while the app is open. Keep Windows and its antivirus up to date.
- **CSV files and printed receipts.** They are readable on purpose.
- **Old copies.** Someone who can write to the disk or the online database can put back an older state or delete it. They cannot read or edit it. Backup files help here.
- **The installer is not signed yet.** Windows shows a warning until the project buys a certificate.

No outside security company has tested the app.

## How it works

| File                 | Responsibility                                                      |
| -------------------- | ------------------------------------------------------------------- |
| src/seal.ts          | Encryption with XChaCha20-Poly1305, recovery codes and derived keys |
| src/vault.ts         | The lock: password, recovery code and device secret                 |
| src/gate.tsx         | Lock screen. It loads the rest of the app only after unlocking      |
| src/guard.ts         | Locks after a while and saves the daily backup                      |
| src/sealedCloud.ts   | Encrypts changes before they go online                              |
| desktop/main.cjs     | Windows app: window, device secret, backup files                    |
| desktop/preload.cjs  | The four requests the page can make to Windows                      |
| android/app/src/main | Android app: device secret, backup files, printing                  |

A random 256-bit key encrypts the records. It is stored twice, each time encrypted. The first copy opens with the password, stretched with scrypt, together with a random secret that Windows (DPAPI) or the Android Keystore guards. The second copy opens with the recovery code, which has 125 random bits. The code also gives the key for backup files and the shared shop. All algorithms come from the [noble](https://paulmillr.com/noble/) libraries.

The database rows keep only their ids and order readable. The server stores encrypted changes in the same tables as before, so the SQL files did not change. A shop started in the browser and one started in the installed app cannot be mixed, because the browser cannot decrypt.

## Build and publish

Use Node.js 24. For the shared shop, copy `.env.example` to `.env.native.local` and fill in the two values. Git ignores that file, and only the installed app reads it. The build stops when the key is a secret one.

Build the apps with sharing on your own computer. This repository is public, so its build logs and build files are too. The installer from GitHub therefore has sharing turned off.

```powershell
npm.cmd ci
npm.cmd run desktop            # try the app
npm.cmd run desktop:installer  # makes release\Bigasan-POS-Setup-<version>.exe
npm.cmd run desktop:test       # after: npm.cmd run build:app
```

For Android, install the Android SDK, then:

```sh
npm run phone
cd android && ./gradlew assembleRelease
```

Set `BIGASAN_KEY_FILE` and `BIGASAN_KEY_PASSWORD` to sign the phone app. An update installs only over an app with the same signature, so keep that key safe and out of Git. Raise `version` in package.json for every release.

The files in [downloads](../downloads) are public. To replace them:

1. Raise `version` in package.json.
2. Build both apps without `.env.native.local`, so that they contain no online address and no key. A second clone of the repository is a simple way to do that.
3. Replace the two files and their links in the README and the [install guide](install.md). Git LFS stores the installer, because GitHub refuses normal files over 100 MiB. Run `git lfs install` once on the computer.

`.github/no-keys.sh` runs on every pull request. It fails when a file in the repository or the Android app in downloads contains a key or the address of a real Supabase project.
