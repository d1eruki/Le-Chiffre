import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
function classify(path) {
  if (path === "README.md" || path === "scripts/select-checks.test.mjs")
    return ["metadata"];
  if (path === "scripts/build-site.test.mjs") return ["quest-tests"];
  return ["full"];
}

export function selectChecks(paths) {
  const changes = new Set();
  for (const path of paths) for (const key of classify(path)) changes.add(key);
  if (changes.has("full")) return complete("Shared or unknown changes");
  return plan(changes, [...changes].join(", ") || "No changes");
}

function complete(reason) {
  return plan(new Set(["full"]), reason);
}

function plan(changes, reason) {
  const deploy = changes.has("full");
  return { reason, build: deploy || changes.has("quest-tests"), deploy };
}

export function compareRevisions(base, head = "HEAD") {
  if (!base) return complete("No verified deployment or PR base");
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 8_000_000 });
  try {
    const paths = git(
      "diff",
      "--name-only",
      "--no-renames",
      "-z",
      base,
      head,
      "--",
    )
      .split("\0")
      .filter(Boolean);
    return selectChecks(paths);
  } catch {
    return complete("Revision comparison failed");
  }
}

if (import.meta.main) {
  const {
    GITHUB_EVENT_NAME,
    BASE_SHA,
    GITHUB_OUTPUT,
    GITHUB_STEP_SUMMARY,
    ALLOW_DEPLOY,
  } = process.env;
  const result =
    GITHUB_EVENT_NAME === "workflow_dispatch"
      ? complete("Manual full check")
      : compareRevisions(BASE_SHA);
  result.deploy &&=
    GITHUB_EVENT_NAME === "push" ||
    (GITHUB_EVENT_NAME === "workflow_dispatch" && ALLOW_DEPLOY === "true");
  const { reason, ...steps } = result;
  const summary =
    [
      "### Checks — " + reason,
      "",
      ...Object.entries(steps).map(
        ([key, value]) =>
          "- " +
          key +
          " — " +
          (value === true ? "run" : value === false ? "skip" : value),
      ),
    ].join("\n") + "\n";
  console.log(summary);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, summary);
  if (GITHUB_OUTPUT)
    for (const [key, value] of Object.entries(steps))
      appendFileSync(GITHUB_OUTPUT, key + "=" + value + "\n");
}
