import { env } from "cloudflare:workers";
import { definePlugin } from "emdash";
import { postDeployHooks } from "./hooks.js";
import { workersBuilds, type Options } from "./index.js";

export function createPlugin(options: Options = {}) {
  const { id, version } = workersBuilds(options);
  const { collections, secretName = "WORKERS_DEPLOY_HOOK_ID" } = options;
  return definePlugin({
    id,
    version,
    capabilities: ["content:read"],
    hooks: postDeployHooks(
      () => {
        const value = (env as Record<string, unknown>)[secretName];
        return typeof value === "string" ? value : undefined;
      },
      undefined,
      collections,
    ),
  });
}
