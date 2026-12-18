const $ = (selector) => document.querySelector(selector);
const state = { history: [], busy: false };

const providerDefaults = {
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  together: { baseUrl: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo" },
  deepseek: { baseUrl: "https://api.deepseek.com", model: "deepseek-chat" },
  mistral: { baseUrl: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  cerebras: { baseUrl: "https://api.cerebras.ai/v1", model: "llama-3.3-70b" },
  gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/", model: "models/gemini-3.8-flash" },
  custom: { baseUrl: "", model: "" },
};

function detectProviderFromKey(rawKey) {
  const key = rawKey.trim();
  // Only recognize distinctive prefixes. Ambiguous formats (for example sk-)
  // are intentionally not guessed or sent to unrelated providers.
  const signatures = [
    { id: "openrouter", test: value => value.startsWith("sk-or-v1-") },
    { id: "groq", test: value => value.startsWith("gsk_") },
    { id: "gemini", test: value => value.startsWith("AIza") },
    { id: "openai", test: value => value.startsWith("sk-proj-") || value.startsWith("sk-svcacct-") },
  ];
  return signatures.find(item => item.test(key))?.id || null;
}

function credentials() {
  const apiKey = $("#apiKey").value.trim();
  const baseUrl = $("#baseUrl").value.trim();
  const model = ($("#modelManual").value.trim() || $("#modelSelect").value.trim());
  if (!apiKey) throw new Error("ابتدا API Key را در پنل کناری وارد کن.");
  if (!model) throw new Error("نام مدل را وارد کن.");
  return { api_key: apiKey, base_url: baseUrl || null, model };
}

async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 75_000);
  let response;
  try {
    response = await fetch(path, { ...options, cache: "no-store", signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") throw new Error("درخواست بیش از زمان مجاز طول کشید؛ وضعیت سرویس یا مدل را بررسی کن.");
    throw new Error("ارتباط با سرور برقرار نشد؛ اتصال اینترنت و وضعیت سرویس را بررسی کن.");
  } finally {
    clearTimeout(timeoutId);
  }
  if (!response.ok) {
    let message = `درخواست ناموفق بود (${response.status}).`;
    const raw = await response.text().catch(() => "");
    if (raw) {
      try {
        const payload = JSON.parse(raw);
        message = payload.detail || payload.error || message;
      } catch {
        message = raw.slice(0, 400) || message;
      }
    }
    throw new Error(message);
  }
  return response;
}

// Unified provider/model laboratory. Keys are used only with the selected provider.
const labProvider = $("#labProvider");
const labBaseUrl = $("#labBaseUrl");
const labApiKey = $("#labApiKey");
const labLoadModels = $("#labLoadModels");
const labTestAll = $("#labTestAll");
const labTestSelected = $("#labTestSelected");
const labModelSelect = $("#labModelSelect");
const labStatus = $("#labStatus");
const labSummary = $("#labSummary");
const labResults = $("#labResults");
let labModels = [];

function setLabProvider(providerId) {
  const config = providerDefaults[providerId] || providerDefaults.custom;
  labBaseUrl.value = config.baseUrl;
  labModels = [];
  labModelSelect.replaceChildren(new Option("ابتدا فهرست مدل‌ها را دریافت کن", ""));
  labModelSelect.disabled = true;
  labTestAll.disabled = true;
  labTestSelected.disabled = true;
  labSummary.hidden = true;
  labResults.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "lab-empty";
  empty.textContent = "برای این ارائه‌دهنده هنوز آزمایشی انجام نشده است.";
  labResults.append(empty);
  labStatus.textContent = "ارائه‌دهنده انتخاب شد؛ کلید مخصوص همین سرویس را وارد کن.";
}
labProvider.addEventListener("change", () => setLabProvider(labProvider.value));
setLabProvider(labProvider.value);

function labRequestBody(model, message) {
  return {
    api_key: labApiKey.value.trim(),
    base_url: labBaseUrl.value.trim() || null,
    model,
    message,
    history: [],
  };
}

async function runModelHealthCheck(model, row) {
  row.dataset.state = "pending";
  row.querySelector(".lab-result-status").textContent = "در حال آزمایش…";
  try {
    const response = await apiRequest("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(labRequestBody(model, "Reply with exactly: OK")),
    });
    const result = await response.json();
    if (typeof result.reply !== "string" || !result.reply.trim()) {
      throw new Error("پاسخ خالی بود");
    }
    row.dataset.state = "success";
    row.querySelector(".lab-result-status").textContent = "✓ این مدل سالم است";
    row.querySelector(".lab-result-detail").textContent = "مدل به درخواست آزمایشی پاسخ داد.";
    return true;
  } catch (error) {
    row.dataset.state = "error";
    row.querySelector(".lab-result-status").textContent = "آزمایش ناموفق";
    row.querySelector(".lab-result-detail").textContent = error.message;
    return false;
  }
}

function createLabResultRow(model) {
  const row = document.createElement("article");
  row.className = "lab-result-row";
  row.dataset.model = model;
  const name = document.createElement("strong");
  name.className = "lab-result-model";
  name.textContent = model;
  const status = document.createElement("span");
  status.className = "lab-result-status";
  status.textContent = "در صف بررسی";
  const detail = document.createElement("p");
  detail.className = "lab-result-detail";
  detail.textContent = "هنوز بررسی نشده است.";
  row.append(name, status, detail);
  return row;
}

async function loadLabModels() {
  const apiKey = labApiKey.value.trim();
  if (!apiKey) throw new Error("API Key مخصوص ارائه‌دهنده انتخاب‌شده را وارد کن.");
  if (!labBaseUrl.value.trim()) throw new Error("Base URL را وارد کن.");
  setBusy(labLoadModels, true, "در حال دریافت…");
  labStatus.textContent = "در حال دریافت فهرست مدل‌ها از ارائه‌دهنده انتخاب‌شده…";
  labModels = [];
  labTestAll.disabled = true;
  labTestSelected.disabled = true;
  try {
    const response = await apiRequest("/api/models", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, base_url: labBaseUrl.value.trim() }),
    });
    const result = await response.json();
    labModels = Array.isArray(result.models) ? result.models : [];
    labModelSelect.replaceChildren();
    for (const model of labModels) labModelSelect.add(new Option(model, model));
    labModelSelect.disabled = labModels.length === 0;
    labTestAll.disabled = labModels.length === 0;
    labTestSelected.disabled = labModels.length === 0;
    labStatus.textContent = labModels.length
      ? `${labModels.length} مدل دریافت شد. می‌توانی یک مدل یا همه مدل‌ها را بررسی کنی.`
      : "این سرویس فهرست مدلی برنگرداند.";
    labResults.replaceChildren();
    if (!labModels.length) {
      const empty = document.createElement("div");
      empty.className = "lab-empty";
      empty.textContent = "مدلی برای بررسی پیدا نشد.";
      labResults.append(empty);
    }
    return labModels;
  } finally {
    setBusy(labLoadModels, false);
  }
}

