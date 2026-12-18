#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function renderFullPlaybook(payload) {
  const val = validateInput(payload || {});
  const out = [
    `# Playbook: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `Ready: ${val.ready} (${val.readinessPercent}%)`,
    "",
    "## Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((s, i) => {
    out.push(`${i + 1}. ${s.stepTitle}`);
    s.actions.forEach((a) => out.push(`   - ${a}`));
  });
  out.push("", "## Rules");
  SKILL_SPEC.rules.forEach((r) => out.push(`- ${r}`));
  return out.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
