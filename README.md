# Human-in-the-Loop Approval Gates for High-Risk Agent Actions (Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao)

> **Category / Danh mục:** AI, LLM & Agent Engineering | **Repository:** `vbc-official/llm-human-in-the-loop-approvals` | **License:** MIT

- **EN:** Designs asynchronous Human-in-the-Loop (HITL) approval gates for high-risk agent actions with risk tiering, structured action previews, state persistence, expiration, and audit trails.
- **VI:** **Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao** - Thiết kế cổng phê duyệt Human-in-the-Loop (HITL) bất đồng bộ cho tác vụ agent rủi ro cao với phân tầng rủi ro, xem trước hành động có cấu trúc, lưu trạng thái, hết hạn và audit trail.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Human-in-the-Loop Approval Gates for High-Risk Agent Actions** (**Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Agents can send external emails, issue refunds, modify production data, execute payments, or delete records.
- Compliance or enterprise customers require explicit human sign-off before irreversible side effects.
- Preventing prompt-injection attacks from triggering unauthorized high-impact tool calls.

**Sample Prompts (EN / VI):**
- *"Use `llm-human-in-the-loop-approvals` to execute Human-in-the-Loop Approval Gates for High-Risk Agent Actions for my current project."*
- *"Áp dụng skill `llm-human-in-the-loop-approvals` (Cổng phê duyệt Human-in-the-Loop cho hành động Agent rủi ro cao) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Human-in-the-Loop Approval Gates for High-Risk Agent Actions."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Classify every tool action into risk tiers: Auto-Execute (read-only/low-risk), Notify-After (reversible), and Require-Approval (irreversible/high-impact).
- Pause the agent cleanly by persisting execution state and resuming deterministically upon approval, rather than holding open HTTP connections.
- Present the human reviewer with a clear, tamper-evident diff or parameter summary, not raw opaque JSON.
- Re-verify authorization and payload integrity at execution time so an approved payload cannot be altered before running.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Action Risk Matrix** | List of agent tools mapped to risk tiers and monetary/blast-radius thresholds. |
| **Reviewer & Escalation Routing** | Who can approve each action tier and fallback approvers. |
| **Timeout & Expiration Policy** | How long a pending approval remains valid before auto-canceling. |
| **Audit & Compliance Needs** | Required log fields (who, when, exact payload hash, agent trace ID). |

**Sample JSON Payload (`input.json`):**
```json
{
  "Action Risk Matrix": "<List of agent tools mapped to risk tiers and mon>",
  "Reviewer & Escalation Routing": "<Who can approve each action tier and fallback ap>",
  "Timeout & Expiration Policy": "<How long a pending approval remains valid before>",
  "Audit & Compliance Needs": "<Required log fields (who, when, exact payload ha>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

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

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- Deterministic Gate Rule: Approval checks MUST live in the tool execution harness, never inside the LLM prompt.
- Payload Integrity Rule: Bind approval tokens to `SHA256(tool_name + canonical_args + run_id)` so a resumed run cannot swap parameters.
- Expiration Rule: Expire unreviewed high-risk approvals automatically (for example, after 24 hours) and require fresh re-evaluation.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Asking the LLM 'please ask the user before calling delete_account' in the prompt without enforcing a hard code gate.
- [!] Gating every trivial read action, causing severe approval fatigue where humans blindly click 'Approve'.
- [!] Allowing stale approvals from last week to execute after underlying database state has already changed.

### Verification Checklist
- [ ] Deterministic tool risk-tier policy configuration.
- [ ] Durable run-checkpoint and `pending_approval` state machine.
- [ ] Human-readable action preview and `Approve/Edit/Reject` handler.
- [ ] Payload-hash verification and immutable audit log schema.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/llm-human-in-the-loop-approvals.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\llm-human-in-the-loop-approvals` (Windows) or `~/.gemini/config/plugins/llm-human-in-the-loop-approvals` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/llm-human-in-the-loop-approvals/` into `.agents/skills/llm-human-in-the-loop-approvals` or `.claude/skills/llm-human-in-the-loop-approvals`.

### Repository Layout / Cấu trúc tệp
```text
llm-human-in-the-loop-approvals/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/llm-human-in-the-loop-approvals/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
