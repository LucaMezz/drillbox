# Authentication and account

## Intent

drillbox is a self-hosted coding practice app. This work gives it everything around identity:
signing in, accounts, settings, and the MCP and agent layers that reach them. Challenges, the
editor and the chat screen are out of scope.

## Layers

| Package       | Owns                                                                         | May import           |
| ------------- | ---------------------------------------------------------------------------- | -------------------- |
| `core`        | Domain types, services, policy, tool registry, ports. No I/O, no frameworks. | `zod`                |
| `db`          | Drizzle schema, migrations, repositories implementing core ports             | `core`               |
| `auth`        | Better Auth built from the instance config                                   | `core`, `db`         |
| `api`         | oRPC procedures and their schemas                                            | `core`, `auth` types |
| `mcp`         | MCP server over the tool registry                                            | `core`               |
| `agent`       | LLM provider and tool loop over the tool registry                            | `core`               |
| `apps/server` | Composition root: config files, SMTP, HTTP, migrations                       | all of the above     |
| `apps/web`    | Views only, talking to auth and the API                                      | `api` types, `ui`    |

Services take their ports through the constructor. Views hold no rules: what is allowed comes
from the server, which enforces it whatever the view shows.

## Instance configuration

Precedence: environment variables, then `drillbox.yml`, then defaults. The YAML file is optional
and supports `${VAR}` so secrets stay in the environment. Its path is `DRILLBOX_CONFIG_FILE`.
Invalid configuration stops the server at startup with the offending key.

| Setting (YAML)                                                      | Environment                                                                  | Default |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------- |
| `auth.password.enabled`                                             | `DRILLBOX_PASSWORD_LOGIN`                                                    | true    |
| `auth.password.signUp`                                              | `DRILLBOX_PASSWORD_SIGNUP`                                                   | true    |
| `auth.password.minLength`                                           | `DRILLBOX_PASSWORD_MIN_LENGTH`                                               | 8       |
| `auth.signUp.enabled` (all new accounts)                            | `DRILLBOX_SIGNUP`                                                            | true    |
| `auth.signUp.allowedEmailDomains`                                   | `DRILLBOX_ALLOWED_EMAIL_DOMAINS` (comma list)                                | any     |
| `auth.requireEmailVerification`                                     | `DRILLBOX_REQUIRE_EMAIL_VERIFICATION`                                        | false   |
| `auth.sessionDays`                                                  | `DRILLBOX_SESSION_DAYS`                                                      | 7       |
| `auth.sso[]` `{id,name,issuer,clientId,clientSecret,scopes,signUp}` | one provider: `DRILLBOX_SSO_{ID,NAME,ISSUER,CLIENT_ID,CLIENT_SECRET,SIGNUP}` | none    |
| `auth.admin` `{name,email,password}`                                | `DRILLBOX_ADMIN_{NAME,EMAIL,PASSWORD}`                                       | none    |
| `account.allowDeletion`                                             | `DRILLBOX_ACCOUNT_DELETION`                                                  | true    |
| `smtp` `{host,port,secure,user,password,from}`                      | `SMTP_{HOST,PORT,SECURE,USER,PASSWORD,FROM}`                                 | none    |
| `mcp.enabled`                                                       | `DRILLBOX_MCP`                                                               | true    |
| `assistant` `{baseUrl,apiKey,model}`                                | `ASSISTANT_{BASE_URL,API_KEY,MODEL}`                                         | none    |

Rules:

- Password login off and no SSO provider is an error.
- Requiring email verification without SMTP is an error.
- `auth.signUp.enabled: false` blocks every new account, password or SSO, except the admin.
- The admin account is created at startup if its email has no account. It needs password login.
- An SSO account links to an existing one only when the provider reports the email as verified. At
  sign-in, the existing account's email must be verified too, so people with unverified ones link it in
  the settings before password login is turned off. The server warns at startup about those who did not.
- The domain list also applies to a changed email address.

SSO is generic OpenID Connect, which covers Authelia, Authentik, Keycloak, Pocket ID, Google and
others. SSO sign-in does not ask for drillbox's second factor: that is the provider's job.

## Behaviour

Screens: sign in, sign up, forgot password, reset password, verify email, second factor.
Settings, behind a sidebar:

- **Account:** name, email (change needs SMTP), linked sign-in methods, delete account.
- **Security:** password, two-factor (TOTP and backup codes), active sessions.
- **Preferences:** theme; editor font size, tab size, keymap, word wrap.
- **Assistant:** on or off, hint style, each tool set to allow, confirm or off.
- **Connected apps:** MCP server URL, access keys (create, shown once, revoke).

Anything the configuration turns off is hidden and refused by the server. Password reset and
verification appear only when SMTP is configured.

## Access keys, MCP and agent

Access keys look like `dbx_<random>`, are stored only as SHA-256 hashes, carry `read` and/or
`write` scopes and may expire. `/mcp` is a stateless Streamable HTTP endpoint that accepts them
as bearer tokens.

Tools cover the account only: `get_profile`, `get_preferences`, `update_preferences`,
`list_access_keys`. No tool creates or revokes a key. A tool set to `off` is hidden from both MCP
and the agent. `confirm` applies to the agent, since MCP clients ask for themselves.

The agent talks to any OpenAI-compatible endpoint (including Ollama), runs at most 8 steps, and
returns pending tool calls instead of running ones that need confirmation. A turn ends after 240
seconds, before nginx gives up on it. It is exposed as an
API procedure; the chat screen comes with the main feature design.

## Look

The same shadcn neutral theme as didit. Sign-in is split: a muted brand panel and a 360px form.
Settings use a 256px sidebar, a 640px column and bordered cards. Dark by default, light
supported, usable on a phone.

## Deployment

The web container proxies `/api`, `/rpc`, `/api-reference` and `/mcp` to the server, and the Vite
dev server does the same, so the browser sees one origin. Cookies are `Secure` only when the
public URL is `https`, so plain-HTTP homelab installs work. The server applies database
migrations at startup.

## Approaches considered

- **Own auth code:** full control, far too much security surface. Rejected.
- **Better Auth with its plugins (chosen):** sessions, OIDC and TOTP are maintained for us.
- **Better Auth API key plugin:** less code, but ties MCP access to the auth library. Rejected for
  a small core service.
- **Environment variables only:** cannot express several SSO providers. Rejected.
