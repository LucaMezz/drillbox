---

title: Getting started
description: Run drillbox locally.
---

You need Node 26, pnpm and Docker.

```bash
pnpm install
pnpm db:start
pnpm dev
```

The server applies the database migrations when it starts. The web app runs on port 3001 and the API
on port 3000. The server reads its settings from `apps/server/.env`; `apps/server/.env.schema` lists
them. To set up sign-in, mail and more, see [Configuration](/guides/configuration/).

The [API reference](/api/) is generated from the server's router each time the docs are built.
