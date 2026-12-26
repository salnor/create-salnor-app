# create-salnor-app

Create a [Salnor Kit Lite](https://github.com/salnor/salnor-kit-lite) API without Git.

```bash
npx create-salnor-app my-api
# or
npm create salnor-app@latest my-api
pnpm create salnor-app my-api
```

The free command uses the Lite template bundled with this CLI release, creates a private project, writes a local `.env` by default, and makes no network requests or telemetry calls. Use `--no-env` to skip `.env`; use `--help` or `--version` for CLI details.

Node 22+ to run the CLI (the generated project needs Node 26 and pnpm 12). Git is not required.

After creating your project, run:

```bash
cd my-api
pnpm install
pnpm dev
```

Report problems at [GitHub Issues](https://github.com/salnor/create-salnor-app/issues).

For a licensed Salnor Kit archive, run `npx create-salnor-app my-api --pro`. Enter the license key at the hidden prompt or supply `SALNOR_LICENSE_KEY` through your environment; do not pass it as a command-line argument. This mode validates the key with Polar and downloads an archive from the Salnor delivery service. It requires a network connection. Afterward run `pnpm install`, `pnpm setup`, and `pnpm dev`. `--no-env` cannot be combined with `--pro`: the kit's setup generates its own environment and secrets.

If validation or delivery is unavailable, use your [Polar customer portal](https://polar.sh/salnor/portal). The paid archive and service credentials are not included in this npm package.

## More from Salnor

- [Salnor Kit](https://salnor.dev/kit/) — a NestJS API starter.
- [Salnor Kit Lite](https://github.com/salnor/salnor-kit-lite) — a free NestJS starter.
- [Salnor Notes](https://salnor.dev/ar/blog/) — technical writing in Arabic.
- Salnor Fill — a Chrome extension for repetitive forms, coming soon.
