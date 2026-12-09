# Gatherwell — AI build prompts

These are prompts for an AI coding assistant to build and refine the **Gatherwell project**. They are not prompts for event organizers to enter into the app. The sequence is curated from the project requirements; give prompts to a coding agent one at a time, in order, and include the repository context when needed.

Before each change, have the coding agent inspect the existing files, follow the current stack and style, preserve unrelated work, and run the most relevant tests. Use environment variables for credentials; never paste real API keys into a prompt, source file, or public repository.

## 1. Build the event-planning product

```text
Build Gatherwell, a responsive web app for planning college fests, workshops, birthday parties, community meetups, and weddings. The user must be able to enter an event type, date, total budget, guest count, and optional planning notes. The result should contain three useful, editable sections: a timed schedule, a line-item budget, and a practical checklist.

Use the existing repository's framework and conventions if present; inspect the project before choosing or adding dependencies. Make the core flow work end to end, including a clearly labeled starter plan when no AI provider is configured. Do not represent a starter plan as AI-generated or reviewed. Keep the interface understandable on mobile and desktop, label all inputs, and show validation errors beside the relevant action.

Acceptance criteria: a user can submit a valid brief, see event-specific planning content, understand whether it is AI-generated or a starter draft, and edit the resulting plan without losing the event details.
```

## 2. Make every plan section useful to edit

```text
Extend the plan editor so users can add, edit, and remove schedule points, budget categories, and checklist tasks. Give each schedule point a time, title, detail, and free-text notes field. Give each budget category a name, editable whole-number amount, and notes field for vendor, caterer, quote, or contact details. Give each checklist item editable text, notes, and a completion state.

Update the displayed totals, remaining/unallocated amount, budget bars, per-guest figure, and checklist progress immediately after a change. Prevent removal of the final item in any section and explain validation problems in the UI. Do not silently discard notes or completion state when rendering or reordering data.

Acceptance criteria: notes and manual edits survive rerendering and export/import; users can change allocations without regenerating the entire plan; over- and under-allocation are visible rather than hidden.
```

## 3. Enforce budget arithmetic and plan validation

```text
Treat the entered budget as an explicit constraint. Validate event type, ISO date, positive whole-number budget, positive guest count, text lengths, and the maximum number of schedule, budget, and checklist entries on the server as well as in the browser. Do not trust model output, imported files, or browser-submitted plan data.

Validate that each allocation is a non-negative integer and calculate the total using safe integer arithmetic. Require an exact allocation total for an approved AI plan; if the draft is unbalanced, send actionable arithmetic feedback to the planner for correction. If it remains unbalanced, return the actual plan and mark it unapproved instead of disguising the failure. Keep the user's manually edited budget visible and explain any remaining or excess amount.

Require AI-reviewed schedule points to use same-day 24-hour start/end ranges. Check intervals deterministically for invalid ranges and overlaps, pass those findings to Devil's Advocate, and do not allow the model to approve a conflicting schedule. Treat imported and prior-plan data as untrusted, including MCP tool inputs.

Add focused tests for invalid input, malformed model output, over/under budget, exact-budget success, and overlapping schedule intervals. Avoid tests that only restate constants or duplicate implementation details.
```

## 4. Implement the three-agent workflow and MCP tools

```text
Implement three clearly separated agents: Mastermind decomposes the brief into planning steps and risk checks; Workhorse creates or revises the schedule, budget, and checklist; Devil's Advocate independently reviews feasibility, timing conflicts, risks, and budget arithmetic. Require Workhorse to return same-day 24-hour intervals for schedule items, and give Devil's Advocate deterministic server-side checks as well as model-generated feedback. The reviewer must return a decision, issues, requested changes, and a concise risk summary.

Orchestrate the agents as a bounded workflow: Mastermind runs first, Workhorse drafts, Devil's Advocate reviews, and reviewer feedback can return to Workhorse for at most two revisions. Validate every structured result before passing it on. Preserve the plan and return an explicit unapproved result if the review still finds problems; do not loop indefinitely or report success after an error.

Expose these same roles as separate MCP tools (`mastermind`, `workhorse`, and `devils_advocate`) using the repository's MCP SDK and typed input schemas. Document the tool inputs and outputs. Keep the MCP endpoint local-only by default and return actionable tool errors rather than success-shaped fallbacks.
```

## 5. Add configurable AI model providers safely

```text
Add a server-side model adapter for OpenAI-compatible chat-completions endpoints. Support provider configuration for Ollama, OpenAI, Gemini, Groq, and a user-supplied compatible endpoint through `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, and `AI_API_KEY` environment variables. Use provider defaults only when the user has not supplied a base URL; validate that required configuration is present before sending a request.

Keep API keys on the server: never embed them in frontend JavaScript, HTML, logs, test snapshots, or committed files. Add a `.env.example` with placeholders, ensure `.env` is ignored, and make the status API expose only non-secret provider/model information. Apply request timeouts, bounded request-body sizes, clear provider errors, and structured JSON validation. Use a mock OpenAI-compatible endpoint in tests so tests need no real key or external service.
```

## 6. Support local Ollama and Qwen

```text
Configure and verify the app against a local Ollama server using an OpenAI-compatible endpoint, for example `http://127.0.0.1:11434/v1`, with a model tag supplied in `AI_MODEL` (such as `qwen2.5-coder:7b`). Local Ollama must work without an API key; do not assume hosted credentials exist.

