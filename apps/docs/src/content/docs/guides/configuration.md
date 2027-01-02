---

title: Configuration
description: Sign-in, accounts, mail, MCP and the assistant on your own instance.
---

Everything is optional. Set environment variables in a `.env` file beside `docker-compose.yml`, or
copy
[`drillbox.example.yml`](https://github.com/LucaMezz/drillbox/blob/main/drillbox.example.yml) to
`drillbox.yml` and set `DRILLBOX_CONFIG_FILE=./drillbox.yml`. A variable overrides the file. The
server stops at startup, and names the setting, if something is wrong.

`DRILLBOX_PUBLIC_URL` is the address people open.

Settings are read when the server starts. Run `docker compose up -d` after changing a `.env` file, and
`docker compose restart server` after editing `drillbox.yml`. Neither needs a new build.

## Upgrading from v0.1.0

v0.1.0 created its tables without a migration history, and later servers cannot start on such a
database. Recreate it with `docker compose down --volumes`, then start the stack again. This deletes all
accounts and other data.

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
anyway, set `DRILLBOX_ADMIN_NAME`, `DRILLBOX_ADMIN_EMAIL` and `DRILLBOX_ADMIN_PASSWORD`. The server
creates that account at every start if no account has that email. Remove the settings once you have
signed in, or the admin returns after you delete the account or change its email.

The domain list also applies when someone changes their email address.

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
`DRILLBOX_SSO_ID`, `_NAME`, `_ISSUER`, `_CLIENT_ID`, `_CLIENT_SECRET` and `_SIGNUP`.

An account is linked to a provider when its owner links it under Settings, Account. Signing in with the
provider links it too, but only if the email is verified both in drillbox and at the provider. With
`signUp: false`, a provider admits only accounts that are linked or can be linked this way.

### Moving from passwords to SSO

Passwords made without email verification leave the account's email unverified. Such an account cannot
be linked any more once password login is off, and its owner cannot sign in. Work in this order:

1. Add the provider, and keep `auth.password.enabled: true`.
2. Have everyone sign in and link the provider under Settings, Account.
3. Set `auth.password.enabled: false` and restart the server. It warns in its log if some accounts have
   no configured provider linked.

To let in someone who was left behind, turn password login on again until they have linked the provider.

### Verified email addresses

Linking, and signing up with a domain list, need the provider to send `email_verified: true`.
Authentik has sent `false` by default since 2025.10. If you verify your users' addresses in another
way, for example because you enter them yourself, change that in Authentik:

1. In the admin interface, open Customization, Property Mappings, and create a Scope Mapping.
2. Set its scope name to `email` and its expression to:

   ```python
   return {
       "email": request.user.email,
       "email_verified": True,
   }
   ```

3. Open the OAuth2/OIDC provider of drillbox. Under Scopes, replace the default `email` mapping with
   the new one. Do not keep both.

Do not do this if people can set or change their own address in Authentik without confirming it. They
could then take over someone else's drillbox account.
[Authentik's guide](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/verify-email-address/)
shows how to verify addresses there instead.

SSO sign-in does not ask for drillbox's second factor. That is the provider's job.

## Mail

Password reset, email changes and email verification need `smtp`, or `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. Without it, those features are hidden.

## Connected apps

Apps that support MCP connect to `<public URL>/mcp`. On HTTPS or localhost they ask the person to
sign in and choose what the app may do. Apps that cannot sign in, and instances on plain HTTP, use
an access key as the bearer token. People manage both under Settings, Connected apps, and neither can
do more than was allowed. `DRILLBOX_MCP=false` turns the endpoint off.

Apps that cannot identify themselves by a metadata address need
`DRILLBOX_MCP_DYNAMIC_REGISTRATION=true`, which lets anyone who reaches the server register an app.
Changing `BETTER_AUTH_SECRET` also means emptying the `jwks` table, whose keys are encrypted with it.

## Assistant

`ASSISTANT_BASE_URL`, `ASSISTANT_MODEL` and, where needed, `ASSISTANT_API_KEY` point at any
OpenAI-compatible endpoint, such as Ollama. Each person chooses which tools it may use, and whether
it asks first. The assistant can search these pages to answer questions about drillbox.
