# Gatherwell — AI Event Planner

Gatherwell plans events with three collaborating agents and gives you an editable schedule, budget, and checklist. Schedule points and budget categories have their own notes for vendors, caterers, contacts, and reminders. Export plans as `.txt`, then import them later to restore the event details and editable sections. Imported plans are marked unreviewed until checked by the agents.

See [PROMPT.md](./PROMPT.md) for the coding prompts used to build and refine this project.

## Chosen vertical

The project focuses on **event planning**: college fests, workshops, birthday parties, community meetups, and weddings. Planning these events involves coordinating a timeline, allocating a fixed budget, and tracking many small tasks, so a schedule, budget planner, and checklist are useful together.

## Features

- **Event brief:** Choose an event type and enter its date, budget in INR, guest count, and optional planning notes.
- **Three-agent plan:** Mastermind creates planning steps and risk checks; Workhorse drafts the schedule, budget, and checklist; Devil’s Advocate reviews risks, timing, and arithmetic. The reviewer can send feedback back for up to two revisions.
- **Editable schedule:** Change each point’s time, title, details, and notes; add or remove points. Notes can hold vendor, contact, or setup information.
- **Interactive budget planner:** Rename categories, edit whole-number allocations, add or remove categories, and attach notes such as caterer details or quotes. A summary displays allocated, remaining, or over-budget amounts.
- **Actionable checklist:** Edit, add, remove, and check off tasks; notes can store contacts or due dates, and a progress indicator tracks completion.
- **In-place AI refinement:** Request changes without reloading. The existing plan—including notes and completed checklist items—is supplied as context, and the revised plan is reviewed again. If AI is unavailable, the current plan remains unchanged.
- **Text import and export:** Download a plan as `.txt`, then import a Gatherwell-formatted plan to restore its sections and notes. Imports are validated and marked unreviewed. Arbitrary unstructured prose is not automatically converted into a plan.
- **Light and dark themes:** Toggle the theme; the preference is saved in the browser.
- **Provider choice and MCP tools:** Use a supported hosted OpenAI-compatible provider or local Ollama. The local MCP endpoint exposes the three agent roles as separate tools.
- **Starter plan:** When no model is configured, the app provides an event-specific draft and labels it as a starter rather than an AI-reviewed plan.

## Approach and logic

Gatherwell uses a three-agent workflow rather than treating one model response as a finished plan:

1. **Mastermind** turns the event brief into planning steps and risk checks.
2. **Workhorse** uses those steps to draft a schedule, an itemized budget, and an actionable checklist.
3. **Devil’s Advocate** reviews feasibility, timing, risks, and whether allocations add up to the total budget. If the draft needs work, its feedback is sent to Workhorse for up to two revisions.

The server validates model output before returning it. AI-reviewed schedule points use same-day 24-hour start/end ranges, which the server checks for overlaps before accepting the review. Budget totals are checked using safe integer arithmetic. The user can then edit schedule points, budget amounts, notes, and checklist items directly. Manual changes and imported plans are marked as unreviewed; an AI refinement request includes the current plan as context and runs it through the review workflow again.

## How the solution works

- The frontend separates page markup, styles, and interactions into `index.html`, `styles.css`, and `app.js`. It collects event type, date, total budget, guest count, and optional planning notes, then displays the plan in editable Schedule, Budget, and Checklist sections.
- The Node.js server coordinates agents through `/api/plan`; shared input, plan, budget, and schedule checks live in the separate `planning-validation.mjs` module. Model requests stay server-side, keeping hosted-provider keys out of browser code.
- Incoming requests are size-limited, and model-provider responses are streamed with a 1 MB cap to bound memory use.
- Static files use ETag revalidation so unchanged assets can return `304 Not Modified`; `HEAD` requests return headers without opening a file stream.
- The model adapter uses an OpenAI-compatible chat-completions API, allowing a compatible hosted provider or a local Ollama model to be selected through `.env`.
- Without a configured model, Gatherwell shows a clearly labeled event-specific starter draft; it does not present that draft as AI-generated or reviewed.
- Plans can be imported from and exported to `.txt` files. The app does not save plans to a server; export a plan if you need to keep it beyond the current page session.
- The local MCP endpoint exposes the same three roles as tools for MCP-compatible clients.

