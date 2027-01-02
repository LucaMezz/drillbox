# Authentication and account implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Sign-in, accounts, settings, access keys, MCP and agent layers, end to end.

**Architecture:** A framework-free `core` package holds rules and ports. `db`, `auth`, `api`,
`mcp` and `agent` adapt them, and `apps/server` composes them.

**Tech Stack:** TypeScript, pnpm, Turborepo, zod 4, oRPC 2, Better Auth 1.7.32, Drizzle 1.0 rc,
React 19, TanStack Router, shadcn/ui, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2027-01-02-auth-and-account-design.md`

## Global Constraints

- Test first: watch each test fail for the expected reason before writing the code.
- Follow `AGENTS.md`. Every procedure declares `.output()`, and `.input()` if it takes input.
- Object-oriented services with constructor injection; no rules in views or HTTP handlers.
- Never read `.env*` files, `node_modules`, `dist`, `coverage`, lock files or logs: a permission
  rule denies it. Do not work around it. Look up library APIs with the Context7 or Better Auth
  documentation tools.
- Do not edit `env.ts` or `.env.schema`. New settings are read by the config loader.
- Conventional Commits, one per working step, ending
  `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`. Never push.
- Integration tests use `TEST_DATABASE_URL=postgresql://postgres:password@localhost:5433/drillbox_test`.
  Leave the Postgres on port 5432 alone: it belongs to another project.
- Before reporting: `pnpm test`, `pnpm check-types`, `pnpm exec biome ci .` on your files pass.

## Review Focus

- A config switch hides a button but the endpoint still works (sign-up, password, deletion).
- SSO sign-up bypasses the domain list or the sign-up switch.
- A revoked or expired access key, or a `read` key, still changes data.
- One user reads or revokes another user's key or preferences.
- A plain-HTTP install on a LAN address cannot stay signed in.

---

### Task 1: Core package and API contract

**Files:** create `packages/core/` (`src/{config,preferences,access-keys,tools,assistant,mail,errors}`),
modify `packages/api/src/**`, `.dependency-cruiser.mjs`, `vitest.config.ts` (coverage includes
`core`, `mcp`, `agent`), `turbo.json`/`knip.json` as needed. Also create package skeletons for
`packages/mcp` and `packages/agent`, and add every dependency later tasks need
(`yaml`, `nodemailer`, `@modelcontextprotocol/sdk`) so that they never touch the lock file.

**Interfaces produced** (exports `@drillbox/core/<folder>`):

```ts
// config
instanceConfigSchema; type InstanceConfig; type PublicInstanceConfig
parseInstanceConfig(input: { file?: unknown; env: Record<string, string | undefined> }): InstanceConfig // throws ConfigError naming the key; `${VAR}` in file strings is expanded from env
publicInstanceConfig(c: InstanceConfig): PublicInstanceConfig
// { passwordLogin, passwordSignUp, ssoProviders: {id,name}[], email (SMTP present), requireEmailVerification,
//   accountDeletion, mcp, assistant, minPasswordLength }
// preferences
preferencesSchema; preferencesPatchSchema (deep partial); defaultPreferences
// { theme: "light"|"dark"|"system" (dark),
//   editor: { fontSize 10..24 (14), tabSize 2|4|8 (4), keymap "default"|"vim"|"emacs", wordWrap false },
//   assistant: { enabled true, hints "nudge"|"guided"|"full" (guided), tools: Record<string,"allow"|"confirm"|"off"> } }
interface PreferencesRepository { find(userId: string): Promise<Preferences | null>; save(userId: string, p: Preferences): Promise<void> }
class PreferencesService { constructor(repo); get(userId): Promise<Preferences>; update(userId, patch): Promise<Preferences> }
// access-keys
type Scope = "read" | "write"
type AccessKeyRecord = { id; userId; name; prefix; hash; scopes: Scope[]; createdAt: Date; lastUsedAt: Date | null; expiresAt: Date | null }
type AccessKeySummary = Omit<AccessKeyRecord, "hash" | "userId">
interface AccessKeyRepository { insert(r): Promise<void>; listByUser(userId): Promise<AccessKeyRecord[]>; delete(userId, id): Promise<boolean>; findByHash(hash): Promise<AccessKeyRecord | null>; touch(id, at: Date): Promise<void> }
class AccessKeyService { constructor(repo, now?: () => Date);
  create(userId, { name, scopes, expiresInDays? }): Promise<{ key: AccessKeySummary; token: string }>;
  list(userId): Promise<AccessKeySummary[]>; revoke(userId, id): Promise<void> /* NotFoundError */;
  verify(token): Promise<{ userId: string; scopes: Scope[] } | null> }
// tools
interface UserDirectory { find(userId): Promise<{ id: string; name: string; email: string } | null> }
interface Tool { name: string; description: string; access: Scope; inputSchema: z.ZodObject; run(input: unknown, ctx: { userId: string }): Promise<unknown> }
type ToolFilter = { scopes?: Scope[]; permissions?: Record<string, "allow" | "confirm" | "off"> }
class ToolRegistry { constructor(tools: Tool[]); list(filter?): Tool[]; run(name, input, ctx, filter?): Promise<unknown> /* ToolNotAvailableError; validates input */ }
accountTools(deps: { users: UserDirectory; preferences: PreferencesService; accessKeys: AccessKeyService }): Tool[]
// permission default when unset: read → allow, write → confirm
permissionFor(tool: Tool, permissions): "allow" | "confirm" | "off"
// assistant
type ToolCall = { id: string; name: string; input: unknown }
type ChatMessage = { role: "user"; content: string } | { role: "assistant"; content: string; toolCalls?: ToolCall[] } | { role: "tool"; toolCallId: string; content: string }
interface Assistant { chat(input: { userId: string; messages: ChatMessage[]; approved: string[] }): Promise<{ messages: ChatMessage[]; pending: ToolCall[] }> }
// mail
interface Mailer { send(mail: { to: string; subject: string; text: string }): Promise<void> }
```

