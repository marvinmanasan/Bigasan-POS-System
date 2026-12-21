import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { filipino, setLang, t, tr, unitText, days } from "./i18n";

const dir = join(__dirname);
const screens = readdirSync(dir)
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => {
    const text = readFileSync(join(dir, file), "utf8");
    return ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
  });

// Text that stays the same in both languages.
const fixed = [/^Bigasan$/, /^POS$/, /^\/ ?kg$/, /^Salamat po!$/];
const labelled = ["aria-label", "placeholder", "title", "alt"];

function scan() {
  const untranslated: string[] = [];
  const missing = new Set<string>();
  for (const file of screens) {
    const where = (node: ts.Node) =>
      `${file.fileName}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
    const visit = (node: ts.Node) => {
      if (ts.isJsxText(node)) {
        const text = node.text.trim().replace(/\s+/g, " ");
        if (/[A-Za-z]{2,}/.test(text) && !fixed.some((r) => r.test(text)))
          untranslated.push(`${where(node)} "${text}"`);
      }
      if (
        ts.isJsxAttribute(node) &&
        labelled.includes(node.name.getText()) &&
        node.initializer &&
        ts.isStringLiteral(node.initializer) &&
        /[A-Za-z]{2,}/.test(node.initializer.text) &&
        !fixed.some((r) => r.test(node.initializer!.getText().slice(1, -1)))
      )
        untranslated.push(`${where(node)} ${node.getText()}`);
      if (
        ts.isCallExpression(node) &&
        ["t", "tr"].includes(node.expression.getText()) &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        !(node.arguments[0].text in filipino)
      )
        missing.add(node.arguments[0].text);
      node.forEachChild(visit);
    };
    visit(file);
  }
  return { untranslated, missing: [...missing] };
}

describe("Filipino labels", () => {
  it("wraps every visible label in t()", () => {
    expect(scan().untranslated).toEqual([]);
  });

  it("has a Filipino phrase for every label passed to t()", () => {
    expect(scan().missing).toEqual([]);
  });

  it("gives each main screen its own name", () => {
    setLang("fil");
    const names = [
      "Home",
      "Sell Rice",
      "Stock",
      "Credit",
      "Sales History",
      "Reports",
      "Settings",
    ].map(t);
    setLang("en");
    expect(new Set(names).size).toBe(names.length);
  });

  it("fills slots and plurals in both languages", () => {
    expect(
      tr("Only {amount} of {name} available.", {
        amount: "2 kg",
        name: "Dinorado",
      }),
    ).toBe("Only 2 kg of Dinorado available.");
    expect(unitText(2, "Gantang")).toBe("2 gantang");
    expect(unitText(1, "Sack")).toBe("1 sack");
    expect(unitText(3, "Sack")).toBe("3 sacks");
    expect(days(1)).toBe("1 day");
    expect(days(15)).toBe("15 days");
    setLang("fil");
    expect(unitText(3, "Sack")).toBe("3 sako");
    expect(days(1)).toBe("1 araw");
    expect(
      tr("Only {amount} of {name} available.", {
        amount: "2 kg",
        name: "Dinorado",
      }),
    ).toBe("2 kg na lang ang Dinorado.");
    setLang("en");
  });
});
