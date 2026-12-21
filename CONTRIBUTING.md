# Contributing

Thanks for helping improve PlayMe. This guide keeps changes easy to review.

## Setup

See the [README](README.md#quick-start). You need JDK 17+, MySQL 8 (or Docker) and Node 20+.

```bash
(cd backend && ./mvnw verify)                           # backend tests
(cd frontend && npm ci && npm run lint && npm test)     # frontend: type check, static checks, unit tests
```

## Workflow

1. Open or pick an issue; for anything non-trivial, agree on the approach first.
2. Branch from `main`: `feature/short-name` or `fix/short-name`.
3. Make focused commits using [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`,
   `test:`, `refactor:`, `chore:`).
4. Open a pull request using the template. CI (backend, MySQL schema, frontend, Docker build) must pass.

## Standards

**Backend**
- Layering: controllers parse and delegate, services own transactions and rules, repositories only query.
- Return DTO records, never entities. Never put password data in a response type.
- Validate input with Bean Validation; throw `ApiException` for expected failures (it becomes a problem response).
- Add tests: a unit test for pure logic, an integration test (MockMvc) for every new endpoint including the
  unauthorised and forbidden cases.
- Database changes are a **new** Flyway migration `V<n>__description.sql`. Never edit one that has been applied.
- No Lombok, no field injection; use constructor injection.

**Frontend**
- TypeScript is `strict`: no `any`, no `@ts-ignore`. Describe API payloads in `src/types/api.ts` (they mirror the
  backend DTOs) and give components typed props.
- Render data as text through React. **Never** use `dangerouslySetInnerHTML` or assign `innerHTML` with data.
- No inline scripts, no external URLs or CDNs (the Content-Security-Policy blocks them). Add icons to
  `src/components/Icon.tsx` and styles to the existing CSS files in `src/styles/`.
- Keep pure logic in modules that don't touch React (like `utils/format.ts`) so it can be unit tested.
- Every interactive element needs an accessible name and a visible focus state; check your change at phone width.
- `npm run lint`, `npm test` and `npm run build` must pass.

**General**
- No secrets, personal data or copyrighted media in the repository.
- Update `docs/` and `CHANGELOG.md` when behaviour or operations change.

## Adding an endpoint (checklist)

- [ ] DTOs with validation, service method, controller method
- [ ] Authorisation rule in `SecurityConfig` if it isn't covered by an existing pattern
- [ ] Integration tests: success, validation failure, unauthenticated, wrong role / wrong owner
- [ ] Row in `docs/API.md`

## Reporting bugs and security issues

Use the issue templates. For security issues, follow [SECURITY.md](SECURITY.md) and do not open a public issue.
