// Supabase Edge Function: generate-ai-draft
// Deno runtime — authenticated, RLS-scoped server-side AI draft generation.

// @ts-expect-error Deno URL import resolved at Supabase Edge runtime
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  FixedWindowRateLimiter,
  buildCorsHeadersForOrigin,
  buildLiveSystemPrompt,
  buildLiveUntrustedContext,
  extractOpenAIUsage,
  extractPriceMentions,
  fetchWithBoundedRetry,
  hasExplicitPriceSuppressionParity,
  hasUnsafeFabricatedCommitment,
  isJsonContentType,
  serializeUntrustedContext,
  validateContextQueryResults,
} from './safety.ts';

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response> | Response): void;
};

const MAX_REQUEST_BYTES = 8192;
const PROVIDER_TIMEOUT_MS = 15000;
const MAX_OUTPUT_TOKENS = 700;
const ALLOWED_ROLES = new Set(['owner', 'admin', 'agent']);
const ALLOWED_TONES = new Set(['professional', 'friendly', 'concise']);
const ALLOWED_INTENTS = new Set(['high', 'medium', 'low', 'support', 'complaint']);
const ALLOWED_TASK_TYPES = new Set([
  'follow_up',
  'call_customer',
  'send_quotation',
  'resolve_complaint',
  'confirm_booking',
  'review_customer',
  'custom',
]);
const ALLOWED_PRIORITIES = new Set(['high', 'medium', 'low']);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Best-effort process-local rate limiter (20 req/min per user/workspace).
// Edge Function isolates do not share memory; distributed enforcement requires shared storage.
const rateLimiter = new FixedWindowRateLimiter(20, 60_000, 1000);

function buildCorsHeaders(req: Request): Record<string, string> {
  return buildCorsHeadersForOrigin(req.headers.get('Origin'), Deno.env.get('ALLOWED_ORIGINS'));
}

