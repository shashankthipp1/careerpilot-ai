import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("Gemini sends only approved fields and never switches providers on quota errors", async () => {
  const code = ts.transpileModule(
    readFileSync("app/api/gemini.ts", "utf8") +
      readFileSync("app/api/write/route.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const body = {
    provider: "Gemini",
    item: {
      Type: "Thank you",
      Style: "Warm",
      Job: "Analyst",
      Recruiter: "private",
      Company: "private",
      Description: "private",
      Message: "private",
    },
    profile: "private",
    resume: "private",
  };
  const api = {};
  let calls = 0;
  const core = {
    owner: async () => "test",
    input: async () => body,
    limit: async () => {},
    env: () => "mock",
    Issue: Error,
    fail: (e) => ({ error: e.message }),
  };
  runInNewContext(code, {
    exports: api,
    require: (id) =>
      id === "../gemini"
        ? api
        : id === "../core"
          ? core
          : { types: "Thank you" },
    process: { env: { GEMINI_API_KEY: "mock" } },
    Response,
    AbortSignal,
    fetch: async (url, req) => {
      calls++;
      assert.equal(new URL(url).hostname, "generativelanguage.googleapis.com");
      assert.ok(!req.body.includes("private"));
      assert.ok(req.body.includes("Analyst"));
      if (calls === 2) return new Response(null, { status: 429 });
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [{ thought: true, text: "skip" }, { text: "Thank you!" }],
            },
          },
        ],
      });
    },
  });
  assert.deepEqual(await (await api.POST()).json(), { text: "Thank you!" });
  assert.match((await api.POST()).error, /quota/);
  assert.equal(calls, 2);
});
