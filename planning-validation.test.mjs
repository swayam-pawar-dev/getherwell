import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeEventInput,
  normalizePlanDraft,
  RequestError,
  scheduleTimingIssues,
  sumAllocations
} from "./planning-validation.mjs";

const eventInput = {
  eventType: "Workshop",
  date: "2027-01-08",
  budget: 30000,
  guests: 40
};

test("event validation rejects impossible dates and unsafe totals", () => {
  assert.deepEqual(normalizeEventInput(eventInput), {
    ...eventInput,
    contextPrompt: "",
    editPrompt: ""
  });
  assert.throws(
    () => normalizeEventInput({ ...eventInput, date: "2027-02-30" }),
    RequestError
  );
  assert.throws(
    () => normalizeEventInput({ ...eventInput, budget: Number.MAX_SAFE_INTEGER + 1 }),
    /positive whole number/
  );
});

test("schedule validation catches overlaps and invalid intervals but allows adjacent events", () => {
  const adjacent = [
    { time: "09:00-10:00", title: "Opening" },
    { time: "10:00–10:30", title: "Workshop" }
  ];
  assert.deepEqual(scheduleTimingIssues(adjacent), []);

  const overlapping = [
    { time: "09:00-10:00", title: "Opening" },
    { time: "09:30-10:15", title: "Workshop" }
  ];
  assert.match(scheduleTimingIssues(overlapping)[0], /Opening.*overlaps.*Workshop/);
  assert.match(scheduleTimingIssues([{ time: "18:00-17:00", title: "Closing" }])[0], /end time/);
  assert.match(scheduleTimingIssues([{ time: "5 PM", title: "Welcome" }])[0], /24-hour/);
});

test("allocation totals reject unsafe sums and preserve valid plans", () => {
  assert.equal(sumAllocations([{ amount: 1200 }, { amount: 800 }]), 2000);
  assert.throws(
    () => sumAllocations([{ amount: Number.MAX_SAFE_INTEGER }, { amount: 1 }]),
    /supported whole-number range/
  );
  assert.throws(() => sumAllocations([{ amount: -1 }]), /non-negative whole number/);

  const plan = normalizePlanDraft({
    schedule: [{ time: "09:00-09:30", title: "Welcome", detail: "Check in.", notes: "Use west door." }],
    allocations: [{ name: "Venue", amount: 30000, notes: "Step-free access confirmed." }],
    checklist: [{ text: "Confirm access", notes: "Call venue manager.", done: true }]
  }, eventInput);
  assert.equal(plan.schedule[0].notes, "Use west door.");
  assert.equal(plan.allocations[0].amount, 30000);
  assert.equal(plan.checklist[0].done, true);
});
