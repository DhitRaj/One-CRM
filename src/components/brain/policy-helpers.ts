import type { Policy } from '../../types';

export interface PolicyDraftState {
  policyId: string | null;
  content: string;
  summary: string;
}

export interface PolicySelectionSyncResult {
  selectedPolicy: Policy | null;
  draft: PolicyDraftState;
}

/**
 * Resolves the active policy safely without throwing when `policies` is empty
 * (e.g. newly provisioned Live workspaces). Never fabricates Demo policies.
 */
export function resolveSelectedPolicy(
  policies: Policy[],
  selectedSlug: Policy['slug'] | null | undefined
): Policy | null {
  if (!Array.isArray(policies) || policies.length === 0) {
    return null;
  }

  if (selectedSlug) {
    const matched = policies.find((p) => p.slug === selectedSlug);
    if (matched) return matched;
  }

  return policies[0] ?? null;
}

/**
 * Synchronizes the local policy editor draft with the resolved policy.
 * Resets to empty strings when no policy exists and refreshes content/summary
 * whenever the selected policy ID changes (hydration, switch, or removal).
 */
export function syncPolicyDraftOnSelection(
  policies: Policy[],
  currentDraft: PolicyDraftState,
  selectedSlug: Policy['slug'] | null | undefined
): PolicySelectionSyncResult {
  const selectedPolicy = resolveSelectedPolicy(policies, selectedSlug);
  if (!selectedPolicy) {
    return {
      selectedPolicy: null,
      draft: {
        policyId: null,
        content: '',
        summary: '',
      },
    };
  }

  if (currentDraft.policyId !== selectedPolicy.id) {
    return {
      selectedPolicy,
      draft: {
        policyId: selectedPolicy.id,
        content: selectedPolicy.content,
        summary: selectedPolicy.summary,
      },
    };
  }

  return {
    selectedPolicy,
    draft: currentDraft,
  };
}
