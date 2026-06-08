# Basevora Design System Context

Updated: 2026-06-07

## Design Register

Basevora is a product UI. Design must serve repeated work: setup, inspection, validation, handoff, and launch.

The interface should feel quiet, capable, and easy to scan. It should not look like a marketing landing page inside the console.

## Design Goal

Make complex AI product infrastructure understandable to Chinese non-technical users while preserving enough precision for developers and operators.

The UI should help users answer:

- Where am I?
- Is this ready?
- What is missing?
- What should I click next?
- What risk am I about to take?

## Visual Direction

- Product console, not decorative SaaS hero.
- Light, clean, work-focused interface.
- Restrained color with semantic status accents.
- Dense enough for real operations, but not crowded.
- Rounded corners should remain modest, usually 7px or 8px.
- Cards are acceptable for repeated items, result panels, and tool outputs. Do not nest cards inside cards.

## Current Surface Pattern

The console uses:

- Left side navigation.
- Top project/account context.
- Panel-based main content.
- Task cards for common user goals.
- Status grids for readiness and diagnostics.
- Code and command blocks for developer handoff.
- AI writing panels with chat, patch preview, sandbox review, and release handoff.

Future work should extend these patterns instead of inventing a new layout.

## Color

Use restrained product colors.

Primary roles:

- Neutral app background: soft blue-green tinted light surface.
- Main content surface: near-white with a slight cool tint.
- Raised panels: subtle tint, thin border.
- Accent: green/teal for primary action and connected/ready states.
- Warning: warm yellow for needs attention.
- Danger: red/soft rose for blocked or failed states.
- Code: dark ink background with high-contrast text.

Use OKLCH where practical. Avoid a page that reads as all green, all blue, all purple, beige, or dark slate. Status color should communicate state, not decorate everything.

## Typography

- Use system UI fonts.
- Keep labels compact and clear.
- Do not use display fonts inside product controls.
- Do not scale font size with viewport width.
- Body copy should stay readable, usually 13px to 15px in panels.
- Headings inside compact panels should stay modest. Reserve large type for true page-level headings.
- Line length for explanatory copy should generally stay under 75 characters when possible.

## Layout

- Prefer predictable grids and clear sections.
- Use full-width bands or simple constrained content areas for page sections.
- Use cards only for repeated items, modals, review records, and framed tools.
- Do not put UI cards inside other cards.
- Keep toolbars and action rows stable on desktop and mobile.
- Define stable dimensions for boards, command lists, icon buttons, and fixed-format tool surfaces so labels do not shift layout.
- Mobile layouts should collapse to one column and keep primary actions full width where appropriate.

## Components

### Navigation

Navigation labels should be short, Chinese, and task-oriented. Avoid exposing internal product codenames.

### Buttons

- Primary action: filled accent button.
- Secondary action: neutral surface button.
- Dangerous action: red-tinted or clearly labeled only when genuinely risky.
- Use lucide icons in tool/action buttons when an icon exists.
- Button text must fit on mobile.
- Disabled buttons must include a useful title or nearby explanation when the reason is not obvious.

### Status Cards

Every status card should include:

- A short label.
- A clear status.
- A plain-language detail.
- A next action when the state is not ready.

### Forms

Forms should ask for the minimum needed. Use plain Chinese labels and examples. If a field is technical, explain where the value comes from.

### Empty States

Empty states should teach the next action. Avoid `暂无数据` by itself.

### Code Blocks

Code blocks are allowed in developer handoff areas, but ordinary users should first see a summary and next action. Long code should wrap safely and not overflow mobile.

### AI Writing Panels

The `AI 写页面` experience must include:

- Chat-style requirement entry.
- Suggested prompts.
- Current project and capability context.
- Code change preview before sandbox.
- Sandbox review with file and command results.
- One-click repair when there are failed checks.
- Controlled writeback explanation.
- Release package and rollback guidance.

Do not present raw patches or logs as the only path forward.

## Copy Rules

Use plain Chinese:

- `已通过`
- `未通过`
- `已拦截`
- `等待执行`
- `需要补齐`
- `复制审阅`
- `重新验证`
- `让 AI 修复`
- `管理员确认后写入`

Avoid visible customer-facing copy that says:

- test
- demo
- pilot
- Codex as a product feature name
- internal-only
- fake data
- trial path

English is acceptable inside code snippets, commands, environment variables, and developer-only handoff.

## Accessibility And Interaction

- All clickable elements should be buttons or links with clear names.
- Focus states should remain visible.
- Disabled states should be visually distinct.
- Loading states should not erase surrounding context.
- Error states need recovery actions.
- Console warnings and browser layout issues should be checked before shipping major UI changes.

## Responsive Rules

At mobile widths:

- Navigation and grids collapse cleanly.
- Action groups become full width.
- Code and command blocks wrap or scroll without page breakage.
- Long emails, URLs, commands, file paths, and tokens use `overflow-wrap: anywhere`.
- No text should overlap or be clipped inside buttons, cards, or panels.

## Commercial UI Bans

- No public trial or pilot copy in ordinary user flow.
- No un-gated internal operator panels.
- No decorative orbs, bokeh blobs, or generic gradient hero patterns.
- No nested cards.
- No side-stripe card borders.
- No gradient text.
- No unexplained raw errors.
- No page whose first screen feels like marketing instead of the actual tool.

## Verification Before Shipping

For meaningful dashboard changes:

1. Run dashboard typecheck.
2. Run dashboard production build.
3. Run diff whitespace check.
4. Open the production or local dashboard in browser.
5. Verify ordinary user navigation and page copy.
6. Check mobile or narrow layout if the changed area includes grids or action rows.
7. Check browser console warnings/errors.