Keep inference local by default, show the selected provider/model in the UI without revealing secrets, and allow a longer but bounded timeout for local inference than for hosted providers. Clearly report unavailable Ollama/model errors. Document the `.env` settings and how to start Ollama, but never expose port 11434 or the app's MCP endpoint to the public internet as part of this change.

Test provider configuration with a local mock or a short local health/generation check. Do not make routine automated tests depend on downloading a model or contacting a hosted API.
```

## 7. Refine an existing plan with AI in place

```text
Add an optional refinement prompt that lets a user request changes to the current plan without refreshing the page or starting from a blank plan. Send the full existing event context and plan—including schedule details, budget allocations and notes, checklist completion states, and the new edit instruction—to the server-side agent workflow.

Instruct the agents to treat plan text and user-supplied context as event data, preserve unaffected content, and apply the requested changes. Keep the current plan visible while a request is running. On success, replace it with the revised, reviewed result; on failure, keep the previous plan intact and show an explicit error. Do not clear the user's edit prompt or mark an unreviewed result as approved.

Add integration tests proving the prior plan, notes, completed tasks, and edit instruction reach the model workflow, and that failures do not erase the existing plan.
```

## 8. Add robust text-plan import and export

```text
Let users export the current plan as a human-readable `.txt` file and import a previously exported Gatherwell text plan. Import should parse and validate event metadata, schedule points, budget categories, checklist items, notes, and completion states, then populate the existing editor without reloading.

Reject malformed or oversized files with a useful message; do not execute file contents as HTML or code. Validate supported event type, date, positive budget and guest count, bounded section sizes, and valid allocation amounts. Keep legacy text-format support only if it can be parsed unambiguously. Imported plans must be editable and explicitly marked unreviewed until the agent workflow checks them.

Test a round trip with notes and completed checklist items, plus malformed text, missing fields, invalid numbers, unsupported event types, and excessive section sizes.
```

## 9. Add dark mode and accessible interactions

```text
Add a user-controlled light/dark theme toggle that applies consistently across the planner, forms, budget bars, status messages, and dialogs. Persist only the theme preference in browser storage; do not silently persist event plans or sensitive prompts. Give the toggle an accessible name and reflect its current state.

Make the Schedule/Budget/Checklist tabs keyboard accessible using the ARIA tabs pattern: one tab in the tab order, arrow-key navigation, Home/End navigation, correct `aria-selected`, and matching visible tab panel. Check visible focus, labels, contrast, responsive layouts, and screen-reader status announcements. Do not remove native keyboard behavior from form controls.

Validate by keyboard-only interaction and inspect the rendered page at narrow and wide viewport sizes. Keep changes consistent with the existing UI rather than introducing a new component library without need.
```

## 10. Harden the local server and MCP boundary

```text
Review the server for accidental file disclosure, unsafe input handling, secret leakage, and unintended network exposure. Serve only the public app document and explicitly required assets; requests for `.env`, source files, package metadata, and arbitrary paths must return 404. Keep the listener bound to loopback by default.

Restrict API and MCP requests to localhost by checking the request Host, actual socket peer address, and browser Origin when present; do not trust a Host header alone. Set appropriate content type, `X-Content-Type-Options`, and a restrictive Content Security Policy compatible with the current app. Bound JSON request sizes, reject invalid methods and inputs, and avoid returning credentials or unnecessary internal details in errors.

Add regression tests for protected paths, local MCP Host rejection, and security headers. Do not make the service publicly reachable or claim public deployment is safe without HTTPS, authentication, and a separately reviewed network configuration.
```

## 11. Raise code quality, efficiency, and testability

```text
Review the implementation against code quality, security, efficiency, testing, accessibility, and problem-statement alignment. First inspect the relevant code and tests, then fix only confirmed issues in scope. Prefer clear functions, existing helpers, isolated domain validation, explicit types/validation, and bounded agent retries over broad refactors or new dependencies.

Keep model calls and event data server-side, bound timeouts and input/output sizes, and reject concurrent workflows with a clear retryable response if they could overload the configured local model. Validate MCP prior-plan inputs before including them in a model request. Ensure errors are visible and do not leave buttons stuck in a loading state. Add focused regression tests using a mock model endpoint; retain tests that verify agent feedback, overlap rejection, concurrency handling, and MCP tools.

Run the narrowest relevant test, syntax, and lint/type checks available in the repository. Report the exact commands and results, distinguish automated checks from manual browser checks, and call out any evaluation criterion that remains unverified rather than claiming perfect coverage.
```

## 12. Prepare documentation and a safe submission

```text
Update the project README to explain the chosen event-planning vertical, the three-agent approach and review logic, how the browser/server/model/MCP pieces work, setup and validation commands, supported provider configuration, assumptions, and limitations. Explain that model output is advisory and that users must verify vendor prices, bookings, permits, and local requirements.

Document local Ollama setup without including secrets. Explain that `.env` must remain ignored and that hosted keys belong in the hosting provider's secret manager, never in frontend code or Git. State clearly that the server is local-only by default and list the additional protections required before remote deployment.

Before finishing, inspect the final diff, run relevant tests and checks, and verify no credentials or unrelated files were added. Do not create a public repository, deploy the app, commit, or push changes unless I explicitly ask.
```