labLoadModels.addEventListener("click", async () => {
  try { await loadLabModels(); }
  catch (error) { labStatus.textContent = `دریافت مدل‌ها ناموفق بود: ${error.message}`; }
});

async function testLabModels(models) {
  if (!labApiKey.value.trim()) {
    labStatus.textContent = "ابتدا API Key را وارد کن.";
    return;
  }
  if (!models.length) {
    labStatus.textContent = "مدلی برای آزمایش وجود ندارد.";
    return;
  }
  labTestAll.disabled = true;
  labTestSelected.disabled = true;
  labLoadModels.disabled = true;
  labResults.replaceChildren();
  labSummary.hidden = true;
  const rows = models.map(createLabResultRow);
  rows.forEach(row => labResults.append(row));
  let passed = 0;
  for (let index = 0; index < models.length; index += 1) {
    labStatus.textContent = `در حال بررسی مدل ${index + 1} از ${models.length}: ${models[index]}`;
    if (await runModelHealthCheck(models[index], rows[index])) passed += 1;
  }
  labSummary.hidden = false;
  labSummary.textContent = `بررسی تمام شد: ${passed} مدل سالم از ${models.length} مدل.`;
  labStatus.textContent = "بررسی مدل‌های انتخاب‌شده به پایان رسید.";
  labTestAll.disabled = false;
  labTestSelected.disabled = false;
  labLoadModels.disabled = false;
}

