<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Capsule messages and gift contents are only read and written through database functions (`create_capsule_with_key`, `get_capsule`, `get_capsule_gift`, `get_capsule_for_edit`, `save_capsule_content`, called from `src/lib/capsules.server.ts`); the `capsules` table has no direct access. Why: the lock must be enforced by the database, never by browser code.
- Editing a capsule has no accounts: every edit server function checks the capsule's private edit key, which the sender's browser keeps (`src/lib/saved-capsules.ts`). Why: senders never sign in.
- Capsule photos live in the private `capsule-photos` bucket with no storage policies; the server hands out signed upload slots and signed view links only after checking the edit key or the unlock time. Why: photos are locked like the message.
- Database changes are additive (new functions beside old ones). Why: preview and the published site share one database.
- Decorative backgrounds use deterministic positions (`src/components/Atmosphere.tsx`), never `Math.random()` at render. Why: avoids server/browser render mismatches.
