import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { filipino, setLang, t, tr, unitText, days } from "./i18n";

const dir = join(__dirname);
const sources = readdirSync(dir)
  .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
  .map((file) => {
    const text = readFileSync(join(dir, file), "utf8");
    return ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
  });
const screens = sources.filter((file) => file.fileName.endsWith(".tsx"));

/** Where each call takes its English phrase. */
const phraseAt: Record<string, number> = {
  t: 0,
  tr: 0,
  problem: 0,
  explain: 1,
  Error: 0,
};

/** The phrases an argument can hold, on both sides of a condition. */
function phrases(node: ts.Expression | undefined): string[] {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return phrases(node.expression);
  if (ts.isConditionalExpression(node))
    return [...phrases(node.whenTrue), ...phrases(node.whenFalse)];
  return [];
}

// Text that stays the same in both languages.
const fixed = [/^Bigasan$/, /^POS$/, /^Excel$/, /^\/ ?kg$/, /^Salamat po!$/];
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
      node.forEachChild(visit);
    };
    visit(file);
  }
  // Errors start in the ledger and store files, so those count too.
  for (const file of sources) {
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const at = phraseAt[node.expression.getText()];
        if (at !== undefined)
          for (const text of phrases(node.arguments?.[at]))
            if (!(text in filipino)) missing.add(text);
      }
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

  it("has a Filipino phrase for every label and error", () => {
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
