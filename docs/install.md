# Install and use the app

Bigasan POS runs on Windows 10 or 11 and on Android 8 or newer. It starts empty, works without internet and encrypts every record. It is a demo: it takes no real payments, and its receipts are not official.

Download both files from the [releases page](https://github.com/marvinmanasan/Bigasan-POS-System/releases).

| Device  | File                              |
| ------- | --------------------------------- |
| Windows | `Bigasan-POS-Setup-<version>.exe` |
| Android | `Bigasan-POS-<version>.apk`       |

## Windows

1. Open the `.exe` file. Windows may warn about an unknown publisher, because the installer is not signed. Continue only if the file came from the releases page: choose **More info**, then **Run anyway**.
2. The app opens by itself and puts a **Bigasan POS** shortcut on the Desktop.

## Android

1. Open the `.apk` file on the phone.
2. Android asks for permission to install apps from this source. Allow it, then choose **Install**.

## First start

1. Choose a password of your own.
2. Write the recovery code on paper and keep it in a safe place. It opens the records if you forget the password, and it opens backup files. If both are lost, nobody can open the records.
3. On Home, choose **Set Up My Shop**. Enter the store name and each rice with its price, sack weight and stock.

## Use the phone and the computer together

Set up the shop on one device first, for example the computer.

1. On the computer, open **Settings** and find **Use Phone and Computer Together**. Choose **Create Account**, then **Share This Shop**.
2. On the phone, choose **Use the shop of my other device** on Home. Choose **Sign In** with the same email and password.
3. Type the recovery code of the computer, then choose **Open My Shop**.

Both devices now show the same sales, stock and credit, and both can sell without internet. The changes meet when the connection returns. See [the sharing rules](sync.md#how-two-devices-stay-equal).

If Settings does not show **Use Phone and Computer Together**, that file was built without an online address. Everything else works. [Build the app](security.md#build-and-release) with your own Supabase project to share.

## Update

Install the newer file over the old app. The records stay. Do not uninstall the Android app first, because Android then deletes its records.

## Start over

**Erase All Records** in Settings empties the app. In a shared shop it empties every device. Choose **Save Backup File** first if you may need the records.

What the encryption protects, and what it does not, is in [installed app and security](security.md).
