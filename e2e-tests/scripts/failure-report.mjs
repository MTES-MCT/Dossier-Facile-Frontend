// Builds a single self-contained HTML page with the screenshots of failed tests, so CI can upload
// it unzipped (upload-artifact `archive: false`) and GitHub opens it in the browser.
// Videos stay in the zipped cypress-videos artifact: embedded, they would make the page too heavy.
// Usage: node scripts/failure-report.mjs <cypress folder> <output file>
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const [cypressDir, outputFile] = process.argv.slice(2);
if (!cypressDir || !outputFile) {
  console.error("Usage: node failure-report.mjs <cypress folder> <output file>");
  process.exit(1);
}

function listFiles(dir, extension) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => join(entry.parentPath, entry.name));
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function dataUri(file) {
  return `data:image/png;base64,${readFileSync(file).toString("base64")}`;
}

function formatSize(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Cypress names failure screenshots "<suite> -- <test> (failed) (attempt N).png",
// in a folder named after the spec path. The first attempt has no "(attempt N)".
function parseScreenshot(file, screenshotsDir) {
  const path = relative(screenshotsDir, file).split(sep);
  const name = path.pop().replace(/\.png$/, "");
  const match = name.match(/^(.*?) \(failed\)(?: \(attempt (\d+)\))?$/);
  return {
    spec: path.join("/"),
    test: match ? match[1] : name,
    attempt: match?.[2] ? Number(match[2]) : 1,
    failed: Boolean(match),
    file,
  };
}

const screenshotsDir = join(cypressDir, "screenshots");

// spec -> test title -> screenshots
const specs = new Map();
for (const file of listFiles(screenshotsDir, ".png")) {
  const shot = parseScreenshot(file, screenshotsDir);
  if (!specs.has(shot.spec)) specs.set(shot.spec, new Map());
  const tests = specs.get(shot.spec);
  if (!tests.has(shot.test)) tests.set(shot.test, []);
  tests.get(shot.test).push(shot);
}

const runUrl = process.env.RUN_URL;
const sections = [...specs.keys()].sort().map((spec) => {
  const tests = specs.get(spec);
  const testBlocks = [...tests.keys()].sort().map((test) => {
    const shots = tests.get(test).sort((a, b) => a.attempt - b.attempt);
    const figures = shots
      .map((shot) => {
        const caption = shot.failed ? `Attempt ${shot.attempt}` : "Screenshot";
        return `<figure><img src="${dataUri(shot.file)}" alt="${escapeHtml(`${test}, ${caption}`)}" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
      })
      .join("\n");
    return `<h3>${escapeHtml(test)}</h3>\n${figures}`;
  });
  return `<section>\n<h2>${escapeHtml(spec)}</h2>\n${testBlocks.join("\n")}\n</section>`;
});

const body = sections.length
  ? sections.join("\n")
  : "<p>No failure screenshot was recorded: see the workflow logs.</p>";
const runLink = runUrl ? `<p><a href="${escapeHtml(runUrl)}">Workflow run</a></p>` : "";

writeFileSync(
  outputFile,
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>E2E failures</title>
<style>
body { font-family: system-ui, sans-serif; margin: 2rem; color: #161616; }
section { border-top: 1px solid #ddd; padding-top: 1rem; margin-top: 2rem; }
figure { margin: 0 0 1.5rem; }
img { max-width: 100%; border: 1px solid #ddd; }
figcaption { color: #666; font-size: 0.9rem; }
</style>
</head>
<body>
<h1>E2E failures</h1>
${runLink}
${body}
</body>
</html>
`,
);
console.log(`Wrote ${outputFile} (${formatSize(statSync(outputFile).size)}, ${specs.size} spec(s))`);
