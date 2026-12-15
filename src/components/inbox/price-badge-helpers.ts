import { CANONICAL_DEMO_WORKSPACE_ID } from '../../lib/env';
import type { Product } from '../../types';
import type { AIDraftResponse } from '../../types/ai-brain';

export { CANONICAL_DEMO_WORKSPACE_ID };

export interface InboxProductBadgeInfo {
  productName: string;
  formattedPrice: string | null;
  availabilityLabel: string | null;
  hasValidPrice: boolean;
}

export interface DraftContextBindingParams {
  draft: Pick<AIDraftResponse, 'conversationId' | 'workspaceId'> | null | undefined;
  activeConversationId: string | null | undefined;
  activeWorkspaceId: string | null | undefined;
  isDemoMode: boolean;
}

const AVAILABILITY_LABELS: Record<Product['availability'], string> = {
  in_stock: 'In stock',
  low_stock: 'Low stock',
  preorder: 'Preorder',
  out_of_stock: 'Out of stock',
};

/**
 * Validates that an inbox context identifier (workspace, conversation, customer, etc.)
 * is a non-empty, untrimmed-safe string.
 */
export function isValidIdentifier(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length > 0 &&
    value.trim() === value
  );
}

/**
 * Validates that a product price is a finite, non-negative number.
 * Zero is treated as a valid price; null, undefined, NaN, Infinity,
 * negative numbers, and non-numeric/malformed values return null.
 */
export function parseValidProductPrice(price: unknown): number | null {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    return null;
  }
  return price;
}

/**
 * Formats a validated product price consistently with YADAVA One catalog UI.
 * Returns null if the price is missing or invalid.
 */
export function formatProductPriceBadge(price: unknown): string | null {
  const validPrice = parseValidProductPrice(price);
  if (validPrice === null) {
    return null;
  }
  return `$${validPrice.toLocaleString()}`;
}

/**
 * Fail-closed verification that an AI draft strictly belongs to the currently
 * active mode (Demo vs Authenticated), workspace, and conversation.
 */
export function isDraftBoundToContext(params: DraftContextBindingParams): boolean {
  const { draft, activeConversationId, activeWorkspaceId, isDemoMode } = params;

  if (!draft || typeof draft !== 'object' || typeof isDemoMode !== 'boolean') {
    return false;
  }

  if (
    !isValidIdentifier(activeConversationId) ||
    !isValidIdentifier(activeWorkspaceId) ||
    !isValidIdentifier(draft.conversationId) ||
    !isValidIdentifier(draft.workspaceId)
  ) {
    return false;
  }

  if (isDemoMode) {
    if (activeWorkspaceId !== CANONICAL_DEMO_WORKSPACE_ID) {
      return false;
    }
  } else {
    if (
      activeWorkspaceId === CANONICAL_DEMO_WORKSPACE_ID ||
      activeWorkspaceId === 'demo-workspace' ||
      draft.workspaceId === CANONICAL_DEMO_WORKSPACE_ID ||
      draft.workspaceId === 'demo-workspace'
    ) {
      return false;
    }
  }

  return (
    draft.conversationId === activeConversationId &&
    draft.workspaceId === activeWorkspaceId
  );
}

/**
 * Resolves the grounded product/price badges for the active Inbox draft.
 * Returns an empty array when context is missing, mismatched, or crosses
 * the Demo/Authenticated boundary, and omits invalid/malformed price values.
 */
export function resolveInboxProductBadges(params: {
  draft: AIDraftResponse | null | undefined;
  activeConversationId: string | null | undefined;
  activeWorkspaceId: string | null | undefined;
  isDemoMode: boolean;
  products: Product[];
}): InboxProductBadgeInfo[] {
  const { draft, activeConversationId, activeWorkspaceId, isDemoMode, products } = params;

  if (
    !isDraftBoundToContext({
      draft,
      activeConversationId,
      activeWorkspaceId,
      isDemoMode,
    })
  ) {
    return [];
  }

  const matchedNames = draft?.groundedSources?.matchedProductNames;
  if (!Array.isArray(matchedNames) || matchedNames.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const badges: InboxProductBadgeInfo[] = [];

  for (const rawName of matchedNames) {
    if (typeof rawName !== 'string') continue;
    const trimmedName = rawName.trim();
    if (!trimmedName) continue;

    const dedupeKey = trimmedName.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const catalogProduct = products.find(
      (p) => typeof p.name === 'string' && p.name.trim().toLowerCase() === dedupeKey
    );

    const formattedPrice = catalogProduct
      ? formatProductPriceBadge(catalogProduct.price)
      : null;

    const availabilityLabel =
      catalogProduct && catalogProduct.availability in AVAILABILITY_LABELS
        ? AVAILABILITY_LABELS[catalogProduct.availability]
        : null;

    badges.push({
      productName: trimmedName,
      formattedPrice,
      availabilityLabel,
      hasValidPrice: formattedPrice !== null,
    });
  }

  return badges;
}
