<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Engineering Principles

## Priority order

When principles conflict, the higher one wins:

1. Correctness
2. KISS: the simplest solution that fully solves today's problem
3. Readability for the team
4. DDD, only where domain complexity justifies it
5. SOLID
6. DRY

## KISS

- Choose the most direct solution. Boring code is good code.
- YAGNI: no code for hypothetical requirements.
- Every new layer, interface, generic or pattern must be justifiable in one sentence. If it isn't, don't add it.
- Fewer moving parts beats clever code.

## DDD (pragmatic)

- Names in code match the business vocabulary (ubiquitous language).
- Business rules live in domain libs, never in controllers, components or repositories.
- Use value objects and narrow types when they remove a real class of bugs.
- Keep aggregates small. Don't share domain models across bounded contexts.
- Plain CRUD stays plain: no aggregates, repositories or domain events for it.

## SOLID (heuristics, not dogma)

- One reason to change per module.
- Extend through composition when variation is real, not imagined.
- Abstractions at boundaries only (I/O, infra, external services).
- No interface with a single implementation unless it sits at a boundary or is needed for tests.

## DRY

- DRY is about knowledge, not text. A duplicated business rule is a bug; similar code with different reasons to change is fine.
- Rule of three: extract on the third occurrence, only if the occurrences change together.
- The wrong abstraction costs more than duplication.

# Versioning

The app version is the `version` field of the root `package.json` (Semantic Versioning). It is the single source of truth: the frontend shows it in the header, next to the logo, and the API returns it from `GET /api/health`, both through `APP_VERSION` from `@org/models`.

Bump it in the same commit as the change, based on what the commit does to shipped code (`apps/`, `packages/`):

- Breaking change (API contract, stored data) → major. While the version is `0.x`, a breaking change bumps the minor instead.
- New feature (`feat`) → minor.
- Bug fix, refactor or performance change (`fix`, `refactor`, `perf`) → patch.
- Nothing shipped changes (`docs`, `test`, `ci`, `chore`, `style` only) → no bump.

Use `npm version <major|minor|patch> --no-git-tag-version` so `package-lock.json` stays in sync, and update the expected version in `apps/back-oh-rugby/src/app.spec.ts`.
