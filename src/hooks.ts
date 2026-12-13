type Event = { collection: string };
type Saved = Event & { content: Record<string, unknown> };

export function postDeployHooks(
  getHookId: () => string | undefined,
  send: typeof fetch = globalThis.fetch.bind(globalThis),
  collections: readonly string[] = ["posts"],
) {
  async function deploy({ collection }: Event) {
    if (!collections.includes(collection)) return;
    const hookId = getHookId();
    if (!hookId) return;

    // The URL is a credential. Never log the request, its error or the response body.
    const url = `https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/${encodeURIComponent(hookId)}`;
    let status = 0;
    // Keep both attempts inside EmDash's five-second hook timeout.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await send(url, {
          method: "POST",
          headers: {
            "User-Agent": "EmDash-Workers-Builds/1.0",
            Accept: "application/json",
          },
          redirect: "manual",
          signal: AbortSignal.timeout(2000),
        });
        status = response.status;
        if (response.ok) {
          const data = (await response.json()) as {
            success?: boolean;
            result?: { build_uuid?: string };
          };
          if (data.success && data.result?.build_uuid) {
            console.log("[workers-builds] Build requested", data.result.build_uuid);
            return;
          }
        }
        if (status < 500 && status !== 429) break;
      } catch {
        status = 0;
      }
      if (!attempt) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    console.error("[workers-builds] Build request failed", { status });
  }

  async function deployLive(event: Saved) {
    if (event.content.status === "published") await deploy(event);
  }

  return {
    // Scheduled publications use the same afterPublish hook.
    "content:afterPublish": deploy,
    "content:afterUnpublish": deploy,
    "content:afterRestore": deployLive,
    "content:afterSave": async (event: Saved) => {
      // Direct published writes can bypass publish. A draft of a live post
      // still has status "published" but carries a draft revision.
      if (!event.content.draftRevisionId) await deployLive(event);
    },
    "content:afterDelete": async (event: Event & { permanent: boolean }) => {
      // EmDash exposes only the ID on deletion. Purging trash has no public effect.
      if (!event.permanent) await deploy(event);
    },
  };
}
