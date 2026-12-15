# GSD Methodology — Mission Control Rules

> **Get Shit Done**: A spec-driven, context-engineered development methodology.
> 
> These rules enforce disciplined, high-quality autonomous development.

---

## Canonical Rules

**All canonical rules are in [PROJECT_RULES.md](../PROJECT_RULES.md).**

This file provides Gemini-specific integration. For the complete methodology, see PROJECT_RULES.md.

---

## Core Principles

1. **Plan Before You Build** — No code without specification
2. **State Is Sacred** — Every action updates persistent memory
3. **Context Is Limited** — Prevent degradation through hygiene
4. **Verify Empirically** — No "trust me, it works"

---

## Quick Reference

```
Before coding    → Check SPEC.md is FINALIZED
Before file read → Search first, then targeted read
After each task  → Update STATE.md
After 3 failures → State dump + fresh session
Before "Done"    → Empirical proof captured
```

---

## Workflow Integration

These rules integrate with the GSD workflows:

| Workflow | Rules Enforced |
|----------|----------------|
| `/map` | Updates ARCHITECTURE.md, STACK.md |
| `/plan` | Enforces Planning Lock, creates ROADMAP |
| `/execute` | Enforces State Persistence after each task |
| `/verify` | Enforces Empirical Validation |
| `/pause` | Triggers Context Hygiene state dump |
| `/resume` | Loads state from STATE.md |

---

## Gemini-Specific Tips

For Gemini-specific enhancements, see [adapters/GEMINI.md](../adapters/GEMINI.md).

Key recommendations:
- **Flash** for quick iterations and simple edits
- **Pro** for complex planning and analysis
- Large context is available but **search-first** still applies

---

*GSD Methodology adapted for Google Antigravity*
*Canonical rules: [PROJECT_RULES.md](../PROJECT_RULES.md)*
*Source: https://github.com/glittercowboy/get-shit-done*

---

## Gravitas Engineering Workflow (Default)

For future coding, debugging, refactoring, review, and migration tasks in this repository, follow the installed **Gravitas** skill ([.agents/skills/gravitas/SKILL.md](../.agents/skills/gravitas/SKILL.md)) as the default engineering workflow alongside the YADAVA One rules below.

---

## YADAVA One Project Engineering Rules

### 1. Read Before Write
Before editing any file:
- Inspect Git branch, `HEAD`, and working tree (pre-existing modifications and untracked files).
- Read all relevant source files, trace dependencies and data flow, and understand the existing implementation.
- Never edit a file based on its filename alone.

### 2. Risk-Based Planning
Before implementation:
- Define the exact problem, root cause using evidence, affected files, smallest safe change, acceptance criteria, and regression/security risks.
- Keep planning concise for simple tasks; for complex, multi-file, auth, database, security, architectural, or risky/destructive changes, provide a detailed plan and wait for approval.

### 3. Scope Control
- Modify only files necessary for the requested task and preserve unrelated user changes.
- Avoid unrelated refactoring, unnecessary files, unjustified dependencies, and rebuilding existing functionality.

### 4. YADAVA One Architecture
- Respect the existing stack and patterns: **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Supabase**, existing service/context patterns, and the existing test framework (**Vitest**).
- Reuse existing utilities and patterns; avoid duplicate business logic or inventing parallel architecture.

### 5. Live Data Integrity
- Live mode must use actual authenticated Supabase data.
- Never inject Demo data into Live mode or silently fall back to Demo data when requests fail.
- Explicitly distinguish loading, empty state, error state, and persisted data.
- Never fabricate success messages or display fake analytics or business metrics.
- Await database writes and verify their outcomes; respect workspace boundaries and RLS.

### 6. Security
- Never expose service-role credentials in frontend code.
- Never print secrets, access tokens, refresh tokens, or passwords.
- Preserve authentication, authorization, and workspace isolation; never weaken RLS or disable security controls as a shortcut.
- Investigate auth and security issues thoroughly before making changes.

### 7. User Data & Destructive Operations
- Never delete user data without explicit approval.
- Never perform destructive SQL, migrations, mass deletion, resets, or database cleanup without a clear approved scope.
- Never run `git reset --hard`, `git clean`, destructive restore, or broad revert commands.
- Preserve uncommitted work; never stage, commit, push, or amend unless explicitly requested.

### 8. Testing & Validation
After implementation:
- Add focused regression tests for the actual bug and run them (plus the full test suite when appropriate).
- Run typecheck (`pnpm exec tsc -b --noEmit`), lint (`pnpm run lint`), production build (`pnpm run build`), and `git diff --check` after the final source changes.
- Inspect final Git status and diff.
- Never report a test or check as passing unless it was actually executed after the final edit and passed.

### 9. Evidence-Based Reporting
Every completion report must explicitly distinguish:
- Verified by executed tests
- Verified by source inspection
- Verified by actual browser interaction
- Verified against remote Supabase
- Not verified

Never claim a feature works in the live environment based only on a successful build, and never fabricate test output or browser evidence.

### 10. Completion Report
At the end of each coding task, report:
- Root cause
- Implementation summary
- Exact files modified
- Tests added & tests executed
- Typecheck, lint, and build results
- Git status
- Remaining risks & anything requiring manual verification

Do not automatically commit changes.