API (`@drillbox/api`): `Context = { session: Session | null; services: { instance: PublicInstanceConfig; preferences: PreferencesService; accessKeys: AccessKeyService; assistant: Assistant | null } }`.
Procedures: `healthCheck`, `instance.config` (public); `privateData` (keep);
`preferences.get`, `preferences.update`; `accessKeys.list`, `accessKeys.create`,
`accessKeys.revoke({id})`; `assistant.chat({messages, approved})` (all protected).
`NotFoundError` → `NOT_FOUND`; no assistant configured or disabled by the user → `FORBIDDEN`.

- [ ] Config parsing tests: defaults; env over file; `${VAR}`; each rule in the spec; SSO from env.
- [ ] Preferences, access key (hashing, expiry, revoke of another user's key) and tool tests.
- [ ] Procedure tests with in-memory repositories: auth required, errors mapped, outputs strip hashes.
- [ ] Commit.

### Task 2: Server, database, auth and deployment

**Files:** `packages/db/src/{schema,repositories,migrations}`, `packages/auth/src/**`,
`apps/server/src/**`, `docker-compose.yml`, both Dockerfiles, `apps/web/nginx*` config,
`drillbox.example.yml`, server integration tests.

**Consumes:** Task 1. **Produces:** `DrizzlePreferencesRepository`, `DrizzleAccessKeyRepository`,
`DrizzleUserDirectory`; `createAuth({ config, database, mailer, secret, publicUrl, trustedOrigins })`;
`createApp(services)` composition with a `ToolRegistry`; `loadInstanceConfig(env)`.

- [ ] Schema: `user_preferences`, `access_key`, Better Auth two-factor tables; generate migrations
      and run them at startup.
- [ ] Better Auth: password and sign-up switches, OIDC providers, domain hook, verification and
      reset mails, change email, delete user, two-factor, session length, cookie `Secure` from the URL.
- [ ] Integration tests, one per switch, calling the endpoint directly; admin bootstrap; keys.
- [ ] Web container proxies `/api`, `/rpc`, `/api-reference`, `/mcp`. Compose mounts the optional
      `drillbox.yml` and passes the `DRILLBOX_*`, `SMTP_*` and `ASSISTANT_*` variables.
- [ ] Commit.

### Task 3: MCP and agent packages

**Files:** `packages/mcp/src/**`, `packages/agent/src/**` only.

**Produces:**
`createMcpHandler(deps: { registry: ToolRegistry; accessKeys: AccessKeyService; preferences: PreferencesService }): (req: IncomingMessage, res: ServerResponse, body?: unknown) => Promise<void>`;
`interface LlmProvider { complete(input: { system: string; messages: ChatMessage[]; tools: Tool[] }): Promise<{ content: string; toolCalls: ToolCall[] }> }`;
`class OpenAiCompatibleProvider implements LlmProvider { constructor({ baseUrl, apiKey?, model }, fetch?) }`;
`class Agent implements Assistant { constructor(llm, registry, preferences, maxSteps = 8) }`.

- [ ] MCP: 401 without a valid key; list honours scopes and `off`; call honours both; bad input
      returns a tool error. Test with the SDK client against a real HTTP server.
- [ ] Agent: loop, `confirm` returns `pending` without running, approved call runs, `off` refused,
      step limit, hint style in the system prompt. Fake provider; provider tested with a fake `fetch`.
- [ ] Commit.

### Task 4: Web

**Files:** `apps/web/src/**`, `apps/web/vite.config.ts`, `packages/ui/src/**`, web unit tests.

**Consumes:** Task 1 router types; Better Auth client with `genericOAuthClient` and `twoFactorClient`.

- [ ] Client uses the page origin; Vite proxies to `VITE_SERVER_URL`.
- [ ] Routes: `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`,
      `/two-factor`, `/settings/{account,security,preferences,assistant,connected-apps}`.
- [ ] Logic in hooks or plain modules, views presentational. Buttons and links follow
      `instance.config`. Loading, error and empty states; confirm before revoke or delete.
- [ ] Component tests with Testing Library. Theme and layout as in the spec.
- [ ] Commit.

### Task 5: Composition, end to end and documentation

**Consumes:** Tasks 2, 3, 4.

- [ ] Server mounts `/mcp` (when enabled) and builds the `Agent` when `assistant` is configured,
      with integration tests for both.
- [ ] Playwright: logged-out redirect; sign up, change a preference, sign out, sign in; create and
      revoke an access key.
- [ ] README configuration section, `AGENTS.md` layers, docs app page. All repo checks pass.
- [ ] Commit.
