const fallbackKnowledge = [
  {
    title: "Business Chatbot",
    category: "services",
    tags: ["business", "chatbot", "website", "assistant", "automation"],
    answer:
      "Yes. We can make your chatbot feel like a helpful friend: quick with simple answers, thoughtful with deeper questions, and gentle when asking for details. Under the hood it can still use retrieval, memory, and a generative backend.",
    followUps: ["Help me choose the personality", "What should Nikki remember?"]
  },
  {
    title: "Services",
    category: "services",
    tags: ["services", "offer", "features", "solutions"],
    answer:
      "Nikki can chat naturally, answer questions, remember what the person needs, help with bookings, explain services, and prepare a summary when a human should step in.",
    followUps: ["Make it warmer", "Add human handoff"]
  },
  {
    title: "Lead Capture",
    category: "sales",
    tags: ["lead", "customer", "name", "email", "phone", "capture", "sales"],
    answer:
      "I can collect details gently, like a friend would. Instead of sounding like a form, Nikki can say things like: 'What should I call you?' or 'Where can I send the update?'",
    followUps: ["Ask gently for my name", "Ask gently for email"]
  },
  {
    title: "Booking",
    category: "workflow",
    tags: ["book", "appointment", "schedule", "meeting", "calendar"],
    answer:
      "For booking, Nikki can keep it relaxed: ask what the person needs, when they are free, and how to reach them, then summarize everything clearly before sending it onward.",
    followUps: ["Help me book something", "Ask for date and time"]
  },
  {
    title: "Pricing",
    category: "sales",
    tags: ["price", "pricing", "cost", "plan", "plans", "subscription"],
    answer:
      "The cost depends on how much you want Nikki to do. A simple friendly FAQ bot is the easiest start. Memory, integrations, analytics, and generative replies make it more advanced.",
    followUps: ["Start simple", "Make it advanced"]
  },
  {
    title: "Integrations",
    category: "workflow",
    tags: ["integration", "integrations", "crm", "calendar", "whatsapp", "email", "api"],
    answer:
      "Nikki can connect to tools like email, Google Sheets, WhatsApp, calendars, CRMs, and support desks. For real integrations, we should use a secure backend so private keys stay protected.",
    followUps: ["Connect email", "Connect Google Sheets"]
  },
  {
    title: "Human Support",
    category: "support",
    tags: ["support", "help", "agent", "human", "contact", "urgent"],
    answer:
      "If someone is stressed or needs a real person, Nikki can slow down, acknowledge it kindly, collect the important details, and prepare a clean handoff.",
    followUps: ["I need urgent help", "Summarize this chat"]
  },
  {
    title: "Optimization",
    category: "engineering",
    tags: ["optimize", "fast", "performance", "instant", "speed", "test"],
    answer:
      "Nikki stays fast by answering familiar messages instantly, searching the knowledge base for real answers, and only using the generative hook when the local answer is not enough.",
    followUps: ["Make replies faster", "Make replies smarter"]
  }
];

const predefinedPatterns = [
  {
    intent: "Greeting",
    patterns: [/^hi+$/i, /^hello$/i, /^hey$/i, /good (morning|afternoon|evening)/i],
    answer: "Hiii, I am Nikki. Tell me what you are trying to build, and I will figure it out with you step by step."
  },
  {
    intent: "Thanks",
    patterns: [/thank/i, /thanks/i],
    answer: "Of course. I am right here with you."
  },
  {
    intent: "Goodbye",
    patterns: [/bye/i, /goodbye/i, /see you/i],
    answer: "Bye for now. Come back whenever you want to keep building this."
  },
  {
    intent: "Identity",
    patterns: [/who are you/i, /what are you/i, /your name/i],
    answer:
      "I am Nikki AI. I am built to feel like a friendly chat partner, while still having smart tools underneath: memory, retrieval, quick replies, and a generative backend hook."
  }
];

const state = {
  knowledge: fallbackKnowledge,
  isGenerating: false,
  mode: "hybrid",
  history: [],
  metrics: { pattern: 0, retrieval: 0, fallback: 0 },
  lead: { name: "", email: "", need: "", priority: "Normal" }
};

const messagesEl = document.querySelector("#messages");
const formEl = document.querySelector("#chat-form");
const inputEl = document.querySelector("#user-input");
const quickActionEls = document.querySelectorAll("[data-prompt]");
const modeButtons = document.querySelectorAll("[data-mode]");
const exportButton = document.querySelector("#export-chat");
const clearButton = document.querySelector("#clear-chat");
const installButton = document.querySelector("#install-app");
let deferredInstallPrompt = null;

init();

async function init() {
  state.knowledge = await loadKnowledgeBase();
  renderKnowledgeList();
  bindEvents();
  addMessage(
    "bot",
    "Hiii, I am Nikki. You can talk to me normally. I will listen, remember the useful bits, and help you shape this chatbot into something that feels friendly.",
    "Friend mode ready"
  );
  updateDashboard();
}