labTestAll.addEventListener("click", async () => {
  if (!labModels.length) {
    try { await loadLabModels(); }
    catch (error) { labStatus.textContent = `دریافت مدل‌ها ناموفق بود: ${error.message}`; return; }
  }
  await testLabModels(labModels);
});

labTestSelected.addEventListener("click", async () => {
  const model = labModelSelect.value;
  if (!model) { labStatus.textContent = "ابتدا یک مدل انتخاب کن."; return; }
  await testLabModels([model]);
});

function switchTab(name) {
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    const active = panel.id === `${name}Panel`;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
}

document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => switchTab(tab.dataset.tab)));

$("#provider").addEventListener("change", (event) => {
  const config = providerDefaults[event.target.value];
  $("#baseUrl").value = config.baseUrl;
  $("#modelManual").value = config.model;
  $("#modelSelect").value = "";
  $("#modelStatus").textContent = "ارائه‌دهنده تغییر کرد؛ برای دریافت فهرست مدل‌ها دکمه بارگذاری را بزن.";
});

$("#detectProvider").addEventListener("click", () => {
  const status = $("#providerDetectStatus");
  const apiKey = $("#apiKey").value.trim();
  if (!apiKey) {
    status.textContent = "ابتدا API Key را وارد کن.";
    return;
  }
  const providerId = detectProviderFromKey(apiKey);
  if (!providerId) {
    status.textContent = "نوع این کلید از روی پیشوند قابل تشخیص قطعی نیست. برای امنیت، آن را به ارائه‌دهنده‌های دیگر نمی‌فرستیم؛ نام سرویس صادرکننده کلید را بررسی و دستی انتخاب کن.";
    return;
  }
  $("#provider").value = providerId;
  $("#provider").dispatchEvent(new Event("change"));
  status.textContent = "ارائه‌دهنده از روی قالب کلید تشخیص داده شد؛ اکنون فقط اتصال همان سرویس بررسی می‌شود...";
  $("#loadModels").click();
});

$("#modelSelect").addEventListener("change", () => { $("#modelManual").value = ""; });
$("#modelManual").addEventListener("input", () => { $("#modelSelect").value = ""; });

$("#loadModels").addEventListener("click", async () => {
  const button = $("#loadModels");
  const status = $("#modelStatus");
  const select = $("#modelSelect");
  try {
    const apiKey = $("#apiKey").value.trim();
    const baseUrl = $("#baseUrl").value.trim();
    if (!apiKey) throw new Error("ابتدا API Key را وارد کن.");
    if (!baseUrl) throw new Error("Base URL را وارد کن.");
    setBusy(button, true, "در حال دریافت...");
    status.textContent = "در حال اتصال به ارائه‌دهنده و دریافت فهرست مدل‌ها...";
    const response = await apiRequest("/api/models", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, base_url: baseUrl }),
    });
    const result = await response.json();
    select.replaceChildren();
    const models = result.models || [];
    if (models.length) {
      for (const id of models) {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = id;
        select.append(option);
      }
      const preferred = $("#modelManual").value.trim();
      if (preferred && models.includes(preferred)) select.value = preferred;
      else select.selectedIndex = 0;
      $("#modelManual").value = "";
      status.textContent = `${models.length} مدل بارگذاری شد؛ یکی را از فهرست انتخاب کن.`;
    } else {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "مدلی در فهرست موجود نیست";
      select.append(option);
      status.textContent = "ارائه‌دهنده فهرست مدلی برنگرداند؛ نام مدل را در کادر دستی وارد کن.";
    }
  } catch (error) {
    status.textContent = `دریافت مدل‌ها ناموفق بود: ${error.message}`;
  } finally {
    setBusy(button, false);
  }
});

function appendMessage(role, content) {
  const container = $("#chatMessages");
  const welcome = container.querySelector(".welcome-card");
  if (welcome) welcome.remove();
  const message = document.createElement("div");
  message.className = `message ${role}`;
  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = role === "user" ? "شما" : "Agent";
  const body = document.createElement("div");
  body.textContent = content;
  message.append(label, body);
  container.append(message);
  container.scrollTop = container.scrollHeight;
}

function setBusy(button, busy, busyText = "در حال اجرا...") {
  if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
  button.disabled = busy;
  button.textContent = busy ? busyText : button.dataset.originalText;
}

