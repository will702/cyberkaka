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
| Jobs and approvals | `packages/jobs`, `apps/api/jobs.ts` | Leased steps, signed single-use approvals |
| Accounts | `apps/api/account.ts` | Passkeys, sessions, workspaces per account |
| Evidence store | D1 and R2, or SQLite and files | Reports, state, ledger |
| Runner | Stage 3, `apps/cli` | Supervisor and sandbox |

## Durable execution (Stage 2)

- `jobs` and `steps` tables hold a state machine. A step is claimed with a lease and finished with compare-and-swap.
- Runner polling, user requests and the scheduled task advance jobs. Nothing depends on a long-lived process, so a restarted Worker or Node server continues from the last finished step.
- An expired lease makes a read-only step claimable again. A privileged step goes to `unknown` instead, and the live state is read before anything else happens.
- Each privileged step has an idempotency key derived from job, step and plan hash.

## Ledger formats

An entry's hash is SHA-256 over a JSON array without spaces.

- Format 1: `[prev, version, created, event, digest]`
- Format 2: `["xenon-2", prev, version, created, actor, event, digest, evidence]`. `evidence` is the hash of the stored report or approval, or null. Reports can be deleted without breaking the chain.

Writes are ordered by compare-and-swap on the workspace version. The triggers record format 2 only when the writer marks it, so code from before Stage 2 can still write valid entries after a rollback. That older code cannot read format 2, so its Ledger page calls those entries broken until you roll forward. The entries themselves are intact, and the standalone verifier accepts them.

A checkpoint lists `[ID, entry, hash]` for each account ledger that changed. The ID is the hash of the ledger's first sealed entry, so a verifier works it out from the ledger instead of trusting the server. Checkpoints are numbered and each holds the hash of the one before it.

## Approvals

The text of an approval lists user, workspace, job, step, action, repository, domain, environment, base and target commit, plan hash, expiry and a random ID. Its hash is the passkey challenge, so the signature covers all of it. The runner will check that signature against a passkey pinned when it was paired.

Just before acting, the holder of a step reads the live state and calls `authorize`. It returns true once per approval, and only if the live state, plan, lease, job, workspace owner and passkey all still match. After that, a lost runner leaves the step `unknown` until someone reads the live state.

# Decision records

## 1. Job tables instead of Cloudflare Workflows
Workflows and Durable Objects run only on Cloudflare. Xenon also runs on Docker, and two engines would mean two sets of failure modes. Tables with leases behave the same on D1 and SQLite. Cost: we write and test the lease logic ourselves.

## 2. The fix loop runs in the runner
Source code goes from the user's machine to their chosen provider, never through Xenon's server. It also avoids long model loops inside Workers. Cost: fixing needs an installed runner and a key on that machine.

## 3. No provider SDKs
Each adapter is a request builder and a reply reader over `fetch`. Four SDKs would add far more code than they replace and would handle retries, logging and redirects in four different ways. Cost: we track API changes ourselves.

## 4. Connection settings live in workspace state
Provider, model and URL are not secret. Keeping them in the workspace document makes a change atomic and puts it in the ledger. The key is never part of it. The only new table is `leases`, which allows one model run at a time per workspace.

## 5. SimpleWebAuthn for passkeys
Checking WebAuthn answers means parsing CBOR, COSE keys and several signature formats. That is security code we should not write. The library runs on Workers and Node. Cost: two dependencies and about 1 MB more in the Worker.

## 6. P-256 for checkpoints
Sigstore's log rejects plain Ed25519 for hashed entries, and WebCrypto has P-256 everywhere Xenon runs. One key signs both the Git copy and the log entry.
