# Design

```
web / CLI / MCP -> control plane -> policy engine -> state and evidence
                        |  triage only
                        v
                  provider gateway -> model
                        ^  fix loop, called directly
runner supervisor (user's machine) -> sandbox container
```

These are code boundaries. The control plane, policy engine, gateway and triage agent deploy as one server.

| Part | Code | Job |
|---|---|---|
| Control plane | `apps/api` | Sessions, state changes, ledger |
| Policy engine | `packages/policy` | One default-deny table of actor and action |
| Agent runtime | `packages/agent` | Loop, limits, tools, evidence gate |
| Provider gateway | `packages/providers` | Adapters, capabilities, prices, URL checks, outgoing redaction |
| Evidence store | D1 and R2, or SQLite and files | Reports, state, ledger |
| Runner | Stage 3, `apps/cli` | Supervisor and sandbox |

## Durable execution (Stage 2)

- `jobs` and `steps` tables hold a state machine. A step is claimed with a lease and finished with compare-and-swap.
- Runner polling, user requests and the scheduled task advance jobs. Nothing depends on a long-lived process, so a restarted Worker or Node server continues from the last finished step.
- An expired lease makes a read-only step claimable again. A privileged step goes to `unknown` instead, and the live state is read before anything else happens.
- Each privileged step has an idempotency key derived from job, step and plan hash.

# Decision records

## 1. Job tables instead of Cloudflare Workflows
Workflows and Durable Objects run only on Cloudflare. Xenon also runs on Docker, and two engines would mean two sets of failure modes. Tables with leases behave the same on D1 and SQLite. Cost: we write and test the lease logic ourselves.

## 2. The fix loop runs in the runner
Source code goes from the user's machine to their chosen provider, never through Xenon's server. It also avoids long model loops inside Workers. Cost: fixing needs an installed runner and a key on that machine.

## 3. No provider SDKs
Each adapter is a request builder and a reply reader over `fetch`. Four SDKs would add far more code than they replace and would handle retries, logging and redirects in four different ways. Cost: we track API changes ourselves.

## 4. Connection settings live in workspace state
Provider, model and URL are not secret. Keeping them in the workspace document makes a change atomic and puts it in the ledger. The key is never part of it. The only new table is `leases`, which allows one model run at a time per workspace.