function bindEvents() {
  formEl.addEventListener("submit", handleSubmit);
  quickActionEls.forEach((button) => {
    button.addEventListener("click", () => {
      inputEl.value = button.dataset.prompt;
      formEl.requestSubmit();
    });
  });
  modeButtons.forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });
  exportButton.addEventListener("click", exportTranscript);
  clearButton.addEventListener("click", clearChat);
  installButton.addEventListener("click", installApp);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.disabled = false;
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

async function loadKnowledgeBase() {
  try {
    const response = await fetch("data/knowledge.json");
    if (!response.ok) return fallbackKnowledge;
    return await response.json();
  } catch {
    return fallbackKnowledge;
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const text = inputEl.value.trim();
  if (!text || state.isGenerating) return;

  addMessage("user", text);
  state.history.push({ role: "user", text, time: new Date().toISOString() });
  updateLeadProfile(text);
  inputEl.value = "";

  state.isGenerating = true;
  const typingId = addMessage("bot", "Let me think about that for a second...");
  await wait(220);
  const reply = await getBotReply(text);
  replaceMessage(typingId, reply.text, reply.source, reply.confidence, reply.followUps);
  state.history.push({ role: "bot", text: reply.text, source: reply.source, time: new Date().toISOString() });
  state.metrics[reply.type] += 1;
  state.isGenerating = false;
  updateDashboard(reply);
}

async function getBotReply(text) {
  const patternReply = matchPredefinedPattern(text);
  if (patternReply && state.mode !== "retrieval") {
    return {
      type: "pattern",
      text: patternReply.answer,
      source: `Pattern: ${patternReply.intent}`,
      confidence: 0.98,
      followUps: ["Help me plan it", "Make it feel warmer"]
    };
  }

  const retrievalReply = retrieveAnswer(text, state.knowledge);
  if (retrievalReply.score >= 0.13 && state.mode !== "patterns") {
    return {
      type: "retrieval",
      text: enrichAnswer(retrievalReply),
      source: `Retrieved: ${retrievalReply.title}`,
      confidence: Math.min(0.96, retrievalReply.score + 0.48),
      followUps: retrievalReply.followUps || []
    };
  }

  const generated = await generateReply(text, retrievalReply);
  return {
    type: "fallback",
    text: generated,
    source: "Generative hook",
    confidence: 0.42,
    followUps: ["Add this to knowledge base", "Connect backend model"]
  };
}

function matchPredefinedPattern(text) {
  return predefinedPatterns.find((item) => item.patterns.some((pattern) => pattern.test(text)));
}

function retrieveAnswer(query, knowledge) {
  const queryTokens = tokenize(query);
  const recentContext = state.history.slice(-4).map((item) => item.text).join(" ");
  const contextTokens = tokenize(`${query} ${recentContext}`);

  const scored = knowledge.map((item) => {
    const searchable = `${item.title} ${item.category || ""} ${(item.tags || []).join(" ")} ${item.answer}`;
    const itemTokens = tokenize(searchable);
    const queryOverlap = weightedOverlap(queryTokens, itemTokens);
    const contextOverlap = weightedOverlap(contextTokens, itemTokens) * 0.35;
    const tagBoost = (item.tags || []).some((tag) => query.toLowerCase().includes(tag)) ? 0.18 : 0;
    const score = queryOverlap + contextOverlap + tagBoost;
    return { ...item, score };
  });

  return scored.sort((a, b) => b.score - a.score)[0] || {
    title: "No result",
    answer: "",
    followUps: [],
    score: 0
  };
}

function weightedOverlap(sourceTokens, targetTokens) {
  if (!sourceTokens.length || !targetTokens.length) return 0;
  const targetSet = new Set(targetTokens);
  const matches = sourceTokens.filter((token) => targetSet.has(token));
  const uniqueMatches = new Set(matches);
  return uniqueMatches.size / Math.sqrt(sourceTokens.length * targetTokens.length);
}

function tokenize(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !["the", "and", "for", "you", "your", "with"].includes(token));
}

function enrichAnswer(result) {
  const need = state.lead.need ? ` Based on this chat, the current need looks like ${state.lead.need.toLowerCase()}.` : "";
  const priority = state.lead.priority === "Urgent" ? " I marked this as urgent for handoff." : "";
  return `${result.answer}${need}${priority}`;
}

async function generateReply(text, retrievalContext) {
  const related = retrievalContext?.score > 0.05 ? ` The closest topic I found is "${retrievalContext.title}", but confidence is low.` : "";
    return `I am not fully sure yet, but I do not want to fake it.${related} We can teach Nikki this by adding it to the knowledge base, or connect a secure generative backend so she can answer more open-ended questions.`;
}

