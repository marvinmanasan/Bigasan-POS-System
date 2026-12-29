import { registerPlugin } from "@capacitor/core";
import type { Native } from "./native";

type ShopPlugin = {
  deviceSecret: () => Promise<{ secret: string }>;
  saveBackup: (options: { name: string; text: string }) => Promise<void>;
  saveFile: (options: {
    name: string;
    type: string;
    text: string;
  }) => Promise<void>;
  print: () => Promise<void>;
};

/** The Android side is in android/app/src/main/java. */
export function phone(): Native {
  const plugin = registerPlugin<ShopPlugin>("Shop");
  return {
    kind: "phone",
    deviceSecret: async () => (await plugin.deviceSecret()).secret,
    saveBackup: (day, text) =>
      plugin.saveBackup({ name: `Bigasan-${day}.bigasan`, text }),
    saveFile: (name, type, text) => plugin.saveFile({ name, type, text }),
    print: () => plugin.print(),
  };
}
