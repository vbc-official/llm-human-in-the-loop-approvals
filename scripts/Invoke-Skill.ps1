<#
.SYNOPSIS
PowerShell runner for standalone skill repository llm-human-in-the-loop-approvals.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/llm-human-in-the-loop-approvals'
)

$ErrorActionPreference = 'Stop'
$SkillId = '193'
$SkillSlug = 'llm-human-in-the-loop-approvals'
$RepoUrl = 'https://github.com/vbc-official/llm-human-in-the-loop-approvals.git'

$RequiredInputs = @(
    @{ Field = 'Action Risk Matrix'; Detail = 'List of agent tools mapped to risk tiers and monetary/blast-radius thresholds.' },
    @{ Field = 'Reviewer & Escalation Routing'; Detail = 'Who can approve each action tier and fallback approvers.' },
    @{ Field = 'Timeout & Expiration Policy'; Detail = 'How long a pending approval remains valid before auto-canceling.' },
    @{ Field = 'Audit & Compliance Needs'; Detail = 'Required log fields (who, when, exact payload hash, agent trace ID).' }
)
$Checklist = @(
    'Deterministic tool risk-tier policy configuration.',
    'Durable run-checkpoint and `pending_approval` state machine.',
    'Human-readable action preview and `Approve/Edit/Reject` handler.',
    'Payload-hash verification and immutable audit log schema.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Human-in-the-Loop Approval Gates for High-Risk Agent Actions'
            Category = 'AI, LLM & Agent Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
