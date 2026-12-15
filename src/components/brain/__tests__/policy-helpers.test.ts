import { describe, expect, it } from 'vitest';
import type { Policy } from '../../../types';
import { resolveSelectedPolicy, syncPolicyDraftOnSelection } from '../policy-helpers';

const REFUND_POLICY: Policy = {
  id: 'pol-1',
  title: 'Refund & Guarantee Policy',
  slug: 'refund',
  summary: '30-day money-back guarantee',
  content: 'Full refund within 30 days.',
  lastUpdated: '2026-11-30',
};

const CANCEL_POLICY: Policy = {
  id: 'pol-2',
  title: 'Cancellation Policy',
  slug: 'cancellation',
  summary: 'Cancel anytime with 7 days notice',
  content: 'No cancellation fees.',
  lastUpdated: '2026-11-30',
};

describe('BusinessBrainView policy-helpers (Phase 1D.12.3)', () => {
  it('handles empty policies in Live mode safely without throwing or leaking Demo policies', () => {
    expect(resolveSelectedPolicy([], 'refund')).toBeNull();

    const synced = syncPolicyDraftOnSelection(
      [],
      { policyId: null, content: '', summary: '' },
      'refund'
    );
    expect(synced.selectedPolicy).toBeNull();
    expect(synced.draft).toEqual({ policyId: null, content: '', summary: '' });
  });

  it('hydrates draft cleanly when policies load asynchronously', () => {
    const initial = syncPolicyDraftOnSelection(
      [],
      { policyId: null, content: '', summary: '' },
      'refund'
    );
    expect(initial.selectedPolicy).toBeNull();

    const hydrated = syncPolicyDraftOnSelection(
      [REFUND_POLICY, CANCEL_POLICY],
      initial.draft,
      'refund'
    );
    expect(hydrated.selectedPolicy?.id).toBe('pol-1');
    expect(hydrated.draft).toEqual({
      policyId: 'pol-1',
      content: REFUND_POLICY.content,
      summary: REFUND_POLICY.summary,
    });
  });

  it('switches draft content/summary cleanly between policies without stale leakage', () => {
    const first = syncPolicyDraftOnSelection(
      [REFUND_POLICY, CANCEL_POLICY],
      { policyId: null, content: '', summary: '' },
      'refund'
    );
    const second = syncPolicyDraftOnSelection(
      [REFUND_POLICY, CANCEL_POLICY],
      first.draft,
      'cancellation'
    );

    expect(second.selectedPolicy?.slug).toBe('cancellation');
    expect(second.draft).toEqual({
      policyId: 'pol-2',
      content: CANCEL_POLICY.content,
      summary: CANCEL_POLICY.summary,
    });
  });

  it('falls back safely when the selected policy is removed or all policies are deleted', () => {
    const afterRemoveOne = syncPolicyDraftOnSelection(
      [CANCEL_POLICY],
      { policyId: 'pol-1', content: REFUND_POLICY.content, summary: REFUND_POLICY.summary },
      'refund'
    );
    expect(afterRemoveOne.selectedPolicy?.id).toBe('pol-2');
    expect(afterRemoveOne.draft.content).toBe(CANCEL_POLICY.content);

    const afterRemoveAll = syncPolicyDraftOnSelection(
      [],
      afterRemoveOne.draft,
      'cancellation'
    );
    expect(afterRemoveAll.selectedPolicy).toBeNull();
    expect(afterRemoveAll.draft).toEqual({ policyId: null, content: '', summary: '' });
  });

  it('preserves unsaved user draft edits while selected policy ID remains unchanged', () => {
    const edited = syncPolicyDraftOnSelection(
      [REFUND_POLICY, CANCEL_POLICY],
      { policyId: 'pol-1', content: 'Edited draft text', summary: 'Edited summary' },
      'refund'
    );

    expect(edited.draft.content).toBe('Edited draft text');
    expect(edited.draft.summary).toBe('Edited summary');
  });
});
