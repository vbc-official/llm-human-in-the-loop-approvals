---
name: llm-human-in-the-loop-approvals
description: >-
  Use when: Agents can send external emails, issue refunds, modify production data, execute payments, or delete records. Designs asynchronous Human-in-the-Loop (HITL) approval gates for high-risk agent actions with risk tiering, structured action previews, state persistence, expiration, and audit trails. Produces: Deterministic tool risk-tier policy configuration. | Kích hoạt khi cần: Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao - Thiết kế cổng phê duyệt Human-in-the-Loop (HITL) bất đồng bộ cho tác vụ agent rủi ro cao với phân tầng rủi ro, xem trước hành động có cấu trúc, lưu trạng thái, hết hạn và audit trail..
---

# Human-in-the-Loop Approval Gates for High-Risk Agent Actions (Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** AI, LLM & Agent Engineering | **Repository:** `vbc-official/llm-human-in-the-loop-approvals`
> **VI Summary:** Thiết kế cổng phê duyệt Human-in-the-Loop (HITL) bất đồng bộ cho tác vụ agent rủi ro cao với phân tầng rủi ro, xem trước hành động có cấu trúc, lưu trạng thái, hết hạn và audit trail.

## 1. When to Use / Khi nào kích hoạt
- Agents can send external emails, issue refunds, modify production data, execute payments, or delete records.
- Compliance or enterprise customers require explicit human sign-off before irreversible side effects.
- Preventing prompt-injection attacks from triggering unauthorized high-impact tool calls.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Classify every tool action into risk tiers: Auto-Execute (read-only/low-risk), Notify-After (reversible), and Require-Approval (irreversible/high-impact).
- Pause the agent cleanly by persisting execution state and resuming deterministically upon approval, rather than holding open HTTP connections.
- Present the human reviewer with a clear, tamper-evident diff or parameter summary, not raw opaque JSON.
- Re-verify authorization and payload integrity at execution time so an approved payload cannot be altered before running.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Action Risk Matrix** | List of agent tools mapped to risk tiers and monetary/blast-radius thresholds. |
| **Reviewer & Escalation Routing** | Who can approve each action tier and fallback approvers. |
| **Timeout & Expiration Policy** | How long a pending approval remains valid before auto-canceling. |
| **Audit & Compliance Needs** | Required log fields (who, when, exact payload hash, agent trace ID). |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Define Risk Tiers and Policy Thresholds
  - Categorize actions by reversibility and blast radius (for example, `refund <= $25` auto-approved vs. `refund > $25` requires human approval).
  - Encode the policy in deterministic backend code so the LLM cannot bypass or self-approve gates.

### Step 2: Persist Checkpoint State Before Pausing
  - When an approval-gated tool is invoked, serialize the agent's run state, pending tool call, and `payload_hash` to durable storage.
  - Return a `pending_approval` status and `approval_id` to the caller immediately.

### Step 3: Render a Human-Readable Action Preview
  - Display the exact target entity, before/after diff, business reason, and risk warning to the reviewer.
  - Support three explicit reviewer outcomes: `Approve`, `Edit & Approve` (bounded parameter edits), or `Reject` (with optional feedback for the agent).

### Step 4: Verify Signature and Resume Execution Safely
  - On approval, verify reviewer RBAC permissions, check that the approval has not expired, and confirm the payload matches the stored `payload_hash`.
  - Execute the tool with an idempotency key and resume the agent loop with the tool result (or rejection reason).

### Step 5: Log Immutable Audit Trail and Monitor Fatigue
  - Record `approval_id`, `trace_id`, `approver_id`, `decision`, `timestamp`, and `payload_hash` in an append-only audit log.
  - Track approval rate and review time so overly noisy low-risk gates can be tuned before reviewers rubber-stamp everything.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Deterministic Gate Rule: Approval checks MUST live in the tool execution harness, never inside the LLM prompt.
- Payload Integrity Rule: Bind approval tokens to `SHA256(tool_name + canonical_args + run_id)` so a resumed run cannot swap parameters.
- Expiration Rule: Expire unreviewed high-risk approvals automatically (for example, after 24 hours) and require fresh re-evaluation.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Asking the LLM 'please ask the user before calling delete_account' in the prompt without enforcing a hard code gate.
- [!] Gating every trivial read action, causing severe approval fatigue where humans blindly click 'Approve'.
- [!] Allowing stale approvals from last week to execute after underlying database state has already changed.

### Verification Checklist
- [ ] Deterministic tool risk-tier policy configuration.
- [ ] Durable run-checkpoint and `pending_approval` state machine.
- [ ] Human-readable action preview and `Approve/Edit/Reject` handler.
- [ ] Payload-hash verification and immutable audit log schema.
