const eventTypes = new Set(["College fest", "Workshop", "Birthday party", "Community meetup", "Wedding"]);

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function stringList(value, label, maximum = 20) {
  if (!Array.isArray(value) || value.length > maximum || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`The AI returned an invalid ${label} list.`);
  }
  return value.map((entry) => entry.trim()).filter(Boolean);
}

export function normalizeEventInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new RequestError("Event details are required.");
  }
  const eventType = String(input.eventType || "");
  const date = String(input.date || "");
  const budget = Number(input.budget);
  const guests = Number(input.guests);
  const contextPrompt = typeof input.contextPrompt === "string" ? input.contextPrompt.trim() : "";
  const editPrompt = typeof input.editPrompt === "string" ? input.editPrompt.trim() : "";

  if (!eventTypes.has(eventType)) throw new RequestError("Choose a supported event type.");
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new RequestError("Enter a valid event date.");
  }
  if (!Number.isSafeInteger(budget) || budget <= 0) throw new RequestError("Budget must be a positive whole number.");
  if (!Number.isSafeInteger(guests) || guests < 1) throw new RequestError("Guest count must be a positive whole number.");
  if (contextPrompt.length > 3000) throw new RequestError("Planning notes must be 3,000 characters or fewer.");
  if (editPrompt.length > 3000) throw new RequestError("Plan update instructions must be 3,000 characters or fewer.");
  return { eventType, date, budget, guests, contextPrompt, editPrompt };
}

export function normalizePlanDraft(result, input) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("The AI returned an invalid event plan.");
  }
  if (!Array.isArray(result.schedule) || result.schedule.length < 1 || result.schedule.length > 30) {
    throw new Error("The AI schedule must contain between 1 and 30 points.");
  }
  if (!Array.isArray(result.allocations) || result.allocations.length < 1 || result.allocations.length > 25) {
    throw new Error("The AI budget must contain between 1 and 25 categories.");
  }
  if (!Array.isArray(result.checklist) || result.checklist.length < 1 || result.checklist.length > 40) {
    throw new Error("The AI checklist must contain between 1 and 40 items.");
  }

  const schedule = result.schedule.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("The AI returned an invalid schedule point.");
    }
    const time = String(item.time || "").trim();
    const title = String(item.title || "").trim();
    const detail = String(item.detail || "").trim();
    if (!time || !title || !detail) throw new Error("Every schedule point needs a time, title, and detail.");
    return {
      time: time.slice(0, 40),
      title: title.slice(0, 160),
      detail: detail.slice(0, 500),
      notes: String(item.notes || "").slice(0, 1000)
    };
  });

  const allocations = result.allocations.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("The AI returned an invalid budget category.");
    }
    const name = String(item.name || "").trim();
    const amount = Number(item.amount);
    if (!name || !Number.isSafeInteger(amount) || amount < 0) {
      throw new Error("Every budget category needs a name and a non-negative whole-number amount.");
    }
    return { name: name.slice(0, 100), amount, notes: String(item.notes || "").slice(0, 1000) };
  });
  sumAllocations(allocations);

  const checklist = result.checklist.map((item) => {
    if (item !== null && typeof item === "object" && Array.isArray(item)) {
      throw new Error("The AI returned an invalid checklist point.");
    }
    const text = typeof item === "string" ? item.trim() : String(item?.text || "").trim();
    if (!text) throw new Error("Every checklist point needs a description.");
    return {
      text: text.slice(0, 240),
      notes: typeof item === "string" ? "" : String(item?.notes || "").slice(0, 1000),
      done: typeof item !== "string" && item?.done === true
    };
  });

  return {
    eventType: input.eventType,
    date: input.date,
    budget: input.budget,
    guests: input.guests,
    perGuest: input.budget / input.guests,
    contextPrompt: String(result.contextPrompt || input.contextPrompt || "").slice(0, 3000),
    risk: String(result.risk || "").slice(0, 2000),
    schedule,
    allocations,
    checklist
  };
}

export function sumAllocations(allocations) {
  if (!Array.isArray(allocations)) throw new Error("Budget allocations must be a list.");
  let total = 0;
  for (const allocation of allocations) {
    if (!Number.isSafeInteger(allocation?.amount) || allocation.amount < 0) {
      throw new Error("Each allocation must be a non-negative whole number.");
    }
    total += allocation.amount;
    if (!Number.isSafeInteger(total)) {
      throw new Error("The allocation total exceeds the supported whole-number range.");
    }
  }
  return total;
}

export function scheduleTimingIssues(schedule) {
  const intervals = [];
  const issues = [];

  schedule.forEach((item) => {
    const time = String(item?.time || "").trim();
    const match = time.match(/^([01]\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]\d|2[0-3]):([0-5]\d)$/);
    if (!match) {
      issues.push(`${item?.title || "Schedule point"}: use a same-day 24-hour start-end range such as 09:00-09:30.`);
      return;
    }
    const start = Number(match[1]) * 60 + Number(match[2]);
    const end = Number(match[3]) * 60 + Number(match[4]);
    if (end <= start) {
      issues.push(`${item?.title || "Schedule point"}: the end time must be later than the start time.`);
      return;
    }
    intervals.push({ title: String(item?.title || "Schedule point"), start, end });
  });

  intervals.sort((left, right) => left.start - right.start);
  for (let index = 0; index < intervals.length; index += 1) {
    for (let nextIndex = index + 1; nextIndex < intervals.length; nextIndex += 1) {
      const current = intervals[index];
      const next = intervals[nextIndex];
      if (next.start >= current.end) break;
      issues.push(`Schedule clash: "${current.title}" overlaps "${next.title}".`);
    }
  }
  return [...new Set(issues)].slice(0, 20);
}
