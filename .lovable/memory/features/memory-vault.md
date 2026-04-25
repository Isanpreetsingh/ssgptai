---
name: Memory Vault
description: Persistent user knowledge store at /vault with 4 kinds (memories, snippets, saved replies, pinned files); active memories + pinned files auto-injected into chat-with-gemini system prompt
type: feature
---
The Memory Vault (`/vault`, all tiers) stores four kinds in `vault_entries`: `memory`, `snippet`, `saved_message`, `pinned_file`. Each row has title/content/tags/is_active/file fields and per-user RLS. Files upload to private `vault-files` storage bucket (user_id-prefixed paths) and are parsed via `parse-document` edge function for content text.

The `chat-with-gemini` edge function calls `get_active_vault_context(user_id)` (security-definer SQL function) using the caller's JWT and injects active memories and the most recent 5 pinned files into the system prompt under `=== USER MEMORY VAULT ===` and `=== USER PINNED FILES ===` sections. Up to 50 memories (600 chars each) and 5 files (8000 chars each).

UI: tabbed page with search, add/edit dialog, active toggle (memories + pinned files only — others always passive), copy/delete actions. ChatMessage shows a Bookmark button on hover for assistant text messages that saves them as `kind=saved_message`. Sidebar shows a "Memory Vault" link below New Chat.