## Quality and judging criteria

### Code Quality

- The frontend markup, styles, and behavior are separated into `index.html`, `styles.css`, and `app.js`; server-side planning validation is isolated in `planning-validation.mjs`.
- Agent orchestration and HTTP/MCP handling follow distinct functions, while shared normalization and arithmetic checks are reused by the API and MCP tools.
- Input, model output, and imported plans have explicit shape, size, and range checks. The codebase uses native Node.js/browser APIs rather than adding a frontend framework or build pipeline.

### Security

- The server binds to loopback and checks the local peer, Host, and (when present) Origin for API and MCP requests. The MCP endpoint is not intended for public exposure.
- Provider keys stay in the server’s `.env`; `.env` is ignored by Git and is never served as a static asset. Static serving uses an explicit allowlist, and the page sets a Content Security Policy and `nosniff` headers.
- Incoming request bodies are capped at 1 MB, and provider responses are streamed with a 1 MB limit to constrain memory use. User input and plan data are validated before use; model output is checked before it is returned.
- These protections are designed for local use, not as a substitute for production authentication, HTTPS, and deployment-specific origin and network controls.

### Efficiency

- The browser app has no framework runtime or asset build step. Static assets use ETag revalidation, so unchanged files can receive `304 Not Modified`; `HEAD` requests avoid opening a file stream.
- Request and provider-response sizes are bounded, plan sections have item limits, and AI revision attempts are capped. Only one AI workflow runs at a time, preventing uncontrolled concurrent model work; concurrent requests receive a retryable busy response.
- Model inference time and cost still depend on the selected provider and model; the project does not claim a benchmarked latency improvement.

### Testing

- `npm test` runs validation unit tests and an integration test against a local mock model endpoint; no live API key or Ollama instance is needed.
- The suite exercises agent revision and MCP flows, invalid input and unsafe allocations, schedule-overlap correction, concurrent workflow handling, oversized provider responses, static asset caching, and local-origin protections.
- `npm run check` syntax-checks the server, frontend script, and validation module.

### Accessibility

- Form fields and dynamic editor controls have labels or accessible names; semantic landmarks and status/alert regions expose page structure and updates.
- Plan sections use tab semantics with arrow-key, Home, and End navigation. Checklist progress exposes a labeled progress-bar role and its current value.
- Responsive layouts support narrower screens, and reduced-motion preferences are respected. These features improve access but are not a claim of formal WCAG certification.

### Problem Statement Alignment

- The app collects the problem’s core inputs: event type, date, total budget, and guest count.
- It produces the required schedule, budget split, and checklist through the named Mastermind, Workhorse, and Devil’s Advocate roles.
- The reviewer checks budget arithmetic and same-day schedule overlaps; issues can be sent back to Workhorse for correction. Users can also inspect and manually edit the resulting plan, making the output practical to adapt.

## Assumptions and limitations

- The budget is in Indian rupees (INR), and budget and guest-count inputs are positive whole numbers. The selected event date and event type come from the user.
- Model-generated schedules, allocations, vendor notes, and risk checks are planning suggestions—not live quotes, bookings, legal advice, or confirmation of venue availability. Users should verify them with vendors and local authorities.
- AI-reviewed schedule times must use same-day 24-hour ranges such as `09:00-09:30`; overnight ranges are not supported. The server detects overlapping ranges and sends them back for correction, but a model that cannot produce valid intervals may return a plan marked unapproved.
- The configured model must support the OpenAI-compatible chat-completions format and return structured JSON. Output validation and agent review reduce errors but do not guarantee that a plan is correct.
- Event plans are not persisted by the server. Export them to retain a copy; the light/dark theme preference is stored in the browser.
- The server binds to loopback by default and processes one AI workflow at a time to avoid overlapping model work; concurrent requests receive a retryable busy response. This is a local-use project; public hosting requires additional authentication, HTTPS, and network protections.

