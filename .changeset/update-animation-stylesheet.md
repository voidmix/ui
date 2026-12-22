---
"@voidmix/ui": patch
---

Update Animate UI, Base UI, Hugeicons and Motion. Icons now accept both numeric SVG path lengths and React CSS styles without patching Motion's type declarations.

Allow compatible updates to `class-variance-authority`, `clsx`, `tailwind-merge` and `tw-animate-css`. The animation stylesheet now starts at 1.5.0, so consumers can remove overrides for the deprecated 1.4.0 release.
