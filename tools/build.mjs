import { build } from "esbuild";
import fs from "node:fs";
fs.mkdirSync("build", { recursive: true });
await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  format: "iife",
  minify: true,
  target: "es2020",
  outfile: "build/app.js",
  legalComments: "eof",
});
fs.copyFileSync("index.html", "build/index.html");
fs.cpSync("assets", "build/assets", { recursive: true });
