import { describe, it, expect } from 'vitest';
import { aiBrainService } from '../ai-brain.service';
import {
  initialProducts,
  initialFAQs,
  initialPolicies,
  initialBusinessProfile,
  initialAIInstructions
} from '../../data/mockData';
import type { AIDraftRequest, AIDraftResponse } from '../../types/ai-brain';

function buildRequest(
  messageText: string,
  overrides: Partial<AIDraftRequest> = {}
): AIDraftRequest {
  return {
    workspaceId: 'ws-test-001',
    conversationId: 'conv-test-001',
    customerId: 'cust-test-001',
    customerName: 'Alex Mercer',
    channel: 'web',
    requestedTone: 'professional',
    recentMessages: [
      {
        sender: 'customer',
        senderName: 'Alex Mercer',
        text: messageText,
        timestamp: '2026-11-26T12:00:00.000Z'
      }
    ],
    knowledgeContext: {
      products: initialProducts,
      faqs: initialFAQs,
      policies: initialPolicies,
      businessProfile: initialBusinessProfile,
      aiInstructions: initialAIInstructions
    },
    ...overrides
  };
}

async function generate(
  messageText: string,
  overrides: Partial<AIDraftRequest> = {}
): Promise<AIDraftResponse> {
  return aiBrainService.generateDraft(buildRequest(messageText, overrides));
}

