# Project: Production Order Dashboard (SuDu AI pre-task)

## Goal
ERP module: view, create, update production orders. Quality, tests and
documentation over extra features. Target about 6 hours. Do not over-engineer.

## Stack
- Frontend (/frontend): Vue 3, Vite, TypeScript, Pinia, Vitest
- Backend (/backend): Node <VERSION>, Express, TypeScript, better-sqlite3, zod, Jest, supertest
- CI: GitHub Actions. Hosting: Render (single service).

## Architecture (backend)
routes -> controllers -> services -> repository
Controllers handle HTTP only. Services hold business rules. Only repositories touch the DB.
Errors: { error: { message, details? } }. Status codes: 201, 400, 404, 409, 500.

## Conventions
- Conventional commits (feat, fix, docs, test, chore). Small commits.
- Strict TypeScript, no `any`. Every backend feature ships with tests.
- Frontend accessible by default: labels, keyboard, visible focus, ARIA where needed.
- No new dependencies without telling me why.

## Issues and PRs (use gh)
- Work only from an existing issue. If there is none, create it first with
  `gh issue create` (title, labels, acceptance criteria as a checklist) and read
  the number from the output. Never guess or invent issue numbers.
- One issue, one branch, one PR. Branch name: <type>/<n>-short-name.
- Before branching: git checkout main && git pull.
- Push only when I say "push". Then push and open the PR with `gh pr create`:
  summary, what was tested, and "Closes #<n>" in the body only if the PR completes
  every checklist item; otherwise "Refs #<n>". Never put it in commit messages.
- Never merge a PR. I merge. When I say "merged": checkout main, pull, prune,
  delete the local branch, and tell me the next issue.
- Never commit to main. Never force-push or run `npm audit fix --force`.
- Never print, read or write tokens or credentials.

## AI usage log
- At the end of each task, append an entry to docs/ai-log.md.
- Copy my prompt verbatim. Summarise your output in 1-3 sentences, or paste a short plan.
- Write "What I did with it" only from what I tell you; otherwise leave a clearly
  marked placeholder and remind me to fill it in before the PR is merged.
- No secrets or personal email in the log.

## Commands
- Backend and frontend (each in its folder): npm run dev | lint | test | build
- CI runs lint, test and build for both on every PR and on push to main.

## Project decisions
(Add as we go: TypeScript pin, transition rules, formula weights, etc.)

### Order status transitions
Statuses: Pending, In Progress, Completed. The service enforces:
- Pending -> In Progress
- In Progress -> Pending
- In Progress -> Completed
- Completed is final.
- Any other transition raises a typed domain error (API returns 409).