import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
  "id": "193",
  "slug": "llm-human-in-the-loop-approvals",
  "title": "Human-in-the-Loop Approval Gates for High-Risk Agent Actions",
  "description": "Designs asynchronous Human-in-the-Loop (HITL) approval gates for high-risk agent actions with risk tiering, structured action previews, state persistence, expiration, and audit trails.",
  "category": "AI, LLM & Agent Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Action Risk Matrix",
      "detail": "List of agent tools mapped to risk tiers and monetary/blast-radius thresholds."
    },
    {
      "field": "Reviewer & Escalation Routing",
      "detail": "Who can approve each action tier and fallback approvers."
    },
    {
      "field": "Timeout & Expiration Policy",
      "detail": "How long a pending approval remains valid before auto-canceling."
    },
    {
      "field": "Audit & Compliance Needs",
      "detail": "Required log fields (who, when, exact payload hash, agent trace ID)."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Define Risk Tiers and Policy Thresholds",
      "actions": [
        "Categorize actions by reversibility and blast radius (for example, `refund <= $25` auto-approved vs. `refund > $25` requires human approval).",
        "Encode the policy in deterministic backend code so the LLM cannot bypass or self-approve gates."
      ]
    },
    {
      "stepTitle": "Persist Checkpoint State Before Pausing",
      "actions": [
        "When an approval-gated tool is invoked, serialize the agent's run state, pending tool call, and `payload_hash` to durable storage.",
        "Return a `pending_approval` status and `approval_id` to the caller immediately."
      ]
    },
    {
      "stepTitle": "Render a Human-Readable Action Preview",
      "actions": [
        "Display the exact target entity, before/after diff, business reason, and risk warning to the reviewer.",
        "Support three explicit reviewer outcomes: `Approve`, `Edit & Approve` (bounded parameter edits), or `Reject` (with optional feedback for the agent)."
      ]
    },
    {
      "stepTitle": "Verify Signature and Resume Execution Safely",
      "actions": [
        "On approval, verify reviewer RBAC permissions, check that the approval has not expired, and confirm the payload matches the stored `payload_hash`.",
        "Execute the tool with an idempotency key and resume the agent loop with the tool result (or rejection reason)."
      ]
    },
    {
      "stepTitle": "Log Immutable Audit Trail and Monitor Fatigue",
      "actions": [
        "Record `approval_id`, `trace_id`, `approver_id`, `decision`, `timestamp`, and `payload_hash` in an append-only audit log.",
        "Track approval rate and review time so overly noisy low-risk gates can be tuned before reviewers rubber-stamp everything."
      ]
    }
  ],
  "rules": [
    "Deterministic Gate Rule: Approval checks MUST live in the tool execution harness, never inside the LLM prompt.",
    "Payload Integrity Rule: Bind approval tokens to `SHA256(tool_name + canonical_args + run_id)` so a resumed run cannot swap parameters.",
    "Expiration Rule: Expire unreviewed high-risk approvals automatically (for example, after 24 hours) and require fresh re-evaluation."
  ],
  "pitfalls": [
    "Asking the LLM 'please ask the user before calling delete_account' in the prompt without enforcing a hard code gate.",
    "Gating every trivial read action, causing severe approval fatigue where humans blindly click 'Approve'.",
    "Allowing stale approvals from last week to execute after underlying database state has already changed."
  ],
  "checklist": [
    "Deterministic tool risk-tier policy configuration.",
    "Durable run-checkpoint and `pending_approval` state machine.",
    "Human-readable action preview and `Approve/Edit/Reject` handler.",
    "Payload-hash verification and immutable audit log schema."
  ]
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