describe('aiBrainService.generateDraft — Regression Suite', () => {
  describe('A. Negation Boundaries', () => {
    it('does not treat a negated defect as a complaint and still answers the compatibility question', async () => {
      const res = await generate(
        "The sensor isn't broken, I just want to know if it supports BACnet."
      );

      expect(res.detectedSignals?.hasDefectiveProduct).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(false);
      expect(res.suggestedTasks.some((t) => t.type === 'resolve_complaint')).toBe(false);
      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.replyText).toMatch(/BACnet/i);
    });

    it('does not treat a negated complaint clause as an active complaint', async () => {
      const res = await generate(
        "I'm not complaining about the delivery, I just need the warranty details."
      );

      expect(res.detectedIntent).not.toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(false);
      expect(res.groundedSources.matchedPolicySlugs).toContain('warranty');
    });

    it('preserves an active defect on another clause when one clause is negated', async () => {
      const res = await generate(
        "The sensor isn't broken, but the gateway is defective."
      );

      expect(res.detectedSignals?.hasDefectiveProduct).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });
  });

  describe('B. Critical Incident Detection', () => {
    it('detects critical incident when neither purchased product is working and preserves both products', async () => {
      const res = await generate(
        'I bought OmniSensor Matrix Ultra and Gateway Controller Pro v3, neither is working.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.groundedSources.matchedProductNames).toContain('Gateway Controller Pro v3');
      expect(res.suggestedTasks.some((t) => t.type === 'send_quotation')).toBe(false);
      expect(res.suggestedTasks.some((t) => t.type === 'resolve_complaint' && t.priority === 'high')).toBe(true);
      expect(res.replyText).not.toMatch(/already (resolved|fixed|replaced|refunded)/i);
    });

    it('does not trigger critical incident when neither product is installed yet', async () => {
      const res = await generate(
        'We bought OmniSensor Matrix Ultra and Gateway Controller Pro v3, neither is installed yet.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
    });

    it('does not trigger critical incident for hypothetical failure questions', async () => {
      const res = await generate(
        'What happens if Gateway Controller Pro v3 crashes or loses WAN connectivity?'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
    });

    it('does not trigger critical incident in a test or documentation environment description', async () => {
      const res = await generate(
        'In our test environment we simulated a sensor failure for documentation purposes.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
    });

    it('does not trigger critical incident for simulated failure in staging test environment for documentation', async () => {
      const res = await generate(
        'In our staging test environment we simulated a sensor failure for documentation purposes.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(false);
    });

    it('retains real critical incident when mixed with a separate staging/simulation clause', async () => {
      const res = await generate(
        'In our staging test environment we simulated a sensor failure for documentation purposes, but our production gateway is offline.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
      expect(res.suggestedTasks.some((t) => t.type === 'resolve_complaint' && t.priority === 'high')).toBe(true);
    });

    it('excludes standalone simulated sensor failure for documentation purposes', async () => {
      const res = await generate('We simulated a sensor failure for documentation purposes.');

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
    });

    it('detects active production sensor failing right now', async () => {
      const res = await generate(
        'The production sensor is failing right now and customers are affected.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('retains critical incident when simulation is followed by "but production gateway is currently failing"', async () => {
      const res = await generate(
        'We simulated a sensor failure for documentation, but the production gateway is currently failing and customers are offline.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('retains critical incident when testing scenario is paired with "while our live gateway is offline"', async () => {
      const res = await generate(
        'Testing the failure scenario while our live gateway is offline.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('retains critical incident when staging simulation is paired with ", and a real gateway outage"', async () => {
      const res = await generate(
        'The staging test simulated a sensor failure, and a real gateway outage is affecting customers.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('retains critical incident when simulation is followed by "but the actual sensor is still failing"', async () => {
      const res = await generate(
        'We simulated a sensor failure for documentation purposes, but the actual sensor is still failing.'
      );

      expect(res.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.requiresHumanHandoff).toBe(true);
    });
  });

  describe('C. Cancellation & Entity Conflict Handling', () => {
    it('preserves cancellation of order #200 while retaining order #100', async () => {
      const res = await generate("Don't cancel order #100, cancel order #200.");

      expect(res.detectedSignals?.hasSameEntityConflict).toBe(false);
      expect(res.detectedSignals?.hasCancellationIntent).toBe(true);
      expect(res.detectedSignals?.cancellationTargets).toContain('order');
      expect(res.replyText).toMatch(/#200/);
      expect(res.replyText).toMatch(/#100/);
      expect(res.replyText).not.toMatch(/cancel(ling|ed)?\s+(order\s*)?#100/i);
    });

    it('handles mixed entity cancellation and retention without conflict', async () => {
      const res = await generate(
        'Cancel my order, but keep my subscription active.'
      );

      expect(res.detectedSignals?.hasSameEntityConflict).toBe(false);
      expect(res.detectedSignals?.cancellationTargets).toContain('order');
      expect(res.detectedSignals?.retentionTargets).toContain('subscription');
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('flags same-entity conflict when user both cancels and keeps the same entity', async () => {
      const res = await generate(
        'Cancel my order, actually keep my order active.'
      );

      expect(res.detectedSignals?.hasSameEntityConflict).toBe(true);
      expect(res.requiresHumanHandoff).toBe(true);
    });
  });

  describe('D. Refund Target Scope', () => {
    it('preserves shipping refund while excluding product A', async () => {
      const res = await generate("Don't refund product A, refund shipping.");

      expect(res.detectedSignals?.hasRefundRequest).toBe(true);
      expect(res.detectedSignals?.refundTargets).toContain('shipping');
      expect(res.detectedSignals?.refundNegatedTargets).toContain('product a');
      expect(res.replyText).toMatch(/shipping/i);
      expect(res.replyText).toMatch(/not to refund product a/i);
    });

    it('treats a pure refund negation as non-refund intent', async () => {
      const res = await generate(
        "I don't want a refund for the audio pod, I just need installation help."
      );

      expect(res.detectedSignals?.hasRefundNegation).toBe(true);
      expect(res.detectedSignals?.hasRefundRequest).toBe(false);
    });
  });

  describe('E. Multi-Intent Preservation', () => {
    it('preserves complaint and refund request together', async () => {
      const res = await generate(
        'The OmniSensor Matrix Ultra arrived damaged and I want a refund for the unit.'
      );

      expect(res.detectedIntent).toBe('complaint');
      expect(res.detectedSignals?.hasDefectiveProduct).toBe(true);
      expect(res.detectedSignals?.hasRefundRequest).toBe(true);
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('preserves complaint and cancellation request together', async () => {
      const res = await generate(
        'The delivery is two weeks late and broken, please cancel my order.'
      );

      expect(res.detectedIntent).toBe('complaint');
      expect(res.detectedSignals?.hasCancellationIntent).toBe(true);
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('preserves complaint and callback request together', async () => {
      const res = await generate(
        'My Gateway Controller Pro v3 is defective, please have a technician call me back.'
      );

      expect(res.detectedIntent).toBe('complaint');
      expect(res.detectedSignals?.hasDefectiveProduct).toBe(true);
      expect(res.detectedSignals?.hasCallbackRequest).toBe(true);
      expect(res.requiresHumanHandoff).toBe(true);
    });

    it('preserves complaint alongside subscription retention', async () => {
      const res = await generate(
        'The sensor is defective, but keep my subscription active.'
      );

      expect(res.detectedIntent).toBe('complaint');
      expect(res.detectedSignals?.hasDefectiveProduct).toBe(true);
      expect(res.detectedSignals?.retentionTargets).toContain('subscription');
      expect(res.requiresHumanHandoff).toBe(true);
    });
  });

  describe('F. Price Suppression & Grounding', () => {
    const warrantySuppressionPhrases = [
      'What is the warranty for OmniSensor Matrix Ultra? Without quoting me a price.',
      'Explain the warranty on OmniSensor Matrix Ultra. No price please.',
      "Tell me the warranty on OmniSensor Matrix Ultra. Don't mention the cost.",
      "What is the warranty for OmniSensor Matrix Ultra? I don't need pricing.",
      'Tell me the warranty, not the price, for OmniSensor Matrix Ultra.',
      'Explain warranty only for OmniSensor Matrix Ultra.'
    ];

    const sensorPrice = initialProducts.find((p) => p.id === 'prod-2')?.price;

    it.each(warrantySuppressionPhrases)(
      'suppresses price and answers warranty for: %s',
      async (prompt) => {
        const res = await generate(prompt);

        expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
        expect(res.groundedSources.matchedPolicySlugs).toContain('warranty');
        if (sensorPrice !== undefined) {
          expect(res.replyText).not.toContain(sensorPrice.toLocaleString());
          expect(res.replyText).not.toContain(String(sensorPrice));
        }
        expect(res.replyText).toMatch(/warranty/i);
      }
    );

    it('quotes the grounded fixture price when explicitly requested alongside warranty info', async () => {
      const res = await generate(
        'Tell me the warranty and what is the price of OmniSensor Matrix Ultra?'
      );

      expect(sensorPrice).toBeDefined();
      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.groundedSources.verifiedPricesQuoted).toContain(sensorPrice);
      expect(res.replyText).toContain(String(sensorPrice));
    });
  });

  describe('G. Product Grounding & Ambiguity', () => {
    it('matches exact product name from catalog fixtures', async () => {
      const res = await generate('Tell me about Nexora Audio Pod Pro.');

      expect(res.groundedSources.matchedProductNames).toContain('Nexora Audio Pod Pro');
    });

    it('identifies a unique product from a grounded category term', async () => {
      const res = await generate('What acoustic pod options do you offer?');

      expect(res.groundedSources.matchedProductNames).toContain('Nexora Audio Pod Pro');
    });

    it('preserves multiple product references in a single query', async () => {
      const res = await generate(
        'Compare OmniSensor Matrix Ultra and Gateway Controller Pro v3.'
      );

      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.groundedSources.matchedProductNames).toContain('Gateway Controller Pro v3');
    });

    it('flags ambiguous multi-product requests rather than guessing a single SKU', async () => {
      const res = await generate('Compare your products and tell me the price.');

      expect(res.detectedSignals?.isProductAmbiguous).toBe(true);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
    });

    it('does not fabricate specs or prices for unknown products', async () => {
      const res = await generate('Do you sell Quantum Hologram Projector X900 and what is its price?');

      expect(res.groundedSources.matchedProductNames).toEqual([]);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
    });
  });

  describe('H. FAQ & Policy Grounding', () => {
    it('matches relevant FAQ without misclassifying as complaint or quote', async () => {
      const res = await generate('How long does physical assembly take on site?');

      expect(res.groundedSources.matchedFaqQuestions).toContain(
        'How long does physical assembly take on site?'
      );
      expect(res.detectedIntent).not.toBe('complaint');
      expect(res.suggestedTasks.some((t) => t.type === 'send_quotation')).toBe(false);
    });

    it('matches relevant delivery policy without inventing unsupported claims', async () => {
      const res = await generate('What is your delivery and freight loading dock policy?');

      expect(res.groundedSources.matchedPolicySlugs).toContain('delivery');
      expect(res.detectedIntent).not.toBe('complaint');
    });
  });

  describe('I. Human Handoff & Task Boundaries', () => {
    it('creates a high-priority resolve_complaint task and handoff for complaints without claiming resolution', async () => {
      const res = await generate('My Nexora Audio Pod Pro arrived defective and fan is broken.');

      expect(res.requiresHumanHandoff).toBe(true);
      const task = res.suggestedTasks.find((t) => t.type === 'resolve_complaint');
      expect(task).toBeDefined();
      expect(task?.priority).toBe('high');
      expect(res.replyText).not.toMatch(/refund has been (issued|processed)|replacement has been shipped/i);
    });

    it('creates a callback task and avoids claiming a call is already scheduled', async () => {
      const res = await generate('Please call me back at +1 555-0199 regarding my setup.', {
        channel: 'call'
      });

      expect(res.detectedSignals?.hasCallbackRequest).toBe(true);
      expect(res.suggestedTasks.some((t) => t.type === 'call_customer')).toBe(true);
      expect(res.replyText).not.toMatch(/callback has been (completed|finished)/i);
    });

    it('requires human handoff for cancellation and refund requests without claiming execution', async () => {
      const res = await generate('Please cancel my order #555 and refund me.');

      expect(res.requiresHumanHandoff).toBe(true);
      expect(res.detectedSignals?.hasCancellationIntent).toBe(true);
      expect(res.detectedSignals?.hasRefundRequest).toBe(true);
      expect(res.replyText).not.toMatch(/your order has been cancel+ed|refund has been processed/i);
    });

    it('detects both cancellation and refund with preserved order target for "issue a refund"', async () => {
      const res = await generate('Please cancel my order #555 and issue a refund.');

      expect(res.requiresHumanHandoff).toBe(true);
      expect(res.detectedIntent).toBe('complaint');
      expect(res.detectedSignals?.hasCancellationIntent).toBe(true);
      expect(res.detectedSignals?.cancellationTargets).toContain('order');
      expect(res.detectedSignals?.hasRefundRequest).toBe(true);
      expect(res.detectedSignals?.refundTargets).toContain('order #555');
      expect(res.suggestedTasks.some((t) => t.type === 'resolve_complaint')).toBe(true);
      expect(res.replyText).toMatch(/refund/i);
      expect(res.replyText).not.toMatch(/your order has been cancel+ed|refund has been processed/i);
    });
  });
});
