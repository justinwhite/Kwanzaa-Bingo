import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const rootDir = path.resolve(import.meta.dirname, "..");
const htmlPath = path.join(rootDir, "index.html");
const html = fs.readFileSync(htmlPath, "utf8");

if (!html.startsWith("<!DOCTYPE html>")) {
  throw new Error("index.html must start with <!DOCTYPE html>");
}

const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (scriptMatches.length !== 1) {
  throw new Error(`Expected exactly 1 inline <script> block in index.html, found ${scriptMatches.length}`);
}

// Ensure the app remains offline-ready with no external script or stylesheet dependencies
if (/<(?:script|link)\b[^>]+(?:src|href)=["']https?:\/\//i.test(html)) {
  throw new Error("index.html must not reference external http(s) scripts or stylesheets");
}

// Validate inline JavaScript syntax without executing it
const scriptContent = scriptMatches[0][1];
new vm.Script(scriptContent, { filename: "index.html" });

console.log("index.html static and syntax checks passed.");
