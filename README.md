# create-salnor-app

Create a [Salnor Kit Lite](https://github.com/salnor/salnor-kit-lite) API without Git.

```bash
npx create-salnor-app my-api
# or
npm create salnor-app@latest my-api
pnpm create salnor-app my-api
```

The command uses the Lite template bundled with this CLI release, creates a private project, writes a local `.env` by default, and makes no network requests or telemetry calls. Use `--no-env` to skip `.env`; use `--help` or `--version` for CLI details.

Node 22+ to run the CLI (the generated project needs Node 26 and pnpm 12). Git is not required.

After creating your project, run:

```bash
cd my-api
pnpm install
pnpm dev
```

Report problems at [GitHub Issues](https://github.com/salnor/create-salnor-app/issues).

For authentication, RBAC, Prisma, and audit logging, see the commercial [Salnor Kit](https://salnor.dev/kit).
