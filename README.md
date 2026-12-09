# Gatherwell — AI Event Planner

Gatherwell plans events with three collaborating agents and gives you an editable schedule, budget, and checklist. Schedule points and budget categories have their own notes for vendors, caterers, contacts, and reminders. Export plans as `.txt`, then import them later to restore the event details and editable sections. Imported plans are marked unreviewed until checked by the agents.

## Run locally

Requires Node.js 20 or newer.

```powershell
npm install
Copy-Item .env.example .env
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). If no provider is configured, the app uses its event-specific starter plan and clearly labels it as a non-AI draft.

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

All three tools use the provider configured in `.env`. The server binds to loopback and accepts MCP requests only for localhost; do not expose it directly to the internet. A remote deployment needs authentication and HTTPS in front of the MCP endpoint.

## Hosting

The server intentionally binds to `127.0.0.1` and is ready for local use. Remote hosting is not enabled by default: it needs an explicit network binding plus HTTPS, authentication, and MCP host/origin restrictions in front of the service. Never expose the unauthenticated MCP endpoint or put an API key in frontend code.
