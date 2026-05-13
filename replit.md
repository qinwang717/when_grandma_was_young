# Family Memory Tree

A private, intimate family memory archive where families preserve stories, photos, facts, and emotional memories across generations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/family-memory-tree run dev` — run the frontend (port 24334)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind v4, shadcn/ui, Wouter routing, TanStack React Query
- API: Express 5 with Clerk auth middleware
- DB: PostgreSQL + Drizzle ORM
- Auth: Clerk (whitelabel, cookie-based for web)
- Storage: Replit Object Storage (GCS-backed)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec at `lib/api-spec/openapi.yaml`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contract)
- `lib/api-zod/src/` — Generated Zod schemas (via codegen, do not edit manually)
- `lib/api-client-react/src/` — Generated React Query hooks (via codegen, do not edit manually)
- `lib/db/src/schema/` — Drizzle ORM schema (users, families, familyMembers, memories)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/` — requireAuth, objectStorage, logger
- `artifacts/family-memory-tree/src/pages/` — All frontend pages
- `artifacts/family-memory-tree/src/components/` — Shared UI components + layout

## Architecture decisions

- Contract-first API: OpenAPI spec defines all routes; Orval generates hooks and Zod schemas from it.
- Clerk auth is cookie-based for web; `requireAuth` middleware JIT-provisions users in the DB from Clerk userId.
- All object storage goes through Replit Object Storage (GCS-backed sidecar); files served via `/api/storage/*` routes.
- Family-scoped access control: every data entity is scoped to a `familyId`, enforced per-route via `familyUserRolesTable`.
- Roles: owner > admin > contributor > viewer. Viewer is read-only. Contributor can add members and memories.

## Product

- Landing page for unauthenticated users with emotional copy
- Guided onboarding (Setup page) to create a family archive and first profile
- Interactive vertical family tree visualization (ancestors above, "ME" in center, descendants below)
- Family member profiles with photo, bio, relationships, and memory feed
- Memory system with types (fact/story/quote/photo/audio_note/second_hand_story), privacy controls (private/shared/family), and confidence levels
- Photo upload via presigned URLs to object storage
- Family invitations with role assignment (owner/admin/contributor/viewer)
- Global search across members and memories
- Mobile-first with bottom nav bar; desktop sidebar

## User preferences

- No emojis in the UI
- Warm emotional design: terracotta, parchment, Fraunces serif + Outfit sans-serif fonts

## Gotchas

- CRITICAL: lib/api-spec/package.json codegen script patches lib/api-zod/src/index.ts post-orval to use `export type * from './generated/types'` — do not revert this
- Do NOT run `pnpm dev` at the workspace root — use individual workflow restarts
- After any DB schema change, run `pnpm --filter @workspace/db run push`
- After any OpenAPI spec change, run `pnpm --filter @workspace/api-spec run codegen`
- Clerk session is cookie-based for web — do NOT add Bearer token handling to browser API calls
- The `parseInt(req.params.X as string)` cast is required because Express types params as `string | string[]`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See the `clerk-auth` skill for Clerk auth setup and customization details
- See the `object-storage` skill for object storage patterns
