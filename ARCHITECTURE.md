# Architecture
Browser → Express → Genie → (in-memory MCP) → tools → core. External assistants → `/mcp` → same tools → core.

**Why the confirmation id lives in code.** A prompt can be ignored or injected. `place` checks that the id exists, belongs to the user, has not expired (10 min), is unused, and matches the current cart.

**Ask or act.** Act using profile defaults; ask one question only when there is no basis for a search or two readings give different orders.

**Guardrails.** `unsafe()` filters search and menus and is rechecked at add, preview and place. Descriptions are never loaded into tool output. Genie also needs a literal "yes" in a later turn.

**Limits.** External MCP clients control their own "yes" and `confirm_large`; the server cannot see their user. Allergens mentioned only in chat depend on the model passing `exclude_allergens`. JSON file storage, single instance.

## One eval failure and the fix
Write this from your own run: intent, what happened, cause, change, result.
