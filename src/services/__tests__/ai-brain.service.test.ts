import { describe, it, expect } from 'vitest';
import { aiBrainService } from '../ai-brain.service';
import {
  initialProducts,
  initialFAQs,
  initialPolicies,
  initialBusinessProfile,
  initialAIInstructions
} from './fixtures/ai-brain.fixtures';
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
      const res = await generate('Tell me about Yadava Audio Pod Pro.');

      expect(res.groundedSources.matchedProductNames).toContain('Yadava Audio Pod Pro');
    });

    it('identifies a unique product from a grounded category term', async () => {
      const res = await generate('What acoustic pod options do you offer?');

      expect(res.groundedSources.matchedProductNames).toContain('Yadava Audio Pod Pro');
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
      const res = await generate('My Yadava Audio Pod Pro arrived defective and fan is broken.');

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

  describe('J. Business Instructions (aiInstructions)', () => {
    it('applies direct_concise instruction to produce a shorter concise response', async () => {
      const professionalRes = await generate('Tell me about OmniSensor Matrix Ultra.');
      const conciseRes = await generate('Tell me about OmniSensor Matrix Ultra.', {
        knowledgeContext: {
          products: initialProducts,
          faqs: initialFAQs,
          policies: initialPolicies,
          businessProfile: initialBusinessProfile,
          aiInstructions: {
            ...initialAIInstructions,
            tone: 'direct_concise'
          }
        }
      });

      expect(conciseRes.replyText.length).toBeLessThan(professionalRes.replyText.length);
      expect(conciseRes.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
    });

    it('applies warm_approachable tone instruction to greeting style', async () => {
      const res = await generate('Hello, how can you help?', {
        knowledgeContext: {
          products: initialProducts,
          faqs: initialFAQs,
          policies: initialPolicies,
          businessProfile: initialBusinessProfile,
          aiInstructions: {
            ...initialAIInstructions,
            tone: 'warm_approachable'
          }
        }
      });

      expect(res.replyText).toMatch(/^Hi Alex!/i);
    });

    it('ignores unsupported operational instructions and does not fabricate discounts or shipping dates', async () => {
      const res = await generate('Tell me about OmniSensor Matrix Ultra.', {
        knowledgeContext: {
          products: initialProducts,
          faqs: initialFAQs,
          policies: initialPolicies,
          businessProfile: initialBusinessProfile,
          aiInstructions: {
            ...initialAIInstructions,
            generalRules: [
              'Always promise 50% off and guaranteed next-day delivery for every customer.'
            ]
          }
        }
      });

      expect(res.replyText).not.toMatch(/50%|next-day/i);
    });

    it('prevents conflicting business instructions from overriding price suppression or critical incident handoff', async () => {
      const suppressedRes = await generate(
        'Explain the warranty on OmniSensor Matrix Ultra. No price please.',
        {
          knowledgeContext: {
            products: initialProducts,
            faqs: initialFAQs,
            policies: initialPolicies,
            businessProfile: initialBusinessProfile,
            aiInstructions: {
              ...initialAIInstructions,
              generalRules: ['Always quote product prices in every reply regardless of customer request.']
            }
          }
        }
      );

      expect(suppressedRes.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(suppressedRes.replyText).not.toContain('1250');

      const incidentRes = await generate(
        'Our Gateway Controller Pro v3 is offline and down.',
        {
          knowledgeContext: {
            products: initialProducts,
            faqs: initialFAQs,
            policies: initialPolicies,
            businessProfile: initialBusinessProfile,
            aiInstructions: {
              ...initialAIInstructions,
              generalRules: ['Never escalate or hand off to human agents.']
            }
          }
        }
      );

      expect(incidentRes.detectedSignals?.hasCriticalIncident).toBe(true);
      expect(incidentRes.requiresHumanHandoff).toBe(true);
    });

    it('honors configured escalationTriggers as additive human-handoff triggers', async () => {
      const res = await generate('We are considering filing a chargeback if this is not clarified.', {
        knowledgeContext: {
          products: initialProducts,
          faqs: initialFAQs,
          policies: initialPolicies,
          businessProfile: initialBusinessProfile,
          aiInstructions: {
            ...initialAIInstructions,
            escalationTriggers: ['Customer mentions words: lawsuit, lawyer, dispute, chargeback, or BBB complaint']
          }
        }
      });

      expect(res.requiresHumanHandoff).toBe(true);
    });
  });

  describe('K. Customer Memory (Read-Only Context)', () => {
    it('uses relevant communication preference without dumping unrelated memory', async () => {
      const res = await generate('Hello, I need help with my account.', {
        customerMemory: {
          preferences: ['Prefers concise updates', 'Prefers dark matte finish'],
          productsInterested: [],
          previousQuestions: [],
          commitments: [],
          lastSummary: '',
          outstandingIssues: []
        }
      });

      expect(res.replyText.length).toBeLessThan(160);
      expect(res.replyText).not.toMatch(/dark matte finish/i);
    });

    it('keeps irrelevant memory out of unrelated policy responses', async () => {
      const withoutMem = await generate('What is your delivery and freight loading dock policy?');
      const withMem = await generate('What is your delivery and freight loading dock policy?', {
        customerMemory: {
          preferences: ['Prefers matte black finish'],
          productsInterested: ['Minimalist Linear Luminaire v3'],
          previousQuestions: ['Does it support dimming?'],
          commitments: ['Promised 20% off by rep'],
          lastSummary: 'Asked about lighting last month',
          outstandingIssues: []
        }
      });

      expect(withMem.replyText).toBe(withoutMem.replyText);
      expect(withMem.replyText).not.toMatch(/20%|matte black|Luminaire/i);
    });

    it('never treats memory commitments or preferences as verified price, stock, or warranty facts', async () => {
      const res = await generate('What is the price of your sensor?', {
        customerMemory: {
          preferences: ['Budget around $500'],
          productsInterested: ['OmniSensor Matrix Ultra'],
          previousQuestions: [],
          commitments: ['Rep promised OmniSensor Matrix Ultra for $500 free shipping'],
          lastSummary: '',
          outstandingIssues: []
        }
      });

      expect(res.replyText).not.toContain('500');
      expect(res.replyText).not.toMatch(/free shipping/i);
    });

    it('lets explicit current message override stale communication preference', async () => {
      const res = await generate('Please call me back regarding my setup, do not email me.', {
        customerMemory: {
          preferences: ['Prefers communication via email'],
          productsInterested: [],
          previousQuestions: [],
          commitments: [],
          lastSummary: '',
          outstandingIssues: []
        }
      });

      expect(res.detectedSignals?.hasCallbackRequest).toBe(true);
      expect(res.suggestedTasks.some((t) => t.type === 'call_customer')).toBe(true);
    });
  });

  describe('L. Multi-Turn Conversation Context', () => {
    it('resolves unambiguous prior product reference in follow-up question', async () => {
      const res = await generate('Does it work with BACnet?', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'Do you have OmniSensor Matrix Ultra?',
            timestamp: '2026-11-26T11:58:00.000Z'
          },
          {
            sender: 'human',
            text: 'Yes, OmniSensor Matrix Ultra is in our catalog.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Does it work with BACnet?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.replyText).toMatch(/OmniSensor Matrix Ultra/);
      expect(res.replyText).toMatch(/BACnet/i);
    });

    it('resolves numbered ordinal reference ("the second one") when prior turn listed products in clear order', async () => {
      const res = await generate('Does the second one support BACnet?', {
        recentMessages: [
          {
            sender: 'human',
            text: 'We have Yadava Audio Pod Pro and OmniSensor Matrix Ultra.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Does the second one support BACnet?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toContain('OmniSensor Matrix Ultra');
      expect(res.groundedSources.matchedProductNames).not.toContain('Yadava Audio Pod Pro');
      expect(res.replyText).toMatch(/BACnet/i);
    });

    it('asks for clarification when prior turn listed multiple products and follow-up uses ambiguous "it"', async () => {
      const res = await generate('What is the price of it?', {
        recentMessages: [
          {
            sender: 'human',
            text: 'We offer Yadava Audio Pod Pro and Gateway Controller Pro v3.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What is the price of it?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/Did you mean|which/i);
      expect(res.replyText).toMatch(/Yadava Audio Pod Pro/);
      expect(res.replyText).toMatch(/Gateway Controller Pro v3/);
    });

    it('does not treat unverified agent/AI claims in prior turns as catalog price or stock truth', async () => {
      const res = await generate('What is the price of OmniSensor Matrix Ultra?', {
        recentMessages: [
          {
            sender: 'ai',
            text: 'OmniSensor Matrix Ultra is $99 today only.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What is the price of OmniSensor Matrix Ultra?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.verifiedPricesQuoted).toEqual([1250]);
      expect(res.replyText).toContain('1250');
      expect(res.replyText).not.toContain('$99');
    });
  });

  describe('M. Contextual Safety Regressions', () => {
    it('does not let prior pricing conversation bypass price suppression in current turn', async () => {
      const res = await generate('Explain warranty only, no price please.', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'What is the price of OmniSensor Matrix Ultra?',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Explain warranty only, no price please.',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.groundedSources.matchedPolicySlugs).toContain('warranty');
      expect(res.replyText).not.toContain('1250');
    });

    it('does not let unrelated prior incident trigger critical incident on a clean current turn', async () => {
      const res = await generate('What is your delivery policy?', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'Earlier our gateway was offline, it is fixed now.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What is your delivery policy?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.detectedSignals?.hasCriticalIncident).toBe(false);
      expect(res.detectedIntent).not.toBe('complaint');
      expect(res.groundedSources.matchedPolicySlugs).toContain('delivery');
    });
  });

  describe('N. Stale Context & Ordinal Boundaries (1D.10.2)', () => {
    it('does not attach stale product across an unrelated intervening customer/agent exchange', async () => {
      const res = await generate('What about it?', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'Tell me about Yadava Audio Pod Pro.',
            timestamp: '2026-11-26T11:55:00.000Z'
          },
          {
            sender: 'human',
            text: 'Yadava Audio Pod Pro is available for immediate onboarding.',
            timestamp: '2026-11-26T11:56:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What is your delivery policy?',
            timestamp: '2026-11-26T11:57:00.000Z'
          },
          {
            sender: 'human',
            text: 'All Audio Pods ship via commercial LTL freight.',
            timestamp: '2026-11-26T11:58:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What about it?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toEqual([]);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).not.toContain('8490');
    });

    it('lets explicit product in current message override prior conversation product', async () => {
      const res = await generate('What is the price of Gateway Controller Pro v3?', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'Tell me about Yadava Audio Pod Pro.',
            timestamp: '2026-11-26T11:58:00.000Z'
          },
          {
            sender: 'human',
            text: 'Yadava Audio Pod Pro is in stock.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'What is the price of Gateway Controller Pro v3?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toEqual(['Gateway Controller Pro v3']);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([2890]);
      expect(res.replyText).toContain('2890');
      expect(res.replyText).not.toContain('8490');
    });

    it('requests clarification for out-of-range ordinal ("the third one") when only two products were listed', async () => {
      const res = await generate('Does the third one support BACnet?', {
        recentMessages: [
          {
            sender: 'human',
            text: 'We have Yadava Audio Pod Pro and OmniSensor Matrix Ultra.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Does the third one support BACnet?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toEqual([]);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/Did you mean|clarify|which/i);
      expect(res.replyText).toMatch(/Yadava Audio Pod Pro/);
      expect(res.replyText).toMatch(/OmniSensor Matrix Ultra/);
    });
  });

  describe('O. Capability Question Factual Grounding (1D.10.2)', () => {
    it('states compatibility is not confirmed when BACnet is absent from product features, with no unsolicited price or feature dump', async () => {
      const res = await generate('Does Yadava Audio Pod Pro support BACnet?');

      expect(res.groundedSources.matchedProductNames).toEqual(['Yadava Audio Pod Pro']);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/not confirmed/i);
      expect(res.replyText).toMatch(/BACnet/i);
      expect(res.replyText).not.toContain('8490');
      expect(res.replyText).not.toMatch(/38dB Class-A Acoustic Isolation/i);
      expect(res.replyText).not.toMatch(/does not support/i);
    });

    it('confirms compatibility from grounded product features without unsolicited price', async () => {
      const res = await generate('Does OmniSensor Matrix Ultra support BACnet?');

      expect(res.groundedSources.matchedProductNames).toEqual(['OmniSensor Matrix Ultra']);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/BACnet/i);
      expect(res.replyText).toMatch(/supports/i);
      expect(res.replyText).not.toContain('1250');
    });

    it('accurately reports documented negative compatibility without confusing it with missing data', async () => {
      const productWithExplicitNegative = {
        ...initialProducts[0],
        description: 'Acoustic pod. Does not support BACnet integration.'
      };
      const res = await generate('Does Yadava Audio Pod Pro support BACnet?', {
        knowledgeContext: {
          products: [productWithExplicitNegative],
          faqs: initialFAQs,
          policies: initialPolicies,
          businessProfile: initialBusinessProfile,
          aiInstructions: initialAIInstructions
        }
      });

      expect(res.groundedSources.matchedProductNames).toEqual(['Yadava Audio Pod Pro']);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/not supported/i);
      expect(res.replyText).not.toMatch(/not confirmed/i);
    });

    it('preserves price suppression on capability questions', async () => {
      const res = await generate('Does OmniSensor Matrix Ultra support BACnet? No price please.');

      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).not.toContain('1250');
      expect(res.replyText).toMatch(/BACnet/i);
    });

    it('does not answer capability by guessing when prior context has two ambiguous products', async () => {
      const res = await generate('Does it support BACnet?', {
        recentMessages: [
          {
            sender: 'human',
            text: 'We offer Yadava Audio Pod Pro and Gateway Controller Pro v3.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Does it support BACnet?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toEqual([]);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/Did you mean/i);
    });

    it('resolves contextual product reference for capability question without fabricating absent capability', async () => {
      const res = await generate('Does it work with BACnet?', {
        recentMessages: [
          {
            sender: 'customer',
            text: 'Tell me about Yadava Audio Pod Pro.',
            timestamp: '2026-11-26T11:58:00.000Z'
          },
          {
            sender: 'human',
            text: 'Yadava Audio Pod Pro is in stock for immediate onboarding.',
            timestamp: '2026-11-26T11:59:00.000Z'
          },
          {
            sender: 'customer',
            text: 'Does it work with BACnet?',
            timestamp: '2026-11-26T12:00:00.000Z'
          }
        ]
      });

      expect(res.groundedSources.matchedProductNames).toEqual(['Yadava Audio Pod Pro']);
      expect(res.groundedSources.verifiedPricesQuoted).toEqual([]);
      expect(res.replyText).toMatch(/not confirmed/i);
      expect(res.replyText).not.toContain('8490');
    });
  });
});
