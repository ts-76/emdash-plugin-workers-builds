# emdash-plugin-workers-builds

Request a Cloudflare Workers Build when content changes in EmDash. This native plugin runs on Cloudflare Workers with EmDash ^1.7.1. It requires no polling or additional database.

## Setup

1. Create a [deploy hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/) on the **target** Worker for the branch that builds your site.
2. In the **CMS** Worker project, run `npx wrangler secret put WORKERS_DEPLOY_HOOK_ID`. Paste only the ID after `/deploy_hooks/` at the prompt. For local development, omit the secret to skip builds.
3. Install the package with `npm install emdash-plugin-workers-builds` and add the plugin to your existing EmDash configuration.

```js
// astro.config.mjs
import { workersBuilds } from 'emdash-plugin-workers-builds'

// Inside emdash({ ... })
plugins: [workersBuilds({ collections: ['posts', 'pages'] })],
```

Deploy the CMS, publish a test post and check the target Worker's build history. The default collection is `posts`. To use a different binding, set `secretName` to its **name**. Never put a credential in plugin options, which are bundled into the application.

## Behavior and trust

This is trusted server code with access to Worker bindings. It declares `content:read` and uses native fetch to POST to `api.cloudflare.com/client/v4/workers/builds/deploy_hooks/<id>` without article data. It does not follow redirects. Logs contain a build UUID or failure status. Rotate a leaked hook immediately.

- Publish (including scheduled publication), unpublish, restore of published content and direct published saves request a build.
- Draft revisions and scheduled saves are skipped. Moving any entry to trash triggers a build because the deletion event omits its previous status. Permanent deletion is skipped.
- Requests time out after two seconds. Network failures, HTTP 429 and 5xx are retried once. Multiple events or retries can start multiple builds. There is no queue or deduplication.
- A missing secret disables delivery. Failure does not roll back publication. Check build logs and retry manually if needed. A build request does not guarantee a successful deployment.

Remove the plugin from the config and redeploy to disable it. No migration is required.

## Development

Use Node.js 24 and Vite+ with pnpm. Run `vp install --frozen-lockfile`, `vp run verify` and `npm pack`. Tests mock deploy requests. Follow the [EmDash native distribution guide](https://docs.emdashcms.com/plugins/creating-native-plugins/distributing/) to test the archive in a separate host.

## Checking an npm publication

After publishing, the read-only `verify-published` job waits up to ten minutes for
`latest`, the archive and provenance metadata. It compares the downloaded bytes
with the approved SHA-512 and checks the source commit and workflow run.
If only this check fails, inspect the registry and **re-run failed jobs**.
Do not re-run the publish job or change the existing tag.
