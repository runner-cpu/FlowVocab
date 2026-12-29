# FlowVocab Design System Contract

## Visual Identity

- **Theme**: Nocturnal illustrated harbor ("微光港") paired with high-contrast light and dark workspaces.
- **Typography**: Locally bundled `Outfit` for Latin display/UI paired with system Chinese sans-serif fallbacks. Body base `14px` (`--fs-base`); all font sizes and radii strictly follow CSS tokens (`--fs-*`, `--r-*`) enforced by `scripts/design-consistency.test.mjs`.

## Motion & Interaction

- All CSS transitions must declare a duration token (`--dur-fast: 150ms`, `--dur: 200ms`, `--dur-slow: 400ms`) and easing token (`--ease-standard`).
- Respects `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce`.

## Accessibility Standards

- Interactive controls maintain >= 44px touch targets.
- Focus outlines use `var(--focus-ring)` (WCAG 1.4.11 >= 3:1 contrast in both light and dark themes).
- Modal dialogs isolate background siblings with `inert` and trap `Tab` / `Escape` at the window level.
- Error feedback never auto-dismisses on a timer (WCAG 2.2.1), and option correctness pairs color with explicit icons and `aria-label`s.
