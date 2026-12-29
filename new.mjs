// Usage: node new.mjs <number, slug or URL> [go] [cpp] [cs] [--another]     (default: go)
// Creates an empty solution, its test, cases/NNNN.json and the statement in problems/NNNN.md
// from LeetCode's public problem data.
// Existing files are never overwritten. --another adds a second (third, ...) empty solution.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

class UserError extends Error {}

const root = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const another = args.includes("--another");
const [target, ...langArgs] = args.filter((a) => a !== "--another");
const langs = langArgs.length ? langArgs : ["go"];

// Setting exitCode instead of calling process.exit avoids a Node crash on Windows after fetch.
process.on("uncaughtException", (e) => {
  console.error(e instanceof UserError ? e.message : e);
  process.exitCode = 1;
});

function fail(message) {
  throw new UserError(message);
}

if (!target || langs.some((l) => !["go", "cpp", "cs"].includes(l))) {
  fail("Usage: node new.mjs <number, slug or URL> [go] [cpp] [cs] [--another]\n  e.g. node new.mjs 1 go cpp");
}
const slug = /^\d+$/.test(target)
  ? await findSlug(String(Number(target)))
  : (target.match(/problems\/([a-z0-9-]+)/)?.[1] ?? target);
if (!/^[a-z0-9-]+$/.test(slug)) {
  fail(`"${target}" is not a problem number or slug. Use e.g. 1 or two-sum.`);
}

const q = await fetchQuestion(slug);
if (!q) fail(`LeetCode has no problem called "${slug}".`);
if (!q.metaData || !q.codeSnippets) {
  fail(`${q.questionFrontendId}. ${q.title} is only available with LeetCode Premium, so its data cannot be fetched.`);
}

const id = q.questionFrontendId.padStart(4, "0");
const name = slug.replaceAll("-", "_");
const url = `https://leetcode.com/problems/${slug}/`;
const meta = JSON.parse(q.metaData);
const isDesign = Boolean(meta.classname);
// "manual" problems use judge logic that does not map to plain arguments (e.g. cyclic lists).
const isManual = Boolean(meta.manual) || (!isDesign && !meta.name);
const snippet = (langSlug) => {
  const s = q.codeSnippets.find((c) => c.langSlug === langSlug);
  if (!s) fail(`LeetCode does not offer ${langSlug} for this problem.`);
  return s.code.replaceAll("\r\n", "\n").trimEnd();
};
const manualNote = "This problem needs a hand-written test: its judge does more than compare arguments";

const files = [];
if (langs.includes("go")) files.push(...goFiles());
if (langs.includes("cpp")) files.push(cppFile());
if (langs.includes("cs")) files.push(csFile());
if (!isManual) files.push(casesFile());
files.push(notesFile(), statementFile());

for (const [path, text] of files) {
  const full = join(root, path);
  if (existsSync(full)) {
    console.log(`keep    ${path}`);
    continue;
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
  console.log(`create  ${path}`);
}
if (isManual) console.log(`note    ${manualNote}.`);

async function findSlug(number) {
  const query = `query ($number: String!) {
    questionList(categorySlug: "", limit: 50, skip: 0, filters: { searchKeywords: $number }) {
      data { questionFrontendId titleSlug }
    }
  }`;
  const list = (await graphql(query, { number }))?.questionList?.data ?? [];
  const match = list.find((x) => x.questionFrontendId === number);
  if (!match) fail(`LeetCode has no problem number ${number}.`);
  return match.titleSlug;
}

async function fetchQuestion(titleSlug) {
  const query = `query ($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionFrontendId title difficulty content metaData exampleTestcaseList
      codeSnippets { langSlug code }
    }
  }`;
  return (await graphql(query, { titleSlug }))?.question;
}

async function graphql(query, variables) {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", referer: "https://leetcode.com/" },
    body: JSON.stringify({ query, variables }),
  }).catch((e) => fail(`Could not reach LeetCode: ${e.cause?.message ?? e.message}`));
  if (!res.ok) fail(`LeetCode answered HTTP ${res.status}. Try again later.`);
  return (await res.json()).data;
}

// Returns "" for the first solution and "__2", "__3", ... for further ones.
// Slugs never contain a double hyphen, so submit.mjs can tell the suffix apart.
function nextSuffix(pathFor) {
  let suffix = "";
  for (let n = 2; another && existsSync(join(root, pathFor(suffix))); n++) suffix = `__${n}`;
  return suffix;
}

