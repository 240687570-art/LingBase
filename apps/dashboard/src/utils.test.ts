import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  storagePathInUrl,
  buildUploadCurl,
  extractAiAssistantContent,
  formatCny,
  formatNumber,
  goalCanStartWithoutProject,
  forgeChangeTypeLabel,
  forgeChangeStatusLabel,
  forgeRiskLabel,
  forgeApplyStatusLabel,
  forgeApplyCheckLabel,
  forgeSandboxRunStatusLabel,
  forgeSandboxModeLabel,
  forgeCapabilityStatusLabel,
  forgeBenchmarkLevelLabel,
  inferForgeStarter,
  displayForgeCopy
} from "./utils/index.js";

describe("storagePathInUrl", () => {
  it("matches raw path in URL", () => {
    assert.ok(storagePathInUrl("http://cdn/file.txt", "file.txt"));
  });

  it("matches encoded segments in URL", () => {
    // Function encodes each segment separately, not the whole path
    assert.ok(storagePathInUrl("http://cdn/my/file.txt", "my/file.txt"));
  });

  it("returns false for empty URL", () => {
    assert.equal(storagePathInUrl("", "file.txt"), false);
  });

  it("returns false for empty path", () => {
    assert.equal(storagePathInUrl("http://cdn/file.txt", ""), false);
  });

  it("returns false when path not in URL", () => {
    assert.equal(storagePathInUrl("http://cdn/other.txt", "file.txt"), false);
  });

  it("handles nested paths", () => {
    assert.ok(storagePathInUrl("http://cdn/projects/p1/buckets/b/docs/readme.md", "docs/readme.md"));
  });

  it("handles special characters in path", () => {
    assert.ok(storagePathInUrl("http://cdn/%E4%B8%AD%E6%96%87.txt", "中文.txt"));
  });
});

describe("buildUploadCurl", () => {
  it("builds basic curl command", () => {
    const result = buildUploadCurl("http://upload/file", {});
    assert.ok(result.includes("curl -X PUT"));
    assert.ok(result.includes('"http://upload/file"'));
    assert.ok(result.includes("--upload-file ./avatar.png"));
  });

  it("includes headers", () => {
    const result = buildUploadCurl("http://upload/file", {
      "Content-Type": "image/png",
      "x-amz-acl": "private"
    });
    assert.ok(result.includes('-H "Content-Type: image/png"'));
    assert.ok(result.includes('-H "x-amz-acl: private"'));
  });

  it("uses custom filename", () => {
    const result = buildUploadCurl("http://upload/file", {}, "photo.jpg");
    assert.ok(result.includes("--upload-file photo.jpg"));
  });

  it("handles empty headers", () => {
    const result = buildUploadCurl("http://upload/file", {});
    assert.ok(!result.includes("-H"));
  });
});

describe("extractAiAssistantContent", () => {
  it("extracts string content from choices", () => {
    const response = { choices: [{ message: { content: "Hello world" } }] };
    assert.equal(extractAiAssistantContent(response), "Hello world");
  });

  it("returns JSON for non-string content", () => {
    const response = { choices: [{ message: { content: { key: "value" } } }] };
    const result = extractAiAssistantContent(response);
    assert.ok(result.includes('"key"'));
    assert.ok(result.includes('"value"'));
  });

  it("returns JSON for empty content", () => {
    const response = { choices: [{ message: { content: "" } }] };
    const result = extractAiAssistantContent(response);
    assert.ok(result.includes("choices"));
  });

  it("handles missing choices", () => {
    const result = extractAiAssistantContent({});
    assert.ok(result.includes("{}"));
  });

  it("handles undefined response", () => {
    const result = extractAiAssistantContent(undefined);
    assert.equal(result, "undefined");
  });

  it("trims whitespace-only content", () => {
    const response = { choices: [{ message: { content: "   " } }] };
    const result = extractAiAssistantContent(response);
    assert.ok(result.includes("choices"));
  });
});

describe("formatCny", () => {
  it("formats zero", () => {
    assert.equal(formatCny(0), "¥0.00");
  });

  it("formats cents to yuan", () => {
    assert.equal(formatCny(100), "¥1.00");
    assert.equal(formatCny(1234), "¥12.34");
  });

  it("handles large amounts", () => {
    assert.equal(formatCny(99999999), "¥999999.99");
  });

  it("handles fractional cents", () => {
    assert.equal(formatCny(1), "¥0.01");
  });
});

describe("formatNumber", () => {
  it("formats small numbers as-is", () => {
    assert.equal(formatNumber(0), "0");
    assert.equal(formatNumber(42), "42");
    assert.equal(formatNumber(999), "999");
  });

  it("formats thousands with k suffix", () => {
    assert.equal(formatNumber(1000), "1.0k");
    assert.equal(formatNumber(1500), "1.5k");
    assert.equal(formatNumber(999999), "1000.0k");
  });

  it("formats millions with M suffix", () => {
    assert.equal(formatNumber(1000000), "1.0M");
    assert.equal(formatNumber(2500000), "2.5M");
  });

  it("handles negative numbers", () => {
    assert.equal(formatNumber(-100), "-100");
  });
});

