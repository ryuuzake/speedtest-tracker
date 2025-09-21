# Agent Guidelines for Pocket SaaS

## Build/Lint/Test Commands
- **Build**: `npm run build` (TypeScript compilation + Vite build)
- **Lint**: `npm run lint` (ESLint with TypeScript rules)
- **Dev**: `npm run dev` (Vite dev server)
- **PocketBase**: `npm run pb:serve` (Start PocketBase backend)
- **TypeGen**: `npm run pb:typegen` (Generate PocketBase types)
- **No test runner configured** - verify changes manually or ask user for test commands

## Code Style Guidelines
- **Imports**: Use `@/` alias for src imports, group external libs first, then internal
- **Types**: Use TypeScript interfaces, prefer `type` for unions/primitives
- **Components**: Use function declarations with proper typing (PropsWithChildren, etc.)
- **Naming**: camelCase for variables/functions, PascalCase for components, kebab-case for files
- **Formatting**: 2-space indentation, trailing commas, double quotes for strings
- **UI Components**: Follow Radix UI + shadcn/ui patterns with cva for variants
- **State**: Use React hooks pattern, prefer TypeScript strict mode
- **Error Handling**: Use proper TypeScript error types, handle async operations properly
- **Exports**: Use default exports for components, named exports for utilities
- **Path Aliases**: Use `@/*` for src imports as configured in tsconfig

## Tech Stack
- React 18 + TypeScript + Vite
- TanStack Router + React Query
- Radix UI + Tailwind CSS + shadcn/ui
- PocketBase backend