(() => {
  const DEMO_PRESETS = [
    {
      title: "OAuth2 PKCE Login Flow",
      repoUrl: "https://github.com/acme-remote/oauth-pkce-client",
      summary: "Replaced implicit grant with PKCE code challenge flow and added token revocation on logout."
    },
    {
      title: "Rate Limiter Redis Middleware",
      repoUrl: "https://github.com/acme-remote/edge-rate-limiter",
      summary: "Added sliding-window per-tenant API throttling with configurable burst headers."
    },
    {
      title: "Automated Migration Runner",
      repoUrl: "https://github.com/acme-remote/schema-migrator",
      summary: "Added checksum verification and dry-run SQL diff preview for release pipelines."
    }
  ];

  const STATUS_ICONS = {
    Pending: "◷",
    Approved: "✓",
    "Changes Requested": "!"
  };

  let submissions = [];
  let demoIndex = 0;

  // DOM references
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));
  const globalStatusEl = document.getElementById("global-status");

  const countTotalEl = document.getElementById("count-total");
  const countPendingEl = document.getElementById("count-pending");
  const countChangesEl = document.getElementById("count-changes");
  const countApprovedEl = document.getElementById("count-approved");
  const reviewerPendingBadge = document.getElementById("reviewer-pending-badge");

  const submissionForm = document.getElementById("submission-form");
  const formServerError = document.getElementById("form-server-error");
  const submitBtn = document.getElementById("submit-btn");
  const fillDemoBtn = document.getElementById("fill-demo-btn");
  const titleInput = document.getElementById("project-title");
  const repoInput = document.getElementById("repo-url");
  const summaryInput = document.getElementById("project-summary");

  const developerListEl = document.getElementById("developer-submissions-list");
  const reviewerListEl = document.getElementById("reviewer-submissions-list");
  const searchInput = document.getElementById("search-input");
  const statusFilterSelect = document.getElementById("status-filter");

  // --- Accessible Validation & Live Error Announcer ---
  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);

  let announceTimer;
  let announcedField;
  const flagged = new WeakSet();
  const announced = new WeakSet();

  function linkError(el, shown) {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) {
      el.setAttribute("aria-describedby", ids.join(" "));
    } else {
      el.removeAttribute("aria-describedby");
    }
  }

  function spokenText(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  }

  function announceError(el) {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  }

  function isFieldUserInvalid(el) {
    return (
      (supportsUserInvalid && el.matches(":user-invalid")) ||
      el.classList.contains("user-invalid-fallback")
    );
  }

  function syncAria(el, announce = false) {
    if (!el.matches?.("input, select, textarea")) return;
    const invalid = isFieldUserInvalid(el);
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  }

  // Fallback for browsers lacking :user-invalid
  const fallbackDirtyState = new WeakMap();
  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

  function updateFallbackState(input) {
    const isValid = input.validity.valid;
    input.classList.toggle("user-invalid-fallback", !isValid);
    input.classList.toggle("user-valid-fallback", isValid);
  }

  function initValidationSync(root = document) {
    root.querySelectorAll("input, select, textarea").forEach((el) => {
      if (!el.hasAttribute("aria-invalid")) {
        el.setAttribute("aria-invalid", "false");
      }
    });
  }

  document.addEventListener(
    "blur",
    (e) => {
      const target = e.target;
      if (!target.matches?.("input, select, textarea")) return;
      if (!supportsUserInvalid) {
        const state = fallbackDirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        fallbackDirtyState.set(target, state);
        if (state.hasInteracted) updateFallbackState(target);
      }
      syncAria(target, true);
    },
    true
  );

  document.addEventListener("input", (e) => {
    const target = e.target;
    if (!target.matches?.("input, select, textarea")) return;
    target.setCustomValidity("");
    if (target.classList.contains("user-invalid-fallback") || !supportsUserInvalid) {
      const state = fallbackDirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      fallbackDirtyState.set(target, state);
      if (state.hasBlurred || target.classList.contains("user-invalid-fallback")) {
        updateFallbackState(target);
      }
    }
    if (target.hasAttribute("aria-invalid")) syncAria(target);
  });

  document.addEventListener(
    "change",
    (e) => {
      const target = e.target;
      if (!target.matches?.("input, select, textarea")) return;
      if (!supportsUserInvalid) {
        const state = fallbackDirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        fallbackDirtyState.set(target, state);
        if (state.hasBlurred) updateFallbackState(target);
      }
      syncAria(target, true);
    },
    true
  );

  document.addEventListener(
    "invalid",
    (e) => {
      const target = e.target;
      if (!supportsUserInvalid && target.checkValidity) {
        fallbackDirtyState.set(target, { hasInteracted: true, hasBlurred: true });
        updateFallbackState(target);
      }
      announced.add(target);
      syncAria(target);
    },
    true
  );

  document.addEventListener(
    "reset",
    (e) => {
      setTimeout(() => {
        for (const el of e.target.elements) {
          fallbackDirtyState.delete(el);
          el.classList.remove("user-invalid-fallback", "user-valid-fallback");
          syncAria(el);
        }
      });
    },
    true
  );

  // --- Tabs Navigation ---
  function selectTab(selectedTab, moveFocus = false) {
    const targetPanelId = selectedTab.id === "tab-developer" ? "panel-developer" : "panel-reviewer";

    for (const tab of tabs) {
      const isSelected = tab === selectedTab;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    }

    for (const panel of panels) {
      panel.hidden = panel.id !== targetPanelId;
    }

    if (moveFocus) {
      selectedTab.focus();
    }
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const currentIndex = tabs.indexOf(tab);
      let nextIndex = null;

      if (e.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabs.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = tabs.length - 1;
      }

      if (nextIndex !== null) {
        e.preventDefault();
        selectTab(tabs[nextIndex], true);
      }
    });
  }

  // --- Helpers ---
  function showBanner(message, isError = false) {
    globalStatusEl.textContent = message;
    globalStatusEl.classList.toggle("is-error", isError);
    globalStatusEl.hidden = false;
  }

  function parseUtcDate(value) {
    if (!value) return new Date(0);
    const normalized = value.includes("T") ? value : value.replace(" ", "T") + "Z";
    return new Date(normalized);
  }

  function formatTimestamp(value) {
    if (!value) return "Just now";
    const date = parseUtcDate(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function isSafeGithubUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" && parsed.hostname.toLowerCase() === "github.com";
    } catch {
      return false;
    }
  }

  function createStatusBadge(status) {
    const badge = document.createElement("span");
    badge.className = "status-badge";
    badge.dataset.status = status;

    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = STATUS_ICONS[status] || "•";

    const label = document.createElement("span");
    label.textContent = status;

    badge.append(icon, label);
    return badge;
  }

  function buildSubmissionHeader(item) {
    const top = document.createElement("div");
    top.className = "submission-top";

    const title = document.createElement("h3");
    title.className = "submission-title";
    title.textContent = item.title;

    top.append(title, createStatusBadge(item.status));
    return top;
  }

  function buildRepoLink(repoUrl) {
    if (isSafeGithubUrl(repoUrl)) {
      const link = document.createElement("a");
      link.className = "repo-link";
      link.href = repoUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = repoUrl;
      return link;
    }

    const span = document.createElement("span");
    span.className = "repo-link";
    span.textContent = repoUrl;
    return span;
  }

  function buildFeedbackBlock(item) {
    if (!item.feedback) return null;

    const box = document.createElement("div");
    box.className = "feedback-box";
    box.dataset.status = item.status;

    const label = document.createElement("div");
    label.className = "feedback-label";
    label.textContent = "Reviewer Feedback";

    const text = document.createElement("p");
    text.textContent = item.feedback;

    box.append(label, text);
    return box;
  }

  function updateSummaryCounts() {
    const total = submissions.length;
    const pending = submissions.filter((s) => s.status === "Pending").length;
    const changes = submissions.filter((s) => s.status === "Changes Requested").length;
    const approved = submissions.filter((s) => s.status === "Approved").length;

    countTotalEl.textContent = String(total);
    countPendingEl.textContent = String(pending);
    countChangesEl.textContent = String(changes);
    countApprovedEl.textContent = String(approved);

    reviewerPendingBadge.textContent = String(pending);
    reviewerPendingBadge.hidden = pending === 0;
  }

  // --- Rendering ---
  function renderDeveloperList() {
    developerListEl.replaceChildren();

    if (submissions.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No deliverables submitted yet. Use the form to submit a repository for review.";
      developerListEl.append(empty);
      return;
    }

    for (const item of submissions) {
      const article = document.createElement("article");
      article.className = "submission-item";

      const summary = document.createElement("p");
      summary.className = "submission-summary";
      summary.textContent = item.summary;

      const meta = document.createElement("div");
      meta.className = "submission-meta";
      meta.textContent = `ID #${item.id} • Updated ${formatTimestamp(item.updated_at)}`;

      article.append(
        buildSubmissionHeader(item),
        buildRepoLink(item.repo_url),
        summary,
        meta
      );

      const feedbackBlock = buildFeedbackBlock(item);
      if (feedbackBlock) article.append(feedbackBlock);

      developerListEl.append(article);
    }
  }

  function createReviewForm(item) {
    const form = document.createElement("form");
    form.className = "review-form";
    form.noValidate = true;

    const fieldset = document.createElement("fieldset");
    fieldset.className = "decision-group";

    const legend = document.createElement("legend");
    legend.textContent = "Review Decision";
    fieldset.append(legend);

    const radioRow = document.createElement("div");
    radioRow.className = "radio-row";

    const radioName = `decision-${item.id}`;
    const decisions = ["Approved", "Changes Requested"];

    for (const decision of decisions) {
      const optionLabel = document.createElement("label");
      optionLabel.className = "radio-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = radioName;
      radio.value = decision;
      radio.required = true;
      if (item.status === decision) {
        radio.checked = true;
      }

      const text = document.createElement("span");
      text.textContent = decision;

      optionLabel.append(radio, text);
      radioRow.append(optionLabel);
    }

    fieldset.append(radioRow);

    const feedbackField = document.createElement("div");
    feedbackField.className = "field";

    const feedbackId = `feedback-${item.id}`;
    const hintId = `feedback-hint-${item.id}`;
    const errorId = `feedback-error-${item.id}`;

    const label = document.createElement("label");
    label.htmlFor = feedbackId;
    label.textContent = "Feedback Comment";

    const hint = document.createElement("span");
    hint.id = hintId;
    hint.className = "hint";

    const textarea = document.createElement("textarea");
    textarea.id = feedbackId;
    textarea.name = "feedback";
    textarea.rows = 2;
    textarea.maxLength = 1000;
    textarea.value = item.feedback || "";
    textarea.setAttribute("aria-describedby", hintId);
    textarea.setAttribute("aria-invalid", "false");
    textarea.dataset.error = errorId;

    const errorMsg = document.createElement("div");
    errorMsg.id = errorId;
    errorMsg.className = "error-msg";

    const errorIcon = document.createElement("span");
    errorIcon.className = "error-icon";
    errorIcon.setAttribute("role", "img");
    errorIcon.setAttribute("aria-label", "Error");
    errorIcon.textContent = "!";

    const errorText = document.createElement("span");
    errorText.textContent = "A feedback comment is required when requesting changes.";
    errorMsg.append(errorIcon, errorText);

    const inlineAlert = document.createElement("div");
    inlineAlert.className = "form-alert";
    inlineAlert.setAttribute("role", "alert");
    inlineAlert.hidden = true;

    const updateFeedbackRequirement = () => {
      const selected = form.querySelector(`input[name="${radioName}"]:checked`)?.value;
      const needsFeedback = selected === "Changes Requested";
      textarea.required = needsFeedback;
      hint.textContent = needsFeedback
        ? "Required when requesting changes: explain what needs to be updated."
        : "Optional comment when approving.";
      if (!needsFeedback) {
        textarea.setCustomValidity("");
        textarea.classList.remove("user-invalid-fallback", "user-valid-fallback");
        inlineAlert.hidden = true;
      }
      syncAria(textarea);
    };

    form.addEventListener("change", (e) => {
      if (e.target.name === radioName) {
        updateFeedbackRequirement();
      }
    });

    updateFeedbackRequirement();

    feedbackField.append(label, hint, textarea, errorMsg);

    const actions = document.createElement("div");
    actions.className = "form-actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn btn-primary";
    saveBtn.textContent = "Save Review";
    actions.append(saveBtn);

    form.append(inlineAlert, fieldset, feedbackField, actions);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      inlineAlert.hidden = true;

      const selectedRadio = form.querySelector(`input[name="${radioName}"]:checked`);
      if (!selectedRadio) {
        inlineAlert.textContent = "Select either Approved or Changes Requested before saving.";
        inlineAlert.hidden = false;
        form.querySelector(`input[name="${radioName}"]`)?.focus();
        return;
      }

      const decision = selectedRadio.value;
      const feedbackValue = textarea.value.trim();

      if (decision === "Changes Requested" && !feedbackValue) {
        textarea.setCustomValidity("A feedback comment is required when requesting changes.");
        fallbackDirtyState.set(textarea, { hasInteracted: true, hasBlurred: true });
        updateFallbackState(textarea);
        syncAria(textarea);
        textarea.focus();
        return;
      }

      textarea.setCustomValidity("");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";

      try {
        const response = await fetch(`/api/submissions/${item.id}/review`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: decision,
            feedback: feedbackValue
          })
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          inlineAlert.textContent = data.message || "Could not save review.";
          inlineAlert.hidden = false;
          return;
        }

        submissions = submissions.map((s) => (s.id === item.id ? data.submission : s));
        // Keep most recently updated first
        submissions.sort((a, b) => {
          const timeDiff = parseUtcDate(b.updated_at) - parseUtcDate(a.updated_at);
          return timeDiff !== 0 ? timeDiff : b.id - a.id;
        });

        renderAll();
        showBanner(`Saved review for "${data.submission.title}" as ${data.submission.status}.`);
      } catch {
        inlineAlert.textContent = "Network error while saving review. Please try again.";
        inlineAlert.hidden = false;
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Review";
      }
    });

    return form;
  }

  function renderReviewerList() {
    reviewerListEl.replaceChildren();

    const query = searchInput.value.trim().toLowerCase();
    const statusFilter = statusFilterSelect.value;

    const filtered = submissions.filter((item) => {
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.repo_url.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No submissions match the current filter.";
      reviewerListEl.append(empty);
      return;
    }

    for (const item of filtered) {
      const article = document.createElement("article");
      article.className = "submission-item";

      const summary = document.createElement("p");
      summary.className = "submission-summary";
      summary.textContent = item.summary;

      const meta = document.createElement("div");
      meta.className = "submission-meta";
      meta.textContent = `ID #${item.id} • Submitted ${formatTimestamp(item.created_at)} • Updated ${formatTimestamp(item.updated_at)}`;

      article.append(
        buildSubmissionHeader(item),
        buildRepoLink(item.repo_url),
        summary,
        meta
      );

      const feedbackBlock = buildFeedbackBlock(item);
      if (feedbackBlock) article.append(feedbackBlock);

      article.append(createReviewForm(item));
      reviewerListEl.append(article);
    }
  }

  function renderAll() {
    updateSummaryCounts();
    renderDeveloperList();
    renderReviewerList();
  }

  // --- API & Form Handlers ---
  async function loadSubmissions() {
    try {
      const response = await fetch("/api/submissions");
      const data = await response.json();
      if (!response.ok || !data.success) {
        showBanner(data.message || "Failed to load submissions.", true);
        return;
      }
      submissions = data.submissions || [];
      renderAll();
    } catch {
      showBanner("Unable to reach the server to load submissions.", true);
    }
  }

  fillDemoBtn.addEventListener("click", () => {
    const preset = DEMO_PRESETS[demoIndex % DEMO_PRESETS.length];
    demoIndex += 1;

    titleInput.value = preset.title;
    repoInput.value = preset.repoUrl;
    summaryInput.value = preset.summary;

    formServerError.hidden = true;
    for (const input of [titleInput, repoInput, summaryInput]) {
      input.setCustomValidity("");
      fallbackDirtyState.delete(input);
      input.classList.remove("user-invalid-fallback", "user-valid-fallback");
      syncAria(input);
    }
    titleInput.focus();
  });

  submissionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    formServerError.hidden = true;

    const fields = [titleInput, repoInput, summaryInput];
    for (const field of fields) {
      field.setCustomValidity("");
    }

    if (!titleInput.value.trim()) {
      titleInput.setCustomValidity("Project title is required.");
    }
    if (!repoInput.value.trim()) {
      repoInput.setCustomValidity("GitHub repository URL is required.");
    }
    if (!summaryInput.value.trim()) {
      summaryInput.setCustomValidity("Short summary is required.");
    }

    if (!submissionForm.checkValidity()) {
      const firstInvalid = fields.find((f) => !f.validity.valid);
      for (const f of fields) {
        if (!f.validity.valid) {
          fallbackDirtyState.set(f, { hasInteracted: true, hasBlurred: true });
          updateFallbackState(f);
        }
        syncAria(f);
      }
      firstInvalid?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleInput.value.trim(),
          repoUrl: repoInput.value.trim(),
          summary: summaryInput.value.trim()
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        formServerError.textContent = data.message || "Validation failed on the server.";
        formServerError.hidden = false;
        return;
      }

      submissions.unshift(data.submission);
      renderAll();
      submissionForm.reset();
      showBanner(`Submitted "${data.submission.title}" as Pending.`);
    } catch {
      formServerError.textContent = "Network error while submitting deliverable.";
      formServerError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit as Pending";
    }
  });

  searchInput.addEventListener("input", renderReviewerList);
  statusFilterSelect.addEventListener("change", renderReviewerList);
  document.getElementById("filter-form").addEventListener("submit", (e) => e.preventDefault());

  initValidationSync();
  loadSubmissions();
})();
