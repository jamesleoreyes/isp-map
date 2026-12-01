# @isp-map/ui

The site's look and the components it is built from.

| Path               | What it holds                                                  |
| ------------------ | -------------------------------------------------------------- |
| `theme.css`        | The palette, the map's ramp, and COSS's tokens drawn from them |
| `src/components`   | [COSS UI](https://coss.com/ui/docs)'s components, copied in    |
| `src/lib/utils.ts` | `cn`, which joins class names                                  |

The site imports the theme after Tailwind, and Tailwind then reads `src/`
for the classes these components use:

```css
@import "tailwindcss";
@import "@isp-map/ui/theme.css";
```

Import a component by its file, with COSS's own names:

```tsx
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
```

## Adding or updating a component

COSS's components are added with the shadcn CLI, from this folder, which
copies their source in. Never depend on the `@coss/ui` npm package: it is
AGPL.

```bash
cd packages/ui
pnpm dlx shadcn@4.23.0 add @coss/<component>
```

Their files are let off Biome's size limits, so an update stays close to
upstream. The CLI also appends COSS's `.dark` tokens to `theme.css`, but the
site's dark mode follows the system: move any token you need into the
`prefers-color-scheme: dark` block and take the `.dark` block out. Answer no
when the CLI asks to overwrite a component that's already here. Restyle
through `theme.css` and props; build a one-off look from a component's
`*Primitive` export instead of editing the shared file.