function jsonResponse(
  req: Request,
  status: number,
  body: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed.' });
  }
  if (!isJsonContentType(req.headers.get('Content-Type'))) {
    return jsonResponse(req, 415, {
      error: 'Unsupported Media Type. Expected application/json.',
    });
  }

  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  if (!openAiKey) {
    return jsonResponse(req, 503, { error: 'AI provider configuration is unavailable.' });
  }
  const openAiModel = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(req, 503, { error: 'Supabase configuration is unavailable.' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, 401, { error: 'Missing or invalid authorization header.' });
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return jsonResponse(req, 400, { error: 'Unable to read request body.' });
  }
  if (new TextEncoder().encode(rawText).length > MAX_REQUEST_BYTES) {
    return jsonResponse(req, 400, { error: 'Request payload exceeds maximum allowed size.' });
  }

  let parsedBody: Record<string, unknown>;
  try {
    const json = JSON.parse(rawText);
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonResponse(req, 400, { error: 'Request body must be a JSON object.' });
    }
    parsedBody = json as Record<string, unknown>;
  } catch {
    return jsonResponse(req, 400, { error: 'Malformed JSON request body.' });
  }

  const { workspaceId, conversationId, requestedTone } = parsedBody;
  if (typeof workspaceId !== 'string' || !UUID_REGEX.test(workspaceId)) {
    return jsonResponse(req, 400, { error: 'Invalid workspaceId.' });
  }
  if (typeof conversationId !== 'string' || !UUID_REGEX.test(conversationId)) {
    return jsonResponse(req, 400, { error: 'Invalid conversationId.' });
  }
  if (typeof requestedTone !== 'string' || !ALLOWED_TONES.has(requestedTone)) {
    return jsonResponse(req, 400, { error: 'Invalid requestedTone.' });
  }

  // User-scoped Supabase client forwarding the caller's JWT (RLS enforced)
  const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();
  if (userError || !user) {
    return jsonResponse(req, 401, { error: 'Invalid or expired authentication token.' });
  }

  // Validate workspace membership and permitted role
  const { data: membership, error: memberError } = await supabaseClient
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (memberError || !membership || !ALLOWED_ROLES.has(membership.role)) {
    return jsonResponse(req, 403, { error: 'Unauthorized workspace access.' });
  }

  // Per-user/per-workspace rate limit after authentication & authorization
  const rateCheck = rateLimiter.check(workspaceId, user.id);
  if (!rateCheck.allowed) {
    return jsonResponse(req, 429, {
      error: 'Too many AI draft requests. Please wait before trying again.',
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    });
  }

  // Validate conversation ownership within workspace
  const { data: conversation, error: convError } = await supabaseClient
    .from('conversations')
    .select('id, customer_id, customer_name, channel')
    .eq('id', conversationId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (convError) {
    return jsonResponse(req, 503, { error: 'Unable to retrieve conversation context.' });
  }
  if (!conversation) {
    return jsonResponse(req, 404, { error: 'Conversation not found in workspace.' });
  }

  // Server-side context retrieval (all strictly workspace-scoped)
  const [
    customerRes,
    messagesRes,
    productsRes,
    faqsRes,
    policiesRes,
    instructionsRes,
    settingsRes,
  ] = await Promise.all([
    conversation.customer_id
      ? supabaseClient
          .from('customers')
          .select('id, name, memory')
          .eq('id', conversation.customer_id)
          .eq('workspace_id', workspaceId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabaseClient
      .from('messages')
      .select('sender, sender_name, text, timestamp')
      .eq('conversation_id', conversationId)
      .eq('workspace_id', workspaceId)
      .eq('is_internal', false)
      .order('timestamp', { ascending: false })
      .limit(10),
    supabaseClient
      .from('products')
      .select('id, name, sku, description, price, category, availability, features')
      .eq('workspace_id', workspaceId)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .limit(100),
    supabaseClient
      .from('faqs')
      .select('id, question, answer, category, tags')
      .eq('workspace_id', workspaceId)
      .order('category', { ascending: true })
      .order('id', { ascending: true })
      .limit(100),
    supabaseClient
      .from('policies')
      .select('id, title, slug, summary, content')
      .eq('workspace_id', workspaceId)
      .order('slug', { ascending: true })
      .limit(50),
    supabaseClient
      .from('ai_instructions')
      .select('identity, tone, general_rules, allowed_topics, forbidden_topics, escalation_triggers')
      .eq('workspace_id', workspaceId)
      .maybeSingle(),
    supabaseClient
      .from('business_settings')
      .select('name, tagline, description, industry, hours')
      .eq('workspace_id', workspaceId)
      .maybeSingle(),
  ]);

  const contextCheck = validateContextQueryResults({
    customerRes,
    messagesRes,
    productsRes,
    faqsRes,
    policiesRes,
    instructionsRes,
    settingsRes,
  });
  if (!contextCheck.ok) {
    return jsonResponse(req, 503, { error: contextCheck.error });
  }

  const recentMessages = ((messagesRes.data || []) as Array<Record<string, unknown>>)
    .slice()
    .reverse()
    .map((m) => ({
      sender: String(m.sender || 'customer'),
      text: String(m.text || '').slice(0, 1000),
    }));

  const customerMessages = recentMessages.filter((m) => m.sender === 'customer');
  const latestCustomerMessage =
    customerMessages[customerMessages.length - 1]?.text || '';
  if (customerMessages.length === 0 || !latestCustomerMessage.trim()) {
    return jsonResponse(req, 400, { error: 'Conversation has no customer message to reply to.' });
  }

  const lastMessage = recentMessages[recentMessages.length - 1];
  const lastCustomerIndex = recentMessages.map((m) => m.sender).lastIndexOf('customer');
  const isFollowUpToAgentReply = Boolean(
    lastCustomerIndex !== -1 &&
      lastCustomerIndex < recentMessages.length - 1 &&
      (lastMessage?.sender === 'human' || lastMessage?.sender === 'ai')
  );
  const suppressPriceQuote = hasExplicitPriceSuppressionParity(latestCustomerMessage);

  const products = (productsRes.data || []) as Array<{
    id?: string;
    name: string;
    sku: string;
    description: string;
    price: number;
    category?: string;
    availability: string;
    features: string[];
  }>;
  const faqs = (faqsRes.data || []) as Array<{
    id?: string;
    question: string;
    answer: string;
    category: string;
    tags?: string[];
  }>;
  const policies = (policiesRes.data || []) as Array<{
    id?: string;
    title: string;
    slug: string;
    summary: string;
    content: string;
  }>;

  const queryText = [
    latestCustomerMessage,
    ...customerMessages.slice(-2).map((m) => m.text),
  ].join(' ');

  const systemPrompt = buildLiveSystemPrompt({
    requestedTone,
    suppressPriceQuote,
    isFollowUpToAgentReply,
    hasBusinessKnowledge: products.length > 0 || faqs.length > 0 || policies.length > 0,
  });

  const untrustedContext = buildLiveUntrustedContext({
    business: settingsRes.data,
    aiInstructions: instructionsRes.data,
    customerName: String(customerRes.data?.name || conversation.customer_name || 'Customer'),
    customerMemory: customerRes.data?.memory,
    channel: String(conversation.channel || 'web'),
    recentMessages,
    products,
    faqs,
    policies,
    queryText,
  });

  const startTime = Date.now();
  const requestBodyJson = JSON.stringify({
    model: openAiModel,
    temperature: 0.2,
    max_tokens: MAX_OUTPUT_TOKENS,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'yadava_one_ai_draft',
        strict: true,
        schema: {
          type: 'object',
          additionalProperties: false,
          required: [
            'replyText',
            'detectedIntent',
            'intentConfidence',
            'matchedProductNames',
            'matchedFaqQuestions',
            'matchedPolicySlugs',
            'quotedPrices',
            'requiresHumanHandoff',
            'handoffReason',
            'suggestedTasks',
          ],
          properties: {
            replyText: { type: 'string' },
            detectedIntent: {
              type: 'string',
              enum: ['high', 'medium', 'low', 'support', 'complaint'],
            },
            intentConfidence: { type: 'number' },
            matchedProductNames: { type: 'array', items: { type: 'string' } },
            matchedFaqQuestions: { type: 'array', items: { type: 'string' } },
            matchedPolicySlugs: { type: 'array', items: { type: 'string' } },
            quotedPrices: { type: 'array', items: { type: 'number' } },
            requiresHumanHandoff: { type: 'boolean' },
            handoffReason: { type: ['string', 'null'] },
            suggestedTasks: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['title', 'type', 'priority', 'dueDate', 'rationale'],
                properties: {
                  title: { type: 'string' },
                  type: {
                    type: 'string',
                    enum: [
                      'follow_up',
                      'call_customer',
                      'send_quotation',
                      'resolve_complaint',
                      'confirm_booking',
                      'review_customer',
                      'custom',
                    ],
                  },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                  dueDate: { type: ['string', 'null'] },
                  rationale: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: serializeUntrustedContext(untrustedContext),
      },
    ],
  });

  let providerRes: Response;
  try {
    providerRes = await fetchWithBoundedRetry({
      totalTimeoutMs: PROVIDER_TIMEOUT_MS,
      execute: (signal) =>
        fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: requestBodyJson,
        }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse(req, 504, { error: 'AI provider request timed out.' });
    }
    return jsonResponse(req, 502, { error: 'Failed to reach AI provider.' });
  }

  if (providerRes.status === 429) {
    return jsonResponse(req, 429, { error: 'AI provider rate limit exceeded.' });
  }
  if (!providerRes.ok) {
    return jsonResponse(req, 502, { error: 'AI provider returned an error.' });
  }

  let rawContent: string | undefined;
  let usageMetrics: ReturnType<typeof extractOpenAIUsage>;
  try {
    const providerJson = await providerRes.json();
    rawContent = providerJson?.choices?.[0]?.message?.content;
    usageMetrics = extractOpenAIUsage(providerJson?.usage);
  } catch {
    return jsonResponse(req, 502, { error: 'Malformed AI provider response.' });
  }

  if (!rawContent || typeof rawContent !== 'string') {
    return jsonResponse(req, 502, { error: 'AI provider returned empty output.' });
  }

  let draftJson: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(req, 502, { error: 'Invalid AI output structure.' });
    }
    draftJson = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(req, 502, { error: 'AI output was not valid JSON.' });
  }

  const replyText = typeof draftJson.replyText === 'string' ? draftJson.replyText.trim() : '';
  if (
    !replyText ||
    replyText.length > 4000 ||
    typeof draftJson.detectedIntent !== 'string' ||
    !ALLOWED_INTENTS.has(draftJson.detectedIntent) ||
    typeof draftJson.intentConfidence !== 'number' ||
    !Number.isFinite(draftJson.intentConfidence) ||
    draftJson.intentConfidence < 0 ||
    draftJson.intentConfidence > 1 ||
    typeof draftJson.requiresHumanHandoff !== 'boolean'
  ) {
    return jsonResponse(req, 502, { error: 'AI output failed schema validation.' });
  }

  if (hasUnsafeFabricatedCommitment(replyText)) {
    return jsonResponse(req, 502, { error: 'AI output contained an unauthorized commitment claim.' });
  }

  const catalogPrices = new Set<number>(
    products
      .map((p) => Number(p.price))
      .filter((n) => Number.isFinite(n) && n >= 0)
      .map((n) => Number(n.toFixed(2)))
  );

  const rawQuoted = Array.isArray(draftJson.quotedPrices) ? draftJson.quotedPrices : [];
  const verifiedPricesQuoted: number[] = [];
  for (const p of rawQuoted) {
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || !catalogPrices.has(Number(p.toFixed(2)))) {
      return jsonResponse(req, 502, { error: 'AI output quoted an unverified price.' });
    }
    if (!verifiedPricesQuoted.includes(p)) verifiedPricesQuoted.push(p);
  }

  const replyPriceMentions = extractPriceMentions(replyText);
  if (suppressPriceQuote && (verifiedPricesQuoted.length > 0 || replyPriceMentions.length > 0)) {
    return jsonResponse(req, 502, { error: 'AI output leaked price under price suppression.' });
  }
  for (const amt of replyPriceMentions) {
    if (!catalogPrices.has(Number(amt.toFixed(2)))) {
      return jsonResponse(req, 502, { error: 'AI output contained an unverified price amount.' });
    }
  }

  const productSet = new Map(products.map((p) => [p.name.trim().toLowerCase(), p.name]));
  const faqSet = new Map(faqs.map((f) => [f.question.trim().toLowerCase(), f.question]));
  const policySet = new Set(policies.map((p) => p.slug));

  const matchedProductNames = Array.isArray(draftJson.matchedProductNames)
    ? Array.from(
        new Set(
          draftJson.matchedProductNames
            .filter((x): x is string => typeof x === 'string')
            .map((x) => productSet.get(x.trim().toLowerCase()))
            .filter((x): x is string => Boolean(x))
        )
      )
    : [];

  const matchedFaqQuestions = Array.isArray(draftJson.matchedFaqQuestions)
    ? Array.from(
        new Set(
          draftJson.matchedFaqQuestions
            .filter((x): x is string => typeof x === 'string')
            .map((x) => faqSet.get(x.trim().toLowerCase()))
            .filter((x): x is string => Boolean(x))
        )
      )
    : [];

  const matchedPolicySlugs = Array.isArray(draftJson.matchedPolicySlugs)
    ? Array.from(
        new Set(
          draftJson.matchedPolicySlugs
            .filter((x): x is string => typeof x === 'string' && policySet.has(x.trim()))
            .map((x) => x.trim())
        )
      )
    : [];

  const rawTasks = Array.isArray(draftJson.suggestedTasks) ? draftJson.suggestedTasks : [];
  const suggestedTasks = [];
  for (const item of rawTasks.slice(0, 5)) {
    if (!item || typeof item !== 'object') {
      return jsonResponse(req, 502, { error: 'AI output contained invalid suggestedTasks.' });
    }
    const t = item as Record<string, unknown>;
    if (
      typeof t.title !== 'string' ||
      !t.title.trim() ||
      typeof t.type !== 'string' ||
      !ALLOWED_TASK_TYPES.has(t.type) ||
      typeof t.priority !== 'string' ||
      !ALLOWED_PRIORITIES.has(t.priority) ||
      typeof t.rationale !== 'string' ||
      !t.rationale.trim()
    ) {
      return jsonResponse(req, 502, { error: 'AI output contained invalid task fields.' });
    }
    suggestedTasks.push({
      title: t.title.trim().slice(0, 160),
      type: t.type,
      priority: t.priority,
      dueDate: typeof t.dueDate === 'string' ? t.dueDate.trim() || null : null,
      rationale: t.rationale.trim(),
    });
  }

  return jsonResponse(req, 200, {
    conversationId,
    workspaceId,
    requestedTone,
    replyText,
    detectedIntent: draftJson.detectedIntent,
    intentConfidence: Number(draftJson.intentConfidence.toFixed(2)),
    groundedSources: {
      matchedProductNames,
      matchedFaqQuestions,
      matchedPolicySlugs,
      verifiedPricesQuoted: suppressPriceQuote ? [] : verifiedPricesQuoted,
    },
    requiresHumanHandoff: draftJson.requiresHumanHandoff,
    handoffReason:
      typeof draftJson.handoffReason === 'string' && draftJson.handoffReason.trim()
        ? draftJson.handoffReason.trim()
        : undefined,
    suggestedTasks,
    stagedMemory: {},
    telemetry: {
      latencyMs: Date.now() - startTime,
      mode: 'live_llm',
      model: openAiModel,
      ...(usageMetrics ? { usage: usageMetrics } : {}),
    },
  });
});
