---
description: UI component and styling conventions
globs: ["src/app/**/*.tsx", "src/components/**/*.tsx"]
---

# UI Patterns

## Component Library
Use shadcn/ui components from `src/components/ui/`. Import as:
```typescript
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
```

## Styling
- Tailwind CSS only — no CSS modules, no styled-components
- Use `cn()` from `src/lib/utils` to merge class names conditionally
- Follow shadcn/ui theming with CSS variables (defined in `globals.css`)

## Page Structure
- Server components by default. Add `"use client"` only when needed (event handlers, hooks, browser APIs)
- Extract client interactivity into `_components/` subdirectory or separate client components
- Pages are at `page.tsx`, layouts at `layout.tsx`

## Icons
Use `lucide-react` for all icons. Import individually:
```typescript
import { Plus, Search, ChevronDown } from "lucide-react";
```

## Loading & Error States
- Use `loading.tsx` files for route-level Suspense boundaries
- Use `error.tsx` for error boundaries
- Use `<Skeleton />` component from shadcn/ui for inline loading states

## Role-Aware UI
Components that vary by role should check `session.user.role` and conditionally render. The Sidebar component already does this — follow its pattern for new role-dependent UI.

## Charts
Use Recharts for all data visualizations. Wrap chart components in `"use client"` files.

## Forms
Use React Hook Form + Zod resolver for all forms. Validation schemas live in `src/lib/validators/`.
