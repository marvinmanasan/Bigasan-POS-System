/** The browser version shows made-up records for a demonstration. The installed
 * app starts empty and holds only what the shop enters. */
export const isDemo = import.meta.env.MODE !== "native";
/** The name of a shop that has not been named yet. */
export const unnamed = isDemo ? "Demo Bigasan" : "My Shop";