function goFiles() {
  const base = `go/p${id}_${name}`;
  const dir = base + nextSuffix((s) => base + s);
  const code = snippet("golang")
    .replace(/^(func .*?)\s*\{\s*\n\s*\}/gm, '$1 {\n\tpanic("TODO")\n}')
    .replace(/^(type \w+ struct) \{\s*\n\s*\}/gm, "$1 {\n}")
    .replace(/\n{3,}/g, "\n\n");
  const types = ["ListNode", "TreeNode"].filter((t) => new RegExp(`^(func|type).*\\*${t}\\b`, "m").test(code));

  const call = isDesign ? "lc.RunDesign(t, ID, Constructor)" : `lc.Run(t, ID, ${meta.name})`;
  const test = isManual
    ? `package p${id}\n\nimport "testing"\n\nfunc TestSolution(t *testing.T) {\n\tt.Fatal("${manualNote}")\n}\n`
    : `package p${id}\n\nimport (\n\t"testing"\n\n\t"leetcode/go/lc"\n)\n\nfunc TestSolution(t *testing.T) { ${call.replace("ID", `"${id}"`)} }\n`;

  const out = [
    [`${dir}/solution.go`, `package p${id}\n\n// ${url}\n\n${code}\n`],
    [`${dir}/solution_test.go`, test],
  ];
  if (types.length) {
    const aliases = types.map((t) => `type ${t} = lc.${t}\n`).join("");
    out.push([`${dir}/types.go`, `package p${id}\n\nimport "leetcode/go/lc"\n\n${aliases}`]);
  }
  return out;
}

function cppFile() {
  const file = `p${id}_${name}`;
  const suffix = nextSuffix((s) => `cpp/${file}${s}.cpp`);
  const code = snippet("cpp").replace(/\{\s*\n(\s*)\n\s*\}/g, '{\n$1throw logic_error("TODO");\n    }');
  let body;
  if (isManual) {
    body = `FAIL("${manualNote}");`;
  } else if (isDesign) {
    const params = code.match(new RegExp(`^\\s*${meta.classname}\\(([^)]*)\\)`, "m"))?.[1] ?? "";
    const types = splitParams(params).map(cppType);
    const methods = meta.methods
      .map((m) => `\n        .method<${cppSignature(code, m.name)}>("${m.name}", &${meta.classname}::${m.name})`)
      .join("");
    body = `lc::Design<${meta.classname}>("${id}")\n        .ctor<${types.join(", ")}>()${methods}\n        .run();`;
  } else {
    body = `lc::run<${cppSignature(code, meta.name)}>("${id}", &Solution::${meta.name});`;
  }
  return [
    `cpp/${file}${suffix}.cpp`,
    `#include "lc.h"\n\n// ${url}\n\n${code}\n\n// ---- test ----\n\nTEST_CASE("${id} ${name}${suffix}") {\n    ${body}\n}\n`,
  ];
}

// "vector<int>& nums" -> "vector<int>&"
function cppType(param) {
  return param.replace(/\w+$/, "").trim();
}

// The signature is spelled out so that a solution may add overloads of the same name.
function cppSignature(code, method) {
  const m = code.match(new RegExp(`^\\s*(\\S.*?)\\s*\\b${method}\\(([^)]*)\\)`, "m"));
  if (!m) fail(`Cannot find ${method} in LeetCode's C++ signature.`);
  return `${m[1]}(${splitParams(m[2]).map(cppType).join(", ")})`;
}

function splitParams(text) {
  const parts = [];
  let depth = 0;
  let part = "";
  for (const ch of text) {
    if (ch === "<") depth++;
    if (ch === ">") depth--;
    if (ch === "," && depth === 0) {
      parts.push(part.trim());
      part = "";
    } else {
      part += ch;
    }
  }
  if (part.trim()) parts.push(part.trim());
  return parts;
}

