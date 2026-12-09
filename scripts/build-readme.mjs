#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
const USER = process.env.GH_USER ?? "rlawoals0529";
const HIDDEN = new Set(["homeward", "streaming-markdown", "arc-agi-3-agent"]);
const copy = new Map(JSON.parse(readFileSync(new URL("../data/project-copy.json", import.meta.url), "utf8")).map(p => [p.name.toLowerCase(), p.description]));
const headers = { accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
let repos = [];
for (let page = 1; ; page++) {
  const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}&sort=pushed`, { headers });
  if (!res.ok) throw new Error(`GitHub returned ${res.status}; README unchanged`);
  const batch = await res.json();
  if (!Array.isArray(batch)) throw new Error("Unexpected API response; README unchanged");
  repos.push(...batch);
  if (batch.length < 100) break;
}
repos = repos.filter(r => !r.private && !r.fork && !r.archived && r.name.toLowerCase() !== USER.toLowerCase() && !HIDDEN.has(r.name.toLowerCase()) && (copy.has(r.name.toLowerCase()) || r.description))
  .sort((a,b) => (a.name.toLowerCase() === "atlas" ? -1 : b.name.toLowerCase() === "atlas" ? 1 : a.name.localeCompare(b.name)));
if (!repos.length) throw new Error("No public projects returned; README unchanged");
const clean = value => String(value).replace(/\|/g, "&#124;").replace(/[\r\n]+/g, " ").replace(/[<>]/g, "");
const rows = repos.map(r => `| [${clean(r.name)}](https://github.com/${USER}/${encodeURIComponent(r.name)}) | ${clean(copy.get(r.name.toLowerCase()) ?? r.description)} |`).join("\n");
const start = "<!-- projects:start -->", end = "<!-- projects:end -->";
const before = readFileSync("README.md", "utf8");
if (!before.includes(start) || !before.includes(end)) throw new Error("Project markers missing; README unchanged");
const table = `${start}\n\n| Project | What it does |\n| --- | --- |\n${rows}\n\n<sub>Updated from public GitHub repositories · ${new Date().toISOString().slice(0,10)}.</sub>\n\n${end}`;
writeFileSync("README.md", before.replace(new RegExp(start + "[\\s\\S]*?" + end), () => table));
console.log(`Updated ${repos.length} public projects.`);
