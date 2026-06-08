import { access, readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import type {
  CreateForgeRunInput,
  ForgeRepositoryContext,
  ForgeRepositoryContextFile,
  ForgeRepositoryFileResponse,
  ForgeRepositoryTreeEntry,
  ForgeRepositoryTreeResponse
} from "@lingbase/shared";

const maxPreviewBytes = 6000;
const maxBrowseFileBytes = 120_000;
const maxTreeEntries = 160;
const maxContextFiles = 14;
const blockedPathPattern = /(^|[\\/])(\.env|node_modules|dist|build|coverage|\.git|\.ssh|secrets?)([\\/]|$)|\.(env|pem|key|crt|p12|sqlite|db)$/i;
const importPattern = /\bfrom\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|^\s*@import\s+["']([^"']+)["']/gm;

export function normalizeForgeRepositoryPath(value: string) {
  return value.replace(/\\/g, "/").replace(/^\/+/, "");
}

function isSafeRelativePath(value: string) {
  const normalized = normalizeForgeRepositoryPath(value);
  return Boolean(normalized) && !normalized.startsWith("../") && !path.isAbsolute(normalized) && !blockedPathPattern.test(normalized);
}

function withinAllowedPrefixes(value: string, prefixes: string[]) {
  const normalized = normalizeForgeRepositoryPath(value);
  return prefixes.some((prefix) => {
    const safePrefix = normalizeForgeRepositoryPath(prefix);
    return normalized === safePrefix.replace(/\/$/, "") || normalized.startsWith(safePrefix.endsWith("/") ? safePrefix : `${safePrefix}/`);
  });
}

function canReadCandidate(value: string, prefixes: string[]) {
  if (value === "package.json") return true;
  return isSafeRelativePath(value) && withinAllowedPrefixes(value, prefixes);
}

export function normalizeForgeAllowedPrefixes(prefixes?: string[]) {
  return prefixes?.length ? prefixes : ["apps/", "packages/", "src/", "docs/", "scripts/"];
}

function isReadableTextFile(value: string) {
  return /\.(cjs|css|csv|html|js|json|jsx|md|mjs|scss|ts|tsx|txt|yaml|yml)$/i.test(value) || path.basename(value) === "package.json";
}

function candidateImportPaths(fromFile: string, specifier: string) {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return [];
  const base = normalizeForgeRepositoryPath(path.join(path.dirname(fromFile), specifier));
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.css`,
    `${base}.scss`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
    `${base}/index.js`,
    `${base}/index.jsx`
  ].map(normalizeForgeRepositoryPath);
}

function extractImportCandidates(file: ForgeRepositoryContextFile) {
  const candidates: string[] = [];
  for (const match of file.contentPreview.matchAll(importPattern)) {
    const specifier = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (!specifier) continue;
    candidates.push(...candidateImportPaths(file.path, specifier));
  }
  return candidates;
}

async function discoverSiblingCandidates(root: string, relativePath: string) {
  const directory = normalizeForgeRepositoryPath(path.dirname(relativePath));
  if (!directory || directory === ".") return [];
  const basename = path.basename(relativePath, path.extname(relativePath));
  const entries = await readdir(path.resolve(root, directory), { withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => normalizeForgeRepositoryPath(path.join(directory, entry.name)))
    .filter((candidate) => {
      if (candidate === relativePath) return false;
      const name = path.basename(candidate);
      const candidateBase = path.basename(candidate, path.extname(candidate));
      return (
        candidateBase === basename ||
        name === "index.ts" ||
        name === "index.tsx" ||
        name === "style.css" ||
        name === "styles.css" ||
        name === `${basename}.module.css` ||
        name === `${basename}.css`
      );
    })
    .slice(0, 6);
}

function purposeForContextFile(filePath: string) {
  if (filePath.endsWith("package.json")) return "项目脚本、依赖和构建入口。";
  if (/App\.tsx$|main\.tsx$|page\.tsx$|route\.ts$|routes\.ts$/i.test(filePath)) return "现有页面、路由或应用入口。";
  if (/style|css/i.test(filePath)) return "现有视觉样式、响应式规则和组件状态。";
  if (/test|spec/i.test(filePath)) return "现有测试约定和验证入口。";
  return "候选目标文件或相关实现上下文。";
}

async function readPreview(root: string, relativePath: string): Promise<ForgeRepositoryContextFile | undefined> {
  const absolutePath = path.resolve(root, relativePath);
  const relative = normalizeForgeRepositoryPath(path.relative(root, absolutePath));
  if (!isSafeRelativePath(relative) || relative !== normalizeForgeRepositoryPath(relativePath)) {
    return undefined;
  }

  const info = await stat(absolutePath).catch(() => undefined);
  if (!info?.isFile()) {
    return undefined;
  }

  const raw = await readFile(absolutePath);
  const truncated = raw.byteLength > maxPreviewBytes;
  const preview = raw.subarray(0, maxPreviewBytes).toString("utf8");
  return {
    path: relative,
    purpose: purposeForContextFile(relative),
    contentPreview: preview,
    truncated
  };
}

function readRootLabel(root: string) {
  return path.basename(root) || root;
}

function isPathAllowedForBrowsing(value: string, prefixes: string[]) {
  const normalized = normalizeForgeRepositoryPath(value);
  if (!normalized) return true;
  return canReadCandidate(normalized, prefixes);
}

async function hasReadableChildren(root: string, relativePath: string, prefixes: string[]) {
  const entries = await readdir(path.resolve(root, relativePath), { withFileTypes: true }).catch(() => []);
  return entries.some((entry) => {
    const childPath = normalizeForgeRepositoryPath(path.join(relativePath, entry.name));
    return entry.isDirectory()
      ? isSafeRelativePath(childPath) && withinAllowedPrefixes(childPath, prefixes)
      : canReadCandidate(childPath, prefixes) && isReadableTextFile(childPath);
  });
}

function topLevelAllowedDirectories(prefixes: string[]) {
  const directories = new Set<string>();
  for (const prefix of prefixes) {
    const [directory] = normalizeForgeRepositoryPath(prefix).split("/").filter(Boolean);
    if (directory) {
      directories.add(directory);
    }
  }
  return [...directories];
}

export async function listForgeRepositoryTree(options: {
  repositoryRoot: string;
  allowedPathPrefixes?: string[];
  path?: string;
}): Promise<ForgeRepositoryTreeResponse> {
  const root = path.resolve(options.repositoryRoot);
  const allowedPrefixes = normalizeForgeAllowedPrefixes(options.allowedPathPrefixes);
  const requestedPath = normalizeForgeRepositoryPath(options.path?.trim() ?? "");
  const skipped: string[] = [];

  if (!isPathAllowedForBrowsing(requestedPath, allowedPrefixes)) {
    throw new Error("Repository path is outside the allowed browsing prefixes.");
  }

  const directoryPath = path.resolve(root, requestedPath || ".");
  const relative = normalizeForgeRepositoryPath(path.relative(root, directoryPath));
  if ((requestedPath && relative !== requestedPath) || relative.startsWith("../") || path.isAbsolute(relative)) {
    throw new Error("Repository path is outside the repository root.");
  }

  const entries: ForgeRepositoryTreeEntry[] = [];
  if (!requestedPath) {
    for (const directory of topLevelAllowedDirectories(allowedPrefixes)) {
      const info = await stat(path.resolve(root, directory)).catch(() => undefined);
      if (info?.isDirectory()) {
        entries.push({
          name: directory,
          path: directory,
          type: "directory",
          childrenHint: await hasReadableChildren(root, directory, allowedPrefixes)
        });
      }
    }
    const packageInfo = await stat(path.resolve(root, "package.json")).catch(() => undefined);
    if (packageInfo?.isFile()) {
      entries.push({ name: "package.json", path: "package.json", type: "file", size: packageInfo.size });
    }
  } else {
    const directoryInfo = await stat(directoryPath).catch(() => undefined);
    if (!directoryInfo?.isDirectory()) {
      throw new Error("Repository path is not a directory.");
    }

    const dirents = await readdir(directoryPath, { withFileTypes: true });
    for (const entry of dirents) {
      const entryPath = normalizeForgeRepositoryPath(path.join(requestedPath, entry.name));
      if (entry.isDirectory()) {
        if (isSafeRelativePath(entryPath) && withinAllowedPrefixes(entryPath, allowedPrefixes)) {
          entries.push({
            name: entry.name,
            path: entryPath,
            type: "directory",
            childrenHint: await hasReadableChildren(root, entryPath, allowedPrefixes)
          });
        } else {
          skipped.push(entryPath);
        }
        continue;
      }

      if (!entry.isFile()) continue;
      if (!canReadCandidate(entryPath, allowedPrefixes) || !isReadableTextFile(entryPath)) {
        skipped.push(entryPath);
        continue;
      }
      const info = await stat(path.resolve(root, entryPath)).catch(() => undefined);
      entries.push({ name: entry.name, path: entryPath, type: "file", size: info?.size });
    }
  }

  entries.sort((left, right) =>
    left.type === right.type ? left.name.localeCompare(right.name) : left.type === "directory" ? -1 : 1
  );

  return {
    rootLabel: readRootLabel(root),
    path: requestedPath,
    allowedPathPrefixes: allowedPrefixes,
    entries: entries.slice(0, maxTreeEntries),
    skipped: [...new Set(skipped)].slice(0, 40)
  };
}

export async function readForgeRepositoryFile(options: {
  repositoryRoot: string;
  allowedPathPrefixes?: string[];
  path: string;
}): Promise<ForgeRepositoryFileResponse> {
  const root = path.resolve(options.repositoryRoot);
  const allowedPrefixes = normalizeForgeAllowedPrefixes(options.allowedPathPrefixes);
  const requestedPath = normalizeForgeRepositoryPath(options.path.trim());
  if (!requestedPath || !canReadCandidate(requestedPath, allowedPrefixes) || !isReadableTextFile(requestedPath)) {
    throw new Error("Repository file is outside the allowed browsing prefixes or is not a readable text file.");
  }

  const absolutePath = path.resolve(root, requestedPath);
  const relative = normalizeForgeRepositoryPath(path.relative(root, absolutePath));
  if (relative !== requestedPath || relative.startsWith("../") || path.isAbsolute(relative)) {
    throw new Error("Repository file is outside the repository root.");
  }

  const info = await stat(absolutePath).catch(() => undefined);
  if (!info?.isFile()) {
    throw new Error("Repository file was not found.");
  }

  const raw = await readFile(absolutePath);
  const truncated = raw.byteLength > maxBrowseFileBytes;
  return {
    rootLabel: readRootLabel(root),
    path: requestedPath,
    size: raw.byteLength,
    content: raw.subarray(0, maxBrowseFileBytes).toString("utf8"),
    truncated
  };
}

function scriptsFromPackageJson(content: string) {
  try {
    const parsed = JSON.parse(content) as { scripts?: Record<string, unknown> };
    return Object.fromEntries(
      Object.entries(parsed.scripts ?? {})
        .filter((entry): entry is [string, string] => typeof entry[1] === "string")
        .slice(0, 20)
    );
  } catch {
    return {};
  }
}

export async function collectForgeRepositoryContext(options: {
  repositoryRoot: string;
  allowedPathPrefixes?: string[];
  input: CreateForgeRunInput;
}): Promise<ForgeRepositoryContext | undefined> {
  const root = path.resolve(options.repositoryRoot);
  await access(root).catch(() => undefined);

  const allowedPrefixes = normalizeForgeAllowedPrefixes(options.allowedPathPrefixes);
  const skipped: string[] = [];
  const requestedFiles = Array.isArray(options.input.files) ? options.input.files : [];
  const candidateFiles = [
    "package.json",
    ...requestedFiles,
    "apps/dashboard/src/App.tsx",
    "apps/dashboard/src/styles.css",
    "apps/api/src/routes.ts",
    "apps/api/src/forge-agent.ts"
  ]
    .map((file) => normalizeForgeRepositoryPath(typeof file === "string" ? file.trim() : ""))
    .filter(Boolean);
  const queue: string[] = [];
  const queued = new Set<string>();
  const enqueue = (file: string) => {
    const normalized = normalizeForgeRepositoryPath(file);
    if (!normalized || queued.has(normalized)) return;
    if (!canReadCandidate(normalized, allowedPrefixes)) {
      skipped.push(normalized);
      return;
    }
    queued.add(normalized);
    queue.push(normalized);
  };

  for (const file of candidateFiles) {
    enqueue(file);
  }

  const files: ForgeRepositoryContextFile[] = [];
  while (queue.length && files.length < maxContextFiles) {
    const file = queue.shift();
    if (!file) break;
    const preview = await readPreview(root, file).catch(() => undefined);
    if (preview) {
      files.push(preview);
      for (const candidate of extractImportCandidates(preview)) {
        enqueue(candidate);
      }
      for (const candidate of await discoverSiblingCandidates(root, preview.path)) {
        enqueue(candidate);
      }
    } else {
      skipped.push(file);
    }
  }

  const packageFile = files.find((file) => file.path === "package.json");
  const packageScripts = packageFile ? scriptsFromPackageJson(packageFile.contentPreview) : {};
  if (files.length === 0 && Object.keys(packageScripts).length === 0) {
    return undefined;
  }

  return {
    rootLabel: readRootLabel(root),
    packageScripts,
    files,
    skipped: [...new Set(skipped)].slice(0, 20)
  };
}