describe("goalCanStartWithoutProject", () => {
  it("allows billing goal without project", () => {
    assert.ok(goalCanStartWithoutProject("billingGoal"));
  });

  it("allows forge without project", () => {
    assert.ok(goalCanStartWithoutProject("forge"));
  });

  it("blocks other panels", () => {
    assert.equal(goalCanStartWithoutProject("authGoal"), false);
    assert.equal(goalCanStartWithoutProject("dataGoal"), false);
    assert.equal(goalCanStartWithoutProject("storageGoal"), false);
    assert.equal(goalCanStartWithoutProject("aiGoal"), false);
  });
});

describe("forgeChangeTypeLabel", () => {
  it("returns Chinese labels for change types", () => {
    assert.equal(forgeChangeTypeLabel("create"), "新增");
    assert.equal(forgeChangeTypeLabel("update"), "修改");
    assert.equal(forgeChangeTypeLabel("delete"), "删除");
  });

  it("returns unknown for unrecognized type", () => {
    assert.equal(forgeChangeTypeLabel("unknown" as any), "未知");
  });
});

describe("forgeChangeStatusLabel", () => {
  it("returns Chinese labels for statuses", () => {
    assert.equal(forgeChangeStatusLabel("ready"), "可确认写入");
    assert.equal(forgeChangeStatusLabel("blocked"), "暂不写入");
  });
});

describe("forgeRiskLabel", () => {
  it("returns Chinese risk labels", () => {
    assert.equal(forgeRiskLabel("high"), "高风险");
    assert.equal(forgeRiskLabel("medium"), "中风险");
    assert.equal(forgeRiskLabel("low"), "低风险");
  });
});

describe("forgeApplyStatusLabel", () => {
  it("returns Chinese apply status labels", () => {
    assert.equal(forgeApplyStatusLabel("applied"), "已写入");
    assert.equal(forgeApplyStatusLabel("blocked"), "已拦截");
    assert.equal(forgeApplyStatusLabel("failed"), "写入失败");
  });
});

describe("forgeApplyCheckLabel", () => {
  it("returns Chinese check labels", () => {
    assert.equal(forgeApplyCheckLabel("passed"), "通过");
    assert.equal(forgeApplyCheckLabel("blocked"), "拦截");
    assert.equal(forgeApplyCheckLabel("failed"), "失败");
  });
});

describe("forgeSandboxRunStatusLabel", () => {
  it("returns Chinese run status labels", () => {
    assert.equal(forgeSandboxRunStatusLabel("passed"), "已通过");
    assert.equal(forgeSandboxRunStatusLabel("failed"), "未通过");
    assert.equal(forgeSandboxRunStatusLabel("blocked"), "已拦截");
    assert.equal(forgeSandboxRunStatusLabel("queued"), "等待执行");
  });
});

describe("forgeSandboxModeLabel", () => {
  it("returns Chinese mode labels", () => {
    assert.equal(forgeSandboxModeLabel("isolated-runner"), "隔离执行器");
    assert.equal(forgeSandboxModeLabel("virtual-patch"), "预检沙箱");
  });
});

describe("forgeCapabilityStatusLabel", () => {
  it("returns Chinese capability labels", () => {
    assert.equal(forgeCapabilityStatusLabel("ready"), "已具备");
    assert.equal(forgeCapabilityStatusLabel("partial"), "建设中");
    assert.equal(forgeCapabilityStatusLabel("blocked"), "阻塞");
    assert.equal(forgeCapabilityStatusLabel("planned"), "规划");
  });
});

describe("forgeBenchmarkLevelLabel", () => {
  it("returns Chinese benchmark level labels", () => {
    assert.equal(forgeBenchmarkLevelLabel("writeback-ready"), "验证后写回");
    assert.equal(forgeBenchmarkLevelLabel("sandboxed"), "隔离运行");
    assert.equal(forgeBenchmarkLevelLabel("preflight"), "预检阶段");
  });
});

describe("inferForgeStarter", () => {
  it("matches by file path", () => {
    const run = {
      id: "test",
      projectId: "proj",
      objective: "test",
      status: "passed" as const,
      files: [{ path: "src/App.tsx" }],
      capabilities: [],
      phases: [],
      createdAt: ""
    };
    const starter = inferForgeStarter(run as any);
    assert.ok(starter);
  });

  it("falls back to first starter when no match", () => {
    const run = {
      id: "test",
      projectId: "proj",
      objective: "test",
      status: "passed" as const,
      files: [{ path: "unknown.txt" }],
      capabilities: [],
      phases: [],
      createdAt: ""
    };
    const starter = inferForgeStarter(run as any);
    assert.ok(starter);
  });
});

describe("displayForgeCopy", () => {
  it("replaces CODEX with Forge", () => {
    assert.equal(displayForgeCopy("Use CODEX to build"), "Use Forge to build");
  });

  it("replaces Codex with Forge", () => {
    assert.equal(displayForgeCopy("Codex is ready"), "Forge is ready");
  });

  it("handles text without replacements", () => {
    assert.equal(displayForgeCopy("Hello world"), "Hello world");
  });
});
