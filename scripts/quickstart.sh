#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="193"
SKILL_SLUG="llm-human-in-the-loop-approvals"
REPO_URL="https://github.com/vbc-official/llm-human-in-the-loop-approvals.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Action Risk Matrix" "List of agent tools mapped to risk tiers and monetary/blast-radius thresholds."
  printf '  - %s: %s\n' "Reviewer & Escalation Routing" "Who can approve each action tier and fallback approvers."
  printf '  - %s: %s\n' "Timeout & Expiration Policy" "How long a pending approval remains valid before auto-canceling."
  printf '  - %s: %s\n' "Audit & Compliance Needs" "Required log fields (who, when, exact payload hash, agent trace ID)."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Deterministic tool risk-tier policy configuration."
  printf '%s\n' "2. [ ] Durable run-checkpoint and `pending_approval` state machine."
  printf '%s\n' "3. [ ] Human-readable action preview and `Approve/Edit/Reject` handler."
  printf '%s\n' "4. [ ] Payload-hash verification and immutable audit log schema."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
