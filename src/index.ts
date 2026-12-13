import type { PluginDescriptor } from "emdash";
import { version } from "./version.js";

export interface Options {
  collections?: string[];
  secretName?: string;
}

export function workersBuilds({
  collections = ["posts"],
  secretName = "WORKERS_DEPLOY_HOOK_ID",
}: Options = {}): PluginDescriptor<Options> {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(secretName)) {
    throw new Error("Pass the Worker secret binding name, never the deploy hook URL or ID.");
  }
  return {
    id: "workers-builds",
    version,
    format: "native",
    displayName: "Cloudflare Workers Builds",
    entrypoint: "emdash-plugin-workers-builds/runtime",
    capabilities: ["content:read"],
    options: { collections, secretName },
  };
}
