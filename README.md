# Clipline

Clipline is an interactive simulator of the job queue behind a text-to-speech API. Made-up accounts on different plans submit speech requests, and you watch them get scheduled, retried, billed and cached. You can step through time one tick at a time and click any job to read why it ran, waited, failed or was served from the cache.

Live: https://ssikder2.github.io/speech-job-queue/

*Inspired by problems in voice-generation APIs. This is an independent portfolio project. All names, accounts, voices and scripts are invented.*

## What you can do

- **Play, pause, step or reset** the clock. Runs are seeded, so the same seed always gives the same failures.
- **Change capacity per plan.** Free, Creator and Enterprise each get their own number of parallel slots.
- **Inject model failures** with the failure-rate slider and watch retries back off (1, 2, then 4 ticks).
- **Turn idempotency keys off** to see retries charge credits twice. The "Credits overcharged" card goes red.
- **Turn the dedupe cache off** to see repeated lines go back through the model.
- **Submit your own request** for any account and voice.

## How it works

Time moves in ticks. Each tick, `js/simulation.js` does five things in order:

```
 1. arrivals ──► cache lookup (voice + cleaned-up text)
                    ├─ hit  ──► status "cached", 0 credits, credits saved++
                    └─ miss ──► status "queued"
 2. retrying jobs whose backoff ended ──► back to "queued"
 3. running jobs lose one tick of work; at zero:
        success ──► "done", result stored in cache
        failure ──► "retrying" (backoff 1/2/4 ticks), or "failed" + refund after 4 tries
 4. scheduler: for each plan, start the oldest queued jobs while running < slots
        each start bills the ledger with the job's idempotency key
 5. record every job's status for its timeline
```

- **Fair capacity.** Each plan has its own slot pool, so a busy enterprise bot can't starve free users. Inside a plan the queue is first-in, first-out. A retried job keeps its original place in line.
- **Idempotent billing** (`js/ledger.js`). Every charge carries a key. The ledger remembers the keys it has seen and ignores repeats. Every retry of a job reuses the same key, so a job is billed once no matter how many attempts it takes. If it fails for good, the credits are refunded.
- **Dedupe cache** (`js/cache.js`). The key is `voice | text`, with the text lowercased and its spaces collapsed. The same words in a different voice are a miss, because the audio would be different.
- **Job duration** is the number of characters divided by 30, rounded up (at least 1 tick).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and controls |
| `styles.css` | Styling, with a one-column layout on phones |
| `data/sample-data.js` | Plans, 3 accounts, 6 voices and 26 script lines (some repeated on purpose) |
| `js/random.js` | Seeded random numbers so runs can be replayed |
| `js/cache.js` | Dedupe cache with hit-rate and credits-saved counters |
| `js/ledger.js` | Credit ledger with idempotency keys and refunds |
| `js/simulation.js` | The tick loop, scheduler, retries and job lifecycle |
| `js/ui.js` | Renders stats, plan lanes, jobs table, timelines and logs |
| `js/main.js` | Connects the controls to the simulation |

## Running it

Open `index.html` in a browser. There is no build step, no dependencies and no network access. The scripts are plain `<script>` files that share one `Clipline` namespace instead of ES modules, because browsers block module scripts on `file://`. For the same reason the sample data is a JSON object inside a `.js` file, not a `.json` file that would need `fetch`.

## Design decisions and tradeoffs

- **Discrete ticks instead of real time** make every run step-able and replayable, at the cost of realism.
- **Fixed slots per plan** are easy to reason about, but idle enterprise slots can't be lent to a backed-up free queue.
- **Billing happens when an attempt starts**, and the credits are refunded if the job finally fails. Real systems often reserve credits first and confirm them later. Charging at the start keeps the idempotency demo visible.
- **The cache is filled only on success, and only while caching is on.** Identical requests that arrive while the first one is still running are not merged.
- **The whole UI is redrawn every tick.** That's simple and fast enough for a few dozen jobs.

## What I'd do next

- Request coalescing, so identical in-flight jobs share one model run.
- Borrowing idle capacity between plans, with weighted fair queuing.
- Credit limits that reject jobs when an account runs out.
- Cache expiry (TTL) and a size limit with least-recently-used eviction.
- Unit tests for the ledger, cache and scheduler.

## Built with Claude Code

This project was built with [Claude Code](https://claude.com/claude-code) (AI-assisted) by Shams Sikder. Repo: https://github.com/ssikder2/speech-job-queue
