import { describe, expect, it } from 'vitest';
import type { Product } from '../../../types';
import type { AIDraftResponse } from '../../../types/ai-brain';
import {
  CANONICAL_DEMO_WORKSPACE_ID,
  formatProductPriceBadge,
  isDraftBoundToContext,
  parseValidProductPrice,
  resolveInboxProductBadges,
} from '../price-badge-helpers';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-1',
    name: 'OmniSensor Matrix',
    sku: 'OSM-100',
    description: 'Industrial sensor unit',
    price: 1250,
    category: 'Sensors',
    availability: 'in_stock',
    features: ['High precision'],
    ...overrides,
  };
}

function makeDraft(overrides: Partial<AIDraftResponse> = {}): AIDraftResponse {
  return {
    conversationId: 'conv-1',
    workspaceId: 'ws-1',
    requestedTone: 'professional',
    replyText: 'OmniSensor Matrix is $1,250.00.',
    detectedIntent: 'high',
    intentConfidence: 0.9,
    groundedSources: {
      matchedProductNames: ['OmniSensor Matrix'],
      matchedFaqQuestions: [],
      matchedPolicySlugs: [],
      verifiedPricesQuoted: [1250],
    },
    requiresHumanHandoff: false,
    suggestedTasks: [],
    stagedMemory: {},
    telemetry: {
      latencyMs: 5,
      mode: 'demo_grounded',
    },
    ...overrides,
  };
}

