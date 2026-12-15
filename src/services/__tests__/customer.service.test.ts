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

import { customerService } from '../customer.service';

const WS_ID = '11111111-1111-4111-8111-111111111111';
const CUST_ID = '22222222-2222-4222-8222-222222222222';

describe('customerService Live CRUD Reliability (Phase 1D.12.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupabaseConfigured.mockReturnValue(true);
  });

  describe('CREATE (createCustomer)', () => {
    it('inserts with workspace_id and returns the database-generated UUID row', async () => {
      const dbRow = {
        id: CUST_ID,
        workspace_id: WS_ID,
        name: 'YADAVA_CUSTOMER_CRUD_AUDIT_1',
        email: 'audit@example.com',
        phone: '+919876543210',
        avatar: null,
        company: 'Audit Corp',
        source_channel: 'whatsapp',
        status: 'lead',
        intent: 'high',
        assigned_to: 'Owner',
        tags: ['Audit'],
        created_at: '2026-11-30T10:00:00Z',
        last_interaction: '2026-11-30T10:00:00Z',
        memory: null,
      };

      const single = vi.fn().mockResolvedValue({ data: dbRow, error: null });
      const select = vi.fn().mockReturnValue({ single });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const res = await customerService.createCustomer(WS_ID, {
        name: 'YADAVA_CUSTOMER_CRUD_AUDIT_1',
        email: 'audit@example.com',
        phone: '+919876543210',
        avatar: '',
        company: 'Audit Corp',
        sourceChannel: 'whatsapp',
        status: 'lead',
        intent: 'high',
        assignedTo: 'Owner',
        tags: ['Audit'],
      });

      expect(mockFrom).toHaveBeenCalledWith('customers');
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          workspace_id: WS_ID,
          name: 'YADAVA_CUSTOMER_CRUD_AUDIT_1',
        })
      );
      expect(res.error).toBeNull();
      expect(res.data?.id).toBe(CUST_ID);
      expect(res.data?.id).not.toMatch(/^cust-/);
    });

    it('fails closed on DB error without returning a fake customer', async () => {
      const single = vi.fn().mockResolvedValue({
        data: null,
        error: new Error('new row violates row-level security policy'),
      });
      const select = vi.fn().mockReturnValue({ single });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const res = await customerService.createCustomer(WS_ID, {
        name: 'Blocked Customer',
        email: 'blocked@example.com',
        phone: '',
        avatar: '',
        sourceChannel: 'web',
        status: 'lead',
        intent: 'medium',
        assignedTo: 'Owner',
        tags: [],
      });

      expect(res.data).toBeNull();
      expect(res.error).toBeInstanceOf(Error);
    });
  });

  describe('UPDATE (updateCustomer)', () => {
    it('scopes update by customerId and workspaceId and returns persisted row', async () => {
      const updatedRow = {
        id: CUST_ID,
        workspace_id: WS_ID,
        name: 'Updated Name',
        email: 'audit@example.com',
        phone: '',
        avatar: null,
        company: 'Updated Corp',
        source_channel: 'web',
        status: 'active',
        intent: 'high',
        assigned_to: 'Owner',
        tags: [],
        created_at: '2026-11-30T10:00:00Z',
        last_interaction: '2026-11-30T10:05:00Z',
        memory: null,
      };

      const maybeSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eqWs = vi.fn().mockReturnValue({ select });
      const eqId = vi.fn().mockReturnValue({ eq: eqWs });
      const update = vi.fn().mockReturnValue({ eq: eqId });
      mockFrom.mockReturnValue({ update });

      const res = await customerService.updateCustomer(WS_ID, CUST_ID, {
        name: 'Updated Name',
        company: 'Updated Corp',
        status: 'active',
      });

      expect(eqId).toHaveBeenCalledWith('id', CUST_ID);
      expect(eqWs).toHaveBeenCalledWith('workspace_id', WS_ID);
      expect(res.error).toBeNull();
      expect(res.data?.name).toBe('Updated Name');
      expect(res.data?.company).toBe('Updated Corp');
    });

    it('treats 0-row update (cross-workspace or missing) as a real failure', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eqWs = vi.fn().mockReturnValue({ select });
      const eqId = vi.fn().mockReturnValue({ eq: eqWs });
      const update = vi.fn().mockReturnValue({ eq: eqId });
      mockFrom.mockReturnValue({ update });

      const res = await customerService.updateCustomer(WS_ID, CUST_ID, { name: 'Noop' });

      expect(res.data).toBeNull();
      expect(res.error?.message).toMatch(/not found|permission denied/i);
    });
  });

  describe('DELETE (deleteCustomer)', () => {
    it('scopes delete by customerId and workspaceId and succeeds when row is deleted', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: { id: CUST_ID }, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eqWs = vi.fn().mockReturnValue({ select });
      const eqId = vi.fn().mockReturnValue({ eq: eqWs });
      const del = vi.fn().mockReturnValue({ eq: eqId });
      mockFrom.mockReturnValue({ delete: del });

      const res = await customerService.deleteCustomer(WS_ID, CUST_ID);

      expect(eqId).toHaveBeenCalledWith('id', CUST_ID);
      expect(eqWs).toHaveBeenCalledWith('workspace_id', WS_ID);
      expect(res.error).toBeNull();
    });

    it('returns an error when delete affects 0 rows (cross-workspace or RLS denied)', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eqWs = vi.fn().mockReturnValue({ select });
      const eqId = vi.fn().mockReturnValue({ eq: eqWs });
      const del = vi.fn().mockReturnValue({ eq: eqId });
      mockFrom.mockReturnValue({ delete: del });

      const res = await customerService.deleteCustomer(WS_ID, CUST_ID);

      expect(res.error).toBeInstanceOf(Error);
    });
  });

  describe('FETCH (getCustomers) & Demo Isolation', () => {
    it('fetches workspace-scoped customers and returns empty array cleanly when workspace has none', async () => {
      const order = vi.fn().mockResolvedValue({ data: [], error: null });
      const eq = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });

      const res = await customerService.getCustomers(WS_ID);

      expect(eq).toHaveBeenCalledWith('workspace_id', WS_ID);
      expect(res.error).toBeNull();
      expect(res.data).toEqual([]);
    });

    it('returns error without falling back to demo customers when fetch fails', async () => {
      const order = vi.fn().mockResolvedValue({
        data: null,
        error: new Error('network timeout'),
      });
      const eq = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });

      const res = await customerService.getCustomers(WS_ID);

      expect(res.data).toEqual([]);
      expect(res.error?.message).toBe('network timeout');
    });

    it('never calls supabase when Supabase is not configured (Demo Mode)', async () => {
      mockIsSupabaseConfigured.mockReturnValue(false);

      const fetchRes = await customerService.getCustomers(WS_ID);
      const createRes = await customerService.createCustomer(WS_ID, {
        name: 'Demo',
        email: '',
        phone: '',
        avatar: '',
        sourceChannel: 'web',
        status: 'lead',
        intent: 'low',
        assignedTo: 'Alex Morgan',
        tags: [],
      });

      expect(mockFrom).not.toHaveBeenCalled();
      expect(fetchRes).toEqual({ data: [], error: null });
      expect(createRes.data).toBeNull();
      expect(createRes.error).toBeInstanceOf(Error);
    });
  });
});
