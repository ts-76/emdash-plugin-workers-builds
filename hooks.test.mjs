import manifest from "./package.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";

import { postDeployHooks } from "./dist/hooks.js";

const posts = { collection: "posts" };
const published = { ...posts, content: { status: "published" } };

function fixture() {
  const requests = [];
  const hooks = postDeployHooks(
    () => "fixture",
    async (url, init) => {
      requests.push(new Request(url, init));
      return Response.json({
        success: true,
        result: { build_uuid: "test-build" },
      });
    },
  );
  return { hooks, requests };
}

test("post lifecycle hooks request builds without sending article data", async () => {
  const { hooks, requests } = fixture();
  await hooks["content:afterPublish"](posts);
  await hooks["content:afterUnpublish"](posts);
  await hooks["content:afterRestore"](published);
  await hooks["content:afterSave"](published);
  await hooks["content:afterDelete"]({ ...posts, permanent: false });
  assert.equal(requests.length, 5);
  for (const request of requests) {
    assert.equal(
      request.url,
      "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/fixture",
    );
    assert.equal(request.method, "POST");
    assert.equal(request.redirect, "manual");
    assert.equal(request.body, null);
  }
});

test("skip drafts, scheduled saves, permanent trash cleanup and unrelated collections", async () => {
  const { hooks, requests } = fixture();
  await hooks["content:afterSave"]({ ...posts, content: { status: "draft" } });
  await hooks["content:afterSave"]({
    ...posts,
    content: { status: "scheduled" },
  });
  await hooks["content:afterSave"]({
    ...posts,
    content: { status: "published", draftRevisionId: "new-draft" },
  });
  await hooks["content:afterRestore"]({
    ...posts,
    content: { status: "draft" },
  });
  await hooks["content:afterDelete"]({ ...posts, permanent: true });
  await hooks["content:afterPublish"]({ collection: "portfolio" });
  assert.equal(requests.length, 0);
});

test("no secret disables delivery and transient failures retry once", async () => {
  let attempts = 0;
  let id;
  const hooks = postDeployHooks(
    () => id,
    async () => {
      if (++attempts === 1) throw new Error("network failure");
      return Response.json({ success: true, result: { build_uuid: "retry" } });
    },
  );
  await hooks["content:afterPublish"](posts);
  assert.equal(attempts, 0);
  id = "fixture";
  await hooks["content:afterPublish"](posts);
  assert.equal(attempts, 2);
});

import { workersBuilds } from "./dist/index.js";

test("descriptor serializes only binding name and collections", () => {
  const plugin = workersBuilds({ secretName: "BUILD_ID", collections: ["pages"], token: "hidden" });
  assert.deepEqual(plugin.options, { secretName: "BUILD_ID", collections: ["pages"] });
  assert.equal(plugin.format, "native");
  assert.equal(plugin.version, manifest.version);
  assert.ok(import.meta.resolve(plugin.entrypoint).endsWith("/dist/runtime.js"));
  assert.throws(() => workersBuilds({ secretName: "https://example.com/secret" }));
});

test("custom collection and permanent HTTP errors", async () => {
  let attempts = 0;
  const hooks = postDeployHooks(
    () => "fixture",
    async () => {
      attempts++;
      return new Response(null, { status: 403 });
    },
    ["pages"],
  );
  await hooks["content:afterPublish"](posts);
  assert.equal(attempts, 0);
  await hooks["content:afterPublish"]({ collection: "pages" });
  assert.equal(attempts, 1);
});
