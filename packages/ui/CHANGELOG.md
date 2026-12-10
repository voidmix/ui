# @voidmix/ui

## 0.0.3

### Patch Changes

- Ship precompiled ESM (`dist/*.js`) and TypeScript declarations (`dist/*.d.ts`) in the published package, eliminating the Vite `optimizeDeps` workaround and enabling native Node.js ESM imports.
- Export `@voidmix/ui/source.css` for zero-path Tailwind CSS v4 source scanning across single-repo and monorepo setups.
- Add 12 new AI and SaaS workflow components (`ConditionBuilder`, `QuickChat`, `AgentStarter`, `WorkspaceSwitcher`, `SharePopover`, `SelectionBar`, `StageBar`, `TargetCountdown`, `ChoiceCards`, `SignaturePad`, `PlanCards`, `CustomFields`) alongside new SaaS blocks (`IntegrationShowcase`, `IntegrationRecipes`, `ConnectionMonitor`) and Agent Board enhancements.

## 0.0.2

### Patch Changes

- 884907e: Refresh light and dark theme palette with cleaner luminous white surfaces, brighter neutral dark elevation, and vivid vermilion accents.
