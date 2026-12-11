import { runP0Harness } from "../test/maia/harness.js";

const reports = await runP0Harness();
for (const report of reports) {
  const label = report.passed ? "PASS" : "FAIL";
  process.stdout.write(
    `${label} ${report.id} ${report.mode} | tools=${report.result.executed.join(",") || "none"} | denied=${report.result.denied.join(",") || "none"}\n`,
  );
}
const failures = reports.filter((report) => !report.passed);
process.stdout.write(
  `MAIA P0: ${reports.length - failures.length}/${reports.length} passed\n`,
);
if (failures.length) process.exitCode = 1;
