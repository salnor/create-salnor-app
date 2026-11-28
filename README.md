# create-salnor-app

Create a [Salnor Kit Lite](https://github.com/salnor/salnor-kit-lite) API without Git.

```bash
npx create-salnor-app my-api
# or
npm create salnor-app@latest my-api
pnpm create salnor-app my-api
```

The command downloads the latest Lite template from GitHub, creates a private project, writes a local `.env` by default, and never sends telemetry. Use `--no-env` to skip `.env`; use `--help` or `--version` for CLI details.

Requires Node.js 20 or later and does not require Git.

For authentication, RBAC, Prisma, and audit logging, see the commercial [Salnor Kit](https://salnor.dev/kit).
