# Freelance Dashboard

A client-side dashboard for freelancers to manage projects, invoices and mock payments, with role-based access for freelancer and client accounts. It includes three AI features built on the Claude API: a proposal writer, a payment-reminder drafter, and a read-only client portal assistant.

**[Live demo](https://efealco.github.io/freelance-dashboard/)** · [![CI](https://github.com/efealco/freelance-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/efealco/freelance-dashboard/actions/workflows/ci.yml)

![Freelancer dashboard](docs/screenshot.png)

## AI features

| Feature | Role | What it does |
| --- | --- | --- |
| **Proposal writer** | Freelancer | Streams a structured proposal (summary, scope, milestones, assumptions, risks) from a client brief. The result is validated against a zod schema. You edit it, then one click creates a lead project and one **draft** invoice per milestone. |
| **Payment reminders** | Freelancer | For overdue invoices, drafts a reminder email in a chosen tone (friendly, professional, firm), streamed live. Copy to clipboard when it reads right. |
| **Portal assistant** | Client | Answers questions about the client's own projects and invoices using three read-only tools: `get_projects`, `get_invoices`, `get_invoice`. |
| **Usage and cost panel** | Both | Settings page lists every AI call with input and output tokens and an estimated cost at list price ($4 per million input tokens, $20 per million output tokens for `claude-opus-5-5`). |

![Proposal writer generating a proposal](docs/ai-proposal.png)

## Demo mode and live mode

The app is a static site, so it cannot hold an API key. Two modes are available in **Settings** (the gear icon in the header):

- **Demo (default).** Deterministic sample output with simulated streaming. It needs no key and makes no network calls. Its portal assistant runs the same authorization code as live mode. Usage rows are labelled *simulated* and are never billed.
- **Live.** Calls `claude-opus-5-5` directly from your browser with your own Anthropic API key. The key is saved in `sessionStorage` only: it is cleared when the tab closes, it is never written to `localStorage`, and it is never bundled into the site. It is sent only to `api.anthropic.com`. Anyone who can use this browser tab can use the key, so set a spending limit on it and do not use live mode on a shared computer.

## Security notes

- **Authorization is enforced in code, not in the prompt.** The portal tools (`src/ai/portal.ts`) run only for the `client` role. Results are limited to projects whose client matches the signed-in account. The tool input schemas are strict and have no client or owner field, so the model cannot widen its scope. Draft invoices are never returned to a client. A request for another client's invoice gets the same "not found" answer as a missing id.
- **The portal has no write tools.** It cannot change data or make payments.
- **Untrusted text is treated as data.** Client briefs, invoice data and tool results are passed inside delimiters, and the system prompts tell the model to ignore instructions found in them.
- **Static export and keys.** No key is committed, bundled or read from the build. Live calls use `dangerouslyAllowBrowser: true`, which the SDK requires for browser use. See the architecture section for the server alternative.
- **Mock data is not a security boundary.** The mock API (`src/services/mockApi.ts`) answers requests in the browser and the dashboard filters clients' views, so treat it as a demo of the rules, not an enforcement point.
- **Demo accounts** (`freelancer@demo.dev`, `client@demo.dev`) exist only for the demo. Credentials are checked in the browser.

## Architecture

```mermaid
flowchart LR
  UI["React UI (MUI 9)<br/>Dashboard, ProposalWriter,<br/>PaymentReminderDialog, PortalAssistant"]
  SVC["runAi()<br/>src/ai/service.ts<br/>usage recording"]
  DEMO["DemoProvider<br/>deterministic + simulated streaming"]
  LIVE["LiveProvider<br/>@anthropic-ai/sdk<br/>dangerouslyAllowBrowser"]
  TOOLS["Portal tools<br/>src/ai/portal.ts<br/>role + client scope"]
  API["Mock REST API<br/>Axios + localStorage adapter"]
  ANTH[("api.anthropic.com<br/>claude-opus-5-5")]

  UI --> SVC
  SVC -->|mode = demo| DEMO
  SVC -->|mode = live + key| LIVE
  LIVE -->|streamed messages| ANTH
  DEMO --> TOOLS
  LIVE --> TOOLS
  TOOLS --> API
  UI --> API
```

- **Provider interface.** `AiProvider` (`src/ai/types.ts`) has three methods: `generateProposal`, `draftReminder` and `answerPortal`. Components use only this interface.
- **Replacing the browser provider with a server.** Implement the same interface with `fetch()` to your own route handler, for example a Next.js route handler or an edge function. The handler holds the key, calls the Messages API, and enforces the tool scope on the server. The UI does not change. The live provider's error mapping (`toAiError`) and the portal tool layer can be reused as they are.
- **Structured output.** The proposal uses `output_config.format` with `zodOutputFormat`, so the reply matches the schema and arrives as `parsed_output`. The app still checks it again with zod and treats `refusal`, `max_tokens` and schema mismatches as typed errors.
- **Model parameters.** Claude Opus 5.5 always thinks, so `thinking` is omitted. `temperature`, `budget_tokens`, prefill and forced `tool_choice` are never sent, because the model rejects them. `output_config.effort` is set explicitly on every call.
- **Tests.** The live provider is tested against a fake SDK client, so the unit tests make no network calls.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router), exported as a static site
- React 19, TypeScript (strict), [MUI](https://mui.com) 9 with light and dark themes
- Zod 4 for form validation, the mock API and the AI schemas
- [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript) for the live provider
- Axios with a mock adapter for the data layer
- Jest and Testing Library for unit and component tests, Playwright for browser tests
- GitHub Actions for CI (typecheck, lint, tests, build, audit, e2e) and GitHub Pages deployment

## Getting started

Requirements: Node.js 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
```

Scripts:

```bash
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm test           # Jest
npm run build      # static export to out/
npm run e2e        # builds the GitHub Pages export, then runs Playwright against it
```

The first `npm run e2e` needs the Playwright browser: `npx playwright install chromium`.

To regenerate the README screenshots: `UPDATE_SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`.

## Features

- **Role-based access.** Freelancers create, edit and delete projects, and issue invoices. Clients see only their own projects and issued invoices, and they can pay unpaid invoices. Write endpoints enforce the role, not just the UI.
- **Projects.** Create, edit and delete projects with client, budget, due date and status (lead, active, completed). Deleting a project also removes its invoices. Input is validated with zod.
- **Invoices.** Draft, unpaid and paid. Overdue invoices (14 days after issue) are flagged.
- **Mock payments.** Clients pay through a demo checkout with a pre-filled test card. Nothing is charged, and card details never leave the browser.
- **Dark and light themes.** The header toggle cycles system, light and dark.
- **Persistence.** Data and the signed-in session are kept in `localStorage`.

## Deployment

`.github/workflows/ci.yml` runs typecheck, lint, tests, the build and `npm audit` on every push and pull request to `main`, then runs the Playwright suite against the GitHub Pages build. `.github/workflows/deploy.yml` builds with the `/freelance-dashboard` base path and publishes `out/` to GitHub Pages on each push to `main`.
