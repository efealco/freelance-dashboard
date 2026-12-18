# Freelance Dashboard

A client-side dashboard for freelancers to track projects, invoices and mock payments, with role-based access for freelancer and client accounts.

**[Live demo](https://efealco.github.io/freelance-dashboard/)** · [![CI](https://github.com/efealco/freelance-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/efealco/freelance-dashboard/actions/workflows/ci.yml)

![Dashboard as a freelancer](docs/screenshot.png)

## Features

- **Role-based access.** Two demo roles. Freelancers create, edit and delete projects. Clients see the same data, can pay invoices, and have no project controls. Write endpoints enforce the role, not just the UI.
- **Projects CRUD.** Create, edit and delete projects with client, budget, due date and status (lead, active, completed). Deleting a project also removes its invoices. Input is validated.
- **Summary stats.** Active projects, lead pipeline value, outstanding and collected amounts, computed from the data shown.
- **Invoices and mock payments.** Clients pay unpaid invoices through a demo checkout. The test card is pre-filled. Nothing is charged, and card details never leave the browser.
- **Persistence.** Data and the signed-in session are kept in `localStorage`, so they survive a reload.

## Demo accounts

| Role       | Email                 | Password       | What it can do                          |
| ---------- | --------------------- | -------------- | --------------------------------------- |
| Freelancer | `freelancer@demo.dev` | `freelancer123` | Manage projects, view invoices          |
| Client     | `client@demo.dev`     | `client123`    | View projects and invoices, pay invoices |

These accounts exist only for the demo. The app has no server, so credentials are checked in the browser.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router), exported as a static site
- TypeScript (strict)
- [MUI](https://mui.com) 7 with Emotion, via `@mui/material-nextjs` for App Router styling
- [Axios](https://axios-http.com) for the data layer, with a mock adapter
- Jest and Testing Library for tests, ESLint for linting
- GitHub Actions for CI and GitHub Pages deployment

## Architecture and decisions

- **App Router with a static export.** The app uses the App Router for layouts and metadata. `output: 'export'` produces plain HTML, CSS and JS, so it runs on GitHub Pages with no server. Nothing in the app needs one: there are no server actions, no route handlers and no image optimization (`images.unoptimized`).
- **Mock backend behind Axios.** The data layer (`src/services/mockApi.ts`) is a real Axios instance with a custom adapter. Requests look like REST calls to `/projects` and `/invoices/:id/pay`, and the adapter answers them from `localStorage` after a short simulated delay. Pointing the instance at a real `baseURL` and dropping the adapter is the only change needed to connect a server.
- **Auth context with a browser-only session.** `AuthProvider` (`src/context/AuthContext.tsx`) reads the stored session through `useSyncExternalStore`. On the server and on the first client render the session is "not read yet", so the markup matches and there is no hydration mismatch. The context also keeps the role header that the mock API checks, so role changes take effect on every request.
- **Roles enforced in two places.** The UI hides controls a role cannot use. The mock API rejects writes from the wrong role with `403`, so the check does not depend on the UI.
- **Mock payments.** The payment dialog validates the card fields and marks the invoice as paid. Card data stays in component state and is never sent or stored. It is a placeholder for a real payment provider, not a payment integration.

## Getting started

Requirements: Node.js 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm run lint       # ESLint
npm test           # Jest
npm run build      # static export to out/
```

To build the GitHub Pages version locally, set the base path to the repository name:

```bash
NEXT_PUBLIC_BASE_PATH=/freelance-dashboard npm run build
```

## Deployment

`.github/workflows/ci.yml` runs lint, tests and the build on every push and pull request to `main`. `.github/workflows/deploy.yml` builds with the `/freelance-dashboard` base path and publishes `out/` to GitHub Pages on each push to `main`.