describe('Inbox price badge helpers', () => {
  describe('parseValidProductPrice & formatProductPriceBadge', () => {
    it('accepts valid positive prices and formats them consistently', () => {
      expect(parseValidProductPrice(1250)).toBe(1250);
      expect(formatProductPriceBadge(1250)).toBe(`$${(1250).toLocaleString()}`);
      expect(formatProductPriceBadge(19.99)).toBe(`$${(19.99).toLocaleString()}`);
    });

    it('treats zero price as valid rather than missing', () => {
      expect(parseValidProductPrice(0)).toBe(0);
      expect(formatProductPriceBadge(0)).toBe('$0');
    });

    it('rejects missing, null, and undefined prices', () => {
      expect(parseValidProductPrice(null)).toBeNull();
      expect(parseValidProductPrice(undefined)).toBeNull();
      expect(formatProductPriceBadge(null)).toBeNull();
      expect(formatProductPriceBadge(undefined)).toBeNull();
    });

    it('rejects invalid/non-numeric prices (NaN, Infinity, negative, strings)', () => {
      expect(parseValidProductPrice(Number.NaN)).toBeNull();
      expect(parseValidProductPrice(Number.POSITIVE_INFINITY)).toBeNull();
      expect(parseValidProductPrice(Number.NEGATIVE_INFINITY)).toBeNull();
      expect(parseValidProductPrice(-1)).toBeNull();
      expect(parseValidProductPrice(-0.01)).toBeNull();
      expect(parseValidProductPrice('1250')).toBeNull();
      expect(parseValidProductPrice('abc')).toBeNull();
      expect(parseValidProductPrice('')).toBeNull();
    });

    it('rejects malformed non-primitive price values', () => {
      expect(formatProductPriceBadge({})).toBeNull();
      expect(formatProductPriceBadge([])).toBeNull();
      expect(formatProductPriceBadge(true)).toBeNull();
    });
  });

  describe('isDraftBoundToContext — Demo & Authenticated Mode isolation', () => {
    it('Demo Mode: accepts valid canonical Demo workspace and matching Demo draft', () => {
      const demoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      });

      expect(
        isDraftBoundToContext({
          draft: demoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: CANONICAL_DEMO_WORKSPACE_ID,
          isDemoMode: true,
        })
      ).toBe(true);
    });

    it('Demo Mode: rejects missing, null, empty, or malformed Demo workspace IDs', () => {
      const demoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      });

      for (const badWorkspaceId of [
        undefined,
        null,
        '',
        '   ',
        'demo-workspace',
        ` ${CANONICAL_DEMO_WORKSPACE_ID} `,
        'invalid-demo',
      ]) {
        expect(
          isDraftBoundToContext({
            draft: demoDraft,
            activeConversationId: 'conv-1',
            activeWorkspaceId: badWorkspaceId,
            isDemoMode: true,
          })
        ).toBe(false);
      }
    });

    it('Demo Mode: rejects an authenticated draft', () => {
      const authDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: 'ws-auth-1',
      });

      expect(
        isDraftBoundToContext({
          draft: authDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: CANONICAL_DEMO_WORKSPACE_ID,
          isDemoMode: true,
        })
      ).toBe(false);
    });

    it('Authenticated Mode: accepts valid authenticated workspace and matching draft', () => {
      const authDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: 'ws-auth-1',
      });

      expect(
        isDraftBoundToContext({
          draft: authDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-auth-1',
          isDemoMode: false,
        })
      ).toBe(true);
    });

    it('Authenticated Mode: fails closed for missing, null, empty, and whitespace-only workspace', () => {
      const authDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: 'ws-auth-1',
      });
      const legacyDemoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: 'demo-workspace',
      });
      const canonicalDemoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      });

      for (const badActiveWs of [undefined, null, '', '   ']) {
        for (const candidateDraft of [authDraft, legacyDemoDraft, canonicalDemoDraft]) {
          expect(
            isDraftBoundToContext({
              draft: candidateDraft,
              activeConversationId: 'conv-1',
              activeWorkspaceId: badActiveWs,
              isDemoMode: false,
            })
          ).toBe(false);
        }
      }
    });

    it('Authenticated Mode: rejects Demo drafts even if activeWorkspaceId were tampered to a demo ID', () => {
      const canonicalDemoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      });
      const legacyDemoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: 'demo-workspace',
      });

      expect(
        isDraftBoundToContext({
          draft: canonicalDemoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-auth-1',
          isDemoMode: false,
        })
      ).toBe(false);

      expect(
        isDraftBoundToContext({
          draft: canonicalDemoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: CANONICAL_DEMO_WORKSPACE_ID,
          isDemoMode: false,
        })
      ).toBe(false);

      expect(
        isDraftBoundToContext({
          draft: legacyDemoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'demo-workspace',
          isDemoMode: false,
        })
      ).toBe(false);
    });

    it('Cross-context: rejects Workspace A draft in Workspace B, different conversations, missing IDs, and malformed drafts', () => {
      const wsADraft = makeDraft({ conversationId: 'conv-1', workspaceId: 'ws-a' });

      // Workspace A draft in Workspace B
      expect(
        isDraftBoundToContext({
          draft: wsADraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-b',
          isDemoMode: false,
        })
      ).toBe(false);

      // Different conversation
      expect(
        isDraftBoundToContext({
          draft: wsADraft,
          activeConversationId: 'conv-2',
          activeWorkspaceId: 'ws-a',
          isDemoMode: false,
        })
      ).toBe(false);

      // Missing / whitespace-only conversation ID
      for (const badConvId of [undefined, null, '', '   ', ' conv-1 ']) {
        expect(
          isDraftBoundToContext({
            draft: wsADraft,
            activeConversationId: badConvId,
            activeWorkspaceId: 'ws-a',
            isDemoMode: false,
          })
        ).toBe(false);
      }

      // Missing / whitespace-only draft workspaceId
      for (const badDraftWs of ['', '   ', ' ws-a ']) {
        expect(
          isDraftBoundToContext({
            draft: makeDraft({ conversationId: 'conv-1', workspaceId: badDraftWs }),
            activeConversationId: 'conv-1',
            activeWorkspaceId: 'ws-a',
            isDemoMode: false,
          })
        ).toBe(false);
      }

      // Malformed draft objects
      expect(
        isDraftBoundToContext({
          draft: null,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-a',
          isDemoMode: false,
        })
      ).toBe(false);

      expect(
        isDraftBoundToContext({
          draft: {} as unknown as AIDraftResponse,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-a',
          isDemoMode: false,
        })
      ).toBe(false);
    });
  });

  describe('resolveInboxProductBadges', () => {
    it('preserves existing valid product price badge behavior and availability labels', () => {
      const products = [
        makeProduct({ name: 'OmniSensor Matrix', price: 2890, availability: 'in_stock' }),
        makeProduct({ id: 'prod-2', name: 'Edge Gateway', price: 499, availability: 'low_stock' }),
        makeProduct({ id: 'prod-3', name: 'Pilot Pack', price: 0, availability: 'preorder' }),
        makeProduct({ id: 'prod-4', name: 'Legacy Node', price: 900, availability: 'out_of_stock' }),
      ];

      const draft = makeDraft({
        groundedSources: {
          matchedProductNames: [
            'omnisensor matrix',
            'Edge Gateway',
            'Pilot Pack',
            'Legacy Node',
          ],
          matchedFaqQuestions: [],
          matchedPolicySlugs: [],
          verifiedPricesQuoted: [2890],
        },
      });

      const badges = resolveInboxProductBadges({
        draft,
        activeConversationId: 'conv-1',
        activeWorkspaceId: 'ws-1',
        isDemoMode: false,
        products,
      });

      expect(badges).toEqual([
        {
          productName: 'omnisensor matrix',
          formattedPrice: `$${(2890).toLocaleString()}`,
          availabilityLabel: 'In stock',
          hasValidPrice: true,
        },
        {
          productName: 'Edge Gateway',
          formattedPrice: '$499',
          availabilityLabel: 'Low stock',
          hasValidPrice: true,
        },
        {
          productName: 'Pilot Pack',
          formattedPrice: '$0',
          availabilityLabel: 'Preorder',
          hasValidPrice: true,
        },
        {
          productName: 'Legacy Node',
          formattedPrice: '$900',
          availabilityLabel: 'Out of stock',
          hasValidPrice: true,
        },
      ]);
    });

    it('omits price while keeping availability when catalog product has missing, null, undefined, NaN, or malformed price', () => {
      const cases: unknown[] = [null, undefined, Number.NaN, -25, 'invalid', '', {}];

      for (const badPrice of cases) {
        const productWithoutPrice = makeProduct({ availability: 'in_stock' });
        (productWithoutPrice as unknown as Record<string, unknown>).price = badPrice;

        const badges = resolveInboxProductBadges({
          draft: makeDraft(),
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-1',
          isDemoMode: false,
          products: [productWithoutPrice],
        });

        expect(badges).toEqual([
          {
            productName: 'OmniSensor Matrix',
            formattedPrice: null,
            availabilityLabel: 'In stock',
            hasValidPrice: false,
          },
        ]);
      }

      const missingPriceProduct = makeProduct({ availability: 'low_stock' });
      delete (missingPriceProduct as unknown as Record<string, unknown>).price;
      const missingBadges = resolveInboxProductBadges({
        draft: makeDraft(),
        activeConversationId: 'conv-1',
        activeWorkspaceId: 'ws-1',
        isDemoMode: false,
        products: [missingPriceProduct],
      });

      expect(missingBadges).toEqual([
        {
          productName: 'OmniSensor Matrix',
          formattedPrice: null,
          availabilityLabel: 'Low stock',
          hasValidPrice: false,
        },
      ]);
    });

    it('does not attach unrelated catalog product prices when matched product is absent from catalog', () => {
      const unrelatedProduct = makeProduct({ name: 'Different Product', price: 9999 });
      const badges = resolveInboxProductBadges({
        draft: makeDraft({
          groundedSources: {
            matchedProductNames: ['Unknown Product'],
            matchedFaqQuestions: [],
            matchedPolicySlugs: [],
            verifiedPricesQuoted: [],
          },
        }),
        activeConversationId: 'conv-1',
        activeWorkspaceId: 'ws-1',
        isDemoMode: false,
        products: [unrelatedProduct],
      });

      expect(badges).toEqual([
        {
          productName: 'Unknown Product',
          formattedPrice: null,
          availabilityLabel: null,
          hasValidPrice: false,
        },
      ]);
    });

    it('returns empty badges when workspace context is missing or switching conversations/modes', () => {
      const products = [makeProduct({ price: 1250 })];
      const authDraft = makeDraft({ conversationId: 'conv-1', workspaceId: 'ws-1' });
      const demoDraft = makeDraft({
        conversationId: 'conv-1',
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      });

      expect(
        resolveInboxProductBadges({
          draft: authDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: 'ws-1',
          isDemoMode: false,
          products,
        })
      ).toHaveLength(1);

      expect(
        resolveInboxProductBadges({
          draft: authDraft,
          activeConversationId: 'conv-2',
          activeWorkspaceId: 'ws-1',
          isDemoMode: false,
          products,
        })
      ).toEqual([]);

      expect(
        resolveInboxProductBadges({
          draft: demoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: undefined,
          isDemoMode: false,
          products,
        })
      ).toEqual([]);

      expect(
        resolveInboxProductBadges({
          draft: demoDraft,
          activeConversationId: 'conv-1',
          activeWorkspaceId: CANONICAL_DEMO_WORKSPACE_ID,
          isDemoMode: true,
          products,
        })
      ).toHaveLength(1);
    });

    it('deduplicates product names case-insensitively and ignores blank entries', () => {
      const products = [makeProduct({ name: 'OmniSensor Matrix', price: 1250 })];
      const draft = makeDraft({
        groundedSources: {
          matchedProductNames: ['OmniSensor Matrix', ' omnisensor matrix ', '', '   '],
          matchedFaqQuestions: [],
          matchedPolicySlugs: [],
          verifiedPricesQuoted: [1250],
        },
      });

      const badges = resolveInboxProductBadges({
        draft,
        activeConversationId: 'conv-1',
        activeWorkspaceId: 'ws-1',
        isDemoMode: false,
        products,
      });

      expect(badges).toHaveLength(1);
      expect(badges[0].formattedPrice).toBe(`$${(1250).toLocaleString()}`);
    });
  });
});
