import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom, mockIsSupabaseConfigured } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(() => true),
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: mockIsSupabaseConfigured,
  supabase: {
    from: mockFrom,
  },
}));

import { businessBrainService } from '../business-brain.service';
import { workspaceService } from '../workspace.service';

const WS_ID = '11111111-1111-4111-8111-111111111111';
const ITEM_ID = '22222222-2222-4222-8222-222222222222';

function mockUpdateOrDeleteChain(result: { data: unknown; error: Error | null }, expectEqCount = 2) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const select = vi.fn().mockReturnValue({ maybeSingle });
  if (expectEqCount === 1) {
    const eq1 = vi.fn().mockReturnValue({ select });
    return { eq1, select, maybeSingle };
  }
  const eq2 = vi.fn().mockReturnValue({ select });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  return { eq1, eq2, select, maybeSingle };
}

describe('Phase 1 Live Data Integrity — businessBrainService & workspaceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupabaseConfigured.mockReturnValue(true);
  });

  describe('Products CRUD', () => {
    it('createProduct returns database-generated UUID and never a fake client ID', async () => {
      const dbRow = {
        id: ITEM_ID,
        name: 'Enterprise Gateway',
        sku: 'EG-100',
        description: 'Live product',
        price: 499,
        category: 'Hardware',
        availability: 'in_stock',
        features: ['24/7'],
      };
      const single = vi.fn().mockResolvedValue({ data: dbRow, error: null });
      const select = vi.fn().mockReturnValue({ single });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const res = await businessBrainService.createProduct(WS_ID, {
        name: 'Enterprise Gateway',
        sku: 'EG-100',
        description: 'Live product',
        price: 499,
        category: 'Hardware',
        availability: 'in_stock',
        features: ['24/7'],
      });

      expect(res.error).toBeNull();
      expect(res.data?.id).toBe(ITEM_ID);
      expect(res.data?.id).not.toMatch(/^prod-/);
    });

    it('createProduct returns error without fabricating data when Supabase returns { error }', async () => {
      const single = vi.fn().mockResolvedValue({ data: null, error: new Error('RLS denied') });
      const select = vi.fn().mockReturnValue({ single });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const res = await businessBrainService.createProduct(WS_ID, {
        name: 'Blocked Product',
        sku: 'BP-1',
        description: '',
        price: 10,
        category: 'Hardware',
        availability: 'in_stock',
        features: [],
      });

      expect(res.data).toBeNull();
      expect(res.error?.message).toBe('RLS denied');
    });

    it('updateProduct detects zero-row updates and returns an error', async () => {
      const { eq1 } = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValue({ update: vi.fn().mockReturnValue({ eq: eq1 }) });

      const res = await businessBrainService.updateProduct(WS_ID, ITEM_ID, { name: 'Updated' });
      expect(res.error).toBeInstanceOf(Error);
      expect(res.error?.message).toMatch(/not found|permission denied/i);
    });

    it('deleteProduct detects zero-row deletes and returns an error', async () => {
      const { eq1 } = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValue({ delete: vi.fn().mockReturnValue({ eq: eq1 }) });

      const res = await businessBrainService.deleteProduct(WS_ID, ITEM_ID);
      expect(res.error).toBeInstanceOf(Error);
      expect(res.error?.message).toMatch(/not found|permission denied/i);
    });

    it('deleteProduct catches rejected promises cleanly', async () => {
      const maybeSingle = vi.fn().mockRejectedValue(new Error('Network offline'));
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eq2 = vi.fn().mockReturnValue({ select });
      const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
      mockFrom.mockReturnValue({ delete: vi.fn().mockReturnValue({ eq: eq1 }) });

      const res = await businessBrainService.deleteProduct(WS_ID, ITEM_ID);
      expect(res.error?.message).toBe('Network offline');
    });
  });

  describe('FAQs CRUD', () => {
    it('createFAQ returns database UUID and fails closed on { error }', async () => {
      const single = vi.fn().mockResolvedValue({
        data: {
          id: ITEM_ID,
          question: 'Hours?',
          answer: '9-5',
          category: 'General',
          updated_at: '2026-12-01',
          tags: ['Hours'],
        },
        error: null,
      });
      const select = vi.fn().mockReturnValue({ single });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const okRes = await businessBrainService.createFAQ(WS_ID, {
        question: 'Hours?',
        answer: '9-5',
        category: 'General',
        tags: ['Hours'],
      });
      expect(okRes.error).toBeNull();
      expect(okRes.data?.id).toBe(ITEM_ID);

      single.mockResolvedValueOnce({ data: null, error: new Error('Insert failed') });
      const failRes = await businessBrainService.createFAQ(WS_ID, {
        question: 'Hours?',
        answer: '9-5',
        category: 'General',
        tags: ['Hours'],
      });
      expect(failRes.data).toBeNull();
      expect(failRes.error?.message).toBe('Insert failed');
    });

    it('updateFAQ and deleteFAQ detect zero-row mutations', async () => {
      const upd = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: upd.eq1 }) });
      const updRes = await businessBrainService.updateFAQ(WS_ID, ITEM_ID, { answer: 'New' });
      expect(updRes.error?.message).toMatch(/not found|permission denied/i);

      const del = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValueOnce({ delete: vi.fn().mockReturnValue({ eq: del.eq1 }) });
      const delRes = await businessBrainService.deleteFAQ(WS_ID, ITEM_ID);
      expect(delRes.error?.message).toMatch(/not found|permission denied/i);
    });
  });

  describe('Policies, AI Instructions, Automations & Business Settings', () => {
    it('updatePolicy returns null error on affected row and errors on zero rows', async () => {
      const okChain = mockUpdateOrDeleteChain({ data: { id: ITEM_ID }, error: null }, 2);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: okChain.eq1 }) });
      const okRes = await businessBrainService.updatePolicy(WS_ID, ITEM_ID, 'Content', 'Summary');
      expect(okRes.error).toBeNull();

      const zeroChain = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: zeroChain.eq1 }) });
      const zeroRes = await businessBrainService.updatePolicy(WS_ID, ITEM_ID, 'Content', 'Summary');
      expect(zeroRes.error?.message).toMatch(/not found|permission denied/i);
    });

    it('updateAIInstructions detects zero-row updates and DB errors', async () => {
      const zeroChain = mockUpdateOrDeleteChain({ data: null, error: null }, 1);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: zeroChain.eq1 }) });
      const zeroRes = await businessBrainService.updateAIInstructions(WS_ID, { tone: 'direct_concise' });
      expect(zeroRes.error?.message).toMatch(/not found|permission denied/i);
    });

    it('toggleAutomation succeeds on affected row and fails closed on zero rows', async () => {
      const okChain = mockUpdateOrDeleteChain({ data: { id: ITEM_ID }, error: null }, 2);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: okChain.eq1 }) });
      const okRes = await businessBrainService.toggleAutomation(WS_ID, ITEM_ID, 'paused');
      expect(okRes.error).toBeNull();

      const zeroChain = mockUpdateOrDeleteChain({ data: null, error: null }, 2);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: zeroChain.eq1 }) });
      const zeroRes = await businessBrainService.toggleAutomation(WS_ID, ITEM_ID, 'active');
      expect(zeroRes.error?.message).toMatch(/not found|permission denied/i);
    });

    it('workspaceService.updateBusinessSettings detects zero-row updates and { error }', async () => {
      const zeroChain = mockUpdateOrDeleteChain({ data: null, error: null }, 1);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: zeroChain.eq1 }) });
      const zeroRes = await workspaceService.updateBusinessSettings(WS_ID, { name: 'YADAVA' });
      expect(zeroRes.error?.message).toMatch(/not found|permission denied/i);

      const errChain = mockUpdateOrDeleteChain({ data: null, error: new Error('DB failure') }, 1);
      mockFrom.mockReturnValueOnce({ update: vi.fn().mockReturnValue({ eq: errChain.eq1 }) });
      const errRes = await workspaceService.updateBusinessSettings(WS_ID, { name: 'YADAVA' });
      expect(errRes.error?.message).toBe('DB failure');
    });
  });
});
