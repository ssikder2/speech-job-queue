// Wiring: builds the simulation, runs the play/pause timer and connects
// every control on the page to the shared settings object.
(function () {
  const C = window.Clipline;
  const byId = (id) => document.getElementById(id);

  // Settings the visitor can change. The simulation reads them on every tick.
  const settings = {
    seed: 42,
    failureRate: 0.15,
    slots: {},
    cacheEnabled: true,
    idempotencyEnabled: true
  };
  Object.keys(C.sampleData.plans).forEach((plan) => {
    settings.slots[plan] = C.sampleData.plans[plan].slots;
  });

  let sim = C.simulation.createSimulation(C.sampleData, settings);
  let selectedJobId = null;
  let timer = null;

  function render() {
    C.ui.renderAll(sim, selectedJobId);
  }

  function stepOnce() {
    C.simulation.step(sim);
    render();
    if (C.simulation.isFinished(sim)) pause();
  }

  function play() {
    if (timer) return;
    if (C.simulation.isFinished(sim)) return;
    timer = setInterval(stepOnce, Number(byId("speed-select").value));
    byId("play-button").textContent = "Pause";
  }

  function pause() {
    clearInterval(timer);
    timer = null;
    byId("play-button").textContent = "Play";
  }

  function reset() {
    pause();
    settings.seed = Number(byId("seed-input").value) || 1;
    sim = C.simulation.createSimulation(C.sampleData, settings);
    selectedJobId = null;
    render();
  }

  // Playback controls.
  byId("play-button").addEventListener("click", () => (timer ? pause() : play()));
  byId("step-button").addEventListener("click", () => { pause(); stepOnce(); });
  byId("reset-button").addEventListener("click", reset);
  byId("seed-input").addEventListener("change", reset);
  byId("speed-select").addEventListener("change", () => {
    if (timer) { pause(); play(); }
  });

  // Capacity per plan. Clamped to 1..8 so the lanes stay readable.
  Object.keys(settings.slots).forEach((plan) => {
    byId("slots-" + plan).addEventListener("change", (event) => {
      const value = Math.min(8, Math.max(1, Number(event.target.value) || 1));
      event.target.value = value;
      settings.slots[plan] = value;
      render();
    });
  });

  // Failure rate and safety toggles.
  byId("failure-input").addEventListener("input", (event) => {
    settings.failureRate = Number(event.target.value) / 100;
    byId("failure-label").textContent = event.target.value + "%";
  });
  byId("idempotency-input").addEventListener("change", (event) => {
    settings.idempotencyEnabled = event.target.checked;
  });
  byId("cache-input").addEventListener("change", (event) => {
    settings.cacheEnabled = event.target.checked;
  });

  // New request from the form. It arrives on the next step.
  byId("request-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = byId("text-input").value.trim();
    if (!text) return;
    C.simulation.addRequest(sim, {
      account: byId("account-select").value,
      voice: byId("voice-select").value,
      text: text
    });
    play(); // restart the clock if the run had already finished
  });

  // Clicking a row selects that job (one listener for the whole table).
  byId("jobs-body").addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-job-id]");
    if (!row) return;
    selectedJobId = row.getAttribute("data-job-id");
    render();
  });

  // Start right away so the page is alive the moment it opens.
  C.ui.fillFormOptions(C.sampleData);
  render();
  play();
})();
