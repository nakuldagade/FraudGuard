# Demo script (about 5 minutes)

> The demo runs on **synthetic data**. Say so at the start: the scores, the block rate and the model improvement show how the
> system works, not how well it would catch real fraud.

**Before you start** (once, about 3 minutes, so the numbers are warm): `make demo`. That starts everything, sends about 200 demo
transactions, labels them, retrains, promotes the new model and loads it. Then open these tabs:

| Tab | URL | Login |
|---|---|---|
| Dashboard | http://localhost:8081 | no typing needed: **Get started**, then **Demo analyst** (or **Demo admin**) |
| Grafana | http://localhost:3000 → *FraudGuard Overview* | `admin` / `GRAFANA_ADMIN_PASSWORD` |
| Prometheus alerts | http://localhost:9090/alerts | none |
| API docs | http://localhost:8080/swagger-ui/index.html | none |

Have one terminal ready in the project folder with `.env` loaded (`set -a; source .env; set +a`).

## 0. The first impression (20 s)
Open the landing page and scroll to **Change the payment. Watch the decision change.** Pick **ML alone**, then **Stolen login**: the real policy runs in the browser. Click **Get started**, then **Demo analyst**. On the overview, point at the bar with every decision, **Payments over time** (hover a column) and **Waiting for you**.

## 1. The normal flow (60 s)
*Say:* "A payment arrives, is acknowledged at once, and is decided in the background by rules plus an ML score."
1. **Transactions**, choose **In review**. Click the top payment.
2. Point at the **explanation** ("Rules scored 40/100 (HIGH_VELOCITY)... ML anomaly score ... in the normal range"), the **two scores** against their limits, the **rules that fired**, **How the two were combined**, and the stored inputs at the bottom. "Every decision keeps the numbers it was based on."
3. "ML alone can send a clean transaction to review but never blocks. See `docs/decision-policy.md`."

## 2. Scenarios: spike, burst, country hop (60 s)
The seed script creates labelled scenarios. Paste an account ID into the search box to show each (the ID contains the scenario name, and the search needs the whole ID):
- `acc-amount-spike-...`: a payment far above the account's usual amount.
- `acc-velocity-burst-...`: many transactions in 5 minutes (`HIGH_VELOCITY`).
- `acc-country-hop-...`: country changes within an hour (`RAPID_COUNTRY_CHANGE`).
Live version: in the terminal run `cd frontend && npm run seed`, watch the counts on the overview move and the Grafana **Decisions/min** panel rise.

## 3. Analyst review (30 s)
Open the **Review queue**, type a note, click **Ask for another look**. The next payment opens by itself; `F`, `L` and `A` do the same from the keyboard. "The reviewer is the logged-in user, taken from the token, not typed in. The model's decision never changes, the verdict is stored separately."

## 4. Label, retrain, promote (60 s)
Open **Model feedback**: verdicts collected and how many are needed, the live model, the promotion history.
"Analyst verdicts become training data. `make demo` already ran the retrain. The new model is only promoted if it passes a gate: enough labels, enough of each class, and a PR-AUC gain of at least 0.02. The labels here are synthetic, so the gain describes the generator's patterns, not real fraud."
To re-run it live (about a minute): `make demo` again, or see `docs/feedback-loop.md`.

## 5. Grafana (45 s)
Dashboard *FraudGuard Overview*: decisions per minute, pipeline latency p50/p95/p99, reason codes, ML calls, the circuit state, outbox backlog, Kafka lag. "It is provisioned from a JSON file, so it exists on a fresh `docker compose up`."

## 6. Live failure drill: the ML service goes down (60 s)
*Say:* "Scoring is optional. If the ML service dies, decisions keep flowing with rules only."
1. Terminal: `docker compose --profile app stop ml-service`
2. `cd frontend && npm run seed` (or send a few transactions).
3. Console: new payments show **ML score unavailable** (reason code `ML_UNAVAILABLE`). Grafana: **ML calls** show `failure`, then `circuit_open`; **Circuit state** turns red. After about 2 minutes Prometheus shows **MlCircuitOpen** firing at /alerts.
4. `docker compose --profile app start ml-service`. About 30 s later the circuit closes by itself.
"Every other failure was tried too: `docs/observability.md#failure-drills`."

## 7. Admin-only: the Operations page (60 s)
Sign out, then click **Demo admin** (an analyst never sees this page; the API answers 403 to them too).
1. Open **Operations**: five checks (database, Redis, ML scoring, payments waiting to be sent, stuck payments) and the messages that failed.
2. *Live version:* in a terminal `docker compose stop redis`, then send a few transactions (`cd frontend && npm run seed`). About 30 s later **Redis** turns red, **Messages that failed** fills with `RedisConnectionFailureException` (click **Check again**), and **Stuck payments** counts up once they are over 2 minutes old.
3. `docker compose start redis`, then click **Send again** (set *Pending for* to `0` to skip the 2-minute wait). The result reads "N payments sent again, M skipped" and **Stuck payments** goes back to 0.
4. **Download verdicts** saves the training set as JSON.
5. **Test payment** sends one payment through the real API with the `INGEST_API_KEY` from `.env` and shows the decision as it arrives.

## Closing line
"Event-driven pipeline with a transactional outbox, a hybrid rules and ML policy with explanations, a feedback loop with a promotion gate, and the monitoring, drills and tests to back it up, all on synthetic data."

## If something goes wrong
- *Login says too many attempts:* the limit is 5 a minute per IP, wait a minute.
- *Dashboard empty:* run `make seed`.
- *Grafana panels empty:* check http://localhost:9090/targets, both should be UP (`./scripts/setup-local-env.sh` writes the password file Prometheus needs).
- *Recording:* for a 2 to 3 minute screen recording, follow sections 1, 4, 5 and 6 and skip the rest.
