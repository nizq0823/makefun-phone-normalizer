// Normalizes phone numbers to +<calling code><national number>, or INVALID.
import fs from "fs";

type Rule = { trunkZero: boolean; lengths: ReadonlySet<number> };

// calling code -> [trunk zero?, allowed national lengths]
const RAW_RULES: ReadonlyArray<readonly [string, number, number[]]> = [
  ["1",0,[10]],["20",1,[8,9,10]],["27",1,[9]],["30",0,[10]],["31",1,[9]],
  ["32",1,[8,9]],["33",1,[9]],["34",0,[9]],["39",0,[6,7,8,9,10,11]],["40",1,[9]],
  ["41",1,[9]],["44",1,[9,10]],["45",0,[8]],["46",1,[7,8,9]],["47",0,[8]],
  ["48",0,[9]],["49",1,[6,7,8,9,10,11]],["51",1,[8,9]],["52",0,[10]],["55",1,[10,11]],
  ["56",0,[9]],["60",1,[8,9,10]],["61",1,[9]],["64",1,[8,9,10]],["65",0,[8]],
  ["66",1,[8,9]],["81",1,[9,10]],["82",1,[8,9,10]],["84",1,[9,10]],["86",1,[10,11]],
  ["90",1,[10]],["91",1,[10]],["92",1,[9,10]],["94",1,[9]],["212",1,[9]],
  ["234",1,[8,10]],["254",1,[9]],["351",0,[9]],["353",1,[7,8,9]],["380",1,[9]],
  ["420",0,[9]],["852",0,[8]],["886",1,[8,9]],["966",1,[9]],["971",1,[8,9]],["972",1,[8,9]],
];
const RULES = new Map<string, Rule>(
  RAW_RULES.map(([code, trunk, lengths]) => [code, { trunkZero: trunk === 1, lengths: new Set(lengths) }]),
);

const EXTENSION_TAIL = /^(?:extension|ext\.?|x|#)[ \t]*\d{1,6}[ \t]*$/i;
const PERMITTED = /^[0-9+ \t\-.\/()]*$/;
const BAD = "INVALID";

function normalize(rawLine: string): string {
  const marker = rawLine.search(/[A-Za-z#]/);
  let body = rawLine;
  if (marker !== -1) {
    if (!EXTENSION_TAIL.test(rawLine.substring(marker))) return BAD;
    body = rawLine.substring(0, marker);
  }
  if (!PERMITTED.test(body)) return BAD;

  const plusPositions = [...body].flatMap((ch, i) => (ch === "+" ? [i] : []));
  if (plusPositions.length > 1) return BAD;
  const hasPlus = plusPositions.length === 1;
  if (hasPlus && /\d/.test(body.slice(0, plusPositions[0]))) return BAD;

  let digits = body.replace(/\D/g, "");
  if (digits === "") return BAD;

  if (!hasPlus) {
    switch (true) {
      case digits.startsWith("00"):
        digits = digits.slice(2);
        break;
      case digits.startsWith("011"):
        digits = digits.slice(3);
        break;
      case digits.startsWith("0"):
        return BAD;
      case digits.length === 10 && digits.charAt(0) >= "2":
        return `+1${digits}`;
    }
  }

  let matched: { code: string; rule: Rule } | undefined;
  for (const width of [3, 2, 1]) {
    const code = digits.slice(0, width);
    const rule = RULES.get(code);
    if (rule) {
      matched = { code, rule };
      break;
    }
  }
  if (!matched) return BAD;

  let national = digits.slice(matched.code.length);
  if (matched.rule.trunkZero && national.startsWith("0")) {
    national = national.slice(1);
  }
  const checks = [
    matched.rule.lengths.has(national.length),
    matched.code === "39" || !national.startsWith("0"),
    matched.code !== "1" || national.charAt(0) >= "2",
  ];
  return checks.every(Boolean) ? `+${matched.code}${national}` : BAD;
}

const [inputName] = fs.readdirSync("/input");
const text = fs.readFileSync(`/input/${inputName}`, "utf8");
const entries = text === "" ? [] : text.split("\n").slice(0, -1);
fs.mkdirSync("/output", { recursive: true });
const answers = entries.map((entry) => normalize(entry.replace(/\r$/, "")));
fs.writeFileSync(`/output/${inputName.replace(/\.in$/, ".out")}`, answers.length ? answers.join("\n") + "\n" : "");
