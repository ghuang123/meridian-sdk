# Publishing Checklist

This folder is intentionally self-contained so it can become a standalone public
GitHub repository.

## Review Before Publishing

```bash
pnpm install
pnpm build
pnpm test
pnpm pack:dry-run
```

Confirm the package contains only public SDK material:

- `dist/`
- `examples/`
- `README.md`
- `LICENSE`
- `PUBLISHING.md`
- `package.json`

## Create the Public GitHub Repository

From this `sdk/` folder:

```bash
git init
git add .
git commit -m "chore: publish meridian sdk package"
gh repo create ghuang123/meridian-sdk --public --source=. --push
```

## After GitHub Exists

Update the install section in `README.md` if the repository name changes.
If publishing to npm, confirm the `@meridian` scope is available or rename the
package before running:

```bash
pnpm publish --access public
```