function csFile() {
  const file = `P${id}_${name}`;
  const suffix = nextSuffix((s) => `csharp/${file}${s}.cs`);
  const pascal = (s) => s[0].toUpperCase() + s.slice(1);
  const code = snippet("csharp").replace(
    /\{\s*\n(\s*)\n\s*\}/g,
    "{\n$1throw new NotImplementedException();\n    }",
  );
  let test;
  if (isManual) {
    test = `    [Fact]\n    public void Run() => Assert.Fail("${manualNote}");\n`;
  } else {
    const call = isDesign
      ? `Lc.RunDesign<${meta.classname}>("${id}", name)`
      : `Lc.Run("${id}", name, ${csLambda(code, pascal(meta.name))})`;
    test =
      `    public static TheoryData<string> Cases => Lc.Cases("${id}");\n\n` +
      `    [Theory, MemberData(nameof(Cases))]\n    public void Run(string name) => ${call};\n`;
  }
  return [
    `csharp/${file}${suffix}.cs`,
    `namespace P${id}${suffix};\n\n// ${url}\n\n${code}\n\n// ---- test ----\n\npublic class Tests\n{\n${test}}\n`,
  ];
}

// A lambda rather than a method group, so that a solution may add overloads of the same name.
function csLambda(code, method) {
  const params = code.match(new RegExp(`\\b${method}\\(([^)]*)\\)`))?.[1];
  if (params === undefined) fail(`Cannot find ${method} in LeetCode's C# signature.`);
  const names = splitParams(params).map((p) => p.match(/@?\w+$/)[0]);
  return `(${params}) => new Solution().${method}(${names.join(", ")})`;
}

function casesFile() {
  const text = decodeHtml(q.content);
  const outputs = [...text.matchAll(/Output:?\s*([\s\S]*?)(?=\s*(?:Explanation|Example \d|Constraints|Input|Output|Note:|Follow|$))/g)]
    .map((m) => [m[1], m[1].split("\n")[0]].map((s) => s.trim()).find(isJson));
  const inputs = q.exampleTestcaseList;
  const usable = outputs.length === inputs.length;

  // Values are copied as text so that large integers keep every digit.
  const cases = inputs.map((raw, i) => {
    const lines = raw.split("\n").filter((l) => l.trim());
    const bad = lines.find((l) => !isJson(l));
    if (bad) fail(`Cannot read the example input: ${bad}`);
    const fields = [`"name": "example ${i + 1}"`];
    if (isDesign) fields.push(`"ops": ${lines[0]}`, `"args": ${lines[1]}`);
    else fields.push(`"input": [${lines.join(", ")}]`);
    if (usable && outputs[i]) fields.push(`"expected": ${outputs[i].replace(/\s*\n\s*/g, " ")}`);
    else console.log(`note    example ${i + 1} has no readable expected output; add it to cases/${id}.json`);
    return `    {\n      ${fields.join(",\n      ")}\n    }`;
  });

  const anyOrder = /in any order|any order/i.test(text);
  if (anyOrder) {
    console.log(`note    the answer may be in any order: compare is "unordered" (see cases/README.md)`);
  }
  return [
    `cases/${id}.json`,
    `{\n  "compare": "${anyOrder ? "unordered" : "exact"}",\n  "cases": [\n${cases.join(",\n")}\n  ]\n}\n`,
  ];
}

function isJson(s) {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

function decodeHtml(html) {
  const entities = { nbsp: " ", quot: '"', lt: "<", gt: ">", amp: "&", "#39": "'" };
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&(nbsp|quot|lt|gt|amp|#39);/g, (_, e) => entities[e]);
}

// The statement stays HTML: Markdown previews render it as is, tables and superscripts included.
// Markdown ends an HTML block at a blank line, except inside <pre>, so blank lines go only there.
function statementFile() {
  const html = q.content
    .replaceAll("\r\n", "\n")
    .split(/(<pre[\s>][\s\S]*?<\/pre>)/)
    .map((part, i) => (i % 2 ? part : part.replaceAll("&nbsp;", " ").replace(/^\s+/gm, "").trim()))
    .filter(Boolean)
    .join("\n\n");
  const links = [`[LeetCode](${url})`, `[Notes](../notes/${id}.md)`];
  if (!isManual) links.push(`[Cases](../cases/${id}.json)`);
  return [
    `problems/${id}.md`,
    `# ${q.questionFrontendId}. ${q.title}\n\n${q.difficulty} | ${links.join(" | ")}\n\n${html}\n`,
  ];
}

function notesFile() {
  const today = new Date();
  const redo = new Date(today.getTime() + 7 * 86_400_000);
  const day = (d) => d.toLocaleDateString("sv-SE");
  return [
    `notes/${id}.md`,
    `# ${id}. [${q.title}](${url})\n\n- Difficulty: ${q.difficulty}\n- First solved: ${day(today)}\n- Redo on: ${day(redo)}\n- Time taken:\n\n## Approach\n\n## Complexity\n\n## Pitfalls\n`,
  ];
}
