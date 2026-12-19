// Rendering only: turns the simulation state into HTML. It never changes the
// simulation; main.js handles user input.
window.Clipline = window.Clipline || {};

(function () {
  const C = window.Clipline;

  // Escapes text before putting it into HTML, since visitors can type scripts.
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function voiceName(sim, voiceId) {
    const voice = sim.data.voices.find((v) => v.id === voiceId);
    return voice ? voice.name : voiceId;
  }

  function renderStats(sim) {
    const s = C.simulation.summarize(sim);
    const cards = [
      { label: "Tick", value: sim.tick },
      { label: "Queued / backoff", value: s.counts.queued + " / " + s.counts.retrying },
      { label: "Running", value: s.counts.running },
      { label: "Done", value: s.counts.done },
      { label: "Failed (refunded)", value: s.counts.failed, tone: s.counts.failed ? "bad" : "" },
      { label: "Cache hit rate", value: s.hitRate + "%", tone: "good" },
      { label: "Credits saved by cache", value: s.creditsSaved, tone: "good" },
      { label: "Double charges blocked", value: s.duplicatesBlocked, tone: "good" },
      { label: "Credits overcharged", value: s.extraCredits, tone: s.extraCredits ? "bad" : "" }
    ];
    document.getElementById("stats").innerHTML = cards.map((card) =>
      '<div class="stat ' + (card.tone || "") + '"><div class="value">' + card.value +
      '</div><div class="label">' + card.label + "</div></div>"
    ).join("");
  }

  // One box per plan showing which job sits in each slot.
  function renderLanes(sim) {
    const html = Object.keys(sim.data.plans).map((plan) => {
      const slots = sim.settings.slots[plan];
      const running = sim.jobs.filter((job) => job.plan === plan && job.status === "running");
      const waiting = sim.jobs.filter((job) => job.plan === plan && (job.status === "queued" || job.status === "retrying"));
      const account = sim.data.accounts.find((a) => a.plan === plan);
      const used = account ? sim.ledger.usedByAccount[account.id] : 0;

      let slotHtml = "";
      for (let i = 0; i < slots; i++) {
        const job = running[i];
        slotHtml += job
          ? '<span class="slot busy">' + job.id + "</span>"
          : '<span class="slot">idle</span>';
      }
      const creditsLine = account
        ? account.name + ": " + used.toLocaleString() + " / " + account.credits.toLocaleString() + " credits used"
        : "";
      return '<div class="lane"><div class="lane-title"><span>' + sim.data.plans[plan].label +
        "</span><span>" + running.length + "/" + slots + " busy</span></div>" +
        '<div class="slots">' + slotHtml + "</div>" +
        '<div class="lane-sub">' + waiting.length + " waiting · " + escapeHtml(creditsLine) + "</div></div>";
    }).join("");
    document.getElementById("lanes").innerHTML = html;
  }

  // One small colored cell per tick, from tick 0 to now.
  function timelineHtml(sim, job) {
    let cells = "";
    for (let t = 0; t < sim.tick; t++) {
      const status = job.history[t];
      cells += '<i class="cell' + (status ? " s-" + status : "") + '"></i>';
    }
    return '<div class="timeline">' + cells + "</div>";
  }

  function renderJobs(sim, selectedJobId) {
    // Newest jobs first, so fresh activity is always visible.
    const rows = sim.jobs.slice().reverse().map((job) => {
      const account = sim.accountsById[job.accountId];
      return '<tr data-job-id="' + job.id + '"' + (job.id === selectedJobId ? ' class="selected"' : "") + ">" +
        "<td><strong>" + job.id + "</strong></td>" +
        "<td>" + escapeHtml(account.name) + "</td>" +
        "<td>" + escapeHtml(voiceName(sim, job.voiceId)) + "</td>" +
        '<td class="text" title="' + escapeHtml(job.text) + '">' + escapeHtml(job.text) + "</td>" +
        '<td><span class="badge s-' + job.status + '">' + job.status + "</span></td>" +
        '<td class="num">' + job.attempts + "</td>" +
        '<td class="num">' + job.creditsCharged + "</td>" +
        "<td>" + timelineHtml(sim, job) + "</td></tr>";
    });
    document.getElementById("jobs-body").innerHTML = rows.length
      ? rows.join("")
      : '<tr><td colspan="8">No jobs yet. Press Step to let the first requests arrive.</td></tr>';
  }

  function renderDetail(sim, selectedJobId) {
    const box = document.getElementById("job-detail");
    const job = sim.jobs.find((j) => j.id === selectedJobId);
    if (!job) {
      box.innerHTML = "<h2>Job details</h2><p class=\"hint\">Select a job in the table to read its story.</p>";
      return;
    }
    const account = sim.accountsById[job.accountId];
    const lines = job.log.map((entry) =>
      '<li><span class="tick">t' + entry.tick + "</span>" + escapeHtml(entry.text) + "</li>"
    ).join("");
    box.innerHTML = "<h2>Job " + job.id + "</h2>" +
      '<p class="detail-meta">' + escapeHtml(account.name) + " · " + job.plan + " plan · voice " +
      escapeHtml(voiceName(sim, job.voiceId)) + " · " + job.chars + " chars · key " + job.idempotencyKey + "</p>" +
      '<p class="detail-text">' + escapeHtml(job.text) + "</p>" +
      '<ol class="log">' + lines + "</ol>";
  }

  function renderEventLog(sim) {
    // Show the latest 60 events, newest first.
    const recent = sim.events.slice(-60).reverse();
    document.getElementById("event-log").innerHTML = recent.map((event) =>
      '<li><span class="tick">t' + event.tick + "</span><strong>" + event.jobId + "</strong> " +
      escapeHtml(event.text) + "</li>"
    ).join("");
  }

  function renderAll(sim, selectedJobId) {
    renderStats(sim);
    renderLanes(sim);
    renderJobs(sim, selectedJobId);
    renderDetail(sim, selectedJobId);
    renderEventLog(sim);
  }

  // Fills the account and voice dropdowns once at startup.
  function fillFormOptions(data) {
    document.getElementById("account-select").innerHTML = data.accounts.map((a) =>
      '<option value="' + a.id + '">' + escapeHtml(a.name) + " (" + a.plan + ")</option>"
    ).join("");
    document.getElementById("voice-select").innerHTML = data.voices.map((v) =>
      '<option value="' + v.id + '">' + escapeHtml(v.name) + "</option>"
    ).join("");
    document.getElementById("account-select").value = "harbor";
    document.getElementById("voice-select").value = "sable";
  }

  C.ui = { renderAll, fillFormOptions };
})();
