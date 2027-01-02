---

title: Configuration
description: Sign-in, accounts, mail, MCP and the assistant on your own instance.
---

Everything is optional. Set environment variables in a `.env` file beside `docker-compose.yml`, or
copy
[`drillbox.example.yml`](https://github.com/LucaMezz/drillbox/blob/main/drillbox.example.yml) to
`drillbox.yml` and set `DRILLBOX_CONFIG_FILE=./drillbox.yml`. A variable overrides the file. The
server stops at startup, and names the setting, if something is wrong.

`DRILLBOX_PUBLIC_URL` is the address people open. Rebuild the web image after changing it.

## Accounts

| File                              | Variable                              | Default |
| --------------------------------- | ------------------------------------- | ------- |
| `auth.signUp.enabled`             | `DRILLBOX_SIGNUP`                     | `true`  |
| `auth.signUp.allowedEmailDomains` | `DRILLBOX_ALLOWED_EMAIL_DOMAINS`      | any     |
| `auth.password.enabled`           | `DRILLBOX_PASSWORD_LOGIN`             | `true`  |
| `auth.password.signUp`            | `DRILLBOX_PASSWORD_SIGNUP`            | `true`  |
| `auth.password.minLength`         | `DRILLBOX_PASSWORD_MIN_LENGTH`        | `8`     |
| `auth.requireEmailVerification`   | `DRILLBOX_REQUIRE_EMAIL_VERIFICATION` | `false` |
| `auth.sessionDays`                | `DRILLBOX_SESSION_DAYS`               | `7`     |
| `account.allowDeletion`           | `DRILLBOX_ACCOUNT_DELETION`           | `true`  |
| `trustedProxies`                  | `DRILLBOX_TRUSTED_PROXIES`            | none    |

`auth.signUp.enabled: false` stops every new account, SSO included. To create the first account
anyway, set `DRILLBOX_ADMIN_NAME`, `DRILLBOX_ADMIN_EMAIL` and `DRILLBOX_ADMIN_PASSWORD`.

The domain list does not keep outsiders out of password sign-up unless email verification is on:
without it, anyone can claim an address in an allowed domain.

## Single sign-on

Any OpenID Connect provider works, such as Authelia, Authentik, Keycloak or Pocket ID. Register
`<public URL>/api/auth/callback/<id>` there as the redirect URI.

```yaml
auth:
  password:
    enabled: false # SSO only
  sso:
    - id: authentik
      name: Authentik
      issuer: https://auth.example.com/application/o/drillbox/
      clientId: drillbox
      clientSecret: ${AUTHENTIK_CLIENT_SECRET}
```

Put `AUTHENTIK_CLIENT_SECRET` in `apps/server/.env`. One provider can also be set with
`DRILLBOX_SSO_ID`, `_NAME`, `_ISSUER`, `_CLIENT_ID`, `_CLIENT_SECRET` and `_SIGNUP`. With
`signUp: false`, a provider admits only people who already have an account.

SSO sign-in does not ask for drillbox's second factor. That is the provider's job.

## Mail

Password reset, email changes and email verification need `smtp`, or `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. Without it, those features are hidden.

## Connected apps

Apps that support MCP connect to `<public URL>/mcp` with an access key as the bearer token. People
create and revoke keys under Settings, Connected apps. A key with read access cannot change
anything. `DRILLBOX_MCP=false` turns the endpoint off.

## Assistant

`ASSISTANT_BASE_URL`, `ASSISTANT_MODEL` and, where needed, `ASSISTANT_API_KEY` point at any
OpenAI-compatible endpoint, such as Ollama. Each person chooses which tools it may use, and whether
it asks first. The chat is available through the API only for now.
