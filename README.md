# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

## 🔐 Security Policy

### Environment Files

`.env` files and all variants (`.env.local`, `.env.*.local`, `.env.example`) **must NEVER be committed** to this repository. They contain sensitive credentials and configuration.

**GitHub Actions CI** automatically blocks pushes and PRs that include `.env` files. See `.github/workflows/block-env-files.yml`.

**Pre-commit hook** (optional, recommended for local development):
```sh
git config core.hooksPath .githooks
```

This hook blocks commits containing `.env` files before they leave your machine.

### If You Accidentally Commited Secrets

1. **Remove the file from git** (keep local copy): `git rm --cached .env`
2. **Add to `.gitignore`** (already configured in this repo)
3. **Rotate the exposed credentials immediately** in the respective service dashboards
4. **Force-push the cleaned history** if the commit was already pushed

### Secret Scanning

The CI pipeline also warns about hardcoded secrets in source files. All secrets must be injected via environment variables at build/deploy time.

