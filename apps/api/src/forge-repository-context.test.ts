import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectForgeRepositoryContext } from "./forge-repository-context.js";

test("collects safe repository context and skips blocked paths", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "forge-context-"));
  try {
    await mkdir(path.join(root, "src", "pages"), { recursive: true });
    await writeFile(path.join(root, "package.json"), JSON.stringify({ scripts: { build: "vite build", test: "vitest" } }));
    await writeFile(path.join(root, "src", "pages", "Checkout.tsx"), "export function Checkout() { return null; }\n");
    await writeFile(path.join(root, ".env"), "SECRET=do-not-read\n");

    const context = await collectForgeRepositoryContext({
      repositoryRoot: root,
      allowedPathPrefixes: ["src/"],
      input: {
        objective: "做一个收款页",
        files: ["src/pages/Checkout.tsx", ".env", "../outside.ts"]
      }
    });

    assert.equal(context?.rootLabel.startsWith("forge-context-"), true);
    assert.equal(context?.packageScripts.build, "vite build");
    assert.ok(context?.files.some((file) => file.path === "src/pages/Checkout.tsx"));
    assert.equal(context?.files.some((file) => file.path === ".env"), false);
    assert.ok(context?.skipped.includes(".env"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("follows safe relative imports and sibling page files", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "forge-context-"));
  try {
    await mkdir(path.join(root, "src", "components"), { recursive: true });
    await mkdir(path.join(root, "src", "pages"), { recursive: true });
    await writeFile(path.join(root, "package.json"), JSON.stringify({ scripts: { build: "vite build" } }));
    await writeFile(
      path.join(root, "src", "pages", "MemberPortal.tsx"),
      [
        'import { MemberCard } from "../components/MemberCard";',
        'import "./MemberPortal.css";',
        'import "../secrets.env";',
        "export function MemberPortal() { return <MemberCard />; }"
      ].join("\n")
    );
    await writeFile(path.join(root, "src", "components", "MemberCard.tsx"), "export function MemberCard() { return null; }\n");
    await writeFile(path.join(root, "src", "pages", "MemberPortal.css"), ".memberPortal { display: grid; }\n");
    await writeFile(path.join(root, "src", "secrets.env"), "SECRET=do-not-read\n");

    const context = await collectForgeRepositoryContext({
      repositoryRoot: root,
      allowedPathPrefixes: ["src/"],
      input: {
        objective: "优化会员工作台页面",
        files: ["src/pages/MemberPortal.tsx"]
      }
    });

    const paths = context?.files.map((file) => file.path) ?? [];
    assert.ok(paths.includes("src/pages/MemberPortal.tsx"));
    assert.ok(paths.includes("src/components/MemberCard.tsx"));
    assert.ok(paths.includes("src/pages/MemberPortal.css"));
    assert.equal(paths.includes("src/secrets.env"), false);
    assert.ok(context?.skipped.includes("src/secrets.env"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
