(() => {
  "use strict";

  const eventForm = document.getElementById("event-form");
  const typeInput = document.getElementById("event-type");
  const dateInput = document.getElementById("event-date");
  const budgetInput = document.getElementById("budget");
  const guestsInput = document.getElementById("guests");
  const contextPromptInput = document.getElementById("context-prompt");
  const generateButton = document.getElementById("generate-button");
  const generateLabel = document.getElementById("generate-label");
  const formError = document.getElementById("form-error");
  const modelStatus = document.getElementById("model-status");
  let planHasManualEdits = false;
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const currency = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  });
  const number = new Intl.NumberFormat("en-IN");
  const colors = ["#6e9a77", "#e7a36f", "#9b8ddd", "#76adb5", "#c5bd82"];
  let plan = null;
  let staticHost = false;
  let runToken = 0;

  const dayString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const earliestDate = new Date();
  earliestDate.setHours(0, 0, 0, 0);
  dateInput.min = dayString(earliestDate);
  const suggestedDate = new Date(earliestDate);
  suggestedDate.setDate(suggestedDate.getDate() + 30);
  dateInput.value = dayString(suggestedDate);

  const eventDetails = {
    "College fest": {
      minPerGuest: 450,
      allocations: [["Venue & setup", 0.28], ["Food & drinks", 0.34], ["Sound & activities", 0.16], ["Decor & signage", 0.10], ["Contingency", 0.12]],
      schedule: [
        ["8:00 AM", "Set up & sound check", "Arrange the venue, test equipment, and brief the volunteer team."],
        ["9:30 AM", "Doors open", "Welcome guests, check registrations, and help everyone find their way."],
        ["10:00 AM", "Opening & introductions", "Kick off the fest and share the day’s highlights."],
        ["11:00 AM", "Activities & performances", "Run the first session; keep a clear transition between activities."],
        ["1:00 PM", "Lunch & recharge", "Serve food, refill water stations, and leave time for a comfortable break."],
        ["2:30 PM", "Main event", "Bring guests together for the headline activity or performance."],
        ["4:30 PM", "Wrap-up & pack-down", "Thank guests, share closing notes, and organize a tidy venue handover."]
      ]
    },
    "Workshop": {
      minPerGuest: 600,
      allocations: [["Venue & equipment", 0.25], ["Materials & supplies", 0.22], ["Food & drinks", 0.24], ["Facilitator & travel", 0.17], ["Contingency", 0.12]],
      schedule: [
        ["8:30 AM", "Room & materials setup", "Arrange seating, test presentation equipment, and prepare attendee materials."],
        ["9:00 AM", "Arrival & check-in", "Welcome participants and point them to refreshments and seating."],
        ["9:30 AM", "Welcome & session one", "Share the learning goals, then begin the first guided session."],
        ["11:00 AM", "Break & refreshments", "Leave time to stretch, ask questions, and refill drinks."],
        ["11:20 AM", "Hands-on activity", "Give participants time to practise with support from the facilitator."],
        ["1:00 PM", "Lunch & discussion", "Allow for lunch, informal conversation, and a reset of the room."],
        ["2:00 PM", "Takeaways & close", "Share next steps, gather feedback, and thank the group."]
      ]
    },
    "Birthday party": {
      minPerGuest: 700,
      allocations: [["Venue", 0.25], ["Food & cake", 0.34], ["Decor", 0.14], ["Activities & music", 0.15], ["Contingency", 0.12]],
      schedule: [
        ["2:00 PM", "Set up & decorations", "Prepare the space, arrange the table, and keep the cake stored safely."],
        ["3:00 PM", "Guest arrivals", "Welcome guests and have a simple activity ready while everyone arrives."],
        ["3:30 PM", "Games & getting together", "Start a few easy games and make space for guests to mingle."],
        ["4:30 PM", "Food & refreshments", "Serve snacks and drinks; check dietary needs with guests."],
        ["5:15 PM", "Cake & celebration", "Gather everyone for the birthday moment, cake, and photos."],
        ["6:00 PM", "Goodbyes & tidy-up", "Hand out any take-home treats and leave time to tidy the venue."]
      ]
    },
    "Community meetup": {
      minPerGuest: 350,
      allocations: [["Venue", 0.25], ["Food & drinks", 0.30], ["AV & materials", 0.17], ["Promotion", 0.12], ["Contingency", 0.16]],
      schedule: [
        ["5:00 PM", "Room & tech setup", "Arrange a welcoming space and check the microphone or presentation setup."],
        ["5:30 PM", "Doors & introductions", "Welcome people as they arrive and make introductions easy."],
        ["6:00 PM", "Opening & community updates", "Set a friendly tone and share the plan for the meetup."],
        ["6:30 PM", "Talks & shared ideas", "Keep each contribution on time and allow for questions."],
        ["7:30 PM", "Food & open conversation", "Share refreshments and leave plenty of time to connect."],
        ["8:15 PM", "Closing & next steps", "Thank everyone and share how to stay involved."]
      ]
    },
    "Wedding": {
      minPerGuest: 2500,
      allocations: [["Venue & essentials", 0.32], ["Food & drinks", 0.32], ["Photography & music", 0.13], ["Flowers & decor", 0.11], ["Contingency", 0.12]],
      schedule: [
        ["10:00 AM", "Vendor arrival & setup", "Confirm vendor arrivals, venue access, and the day-of point of contact."],
        ["12:00 PM", "Final walkthrough", "Check seating, sound, signage, and the order of the ceremony."],
        ["1:00 PM", "Guest welcome", "Open the arrival area and direct guests to seating and refreshments."],
        ["2:00 PM", "Ceremony", "Begin once key guests are seated and the coordinator gives the cue."],
        ["3:00 PM", "Photos & refreshments", "Leave a relaxed transition for photographs and guest refreshments."],
        ["5:00 PM", "Dinner & celebration", "Welcome guests to dinner and keep speeches coordinated with the venue."],
        ["8:30 PM", "Closing & vendor handover", "Thank guests and confirm venue cleanup and vendor collection."]
      ]
    }
  };

  const createChecklist = (eventType) => {
    const common = [
      "Confirm the venue, access time, and guest capacity",
      "Share invitations and collect RSVPs",
      "Check dietary needs and accessibility requests",
      "Confirm vendors, arrival times, and payment dates",
      "Prepare a contact sheet for the event-day team",
      "Check the forecast and make a backup plan",
      "Pack first-aid supplies, water, and cleanup materials",
      "Confirm venue rules, permissions, and a clear exit plan"
    ];
    const extras = {
      "College fest": ["Assign volunteer roles and share the run-of-show"],
      "Workshop": ["Prepare participant materials and facilitator notes"],
      "Birthday party": ["Confirm cake, candles, and any food allergies"],
      "Community meetup": ["Test presentation equipment and share the agenda"],
      "Wedding": ["Confirm ceremony sequence and key family contacts"]
    };
    return [...(extras[eventType] || []), ...common].map((text) => ({ text, notes: "", done: false }));
  };

  const readInputs = ({ allowPast = false } = {}) => {
    const eventType = typeInput.value;
    const date = dateInput.value;
    const budget = Number(budgetInput.value);
    const guests = Number(guestsInput.value);
    const contextPrompt = contextPromptInput.value.trim();
    const today = dayString(new Date());
    if (!eventType || !eventDetails[eventType]) return "Choose an event type to continue.";
    if (!date || (!allowPast && date < today)) return "Choose today or a future date for your event.";
    if (!Number.isSafeInteger(budget) || budget <= 0) return "Enter a whole-number budget greater than ₹0.";
    if (!Number.isSafeInteger(guests) || guests < 1) return "Enter a whole number of at least 1 guest.";
    return { eventType, date, budget, guests, contextPrompt, editPrompt: "" };
  };

  const setAgentState = (agent, state, message) => {
    const card = document.getElementById(`agent-${agent}`);
    const status = document.getElementById(`status-${agent}`);
    card.classList.remove("active", "completed");
    if (state === "active") card.classList.add("active");
    if (state === "completed") card.classList.add("completed");
    if (state === "active") {
      status.innerHTML = `<svg viewBox="0 0 16 16" fill="none"><path d="M8 3v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/></svg>${message || "Working"}`;
    } else if (state === "completed") {
      status.innerHTML = `<svg viewBox="0 0 16 16" fill="none"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>${message}`;
    } else {
      status.innerHTML = '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.5"/></svg>Waiting';
    }
  };

  const renderSchedule = (schedule) => {
    document.getElementById("schedule-list").innerHTML = schedule.map((item, index) =>
      `<article class="schedule-row">
        <div class="schedule-time"><input aria-label="Time for schedule point ${index + 1}" data-schedule-field="time" data-index="${index}" placeholder="09:00-09:30" value="${escapeHtml(item.time)}"></div>
        <div class="schedule-event">
          <input class="schedule-field schedule-title" aria-label="Title for schedule point ${index + 1}" data-schedule-field="title" data-index="${index}" value="${escapeHtml(item.title)}">
          <textarea class="schedule-field schedule-detail" aria-label="Details for schedule point ${index + 1}" data-schedule-field="detail" data-index="${index}">${escapeHtml(item.detail)}</textarea>
          <label class="schedule-note-label">Notes, vendor, or contact details
            <textarea class="note-input" aria-label="Notes for schedule point ${index + 1}" data-schedule-field="notes" data-index="${index}" placeholder="Add a caterer, contact, setup note, or reminder…">${escapeHtml(item.notes)}</textarea>
          </label>
          <div class="schedule-row-actions"><button class="remove-button" type="button" data-remove-schedule="${index}" aria-label="Remove schedule point ${index + 1}">Remove</button></div>
        </div>
      </article>`
    ).join("");
  };

  const updateBudgetSummary = () => {
    if (!plan) return;
    const total = plan.budget;
    const allocated = plan.allocations.reduce((sum, item) => sum + item.amount, 0);
    const remaining = total - allocated;
    document.getElementById("budget-total").textContent = currency.format(total);
    document.getElementById("budget-allocated").textContent = currency.format(allocated);
    document.getElementById("budget-remaining-label").textContent = remaining < 0 ? "Over budget" : "Unallocated";
    document.getElementById("budget-remaining").textContent = currency.format(Math.abs(remaining));
    document.getElementById("budget-remaining-wrap").classList.toggle("over", remaining < 0);
    document.getElementById("budget-balance-status").textContent = remaining === 0
      ? "Balanced" : remaining > 0 ? `${currency.format(remaining)} left` : `${currency.format(Math.abs(remaining))} over`;
    const warning = remaining !== 0;
    const hasRisk = Boolean(plan.hasRisk) || !plan.reviewed;
    document.getElementById("risk-banner").classList.toggle("clear", !warning && !hasRisk);
    if (warning) {
      document.getElementById("risk-message").textContent = remaining > 0
        ? `${currency.format(remaining)} is unallocated. Assign it to a category or keep it as contingency to balance the budget.`
        : `Allocations exceed the total budget by ${currency.format(Math.abs(remaining))}. Reduce one or more categories before booking.`;
    } else if (hasRisk && plan.risk) {
      document.getElementById("risk-message").textContent = !plan.reviewed && plan.isStarter
        ? "This is a starter draft, not an AI-reviewed plan. Submit your details when you are ready to run the agents."
        : !plan.reviewed
          ? "Manual edits have not been checked by Devil’s Advocate. Use the AI refinement box to request updates and a review."
          : plan.risk;
    } else {
      document.getElementById("risk-message").textContent = plan.risk || "Contingency is included, the schedule is in order, and the budget adds up.";
    }
  };

  const renderBudget = (allocations, total) => {
    document.getElementById("budget-total").textContent = currency.format(total);
    document.getElementById("budget-list").innerHTML = allocations.map((item, index) => {
      const percentage = total ? (item.amount / total) * 100 : 0;
      const color = colors[index % colors.length];
      return `<article class="budget-editor-row">
        <div class="budget-editor-top">
          <input aria-label="Budget category ${index + 1}" data-budget-field="name" data-index="${index}" value="${escapeHtml(item.name)}">
          <input class="amount-input" aria-label="Allocation for ${escapeHtml(item.name)}" data-budget-field="amount" data-index="${index}" type="number" min="0" step="1" value="${item.amount}">
          <button class="remove-button" type="button" data-remove-budget="${index}" aria-label="Remove budget category ${index + 1}">×</button>
        </div>
        <textarea class="note-input" aria-label="Notes for ${escapeHtml(item.name)}" data-budget-field="notes" data-index="${index}" placeholder="Vendor, caterer, quote, contact, or other notes…">${escapeHtml(item.notes)}</textarea>
        <div class="budget-track" aria-label="${escapeHtml(item.name)} allocation"><div class="budget-fill" data-budget-bar="${index}" style="width:${Math.max(0, Math.min(percentage, 100))}%;background:${color}"></div></div>
      </article>`;
    }).join("");
    updateBudgetSummary();
  };

  const updateChecklistProgress = () => {
    if (!plan) return;
    const total = plan.checklist.length;
    const done = plan.checklist.filter((item) => item.done).length;
    const percentage = total ? Math.round((done / total) * 100) : 0;
    document.getElementById("checklist-progress-label").textContent = `${done} of ${total} tasks done`;
    document.getElementById("checklist-progress-fill").style.width = `${percentage}%`;
    document.getElementById("checklist-progress").setAttribute("aria-valuenow", String(percentage));
  };

  const renderChecklist = () => {
    const list = document.getElementById("checklist-items");
    list.innerHTML = plan.checklist.map((item, index) =>
      `<div class="check-item">
        <input type="checkbox" aria-label="Mark checklist item ${index + 1} complete" data-check-index="${index}" ${item.done ? "checked" : ""}>
        <input class="checklist-edit-text" aria-label="Checklist item ${index + 1}" data-check-field="text" data-index="${index}" value="${escapeHtml(item.text)}">
        <button class="remove-button" type="button" data-remove-checklist="${index}" aria-label="Remove checklist item ${index + 1}">×</button>
        <textarea class="note-input" aria-label="Notes for checklist item ${index + 1}" data-check-field="notes" data-index="${index}" placeholder="Add a contact, due date, or note…">${escapeHtml(item.notes)}</textarea>
      </div>`
    ).join("");
    updateChecklistProgress();
  };

  const createPlan = ({ eventType, date, budget, guests, contextPrompt }) => {
    const details = eventDetails[eventType];
    let allocated = 0;
    const allocations = details.allocations.map(([name, share], index) => {
      const amount = index === details.allocations.length - 1
        ? budget - allocated
        : Math.round(budget * share);
      allocated += amount;
      return { name, amount };
    });
    const perGuest = budget / guests;
    const risk = perGuest < details.minPerGuest
      ? `The budget works out to ${currency.format(perGuest)} per guest, below a rough ${currency.format(details.minPerGuest)} planning guide for this event type. Review food, venue, or guest-count assumptions before booking.`
      : "Contingency is included, the schedule is in order, and the budget adds up.";
    return {
      eventType, date, budget, guests, contextPrompt, perGuest,
      allocations,
      schedule: details.schedule.map(([time, title, detail]) => ({ time, title, detail, notes: "" })),
      checklist: createChecklist(eventType),
      risk,
      hasRisk: perGuest < details.minPerGuest,
      reviewed: true,
      budgetBalanced: allocations.reduce((sum, item) => sum + item.amount, 0) === budget
    };
  };

  const rebalanceEssentials = (eventPlan) => {
    const donors = eventPlan.allocations.filter((item) =>
      /decor|activities|promotion|sound|materials|flowers|photography|music/i.test(item.name)
    );
    const receiver = eventPlan.allocations.find((item) => /food/i.test(item.name))
      || eventPlan.allocations.find((item) => /venue/i.test(item.name));
    if (!receiver || donors.length === 0) return false;

    let remaining = Math.round(eventPlan.budget * 0.05);
    for (const donor of donors) {
      const transfer = Math.min(donor.amount, remaining);
      donor.amount -= transfer;
      receiver.amount += transfer;
      remaining -= transfer;
      if (remaining === 0) break;
    }
    eventPlan.risk = eventPlan.perGuest < eventDetails[eventPlan.eventType].minPerGuest
      ? `The budget works out to ${currency.format(eventPlan.perGuest)} per guest, below a rough ${currency.format(eventDetails[eventPlan.eventType].minPerGuest)} planning guide for this event type. Workhorse shifted some flexible spend toward essentials, but review food, venue, or guest-count assumptions before booking.`
      : "Contingency is included, the schedule is in order, and the budget adds up.";
    eventPlan.budgetBalanced = eventPlan.allocations.reduce((sum, item) => sum + item.amount, 0) === eventPlan.budget;
    return true;
  };

  const renderPlan = () => {
    if (!plan) return;
    const formattedDate = new Intl.DateTimeFormat("en-IN", {
      day: "numeric", month: "short", year: "numeric"
    }).format(new Date(`${plan.date}T12:00:00`));
    document.getElementById("stat-date").textContent = formattedDate;
    document.getElementById("stat-date-note").textContent = plan.eventType;
    document.getElementById("stat-per-person").textContent = currency.format(plan.perGuest);
    document.getElementById("stat-guests").textContent = number.format(plan.guests);
    document.getElementById("results-subtitle").textContent = `${plan.eventType} · ${currency.format(plan.budget)} total budget`;
    renderSchedule(plan.schedule);
    renderBudget(plan.allocations, plan.budget);
    renderChecklist();
    updateBudgetSummary();
  };

  const mapServerPlan = (data, input) => {
    const generated = data.plan;
    const allocated = generated.allocations.reduce((sum, item) => sum + item.amount, 0);
    const risk = data.review.riskSummary
      || (data.approved ? "The reviewer approved the schedule and budget." : data.review.issues.join(" "));
    return {
      ...generated,
      contextPrompt: input.contextPrompt,
      perGuest: generated.budget / generated.guests,
      schedule: generated.schedule.map((item) => ({ notes: "", ...item })),
      allocations: generated.allocations.map((item) => ({ notes: "", ...item })),
      checklist: generated.checklist.map((item) => ({ notes: "", done: false, ...item })),
      risk: data.remaining === 0 ? risk : `${risk} ${currency.format(Math.abs(data.remaining))} remains unallocated.`,
      hasRisk: !data.approved || data.remaining !== 0 || data.review.issues.length > 0,
      reviewed: true,
      budgetBalanced: allocated === generated.budget,
      agentReview: data.review,
      agentSteps: data.mastermind.steps,
      agentAttempts: data.attempts
    };
  };

  const markPlanEdited = () => {
    if (!plan) return;
    planHasManualEdits = true;
    plan.reviewed = false;
    plan.isStarter = false;
    setAgentState("mastermind", "waiting");
    setAgentState("workhorse", "waiting");
    setAgentState("advocate", "waiting");
    document.getElementById("review-state").classList.remove("done");
    document.getElementById("review-label").textContent = "Manual edits";
    document.getElementById("result-review-chip").innerHTML = "Manual edits — review before booking";
    document.getElementById("workflow-message").textContent = "You changed this draft. Use the AI refinement box below to request updates while keeping this plan as context.";
    document.getElementById("risk-banner").classList.remove("clear");
    document.getElementById("risk-message").textContent = "Manual edits have not been checked by Devil’s Advocate. Use the AI refinement box to request updates and a review.";
  };

  const generate = async (input, { source = "form", previousPlan: suppliedPlan = null } = {}) => {
    const isRefinement = source === "refine";
    const actionButton = isRefinement ? document.getElementById("refine-button") : generateButton;
    const actionLabel = isRefinement ? null : generateLabel;
    const errorMessage = isRefinement ? document.getElementById("refine-error") : formError;
    const token = ++runToken;
    actionButton.disabled = true;
    if (actionLabel) actionLabel.textContent = "Your team is planning…";
    if (isRefinement) actionButton.textContent = "Updating plan…";
    errorMessage.classList.remove("visible");
    document.getElementById("review-state").classList.remove("done");
    document.getElementById("review-label").textContent = "Review in progress";
    document.getElementById("result-review-chip").textContent = "Agents are reviewing";
    document.getElementById("workflow-message").textContent = isRefinement
      ? "Mastermind is reviewing your requested changes against the existing plan."
      : "Mastermind is breaking your brief into practical planning steps.";
    setAgentState("mastermind", "active");
    setAgentState("workhorse", "waiting");
    setAgentState("advocate", "waiting");

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
      if (token !== runToken) return;
      setAgentState("mastermind", "completed", "Steps mapped");
      setAgentState("workhorse", "active");
      document.getElementById("workflow-message").textContent = "Workhorse is drafting the schedule, budget, and checklist.";

      let result;
      const previousPlan = suppliedPlan
        ? JSON.parse(JSON.stringify(suppliedPlan))
        : planHasManualEdits ? JSON.parse(JSON.stringify(plan)) : null;
      try {
        if (staticHost) {
          result = {
            mode: "local",
            message: "The AI planning service is not connected. Your event draft is ready to edit."
          };
        } else {
          const response = await fetch("api/plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...input, previousPlan })
          });
          const isStaticHostResponse = [404, 405].includes(response.status)
            && !(response.headers.get("content-type") || "").includes("application/json");
          if (isStaticHostResponse) {
            await response.body?.cancel();
            staticHost = true;
            result = {
              mode: "local",
              message: "The AI planning service is not connected. Your event draft is ready to edit."
            };
          } else {
            const body = await response.json();
            if (!response.ok) throw new Error(body.error || `Planning service returned HTTP ${response.status}.`);
            result = body;
          }
        }
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        result = { mode: "local", message: "Local AI service is unavailable. Showing an event-specific starter plan instead." };
      }
      if (token !== runToken) return;

      if (result.mode === "ai") {
        plan = mapServerPlan(result, input);
        if (isRefinement) document.getElementById("refine-prompt").value = "";
        setAgentState("workhorse", "completed", "Plan drafted");
        setAgentState("advocate", "active");
        document.getElementById("workflow-message").textContent = result.attempts > 1
          ? `Devil’s Advocate returned the draft for ${result.attempts - 1} revision${result.attempts === 2 ? "" : "s"} before review.`
          : "Devil’s Advocate is checking the schedule, budget, and practical risks.";
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        if (token !== runToken) return;
        setAgentState("advocate", "completed", result.approved ? "Plan checked" : "Risks found");
        document.getElementById("review-state").classList.toggle("done", result.approved);
        document.getElementById("review-label").textContent = result.approved ? "Plan reviewed" : "Review flagged risks";
        document.getElementById("result-review-chip").textContent = result.approved
          ? `Reviewed by 3 agents · ${result.attempts} pass${result.attempts === 1 ? "" : "es"}`
          : "Review flagged risks";
        document.getElementById("workflow-message").textContent = result.approved
          ? `AI plan reviewed by all three agents${result.attempts > 1 ? ` after ${result.attempts - 1} revision${result.attempts === 2 ? "" : "s"}` : ""}.`
          : "Devil’s Advocate found issues that still need your attention. Review the risk notes before booking.";
      } else {
        if (previousPlan) {
          if (isRefinement) {
            plan = previousPlan;
          } else {
            plan = {
              ...previousPlan,
              eventType: input.eventType,
              date: input.date,
              budget: input.budget,
              guests: input.guests,
              contextPrompt: input.contextPrompt,
              perGuest: input.budget / input.guests,
              budgetBalanced: previousPlan.allocations.reduce((sum, item) => sum + item.amount, 0) === input.budget
            };
          }
          if (!isRefinement) plan.reviewed = false;
          if (isRefinement) {
            document.getElementById("review-state").classList.toggle("done", Boolean(plan.reviewed));
            document.getElementById("review-label").textContent = plan.reviewed ? "Plan unchanged" : "Not updated";
            document.getElementById("result-review-chip").textContent = staticHost || result.message?.toLowerCase().includes("unavailable")
              ? "Existing plan unchanged · AI unavailable"
              : "Existing plan unchanged · AI not configured";
          } else {
            document.getElementById("review-state").classList.remove("done");
            document.getElementById("review-label").textContent = "Manual edits";
            document.getElementById("result-review-chip").textContent = staticHost
              ? "Manual edits · AI review pending"
              : "Manual edits · AI not configured";
          }
        } else {
          plan = createPlan(input);
          planHasManualEdits = false;
        }
        if (isRefinement && previousPlan) {
          const priorReview = Boolean(plan.reviewed);
          setAgentState("mastermind", priorReview ? "completed" : "waiting", "Previous plan retained");
          setAgentState("workhorse", priorReview ? "completed" : "waiting", "Previous plan retained");
          setAgentState("advocate", priorReview ? "completed" : "waiting", "Previous review retained");
          document.getElementById("workflow-message").textContent = staticHost || result.message?.toLowerCase().includes("unavailable")
            ? "The AI service is unavailable, so the existing plan was left unchanged. Check the service and try again."
            : "AI is not configured, so the existing plan was left unchanged. Configure a model to apply the requested updates.";
        } else {
          setAgentState("workhorse", "completed", "Starter drafted");
          setAgentState("advocate", "active");
          document.getElementById("workflow-message").textContent = previousPlan
            ? "AI is not configured. Your manual changes are preserved; configure a model before asking the agents to review them."
            : result.message;
          await new Promise((resolve) => window.setTimeout(resolve, 200));
          if (token !== runToken) return;
          setAgentState("advocate", "completed", "Basic checks");
          if (!previousPlan) {
            document.getElementById("review-state").classList.add("done");
            document.getElementById("review-label").textContent = "Starter checked";
            document.getElementById("result-review-chip").textContent = staticHost
              ? "Draft · AI review unavailable"
              : "Starter plan · AI not configured";
            document.getElementById("workflow-message").textContent = result.message;
          }
        }
      }

      if (staticHost) {
        plan.reviewed = false;
        plan.isStarter = false;
        plan.risk = "This draft has not been reviewed by the AI agents.";
      }
      renderPlan();
      if (staticHost) {
        setAgentState("mastermind", "waiting");
        setAgentState("workhorse", "waiting");
        setAgentState("advocate", "waiting");
        document.getElementById("review-state").classList.remove("done");
        document.getElementById("review-label").textContent = "AI review unavailable";
        document.getElementById("result-review-chip").textContent = isRefinement && previousPlan
          ? "Existing plan unchanged · AI unavailable"
          : "Draft · AI review unavailable";
        document.getElementById("workflow-message").textContent = isRefinement && previousPlan
          ? "The existing plan is unchanged. Connect the AI planning service to request revisions."
          : "Your draft is ready to edit. Connect the AI planning service to generate and review it.";
        document.getElementById("risk-message").textContent = plan.risk;
      }
      if (result.mode === "ai") planHasManualEdits = false;
    } catch (error) {
      errorMessage.textContent = `We couldn’t complete the plan: ${error.message}`;
      errorMessage.classList.add("visible");
      document.getElementById("review-state").classList.remove("done");
      document.getElementById("review-label").textContent = "Needs another look";
      document.getElementById("workflow-message").textContent = "The planning service returned an error. Check its configuration and try again.";
      setAgentState("advocate", "waiting");
    } finally {
      if (token === runToken) {
        actionButton.disabled = false;
        if (actionLabel) actionLabel.textContent = "Make my event plan";
        if (isRefinement) actionButton.textContent = "Update plan with AI";
      }
    }
  };

  eventForm.addEventListener("input", () => {
    formError.classList.remove("visible");
  });

  eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = readInputs();
    if (typeof result === "string") {
      formError.textContent = result;
      formError.classList.add("visible");
      return;
    }
    generate(result);
  });

  document.getElementById("refine-prompt").addEventListener("input", () => {
    document.getElementById("refine-error").classList.remove("visible");
  });

  document.getElementById("refine-button").addEventListener("click", () => {
    const error = document.getElementById("refine-error");
    const prompt = document.getElementById("refine-prompt").value.trim();
    if (!prompt) {
      error.textContent = "Describe what you want the agents to change.";
      error.classList.add("visible");
      document.getElementById("refine-prompt").focus();
      return;
    }
    const input = readInputs({ allowPast: true });
    if (typeof input === "string") {
      error.textContent = input;
      error.classList.add("visible");
      return;
    }
    if (!plan) {
      error.textContent = "Import or create a plan before asking the agents to refine it.";
      error.classList.add("visible");
      return;
    }
    generate({ ...input, editPrompt: prompt }, {
      source: "refine",
      previousPlan: JSON.parse(JSON.stringify(plan))
    });
  });

  document.getElementById("schedule-list").addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !plan) return;
    const index = Number(field.dataset.index);
    const property = field.dataset.scheduleField;
    if (!Number.isInteger(index) || !plan.schedule[index] || !["time", "title", "detail", "notes"].includes(property)) return;
    plan.schedule[index][property] = field.value;
    markPlanEdited();
  });

  document.getElementById("schedule-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-schedule]");
    if (!button || !plan) return;
    if (plan.schedule.length <= 1) {
      formError.textContent = "Keep at least one schedule point.";
      formError.classList.add("visible");
      return;
    }
    plan.schedule.splice(Number(button.dataset.removeSchedule), 1);
    renderSchedule(plan.schedule);
    markPlanEdited();
  });

  document.getElementById("add-schedule-point").addEventListener("click", () => {
    if (!plan) return;
    plan.schedule.push({ time: "New time", title: "New activity", detail: "Add details for this point.", notes: "" });
    renderSchedule(plan.schedule);
    markPlanEdited();
    const titles = document.querySelectorAll("#schedule-list [data-schedule-field='title']");
    titles[titles.length - 1]?.focus();
  });

  document.getElementById("budget-list").addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !plan) return;
    const index = Number(field.dataset.index);
    const property = field.dataset.budgetField;
    if (!Number.isInteger(index) || !plan.allocations[index] || !["name", "amount", "notes"].includes(property)) return;
    if (property === "amount") {
      const value = field.value === "" ? 0 : Number(field.value);
      if (!Number.isSafeInteger(value) || value < 0) {
        field.value = String(plan.allocations[index].amount);
        formError.textContent = "Enter a non-negative whole-number allocation within the supported range.";
        formError.classList.add("visible");
        return;
      }
      const otherAmounts = plan.allocations.reduce((sum, item, itemIndex) =>
        sum + (itemIndex === index ? 0 : item.amount), 0);
      if (!Number.isSafeInteger(otherAmounts + value)) {
        field.value = String(plan.allocations[index].amount);
        formError.textContent = "The allocation total exceeds the supported whole-number range.";
        formError.classList.add("visible");
        return;
      }
      plan.allocations[index].amount = value;
    } else {
      plan.allocations[index][property] = field.value;
    }
    markPlanEdited();
    updateBudgetSummary();
  });

  document.getElementById("budget-list").addEventListener("change", (event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement && field.dataset.budgetField === "amount" && field.value === "") {
      field.value = "0";
    }
  });

  document.getElementById("budget-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-budget]");
    if (!button || !plan) return;
    if (plan.allocations.length <= 1) {
      formError.textContent = "Keep at least one budget category.";
      formError.classList.add("visible");
      return;
    }
    plan.allocations.splice(Number(button.dataset.removeBudget), 1);
    renderBudget(plan.allocations, plan.budget);
    markPlanEdited();
    updateBudgetSummary();
  });

  document.getElementById("add-budget-line").addEventListener("click", () => {
    if (!plan) return;
    plan.allocations.push({ name: "New category", amount: 0, notes: "" });
    renderBudget(plan.allocations, plan.budget);
    markPlanEdited();
    const names = document.querySelectorAll("#budget-list [data-budget-field='name']");
    names[names.length - 1]?.focus();
  });

  document.getElementById("checklist-items").addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !plan) return;
    const index = Number(field.dataset.index);
    const property = field.dataset.checkField;
    if (!Number.isInteger(index) || !plan.checklist[index] || !["text", "notes"].includes(property)) return;
    plan.checklist[index][property] = field.value;
    markPlanEdited();
  });

  document.getElementById("checklist-items").addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || !field.matches("[data-check-index]") || !plan) return;
    const index = Number(field.dataset.checkIndex);
    if (!Number.isInteger(index) || !plan.checklist[index]) return;
    plan.checklist[index].done = field.checked;
    updateChecklistProgress();
    markPlanEdited();
  });

  document.getElementById("checklist-items").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-checklist]");
    if (!button || !plan) return;
    if (plan.checklist.length <= 1) {
      formError.textContent = "Keep at least one checklist item.";
      formError.classList.add("visible");
      return;
    }
    plan.checklist.splice(Number(button.dataset.removeChecklist), 1);
    renderChecklist();
    markPlanEdited();
  });

  document.getElementById("add-checklist-item").addEventListener("click", () => {
    if (!plan) return;
    plan.checklist.push({ text: "New task", notes: "", done: false });
    renderChecklist();
    markPlanEdited();
    const tasks = document.querySelectorAll("#checklist-items [data-check-field='text']");
    tasks[tasks.length - 1]?.focus();
  });

  const tabButtons = [...document.querySelectorAll(".tab-button")];
  const setActiveTab = (tabId, moveFocus = false) => {
    const selectedTab = tabButtons.find((button) => button.id === tabId);
    if (!selectedTab) return;
    tabButtons.forEach((button) => {
      button.setAttribute("aria-selected", String(button === selectedTab));
      button.tabIndex = button === selectedTab ? 0 : -1;
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== selectedTab.getAttribute("aria-controls");
    });
    if (moveFocus) selectedTab.focus();
  };

  tabButtons.forEach((tab, index) => {
    tab.addEventListener("click", () => setActiveTab(tab.id));
    tab.addEventListener("keydown", (event) => {
      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabButtons.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabButtons.length - 1;
      else return;
      event.preventDefault();
      setActiveTab(tabButtons[nextIndex].id, true);
    });
  });
  setActiveTab("tab-schedule");

  const normalizeImportedPlan = (source) => {
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      throw new Error("The file does not contain a valid Gatherwell event plan.");
    }
    const eventType = String(source.eventType || "").trim();
    const date = String(source.date || "").trim();
    const budget = Number(source.budget);
    const guests = Number(source.guests);
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!eventDetails[eventType]) throw new Error("The imported event type is not supported.");
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new Error("The imported plan needs a valid event date.");
    }
    if (!Number.isSafeInteger(budget) || budget <= 0) throw new Error("The imported plan needs a positive whole-number budget.");
    if (!Number.isSafeInteger(guests) || guests < 1) throw new Error("The imported plan needs a positive whole-number guest count.");
    if (!Array.isArray(source.schedule) || source.schedule.length < 1 || source.schedule.length > 30) {
      throw new Error("The imported schedule must contain between 1 and 30 points.");
    }
    if (!Array.isArray(source.allocations) || source.allocations.length < 1 || source.allocations.length > 25) {
      throw new Error("The imported budget must contain between 1 and 25 categories.");
    }
    if (!Array.isArray(source.checklist) || source.checklist.length < 1 || source.checklist.length > 40) {
      throw new Error("The imported checklist must contain between 1 and 40 tasks.");
    }
    const schedule = source.schedule.map((item) => {
      if (!item || typeof item !== "object") throw new Error("An imported schedule point is invalid.");
      const time = String(item.time || "").trim().slice(0, 40);
      const title = String(item.title || "").trim().slice(0, 160);
      const detail = String(item.detail || "").trim().slice(0, 500);
      if (!time || !title || !detail) throw new Error("Each imported schedule point needs a time, title, and detail.");
      return { time, title, detail, notes: String(item.notes || "").slice(0, 1000) };
    });
    const allocations = source.allocations.map((item) => {
      if (!item || typeof item !== "object") throw new Error("An imported budget category is invalid.");
      const name = String(item.name || "").trim().slice(0, 100);
      const amount = Number(item.amount);
      if (!name || !Number.isSafeInteger(amount) || amount < 0) {
        throw new Error("Each imported budget category needs a name and a non-negative whole-number amount.");
      }
      return { name, amount, notes: String(item.notes || "").slice(0, 1000) };
    });
    const checklist = source.checklist.map((item) => {
      const text = typeof item === "string" ? item.trim() : String(item?.text || "").trim();
      if (!text) throw new Error("Each imported checklist task needs a description.");
      return {
        text: text.slice(0, 240),
        notes: typeof item === "string" ? "" : String(item?.notes || "").slice(0, 1000),
        done: typeof item === "string" ? false : item?.done === true
      };
    });
    let allocated = 0;
    for (const item of allocations) {
      allocated += item.amount;
      if (!Number.isSafeInteger(allocated)) {
        throw new Error("The imported allocation total exceeds the supported whole-number range.");
      }
    }
    return {
      eventType,
      date,
      budget,
      guests,
      contextPrompt: String(source.contextPrompt || "").slice(0, 3000),
      perGuest: budget / guests,
      schedule,
      allocations,
      checklist,
      risk: String(source.risk || "Imported plan. Confirm details and review with the agents before booking.").slice(0, 2000),
      hasRisk: true,
      reviewed: false,
      isStarter: false,
      budgetBalanced: allocated === budget
    };
  };

  const parseLegacyPlanText = (text) => {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    const title = lines[0]?.trim().match(/^(.+?)\s+—\s+Event plan$/i);
    if (!title) throw new Error("This text file is not a recognized Gatherwell event plan.");
    const parsed = { eventType: title[1].trim(), schedule: [], allocations: [], checklist: [] };
    let section = "";
    let currentSchedule = null;
    let currentChecklist = null;
    const amountFrom = (value) => {
      const amount = value.trim().replace(/[₹,\s]/g, "");
      if (!/^\d+$/.test(amount)) throw new Error("The text plan contains an invalid budget amount.");
      return Number(amount);
    };
    for (const rawLine of lines.slice(1)) {
      const line = rawLine.trimEnd();
      const trimmed = line.trim();
      const metadata = trimmed.match(/^(Date|Guests|Total budget):\s*(.+)$/i);
      if (metadata) {
        const key = metadata[1].toLowerCase();
        if (key === "date") {
          const date = new Date(metadata[2]);
          if (!Number.isNaN(date.getTime())) {
            parsed.date = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
          }
        } else if (key === "guests") {
          parsed.guests = amountFrom(metadata[2]);
        } else {
          parsed.budget = amountFrom(metadata[2]);
        }
        continue;
      }
      const heading = trimmed.toUpperCase();
      if (["SCHEDULE", "BUDGET SPLIT", "CHECKLIST", "REVIEW NOTE"].includes(heading)) {
        section = heading;
        currentSchedule = null;
        currentChecklist = null;
        continue;
      }
      if (heading === "PLANNING NOTES" && section === "SCHEDULE") {
        section = "PLANNING NOTES";
        continue;
      }
      if (!trimmed) {
        if (section === "PLANNING NOTES") parsed.contextPrompt = `${parsed.contextPrompt || ""}\n`;
        continue;
      }
      if (section === "PLANNING NOTES") {
        const scheduleStart = line.match(/^(.+?)\s+—\s+(.+)$/);
        if (scheduleStart) {
          section = "SCHEDULE";
        } else {
          parsed.contextPrompt = `${parsed.contextPrompt || ""}${parsed.contextPrompt ? "\n" : ""}${trimmed}`;
          continue;
        }
      }
      if (section === "SCHEDULE") {
        const scheduleStart = line.match(/^(.+?)\s+—\s+(.+)$/);
        if (scheduleStart) {
          currentSchedule = { time: scheduleStart[1].trim(), title: scheduleStart[2].trim(), detail: "", notes: "" };
          parsed.schedule.push(currentSchedule);
        } else if (currentSchedule && /^\s+Notes:\s*/i.test(line)) {
          currentSchedule.notes = line.trim().replace(/^Notes:\s*/i, "");
        } else if (currentSchedule && /^\s{2,}/.test(line)) {
          currentSchedule.detail = currentSchedule.detail
            ? `${currentSchedule.detail}\n${trimmed}`
            : trimmed;
        }
      } else if (section === "BUDGET SPLIT") {
        if (/^\s+Notes:\s*/i.test(line) && parsed.allocations.length) {
          parsed.allocations[parsed.allocations.length - 1].notes = line.trim().replace(/^Notes:\s*/i, "");
        } else {
          const allocation = trimmed.match(/^(.+?):\s*(.+)$/);
          if (allocation) parsed.allocations.push({ name: allocation[1], amount: amountFrom(allocation[2]), notes: "" });
        }
      } else if (section === "CHECKLIST") {
        if (/^\s+Notes:\s*/i.test(line) && currentChecklist) {
          currentChecklist.notes = line.trim().replace(/^Notes:\s*/i, "");
        } else {
          const task = trimmed.match(/^\[([ xX])\]\s*(.+)$/);
          if (task) {
            currentChecklist = { text: task[2], notes: "", done: task[1].toLowerCase() === "x" };
            parsed.checklist.push(currentChecklist);
          }
        }
      } else if (section === "REVIEW NOTE") {
        if (trimmed.startsWith("Draft plan —")) continue;
        parsed.risk = `${parsed.risk || ""}${parsed.risk ? "\n" : ""}${trimmed}`;
      }
    }
    parsed.contextPrompt = String(parsed.contextPrompt || "").trim().slice(0, 3000);
    return normalizeImportedPlan(parsed);
  };

  const parsePlanText = (text) => {
    const marker = text.match(/GATHERWELL_PLAN_JSON\s*\r?\n([\s\S]*?)\r?\nEND_GATHERWELL_PLAN_JSON/);
    if (marker) {
      let data;
      try {
        data = JSON.parse(marker[1]);
      } catch {
        throw new Error("The structured plan data in this file is invalid.");
      }
      return normalizeImportedPlan(data.plan || data);
    }
    return parseLegacyPlanText(text);
  };

  const importFileInput = document.getElementById("import-file");
  document.getElementById("import-button").addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    const status = document.getElementById("file-status");
    try {
      if (!/\.txt$/i.test(file.name)) throw new Error("Choose a plan saved as a .txt file.");
      if (file.size > 1_000_000) throw new Error("Plan text files must be smaller than 1 MB.");
      plan = parsePlanText(await file.text());
      typeInput.value = plan.eventType;
      dateInput.value = plan.date;
      budgetInput.value = String(plan.budget);
      guestsInput.value = String(plan.guests);
      contextPromptInput.value = plan.contextPrompt;
      planHasManualEdits = true;
      renderPlan();
      setActiveTab("tab-schedule");
      markPlanEdited();
      formError.classList.remove("visible");
      document.getElementById("refine-error").classList.remove("visible");
      document.getElementById("review-label").textContent = "Imported · not reviewed";
      document.getElementById("result-review-chip").textContent = "Imported plan · not reviewed";
      document.getElementById("risk-message").textContent = `Imported plans are not reviewed by the current agents. ${plan.risk}`;
      status.classList.remove("error");
      status.textContent = `Imported ${plan.eventType} plan. It is editable, and you can ask AI to refine it below.`;
    } catch (error) {
      status.classList.add("error");
      status.textContent = `Could not import plan: ${error.message}`;
    } finally {
      importFileInput.value = "";
    }
  });

  document.getElementById("export-button").addEventListener("click", () => {
    if (!plan) {
      formError.textContent = "Create an event plan before exporting it.";
      formError.classList.add("visible");
      return;
    }
    const lines = [
      `${plan.eventType} — Event plan`,
      `Date: ${new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(`${plan.date}T12:00:00`))}`,
      `Guests: ${number.format(plan.guests)}`,
      `Total budget: ${currency.format(plan.budget)}`,
      `Budget per guest: ${currency.format(plan.perGuest)}`,
      "",
      "SCHEDULE",
      ...(plan.contextPrompt ? ["", "PLANNING NOTES", plan.contextPrompt] : []),
      ...plan.schedule.flatMap((item) => [
        `${item.time} — ${item.title}`,
        `  ${item.detail}`,
        ...(item.notes ? [`  Notes: ${item.notes}`] : [])
      ]),
      "",
      "BUDGET SPLIT",
      ...plan.allocations.flatMap((item) => [
        `${item.name}: ${currency.format(item.amount)}`,
        ...(item.notes ? [`  Notes: ${item.notes}`] : [])
      ]),
      "",
      "CHECKLIST",
      ...plan.checklist.flatMap((item) => [
        `${item.done ? "[x]" : "[ ]"} ${item.text}`,
        ...(item.notes ? [`    Notes: ${item.notes}`] : [])
      ]),
      "",
      "REVIEW NOTE",
      plan.risk,
      "",
      "Draft plan — confirm prices and local requirements with your vendors.",
      "",
      "GATHERWELL_PLAN_JSON",
      JSON.stringify({
        format: "gatherwell-event-plan",
        version: 1,
        plan: {
          eventType: plan.eventType,
          date: plan.date,
          budget: plan.budget,
          guests: plan.guests,
          contextPrompt: plan.contextPrompt,
          schedule: plan.schedule,
          allocations: plan.allocations,
          checklist: plan.checklist,
          risk: plan.risk
        }
      }, null, 2),
      "END_GATHERWELL_PLAN_JSON"
    ];
    const file = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${plan.eventType.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-event-plan.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });

  const themeButton = document.getElementById("theme-toggle");
  const setTheme = (theme) => {
    const isDark = theme === "dark";
    document.body.dataset.theme = isDark ? "dark" : "light";
    themeButton.setAttribute("aria-pressed", String(isDark));
    themeButton.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
    document.getElementById("theme-label").textContent = isDark ? "Light" : "Dark";
    document.querySelector('meta[name="theme-color"]').content = isDark ? "#151c18" : "#f7f7f2";
  };
  setTheme(localStorage.getItem("gatherwell-theme") || "light");
  themeButton.addEventListener("click", () => {
    const theme = document.body.dataset.theme === "dark" ? "light" : "dark";
    setTheme(theme);
    localStorage.setItem("gatherwell-theme", theme);
  });

  fetch("api/status")
    .then(async (response) => {
      if (response.status === 404) {
        await response.body?.cancel();
        staticHost = true;
        return { available: false };
      }
      if (!response.ok) throw new Error(`AI status endpoint returned HTTP ${response.status}.`);
      return response.json();
    })
    .then((status) => {
      if (status.available === false) {
        modelStatus.textContent = "AI service not connected";
        modelStatus.title = "Connect the Node service to generate and review plans with the AI agents.";
        document.getElementById("intro-copy").textContent = "Plan your event with an editable schedule, budget, and checklist. Connect the AI planning service to generate and review plans with all three agents.";
        document.getElementById("agents-description").textContent = "Connect the AI planning service to have Mastermind, Workhorse, and Devil’s Advocate generate and review your event plan.";
        document.querySelector(".privacy-note").remove();
        plan.isStarter = false;
        plan.risk = "This draft has not been reviewed by the AI agents.";
        document.getElementById("review-label").textContent = "AI review pending";
        document.getElementById("result-review-chip").textContent = "Draft · AI review pending";
        document.getElementById("workflow-message").textContent = "Your event draft is ready to edit. Connect the AI planning service to generate and review it.";
        document.getElementById("risk-message").textContent = plan.risk;
        return;
      }
      modelStatus.textContent = status.configured
        ? `AI: ${status.provider} · ${status.model}`
        : "AI not configured · starter plans available";
      modelStatus.title = status.configured
        ? `Using ${status.provider} model ${status.model}`
        : "Set AI_PROVIDER, AI_MODEL, and the required key in .env to enable the AI agents.";
    })
    .catch(() => {
      modelStatus.textContent = "AI backend unavailable · starter plans available";
      modelStatus.title = "Run npm start locally to enable the AI agents and MCP server.";
    });

  plan = createPlan(readInputs());
  plan.reviewed = false;
  plan.isStarter = true;
  plan.risk = "Starter plan; not yet reviewed.";
  renderPlan();
  setAgentState("mastermind", "waiting");
  setAgentState("workhorse", "waiting");
  setAgentState("advocate", "waiting");
  document.getElementById("review-state").classList.remove("done");
  document.getElementById("review-label").textContent = "Draft ready";
  document.getElementById("result-review-chip").textContent = "Starter draft · not reviewed";
  document.getElementById("workflow-message").textContent = "Your starter draft is ready. Click “Make my event plan” when you want the agents to plan and review your details.";
})();
