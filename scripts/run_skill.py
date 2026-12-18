#!/usr/bin/env python3
"""Python runner and input validator for llm-human-in-the-loop-approvals."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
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
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
