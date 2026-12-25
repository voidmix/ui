---
"@voidmix/ui": minor
---

Import Hugeicons from their individual `@hugeicons/core-free-icons/<IconName>` subpaths instead of the root barrel so Node ESM test runners and SSR development servers load only the icons used by imported components.

Add a standalone `@voidmix/ui/components/secret-field` component export for masked API keys and credentials with autocomplete, autocorrect and copy shortcuts turned off, while keeping `SecretField` re-exported from `@voidmix/ui/settings-fields`.
