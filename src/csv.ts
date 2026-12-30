import { t } from "./i18n";
import { getNative } from "./native";

type Cell = string | number | null | undefined;

// Cells that start with a formula sign are prefixed so spreadsheets show them as text.
function cell(value: Cell) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value === "string") text = "'" + text;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: Cell[][]) {
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

export function download(name: string, text: string, type = "text/csv") {
  // A byte order mark lets Excel read the peso sign correctly.
  const mark = type === "text/csv" ? "\ufeff" : "";
  const { saveFile } = getNative() ?? {};
  if (saveFile) {
    saveFile(name, type, mark + text).catch(() =>
      window.alert(t("The file was not saved. Try again.")),
    );
    return;
  }
  const blob = new Blob([mark + text], { type: type + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