## Run locally

Requires Node.js 20 or newer.

```powershell
npm install
Copy-Item .env.example .env
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). If no provider is configured, the app uses its event-specific starter plan and clearly labels it as a non-AI draft.

## Validate

```powershell
npm test
npm run check
```

The integration test uses a local mock model endpoint, so it does not need a live API key or a running Ollama model.

## Configure an AI model

Set `AI_PROVIDER`, `AI_MODEL`, and (for hosted providers) `AI_API_KEY` in `.env`, then restart the server. Keys stay on the server and are never sent to the browser. The agent adapter uses the OpenAI-compatible chat-completions API:

| Provider | `AI_PROVIDER` | Example `AI_BASE_URL` |
| --- | --- | --- |
| Ollama | `ollama` | `http://127.0.0.1:11434/v1` |
| OpenAI / ChatGPT | `openai` | `https://api.openai.com/v1` |
| Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` |
| Groq | `groq` | `https://api.groq.com/openai/v1` |
| Other OpenAI-compatible API | `openai-compatible` | Set the provider's base URL |

Choose a model supported by your provider and add its identifier as `AI_MODEL`. For hosted services, add the key as `AI_API_KEY`. Ollama can run without a key when its local server is available. Event details and the prompt are sent to the configured model endpoint when you generate a plan; avoid entering sensitive information. `.env.example` contains configuration examples; never commit `.env`.

For the local `qwen2.5-coder:7b` Ollama model, configure `.env` with:

```env
AI_PROVIDER=ollama
AI_MODEL=qwen2.5-coder:7b
AI_BASE_URL=http://127.0.0.1:11434/v1
```

No `AI_API_KEY` is needed for local Ollama. The app allows Ollama model requests up to three minutes each because local inference can take longer than hosted model calls.

The workflow calls **Mastermind** for planning steps, **Workhorse** for a structured schedule/budget/checklist, and **Devil’s Advocate** for review. Review feedback is sent back to Workhorse for up to two revisions. Model output is validated before it reaches the page. Use **Refine this plan with AI** to request changes without reloading; the request includes the full current plan (including notes and completed checklist items) as context, then the revised plan is reviewed by the agents.

## MCP server

The same local server exposes a stateless Streamable HTTP MCP endpoint at:

```text
http://127.0.0.1:3000/mcp
```

Connect an MCP-compatible client to that URL. It exposes three tools:

- `mastermind` — turns the event brief into planning steps and risk checks.
- `workhorse` — drafts or revises the schedule, budget, and checklist.
- `devils_advocate` — checks the proposed plan and returns approval, issues, and requested changes.

All three tools use the provider configured in `.env`. The server binds to loopback and accepts API/MCP requests only from a local peer and, when present, a matching loopback origin; do not expose it directly to the internet.

## Hosting

The server intentionally binds to `127.0.0.1` and is ready for local use. Remote hosting is not enabled by default: it needs an explicit network binding, HTTPS, authentication, and an app-level trusted-origin policy designed for the deployment. The current loopback-origin check will reject remote browser origins; do not work around it by exposing the unauthenticated MCP endpoint. Never put an API key in frontend code.

GitHub Pages can host the static frontend, and its repository-subpath URLs are supported by relative asset and API paths. On Pages, the starter planner and its manual editing, import, and export features work, but AI generation and MCP are unavailable because Pages does not run the Node.js server. The app detects the missing API and labels the static demo accordingly; running the Node server locally enables the AI workflow. A live AI deployment needs a separately secured backend and an intentional frontend-to-backend integration.
