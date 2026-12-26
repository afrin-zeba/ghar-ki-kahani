// Draws the matchbox label for each question with Chrome: node scripts/prints.mjs [id…]
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { families } from "../lib/fixtures.ts";
import { moreQuestions } from "../lib/questions.ts";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const only = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), "prints-"));
const three = `file://${resolve("node_modules/three")}`;
const page = join(tmp, "label.html");
writeFileSync(page, `<!doctype html><meta charset="utf8"><link href="https://fonts.googleapis.com/css2?family=Allura&display=block" rel="stylesheet">
<style>body{margin:0;position:relative}body>*{position:absolute;inset:0}</style>
<script type="importmap">{"imports":{"three":"${three}/build/three.module.js","three/addons/":"${three}/examples/jsm/"}}</script>
<script type="module" src="file://${resolve("scripts/label.js")}"></script>`);

for (const { id } of [...families.saxena.questions, ...moreQuestions]) {
  if (only.length && !only.includes(id)) continue;
  const png = join(tmp, `${id}.png`);
  execFileSync(CHROME, ["--headless=new", "--allow-file-access-from-files", "--use-angle=metal", "--hide-scrollbars", "--window-size=1200,860", "--virtual-time-budget=20000", `--screenshot=${png}`, `file://${page}#${id}`], { stdio: "ignore" });
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "80", png, "--out", `public/prints/${id}.jpg`], { stdio: "ignore" });
  console.log(id);
}
