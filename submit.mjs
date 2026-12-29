// Usage: node submit.mjs <solution file> [--force] [--dry-run]
//        node submit.mjs <solution or case file> --cases [--dry-run]
// Runs the local tests, copies the code LeetCode needs and opens the problem page.
// --cases copies the inputs that have no expected value yet, for LeetCode's custom testcase.
// It never logs in: pasting and pressing Submit stay with you.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const TEST_LIMIT_SECONDS = 30;
const TEST_MARKER = "// ---- test ----";
const LANGUAGES = {
  go: { label: "Go", strip: /^package .*$/m },
  cpp: { label: "C++", strip: /^#include "lc\.h".*$/m },
  csharp: { label: "C#", strip: /^namespace .*;.*$/m },
};

class UserError extends Error {}

try {
  await main(process.argv.slice(2));
} catch (e) {
  if (!(e instanceof UserError)) throw e;
  console.error(`\n${e.message}`);
  process.exitCode = 1;
}

async function main(argv) {
  const flags = argv.filter((a) => a.startsWith("--"));
  const [target, ...extra] = argv.filter((a) => !a.startsWith("--"));
  if (!target || extra.length || flags.some((f) => !["--force", "--cases", "--dry-run"].includes(f))) {
    throw new UserError("Usage: node submit.mjs <solution file> [--force] [--cases] [--dry-run]");
  }
  const dryRun = flags.includes("--dry-run");
  if (flags.includes("--cases")) return copyCases(target, dryRun);

  const problem = findProblem(target);
  if (!flags.includes("--force") && !(await runTests(problem))) {
    throw new UserError("Local tests failed, so nothing was copied. Add --force to submit anyway.");
  }
  const code = extractCode(problem);
  deliver(code, problem.url, dryRun);
  if (!dryRun) {
    console.log(`\nCopied the ${LANGUAGES[problem.lang].label} solution and opened ${problem.url}`);
    console.log(`Choose ${LANGUAGES[problem.lang].label} in the editor, then Ctrl+A, Ctrl+V and Submit.`);
  }
}

function findProblem(target) {
  let path = resolve(target);
  if (!existsSync(path)) throw new UserError(`File not found: ${target}`);
  const [lang] = relative(root, path).split(/[\\/]/);
  if (lang === "go") path = join(statSync(path).isDirectory() ? path : dirname(path), "solution.go");

  const name = lang === "go" ? basename(dirname(path)) : basename(path).replace(/\.\w+$/, "");
  const id = name.match(/^p(\d+)_/i)?.[1];
  if (!LANGUAGES[lang] || !id || !existsSync(path)) {
    throw new UserError("Open a solution first, e.g. go/p0001_two_sum/solution.go or cpp/p0001_two_sum.cpp.");
  }
  const suffix = name.match(/__\d+$/)?.[0] ?? ""; // a further solution made with new.mjs --another
  const slug = name.slice(0, name.length - suffix.length).replace(/^p\d+_/i, "").replaceAll("_", "-");
  return { lang, path, name, id, suffix, url: `https://leetcode.com/problems/${slug}/` };
}

async function runTests({ lang, name, id, suffix }) {
  const cpp = join(root, "cpp");
  const cmake = "C:/msys64/ucrt64/bin/cmake.exe";
  // Building has no time limit; running the solution does.
  switch (lang) {
    case "go":
      return run("go", ["test", "-timeout", `${TEST_LIMIT_SECONDS}s`, `./go/${name}`]);
    case "cpp":
      return (
        (await run(cmake, ["--preset", "default", "--log-level=WARNING"], { cwd: cpp })) &&
        (await run(cmake, ["--build", "--preset", "default", "--target", name], { cwd: cpp })) &&
        (await run(join(cpp, "build", `${name}.exe`), [], { cwd: cpp, limited: true }))
      );
    case "csharp":
      return (
        (await run("dotnet", ["build", "csharp", "--nologo", "-v", "quiet"])) &&
        (await run("dotnet", ["test", "csharp", "--no-build", "--filter", `FullyQualifiedName~P${id}${suffix}.`], {
          limited: true,
        }))
      );
  }
}

// Resolves to whether the command succeeded. A limited command that runs too long is stopped
// together with every process it started.
function run(command, args, { cwd = root, limited = false } = {}) {
  return new Promise((done, failed) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    let stopped = false;
    const timer = setTimeout(() => {
      stopped = true;
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
    }, TEST_LIMIT_SECONDS * 1000);
    if (!limited) clearTimeout(timer);
    child.on("error", (e) => {
      clearTimeout(timer);
      failed(new UserError(`Could not run ${command}: ${e.message}`));
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      if (stopped) {
        failed(new UserError(`Stopped after ${TEST_LIMIT_SECONDS} seconds, so nothing was copied. Is there an endless loop?`));
      } else {
        done(code === 0);
      }
    });
  });
}

function extractCode({ lang, path }) {
  let code = readFileSync(path, "utf8").replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  if (lang !== "go") {
    const end = code.indexOf(TEST_MARKER);
    if (end < 0) throw new UserError(`"${TEST_MARKER}" is missing, so the test code cannot be left out.`);
    code = code.slice(0, end);
  }
  return (
    code
      .replace(LANGUAGES[lang].strip, "")
      .replace(/^\/\/ https:\/\/leetcode\.com\/problems\/.*$/m, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

function copyCases(target, dryRun) {
  const id = target.match(/(?:^|[\\/])p?(\d{4,})(?:_[^\\/]*)?(?:\.\w+)?(?:[\\/][^\\/]*)?$/i)?.[1];
  if (!id) throw new UserError("Open a solution or a cases/NNNN.json file first.");
  const path = join(root, "cases", `${id}.json`);
  if (!existsSync(path)) throw new UserError(`cases/${id}.json does not exist.`);

  let file;
  try {
    // Keep numbers as written, so large integers do not lose digits.
    file = JSON.parse(readFileSync(path, "utf8"), (_, value, { source }) =>
      typeof value === "number" ? JSON.rawJSON(source) : value,
    );
  } catch (e) {
    throw new UserError(`cases/${id}.json is not valid JSON: ${e.message}`);
  }
  const pending = file.cases.filter((c) => !("expected" in c));
  if (!pending.length) throw new UserError(`Every case in cases/${id}.json already has an expected value.`);

  const lines = pending.flatMap((c) => (c.ops ? [c.ops, c.args] : c.input).map((v) => JSON.stringify(v)));
  deliver(lines.join("\n") + "\n", null, dryRun);
  if (!dryRun) {
    console.log(`Copied ${pending.length} case(s): ${pending.map((c) => c.name).join(", ")}`);
    console.log(`Paste into LeetCode's Testcase box and press Run, then add each Expected to cases/${id}.json.`);
  }
}

function deliver(text, url, dryRun) {
  if (dryRun) {
    process.stdout.write(text);
    return;
  }
  // Base64 keeps non-ASCII comments intact whatever the console code page is.
  const script =
    "Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())))";
  const copied = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    input: Buffer.from(text, "utf8").toString("base64"),
    encoding: "utf8",
  });
  if (copied.status !== 0) throw new UserError(`Could not copy to the clipboard: ${copied.stderr || copied.error}`);
  if (url) spawnSync("rundll32.exe", ["url.dll,FileProtocolHandler", url]);
}
