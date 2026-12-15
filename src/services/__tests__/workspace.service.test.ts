import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom, mockGetUser, mockIsSupabaseConfigured } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockGetUser: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(() => true),
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: mockIsSupabaseConfigured,
  supabase: {
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
  },
}));

import { workspaceService } from '../workspace.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const WS_ID = '22222222-2222-4222-8222-222222222222';

describe('workspaceService.createWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupabaseConfigured.mockReturnValue(true);
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
  });

  it('inserts without RETURNING .select() so AFTER INSERT trigger runs before SELECT RLS check, then fetches workspace', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const single = vi.fn().mockResolvedValue({
      data: {
        id: WS_ID,
        name: 'Acme Studio',
        slug: 'acme-studio',
        created_at: '2026-12-01T10:00:00Z',
      },
      error: null,
    });
    const eqCreatedBy = vi.fn().mockReturnValue({ single });
    const eqSlug = vi.fn().mockReturnValue({ eq: eqCreatedBy });
    const select = vi.fn().mockReturnValue({ eq: eqSlug });

    mockFrom
      .mockReturnValueOnce({ insert })
      .mockReturnValueOnce({ select });

    const res = await workspaceService.createWorkspace('Acme Studio', 'acme-studio');

    expect(insert).toHaveBeenCalledWith({
      name: 'Acme Studio',
      slug: 'acme-studio',
      created_by: USER_ID,
    });
    expect(res.error).toBeNull();
    expect(res.data).toEqual({
      id: WS_ID,
      name: 'Acme Studio',
      slug: 'acme-studio',
      role: 'owner',
      created_at: '2026-12-01T10:00:00Z',
    });
  });

  it('returns error without querying when insert fails', async () => {
    const insert = vi.fn().mockResolvedValue({ error: new Error('RLS violation') });
    mockFrom.mockReturnValueOnce({ insert });

    const res = await workspaceService.createWorkspace('Blocked WS', 'blocked-ws');

    expect(res.data).toBeNull();
    expect(res.error?.message).toBe('RLS violation');
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it('rejects blank workspace names before calling Supabase', async () => {
    const res = await workspaceService.createWorkspace('   ');

    expect(res.data).toBeNull();
    expect(res.error?.message).toMatch(/required/i);
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