$("#chatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.busy) return;
  const message = $("#chatInput").value.trim();
  if (!message) return;
  const button = $("#chatSend");
  try {
    const auth = credentials();
    state.busy = true;
    setBusy(button, true, "…");
    appendMessage("user", message);
    $("#chatInput").value = "";
    const response = await apiRequest("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...auth, message, history: state.history }),
    });
    const result = await response.json();
    appendMessage("assistant", result.reply || "پاسخی دریافت نشد.");
    state.history.push({ role: "user", content: message }, { role: "assistant", content: result.reply || "" });
    state.history = state.history.slice(-20);
  } catch (error) {
    appendMessage("assistant", `خطا: ${error.message}`);
  } finally {
    state.busy = false;
    setBusy(button, false);
    $("#chatInput").focus();
  }
});

$("#clearChat").addEventListener("click", () => {
  state.history = [];
  $("#chatMessages").replaceChildren();
  const welcome = document.createElement("div");
  welcome.className = "welcome-card";
  welcome.innerHTML = '<div class="welcome-icon">✦</div><h3>گفتگوی جدید</h3><p>پیام جدیدت رو بنویس.</p>';
  $("#chatMessages").append(welcome);
});

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    $("#chatInput").value = button.dataset.prompt;
    $("#chatInput").focus();
  });
});

function showResult(element, title, body, isError = false) {
  element.hidden = false;
  element.classList.toggle("error", isError);
  element.replaceChildren();
  const heading = document.createElement("div");
  heading.className = "result-title";
  heading.textContent = title;
  const content = document.createElement("div");
  content.textContent = body;
  element.append(heading, content);
}

$("#browserForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#browserRun");
  const resultElement = $("#browserResult");
  try {
    const auth = credentials();
    const task = $("#browserTask").value.trim();
    const startUrl = $("#startUrl").value.trim();
    if (!task) throw new Error("وظیفه را توضیح بده.");
    setBusy(button, true);
    resultElement.hidden = true;
    const response = await apiRequest("/api/browser/task", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...auth, task, start_url: startUrl || null }),
    });
    const result = await response.json();
    const details = [
      result.reply || "پاسخی دریافت نشد.",
      result.page_title ? `عنوان صفحه: ${result.page_title}` : "",
      result.current_url ? `آدرس فعلی: ${result.current_url}` : "",
      result.actions?.length ? `مراحل انجام‌شده:\n- ${result.actions.join("\n- ")}` : "",
      result.note || "",
    ].filter(Boolean).join("\n\n");
    showResult(resultElement, "نتیجه مرورگر", details);
  } catch (error) {
    showResult(resultElement, "خطا", error.message, true);
  } finally {
    setBusy(button, false);
  }
});

$("#fileInput").addEventListener("change", () => {
  const file = $("#fileInput").files[0];
  $("#fileMeta").textContent = file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : "فایلی انتخاب نشده است.";
});

$("#fileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#fileRun");
  const resultElement = $("#fileResult");
  try {
    const auth = credentials();
    const file = $("#fileInput").files[0];
    const instruction = $("#fileInstruction").value.trim();
    if (!file) throw new Error("ابتدا یک فایل انتخاب کن.");
    if (file.size > 10 * 1024 * 1024) throw new Error("حجم فایل باید کمتر از ۱۰ مگابایت باشد.");
    if (!instruction) throw new Error("دستور ویرایش را بنویس.");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("instruction", instruction);
    formData.append("api_key", auth.api_key);
    formData.append("base_url", auth.base_url || "");
    formData.append("model", auth.model);
    setBusy(button, true);
    resultElement.hidden = true;
    const response = await apiRequest("/api/files/edit", { method: "POST", body: formData });
    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const asciiName = disposition.match(/filename="([^"]+)"/i)?.[1];
    let filename = encodedName ? decodeURIComponent(encodedName) : (asciiName || "edited-file");
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
    showResult(resultElement, "فایل آماده شد", `فایل ویرایش‌شده دانلود شد: ${filename}\nقبل از استفاده، نتیجه را بررسی کن.`);
  } catch (error) {
    showResult(resultElement, "خطا", error.message, true);
  } finally {
    setBusy(button, false);
  }
});