function updateLeadProfile(text) {
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  if (email) state.lead.email = email;

  const nameMatch = text.match(/\b(?:my name is|i am|i'm)\s+([a-z]+(?:\s+[a-z]+)?)/i);
  if (nameMatch) state.lead.name = titleCase(nameMatch[1]);

  const lowered = text.toLowerCase();
  if (/(urgent|asap|immediately|critical|emergency)/.test(lowered)) state.lead.priority = "Urgent";
  if (/(chatbot|booking|support|lead|integration|pricing|website|business)/.test(lowered)) {
      state.lead.need = inferNeed(lowered);
  }
}

function inferNeed(text) {
  if (text.includes("booking")) return "Booking help";
  if (text.includes("support")) return "Support help";
  if (text.includes("lead")) return "Gentle detail capture";
  if (text.includes("integration")) return "Tool connection";
  if (text.includes("pricing")) return "Budget clarity";
  if (text.includes("website") || text.includes("business") || text.includes("chatbot")) return "Friendly chatbot";
  return "A little guidance";
}

function titleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function addMessage(role, text, source = "", confidence = null, followUps = []) {
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const article = document.createElement("article");
  article.className = `message ${role}`;
  article.dataset.id = id;
  article.innerHTML = `
    <div class="avatar">${role === "bot" ? "N" : "U"}</div>
    <div class="bubble">
      <span class="message-text"></span>
      <span class="message-meta"></span>
    </div>
  `;
  article.querySelector(".message-text").textContent = text;
  renderMeta(article, role, source, confidence, followUps);
  messagesEl.append(article);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return id;
}

function replaceMessage(id, text, source, confidence, followUps = []) {
  const article = messagesEl.querySelector(`[data-id="${id}"]`);
  if (!article) return;
  article.querySelector(".message-text").textContent = text;
  renderMeta(article, "bot", source, confidence, followUps);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderMeta(article, role, source, confidence, followUps) {
  const metaEl = article.querySelector(".message-meta");
  metaEl.innerHTML = "";
  if (source) metaEl.append(createMetaText(source));
  if (confidence !== null) metaEl.append(createMetaText(`${Math.round(confidence * 100)}% confidence`));
  if (role === "bot" && followUps?.length) {
    followUps.slice(0, 2).forEach((prompt) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "follow-up";
      button.textContent = prompt;
      button.addEventListener("click", () => {
        inputEl.value = prompt;
        formEl.requestSubmit();
      });
      metaEl.append(button);
    });
    metaEl.append(createFeedbackControls());
  }
}

function createMetaText(text) {
  const span = document.createElement("span");
  span.textContent = text;
  return span;
}

function createFeedbackControls() {
  const wrap = document.createElement("span");
  wrap.className = "feedback";
  ["+", "-"].forEach((label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = label === "+" ? "Good answer" : "Needs improvement";
    button.addEventListener("click", () => {
      button.parentElement.querySelectorAll("button").forEach((item) => item.disabled = true);
      button.textContent = "OK";
    });
    wrap.append(button);
  });
  return wrap;
}

function setMode(mode) {
  state.mode = mode;
  modeButtons.forEach((button) => button.classList.toggle("active", button.dataset.mode === mode));
  const label = mode === "hybrid" ? "Friend" : mode === "retrieval" ? "Focused" : "Quick";
  addMessage("system", `Nikki switched to ${label} mode.`, "Control");
  updateDashboard();
}

function updateDashboard(reply = null) {
  document.querySelector("#mode-label").textContent = state.mode === "hybrid" ? "Friend" : state.mode === "retrieval" ? "Focused" : "Quick";
  document.querySelector("#confidence-label").textContent = reply?.confidence ? `${Math.round(reply.confidence * 100)}%` : "Ready";
  document.querySelector("#lead-label").textContent = state.lead.priority === "Urgent" ? "Urgent" : state.lead.need ? "Captured" : "Open";
  document.querySelector("#pattern-count").textContent = state.metrics.pattern;
  document.querySelector("#retrieval-count").textContent = state.metrics.retrieval;
  document.querySelector("#fallback-count").textContent = state.metrics.fallback;
  document.querySelector("#lead-name").textContent = state.lead.name || "Not captured";
  document.querySelector("#lead-email").textContent = state.lead.email || "Not captured";
  document.querySelector("#lead-need").textContent = state.lead.need || "Listening";
  document.querySelector("#lead-priority").textContent = state.lead.priority;
}

function renderKnowledgeList() {
  const list = document.querySelector("#knowledge-list");
  list.innerHTML = "";
  state.knowledge.slice(0, 6).forEach((item) => {
    const node = document.createElement("div");
    node.className = "knowledge-item";
    node.innerHTML = `<strong></strong><span></span>`;
    node.querySelector("strong").textContent = item.title;
    node.querySelector("span").textContent = (item.tags || []).slice(0, 4).join(", ");
    list.append(node);
  });
}

function exportTranscript() {
  const lines = state.history.map((item) => `[${item.time}] ${item.role.toUpperCase()}: ${item.text}`);
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nikki-ai-transcript-${Date.now()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

async function installApp() {
  if (!deferredInstallPrompt) {
    addMessage(
      "system",
      "To install Nikki AI, open it from the localhost link, then use this Install button or the browser install option in the address bar.",
      "Install help"
    );
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
}

function clearChat() {
  messagesEl.innerHTML = "";
  state.history = [];
  state.metrics = { pattern: 0, retrieval: 0, fallback: 0 };
  state.lead = { name: "", email: "", need: "", priority: "Normal" };
  addMessage("bot", "Fresh chat started. Tell me what is on your mind, and we will build from there.", "Friend mode ready");
  updateDashboard();
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
