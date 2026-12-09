import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { once } from "node:events";
import test from "node:test";

async function unusedPort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function callMcp(baseUrl, id, name, args) {
  const response = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream"
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name, arguments: args }
    })
  });
  assert.equal(response.status, 200);
  const payload = (await response.text()).split("\n").find((line) => line.startsWith("data: "));
  assert.ok(payload, "MCP response should contain a JSON-RPC result");
  return JSON.parse(payload.slice(6)).result;
}

test("AI workflow revises drafts and exposes all three MCP tools", async (t) => {
  const modelRequests = [];
  let reviewCount = 0;
  const mockModel = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw);
    const messages = request.messages;
    const system = messages.find((message) => message.role === "system").content;
    const user = JSON.parse(messages.find((message) => message.role === "user").content);
    modelRequests.push({ system, user });

    let result;
    if (system.includes("You are Mastermind")) {
      result = { steps: ["Check venue", "Plan guest flow"], riskChecks: ["Keep contingency"] };
    } else if (system.includes("You are Workhorse")) {
      result = {
        schedule: [{ time: "9:00 AM", title: "Welcome", detail: "Check guests in.", notes: "Volunteer at door" }],
        allocations: [
          { name: "Venue", amount: 10000, notes: "Confirm access" },
          { name: "Catering", amount: 16000, notes: "Vegetarian options" },
          { name: "Contingency", amount: 4000, notes: "Reserve" }
        ],
        checklist: [{ text: "Confirm venue", notes: "Call manager" }]
      };
    } else {
      reviewCount += 1;
      result = reviewCount === 1
        ? { approved: false, issues: ["Confirm supplier timings."], requestedChanges: ["Add a supplier arrival check."], riskSummary: "Supplier timing needs review." }
        : { approved: true, issues: [], requestedChanges: [], riskSummary: "Schedule and budget checked." };
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(result) } }] }));
  });

  mockModel.listen(0, "127.0.0.1");
  await once(mockModel, "listening");
  const mockPort = mockModel.address().port;
  const appPort = await unusedPort();
  const app = spawn(process.execPath, ["server.mjs"], {
    cwd: new URL(".", import.meta.url),
    env: {
      ...process.env,
      PORT: String(appPort),
      AI_PROVIDER: "openai-compatible",
      AI_MODEL: "test-model",
      AI_API_KEY: "test-only-key",
      AI_BASE_URL: `http://127.0.0.1:${mockPort}/v1`
    },
    stdio: "ignore"
  });

  t.after(async () => {
    app.kill();
    await new Promise((resolve) => mockModel.close(resolve));
  });

  const baseUrl = `http://127.0.0.1:${appPort}`;
  let status;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      status = await fetch(`${baseUrl}/api/status`);
      if (status.ok) break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  assert.equal(status?.status, 200, "planner server should start");

  const providerStatus = await status.json();
  assert.equal(providerStatus.configured, true);
  assert.equal(JSON.stringify(providerStatus).includes("test-only-key"), false);

  const homeResponse = await fetch(baseUrl);
  assert.equal(homeResponse.status, 200);
  assert.equal(homeResponse.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(homeResponse.headers.get("x-content-type-options"), "nosniff");
  assert.match(homeResponse.headers.get("content-security-policy"), /frame-ancestors 'none'/);

  for (const pathname of ["/.env", "/server.mjs", "/package.json", "/README.md"]) {
    const response = await fetch(`${baseUrl}${pathname}`);
    assert.equal(response.status, 404, `${pathname} must not be served publicly`);
  }
  const remoteHostStatus = await new Promise((resolve, reject) => {
    const request = httpRequest(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        Host: "untrusted.example",
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream"
      }
    }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on("error", reject);
    request.end(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
  });
  assert.equal(remoteHostStatus, 403);

  const planResponse = await fetch(`${baseUrl}/api/plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventType: "Workshop",
      date: "2027-01-08",
      budget: 30000,
      guests: 40,
      contextPrompt: "Vegetarian caterer",
      editPrompt: "Move opening earlier and preserve accessibility details.",
      previousPlan: {
        eventType: "Workshop",
        date: "2027-01-08",
        budget: 30000,
        guests: 40,
        contextPrompt: "Keep accessibility details.",
        schedule: [{ time: "10:00 AM", title: "Opening", detail: "Welcome guests.", notes: "Step-free access" }],
        allocations: [{ name: "Venue", amount: 30000, notes: "Accessible entrance" }],
        checklist: [{ text: "Confirm access", notes: "Call venue", done: true }]
      }
    })
  });
  assert.equal(planResponse.status, 200);
  const planResult = await planResponse.json();
  assert.equal(planResult.mode, "ai");
  assert.equal(planResult.approved, true);
  assert.equal(planResult.attempts, 2);
  assert.equal(planResult.plan.allocations.reduce((sum, item) => sum + item.amount, 0), 30000);
  assert.equal(planResult.plan.allocations[1].notes, "Vegetarian options");
  assert.equal(modelRequests[1].user.contextPrompt, "Vegetarian caterer");
  assert.equal(modelRequests[0].user.editPrompt, "Move opening earlier and preserve accessibility details.");
  assert.equal(modelRequests[0].user.previousPlan.schedule[0].title, "Opening");
  assert.equal(modelRequests[1].user.editPrompt, "Move opening earlier and preserve accessibility details.");
  assert.equal(modelRequests[1].user.previousPlan.schedule[0].notes, "Step-free access");
  assert.equal(modelRequests[1].user.previousPlan.checklist[0].done, true);
  assert.equal(modelRequests[2].user.event.editPrompt, "Move opening earlier and preserve accessibility details.");
  assert.deepEqual(modelRequests[3].user.reviewerFeedback, ["Confirm supplier timings.", "Add a supplier arrival check."]);

  const toolsResponse = await callMcp(baseUrl, 1, "mastermind", {
    eventType: "Workshop", date: "2027-01-08", budget: 30000, guests: 40
  });
  assert.equal(toolsResponse.isError, undefined);
  assert.match(toolsResponse.content[0].text, /Check venue/);

  const workhorseResponse = await callMcp(baseUrl, 2, "workhorse", {
    eventType: "Workshop",
    date: "2027-01-08",
    budget: 30000,
    guests: 40,
    mastermindSteps: ["Check venue"]
  });
  assert.equal(workhorseResponse.isError, undefined);
  assert.match(workhorseResponse.content[0].text, /Vegetarian options/);

  const advocateResponse = await callMcp(baseUrl, 3, "devils_advocate", {
    eventType: "Workshop",
    date: "2027-01-08",
    budget: 30000,
    guests: 40,
    planJson: JSON.stringify(planResult.plan)
  });
  assert.equal(advocateResponse.isError, undefined);
  assert.match(advocateResponse.content[0].text, /"approved": true/);
});
