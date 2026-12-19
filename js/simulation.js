// The simulation engine. Time moves in whole "ticks". On every tick:
//   1. new requests arrive (and may be served straight from the cache)
//   2. jobs whose retry wait is over go back into the queue
//   3. running jobs make progress; finished ones succeed or fail
//   4. the scheduler fills any free slots, plan by plan, oldest job first
//   5. every job's status is written into its timeline
//
// Job lifecycle:
//   queued -> running -> done
//                     -> retrying -> queued (again, up to MAX_ATTEMPTS)
//                     -> failed (after the last attempt, credits refunded)
//   cached (served instantly, never queued)
window.Clipline = window.Clipline || {};

(function () {
  const C = window.Clipline;

  const MAX_ATTEMPTS = 4;
  const BACKOFF_TICKS = [1, 2, 4]; // wait after the 1st, 2nd and 3rd failure
  const CHARS_PER_TICK = 30;        // how fast the pretend model speaks
  const FINAL_STATUSES = ["done", "failed", "cached"];

  // settings: { seed, failureRate, slots: { free, creator, enterprise },
  //             cacheEnabled, idempotencyEnabled }
  // The settings object is shared with the UI, so changes apply right away.
  function createSimulation(data, settings) {
    const accountsById = {};
    data.accounts.forEach((account) => { accountsById[account.id] = account; });

    return {
      data,
      settings,
      accountsById,
      tick: 0,
      jobs: [],
      events: [],
      pending: data.requests.slice().sort((a, b) => a.at - b.at),
      nextJobNumber: 1,
      cache: C.createCache(),
      ledger: C.createLedger(data.accounts),
      random: C.createRandom(settings.seed)
    };
  }

  // Adds a line to the job's own log and to the global event log.
  function note(sim, job, text) {
    job.log.push({ tick: sim.tick, text });
    sim.events.push({ tick: sim.tick, jobId: job.id, text });
  }

  // Number of ticks the model needs for this many characters (at least 1).
  function durationFor(chars) {
    return Math.max(1, Math.ceil(chars / CHARS_PER_TICK));
  }

  // Lets the visitor add a request; it arrives at the start of the next step.
  function addRequest(sim, request) {
    sim.pending.push({ at: sim.tick, account: request.account, voice: request.voice, text: request.text });
  }

  // Turns an arriving request into a job, or answers it from the cache.
  function receiveRequest(sim, request) {
    const account = sim.accountsById[request.account];
    const number = sim.nextJobNumber++;
    const job = {
      id: "J" + String(number).padStart(2, "0"),
      accountId: account.id,
      plan: account.plan,
      voiceId: request.voice,
      text: request.text,
      chars: request.text.length,
      cacheKey: sim.cache.keyFor(request.voice, request.text),
      idempotencyKey: "idem-" + account.id + "-" + number,
      status: "queued",
      attempts: 0,
      ticksLeft: 0,
      retryAt: null,
      submittedAt: sim.tick,
      finishedAt: null,
      creditsCharged: 0,
      waitNoted: false,
      history: {},
      log: []
    };
    sim.jobs.push(job);

    if (sim.settings.cacheEnabled) {
      const hit = sim.cache.lookup(job.cacheKey, job.chars);
      if (hit) {
        job.status = "cached";
        job.finishedAt = sim.tick;
        note(sim, job, "Same text and voice as " + hit.jobId + ": served from cache, 0 credits charged, " + job.chars + " saved.");
        return;
      }
    }
    note(sim, job, "Arrived and queued (" + job.chars + " chars, " + account.plan + " plan).");
  }

  // Starts one attempt of a job and bills it through the ledger.
  function startAttempt(sim, job) {
    job.attempts += 1;
    job.status = "running";
    job.ticksLeft = durationFor(job.chars);

    // With idempotency keys on, every attempt uses the same key, so only the
    // first one is billed. With them off, each attempt looks like a new charge.
    const chargeKey = sim.settings.idempotencyEnabled
      ? job.idempotencyKey
      : job.idempotencyKey + "-try" + job.attempts;
    const charged = sim.ledger.charge(chargeKey, job.accountId, job.chars);

    if (charged) {
      job.creditsCharged += job.chars;
      note(sim, job, "Attempt " + job.attempts + " started, charged " + job.chars + " credits (key " + chargeKey + ").");
    } else {
      note(sim, job, "Attempt " + job.attempts + " started. Key " + chargeKey + " was already billed, so no second charge.");
    }
  }

  // Called when a running job runs out of work: it either succeeds or fails.
  function finishAttempt(sim, job) {
    const failed = sim.random() < sim.settings.failureRate;

    if (!failed) {
      job.status = "done";
      job.finishedAt = sim.tick;
      if (sim.settings.cacheEnabled) sim.cache.store(job.cacheKey, job.id);
      note(sim, job, "Audio ready after " + job.attempts + " attempt(s).");
      return;
    }

    if (job.attempts < MAX_ATTEMPTS) {
      const wait = BACKOFF_TICKS[job.attempts - 1];
      job.status = "retrying";
      job.retryAt = sim.tick + wait;
      note(sim, job, "Model error on attempt " + job.attempts + ". Backing off " + wait + " tick(s).");
      return;
    }

    job.status = "failed";
    job.finishedAt = sim.tick;
    sim.ledger.refund(job.accountId, job.creditsCharged);
    note(sim, job, "Failed after " + MAX_ATTEMPTS + " attempts. Refunded " + job.creditsCharged + " credits.");
  }

  // Fills free slots. Each plan has its own slot count, so a busy enterprise
  // bot can never take capacity away from free or creator accounts.
  function schedule(sim) {
    Object.keys(sim.data.plans).forEach((plan) => {
      const slots = sim.settings.slots[plan];
      let running = sim.jobs.filter((job) => job.plan === plan && job.status === "running").length;
      const waiting = sim.jobs.filter((job) => job.plan === plan && job.status === "queued");

      waiting.forEach((job) => {
        if (running < slots) {
          startAttempt(sim, job);
          running += 1;
        } else if (!job.waitNoted) {
          note(sim, job, "Waiting: all " + slots + " " + plan + " slot(s) are busy.");
          job.waitNoted = true;
        }
      });
    });
  }

  // Moves the simulation forward by one tick.
  function step(sim) {
    // 1. Arrivals for this tick.
    while (sim.pending.length > 0 && sim.pending[0].at <= sim.tick) {
      receiveRequest(sim, sim.pending.shift());
    }

    // 2. Jobs whose backoff is over rejoin the queue in their original place.
    sim.jobs.forEach((job) => {
      if (job.status === "retrying" && job.retryAt <= sim.tick) {
        job.status = "queued";
        job.waitNoted = false;
        note(sim, job, "Backoff over, back in the queue.");
      }
    });

    // 3. Running jobs make progress. Finishing first frees slots for step 4.
    sim.jobs.forEach((job) => {
      if (job.status !== "running") return;
      job.ticksLeft -= 1;
      if (job.ticksLeft <= 0) finishAttempt(sim, job);
    });

    // 4. Start whatever fits.
    schedule(sim);

    // 5. Record the timeline. Finished jobs stop recording after their last tick.
    sim.jobs.forEach((job) => {
      if (job.finishedAt === null || job.finishedAt === sim.tick) {
        job.history[sim.tick] = job.status;
      }
    });

    sim.tick += 1;
  }

  function isFinished(sim) {
    return sim.pending.length === 0 && sim.jobs.every((job) => FINAL_STATUSES.includes(job.status));
  }

  // Numbers for the stats panel.
  function summarize(sim) {
    const counts = { queued: 0, running: 0, retrying: 0, done: 0, failed: 0, cached: 0 };
    let extraCredits = 0;
    sim.jobs.forEach((job) => {
      counts[job.status] += 1;
      // A done job should cost exactly its length; anything more is double billing.
      if (job.status === "done") extraCredits += job.creditsCharged - job.chars;
    });
    return {
      counts,
      extraCredits,
      hitRate: sim.cache.hitRatePercent(),
      creditsSaved: sim.cache.stats.creditsSaved,
      duplicatesBlocked: sim.ledger.stats.duplicatesBlocked,
      refunded: sim.ledger.stats.refunded
    };
  }

  C.simulation = { createSimulation, step, addRequest, isFinished, summarize, durationFor };
})();
