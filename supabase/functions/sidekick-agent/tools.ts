// Phase 2C Read-Only CRM Tool Registry for YADAVA Sidekick.
// Pure TypeScript with zero Deno/Node runtime dependencies so it runs in both
// Supabase Edge Functions (Deno) and Vitest unit/security tests (Node).

import { sanitizeUntrustedText, serializeUntrustedContext } from '../_shared/edge-safety.ts';

export const SIDEKICK_MAX_TOOL_CALLS_PER_RUN = 8;
export const SIDEKICK_MAX_TOOL_OUTPUT_CHARS = 8_000;
export const SIDEKICK_MAX_MEMORY_CHARS = 1_600;
export const SIDEKICK_MAX_MEMORY_DEPTH = 2;
export const SIDEKICK_DEFAULT_PAGE_LIMIT = 20;
export const SIDEKICK_MAX_PAGE_LIMIT = 50;
export const SIDEKICK_DEFAULT_MESSAGES_LIMIT = 30;
export const SIDEKICK_MAX_MESSAGES_LIMIT = 100;
export const SIDEKICK_MAX_PAGE_OFFSET = 1_000;
export const SIDEKICK_MAX_SEARCH_LENGTH = 120;

export type WorkspaceRole = 'owner' | 'admin' | 'agent' | 'viewer';

export type ReadOnlyToolName =
  | 'list_customers'
  | 'get_customer'
  | 'search_conversations'
  | 'get_messages'
  | 'list_tasks'
  | 'list_products'
  | 'search_faqs'
  | 'get_business_settings';

export const READ_ONLY_TOOL_NAMES: readonly ReadOnlyToolName[] = [
  'list_customers',
  'get_customer',
  'search_conversations',
  'get_messages',
  'list_tasks',
  'list_products',
  'search_faqs',
  'get_business_settings',
] as const;

const READ_ONLY_TOOL_SET = new Set<string>(READ_ONLY_TOOL_NAMES);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const WORKSPACE_ROLES = new Set<WorkspaceRole>(['owner', 'admin', 'agent', 'viewer']);
const CUSTOMER_STATUSES = new Set(['lead', 'active', 'churn_risk', 'vip', 'inactive']);
const CUSTOMER_INTENTS = new Set(['high', 'medium', 'low', 'support', 'complaint']);
const CHANNELS = new Set(['whatsapp', 'call', 'instagram', 'facebook', 'web', 'email']);
const CONVERSATION_STATUSES = new Set([
  'open',
  'needs_attention',
  'resolved',
  'ai_handled',
  'human_required',
]);
const PRIORITIES = new Set(['high', 'medium', 'low']);
const TASK_STATUSES = new Set(['pending', 'in_progress', 'completed']);
const TASK_TYPES = new Set([
  'follow_up',
  'call_customer',
  'send_quotation',
  'resolve_complaint',
  'confirm_booking',
  'review_customer',
  'custom',
]);
const PRODUCT_AVAILABILITY = new Set(['in_stock', 'low_stock', 'out_of_stock', 'preorder']);

// Reject PostgREST filter syntax injection attempts (e.g. "foo,id.eq.1" or "(id.gt.0)")
const MALICIOUS_FILTER_PATTERN =
  /([()]|,\s*[a-zA-Z_][a-zA-Z0-9_]*\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|or|and|not)\.)/i;

// Minimal structural interface compatible with @supabase/supabase-js PostgrestFilterBuilder
// without importing Deno/ESM dependencies into pure TypeScript.
export interface SupabaseQueryResult<T = Record<string, unknown>> {
  data: T | null;
  error: { message?: string; code?: string } | null;
}

export interface SupabaseFilterBuilder {
  select(columns: string): SupabaseFilterBuilder;
  eq(column: string, value: unknown): SupabaseFilterBuilder;
  ilike(column: string, pattern: string): SupabaseFilterBuilder;
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): SupabaseFilterBuilder;
  range(from: number, to: number): SupabaseFilterBuilder;
  limit(count: number): SupabaseFilterBuilder;
  maybeSingle(): Promise<SupabaseQueryResult<Record<string, unknown>>>;
  then<TResult1 = SupabaseQueryResult<Record<string, unknown>[]>>(
    onfulfilled?: ((value: SupabaseQueryResult<Record<string, unknown>[]>) => TResult1 | PromiseLike<TResult1>) | null
  ): Promise<TResult1>;
}

export interface SupabaseUserClient {
  from(table: string): SupabaseFilterBuilder;
}

export interface ToolExecutionContext {
  supabaseUser: SupabaseUserClient;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

export interface ToolSuccessResult {
  ok: true;
  toolName: ReadOnlyToolName;
  data: Record<string, unknown>;
  rowCount: number;
  truncated: boolean;
  serializedForModel: string;
}

export interface ToolErrorResult {
  ok: false;
  toolName: string;
  code: 'UNKNOWN_TOOL' | 'INVALID_INPUT' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'QUERY_FAILED';
  error: string;
}

export type ToolExecutionResult = ToolSuccessResult | ToolErrorResult;

export interface ToolJsonSchema {
  name: ReadOnlyToolName;
  description: string;
  parameters: {
    type: 'object';
    additionalProperties: false;
    properties: Record<string, Record<string, unknown>>;
    required?: string[];
  };
}

export const SIDEKICK_TOOL_SCHEMAS: Record<ReadOnlyToolName, ToolJsonSchema> = {
  list_customers: {
    name: 'list_customers',
    description: 'List CRM customers in the authorized workspace without raw email/phone PII.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        status: { type: 'string', enum: Array.from(CUSTOMER_STATUSES) },
        intent: { type: 'string', enum: Array.from(CUSTOMER_INTENTS) },
        sourceChannel: { type: 'string', enum: Array.from(CHANNELS) },
        search: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_PAGE_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  get_customer: {
    name: 'get_customer',
    description: 'Get a single CRM customer profile and recent notes by customer UUID.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['customerId'],
      properties: {
        customerId: { type: 'string', format: 'uuid' },
      },
    },
  },
  search_conversations: {
    name: 'search_conversations',
    description: 'Search CRM conversations in the authorized workspace without raw contact PII.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        customerId: { type: 'string', format: 'uuid' },
        status: { type: 'string', enum: Array.from(CONVERSATION_STATUSES) },
        priority: { type: 'string', enum: Array.from(PRIORITIES) },
        channel: { type: 'string', enum: Array.from(CHANNELS) },
        unreadOnly: { type: 'boolean' },
        search: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_PAGE_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  get_messages: {
    name: 'get_messages',
    description: 'Fetch paginated messages for a conversation in the authorized workspace.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['conversationId'],
      properties: {
        conversationId: { type: 'string', format: 'uuid' },
        includeInternal: { type: 'boolean' },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_MESSAGES_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  list_tasks: {
    name: 'list_tasks',
    description: 'List CRM tasks in the authorized workspace.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        status: { type: 'string', enum: Array.from(TASK_STATUSES) },
        priority: { type: 'string', enum: Array.from(PRIORITIES) },
        type: { type: 'string', enum: Array.from(TASK_TYPES) },
        customerId: { type: 'string', format: 'uuid' },
        assignedUser: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_PAGE_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  list_products: {
    name: 'list_products',
    description: 'List products in the authorized workspace catalog.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        category: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        availability: { type: 'string', enum: Array.from(PRODUCT_AVAILABILITY) },
        search: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_PAGE_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  search_faqs: {
    name: 'search_faqs',
    description: 'Search workspace FAQs by category or question text.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        category: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        search: { type: 'string', maxLength: SIDEKICK_MAX_SEARCH_LENGTH },
        limit: { type: 'integer', minimum: 1, maximum: SIDEKICK_MAX_PAGE_LIMIT },
        offset: { type: 'integer', minimum: 0, maximum: SIDEKICK_MAX_PAGE_OFFSET },
      },
    },
  },
  get_business_settings: {
    name: 'get_business_settings',
    description: 'Read business settings for the authorized workspace.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
};

export function isReadOnlyToolName(name: unknown): name is ReadOnlyToolName {
  return typeof name === 'string' && READ_ONLY_TOOL_SET.has(name);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function assertPlainObject(
  raw: unknown,
  allowedKeys: ReadonlySet<string>
): { ok: true; obj: Record<string, unknown> } | { ok: false; error: string } {
  if (raw === undefined) {
    return { ok: true, obj: {} };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Tool arguments must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, error: `Unsupported tool argument: ${key}.` };
    }
  }
  return { ok: true, obj };
}

function validateEnum(
  value: unknown,
  allowed: ReadonlySet<string>,
  fieldName: string
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  if (value === undefined) return { ok: true, value: undefined };
  if (typeof value !== 'string' || !allowed.has(value)) {
    return { ok: false, error: `Invalid ${fieldName}.` };
  }
  return { ok: true, value };
}

function validatePagination(
  obj: Record<string, unknown>,
  defaultLimit: number,
  maxLimit: number
): { ok: true; limit: number; offset: number } | { ok: false; error: string } {
  let limit = defaultLimit;
  let offset = 0;

  if (obj.limit !== undefined) {
    if (
      typeof obj.limit !== 'number' ||
      !Number.isInteger(obj.limit) ||
      obj.limit < 1 ||
      obj.limit > maxLimit
    ) {
      return { ok: false, error: `limit must be an integer between 1 and ${maxLimit}.` };
    }
    limit = obj.limit;
  }

  if (obj.offset !== undefined) {
    if (
      typeof obj.offset !== 'number' ||
      !Number.isInteger(obj.offset) ||
      obj.offset < 0 ||
      obj.offset > SIDEKICK_MAX_PAGE_OFFSET
    ) {
      return {
        ok: false,
        error: `offset must be an integer between 0 and ${SIDEKICK_MAX_PAGE_OFFSET}.`,
      };
    }
    offset = obj.offset;
  }

  return { ok: true, limit, offset };
}

export function validateAndEscapeSearchTerm(
  raw: unknown,
  fieldName = 'search'
): { ok: true; value: string | undefined; escapedPattern: string | undefined } | { ok: false; error: string } {
  if (raw === undefined) {
    return { ok: true, value: undefined, escapedPattern: undefined };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${fieldName} must be a string.` };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: undefined, escapedPattern: undefined };
  }
  if (trimmed.length > SIDEKICK_MAX_SEARCH_LENGTH) {
    return {
      ok: false,
      error: `${fieldName} must be at most ${SIDEKICK_MAX_SEARCH_LENGTH} characters.`,
    };
  }
  if (trimmed.includes(String.fromCharCode(0)) || MALICIOUS_FILTER_PATTERN.test(trimmed)) {
    return { ok: false, error: `${fieldName} contains disallowed filter syntax.` };
  }

  // Escape LIKE/ILIKE wildcards and backslashes
  const escaped = trimmed.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  return { ok: true, value: trimmed, escapedPattern: `%${escaped}%` };
}

export function maskEmail(email: unknown): string | null {
  if (typeof email !== 'string' || !email.includes('@')) return null;
  const [local, domain] = email.split('@');
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function maskPhone(phone: unknown): string | null {
  if (typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '***';
  return `***${digits.slice(-4)}`;
}

const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\bsk-[A-Za-z0-9_-]{12,}/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]{4,})?/g,
  /\b(?:password|passwd|secret|api_?key|access_?token)\s*[:=]\s*\S+/gi,
];

function redactSensitiveText(text: string): string {
  let out = text;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    out = out.replace(pattern, '[REDACTED]');
  }
  return out;
}

function sanitizeString(value: unknown, maxLen = 600): string | null {
  if (typeof value !== 'string') return null;
  const clean = redactSensitiveText(sanitizeUntrustedText(value.trim()));
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}...` : clean;
}

function sanitizeStringArray(value: unknown, maxItems = 12, maxItemLen = 64, depth = 0): string[] {
  if (depth >= SIDEKICK_MAX_MEMORY_DEPTH || !Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .filter((v): v is string => typeof v === 'string')
    .map((v) => redactSensitiveText(sanitizeUntrustedText(v.trim())).slice(0, maxItemLen))
    .filter(Boolean);
}

export interface RoleToolPermissions {
  canViewCustomerContactPii: boolean;
  canViewCustomerMemory: boolean;
  canViewQuarantinedCommitments: boolean;
  canViewInternalMessages: boolean;
  canViewBusinessContactInfo: boolean;
}

export function getRoleToolPermissions(role: WorkspaceRole): RoleToolPermissions {
  switch (role) {
    case 'owner':
    case 'admin':
      return {
        canViewCustomerContactPii: true,
        canViewCustomerMemory: true,
        canViewQuarantinedCommitments: true,
        canViewInternalMessages: true,
        canViewBusinessContactInfo: true,
      };
    case 'agent':
      return {
        canViewCustomerContactPii: true,
        canViewCustomerMemory: true,
        canViewQuarantinedCommitments: false,
        canViewInternalMessages: true,
        canViewBusinessContactInfo: true,
      };
    case 'viewer':
    default:
      return {
        canViewCustomerContactPii: false,
        canViewCustomerMemory: false,
        canViewQuarantinedCommitments: false,
        canViewInternalMessages: false,
        canViewBusinessContactInfo: false,
      };
  }
}

// Strict allowlist matching src/types/index.ts CustomerMemory
export function sanitizeCustomerMemory(
  memory: unknown,
  role: WorkspaceRole
): Record<string, unknown> | null {
  const perms = getRoleToolPermissions(role);
  if (!perms.canViewCustomerMemory) return null;
  if (!memory || typeof memory !== 'object' || Array.isArray(memory)) return null;

  const raw = memory as Record<string, unknown>;
  const safe: Record<string, unknown> = {};

  const preferences = sanitizeStringArray(raw.preferences, 6, 160, 1);
  if (preferences.length > 0) safe.preferences = preferences;

  const productsInterested = sanitizeStringArray(raw.productsInterested, 6, 120, 1);
  if (productsInterested.length > 0) safe.productsInterested = productsInterested;

  const previousQuestions = sanitizeStringArray(raw.previousQuestions, 5, 180, 1);
  if (previousQuestions.length > 0) safe.previousQuestions = previousQuestions;

  const outstandingIssues = sanitizeStringArray(raw.outstandingIssues, 5, 180, 1);
  if (outstandingIssues.length > 0) safe.outstandingIssues = outstandingIssues;

  const lastSummary = sanitizeString(raw.lastSummary, 300);
  if (lastSummary) safe.lastSummary = lastSummary;

  if (perms.canViewQuarantinedCommitments) {
    const commitments = sanitizeStringArray(raw.commitments, 5, 160, 1);
    if (commitments.length > 0) safe.commitments = commitments;
  }

  if (Object.keys(safe).length === 0) return null;

  // Enforce strict serialized memory size limit
  if (JSON.stringify(safe).length > SIDEKICK_MAX_MEMORY_CHARS) {
    const bounded: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(safe)) {
      bounded[k] = v;
      if (JSON.stringify(bounded).length > SIDEKICK_MAX_MEMORY_CHARS) {
        delete bounded[k];
        break;
      }
    }
    return Object.keys(bounded).length > 0 ? bounded : null;
  }

  return safe;
}

export function sanitizeToolArgsForLog(
  toolName: ReadOnlyToolName,
  args: Record<string, unknown>
): Record<string, unknown> {
  const safe: Record<string, unknown> = { toolName };
  for (const [key, val] of Object.entries(args)) {
    if (typeof val === 'string') {
      safe[key] = sanitizeUntrustedText(val).slice(0, 80);
    } else if (typeof val === 'number' || typeof val === 'boolean') {
      safe[key] = val;
    }
  }
  return safe;
}

export function redactToolResultForLog(result: ToolExecutionResult): Record<string, unknown> {
  if (!result.ok) {
    return {
      ok: false,
      toolName: result.toolName,
      code: result.code,
      error: result.error,
    };
  }
  return {
    ok: true,
    toolName: result.toolName,
    rowCount: result.rowCount,
    truncated: result.truncated,
    // Never store raw CRM records or PII in agent_steps logs
    outputChars: result.serializedForModel.length,
  };
}

function serializeCrmToolOutput(
  toolName: ReadOnlyToolName,
  payload: Record<string, unknown>
): { serialized: string; truncated: boolean } {
  const full = serializeUntrustedContext({ toolName, ...payload });
  if (full.length <= SIDEKICK_MAX_TOOL_OUTPUT_CHARS) {
    return { serialized: full, truncated: false };
  }

  const innerOverhead = '<untrusted_context>\n\n</untrusted_context>'.length;
  const maxInner = Math.max(200, SIDEKICK_MAX_TOOL_OUTPUT_CHARS - innerOverhead - 40);
  const rawJson = sanitizeUntrustedText(JSON.stringify({ toolName, ...payload }));
  const truncatedJson = `${rawJson.slice(0, maxInner)}...[TRUNCATED]`;
  return {
    serialized: `<untrusted_context>\n${truncatedJson}\n</untrusted_context>`,
    truncated: true,
  };
}

function formatSuccess(
  toolName: ReadOnlyToolName,
  data: Record<string, unknown>,
  rowCount: number
): ToolSuccessResult {
  const { serialized, truncated } = serializeCrmToolOutput(toolName, data);
  return {
    ok: true,
    toolName,
    data,
    rowCount,
    truncated,
    serializedForModel: serialized,
  };
}

export async function executeReadOnlyTool(
  ctx: ToolExecutionContext,
  rawToolName: unknown,
  rawArgs: unknown
): Promise<ToolExecutionResult> {
  if (!isReadOnlyToolName(rawToolName)) {
    return {
      ok: false,
      toolName: String(rawToolName ?? ''),
      code: 'UNKNOWN_TOOL',
      error: `Tool "${String(rawToolName ?? '')}" is not in the read-only allowlist.`,
    };
  }

  if (!isUuid(ctx.workspaceId) || !isUuid(ctx.userId) || !WORKSPACE_ROLES.has(ctx.role)) {
    return {
      ok: false,
      toolName: rawToolName,
      code: 'UNAUTHORIZED',
      error: 'Invalid or unverified workspace authorization context.',
    };
  }

  const toolName = rawToolName;

  switch (toolName) {
    case 'list_customers': {
      const objCheck = assertPlainObject(
        rawArgs,
        new Set(['status', 'intent', 'sourceChannel', 'search', 'limit', 'offset'])
      );
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      const status = validateEnum(obj.status, CUSTOMER_STATUSES, 'status');
      if (!status.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: status.error };
      const intent = validateEnum(obj.intent, CUSTOMER_INTENTS, 'intent');
      if (!intent.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: intent.error };
      const sourceChannel = validateEnum(obj.sourceChannel, CHANNELS, 'sourceChannel');
      if (!sourceChannel.ok) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: sourceChannel.error };
      }
      const search = validateAndEscapeSearchTerm(obj.search, 'search');
      if (!search.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: search.error };
      const page = validatePagination(obj, SIDEKICK_DEFAULT_PAGE_LIMIT, SIDEKICK_MAX_PAGE_LIMIT);
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      // Explicitly omit email, phone, and memory JSONB in list view
      let query = ctx.supabaseUser
        .from('customers')
        .select(
          'id, name, company, source_channel, status, intent, assigned_to, tags, created_at, last_interaction'
        )
        .eq('workspace_id', ctx.workspaceId);

      if (status.value) query = query.eq('status', status.value);
      if (intent.value) query = query.eq('intent', intent.value);
      if (sourceChannel.value) query = query.eq('source_channel', sourceChannel.value);
      if (search.escapedPattern) query = query.ilike('name', search.escapedPattern);

      const { data, error } = await query
        .order('last_interaction', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to list customers.' };
      }

      const rows = Array.isArray(data) ? data : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        name: sanitizeString(r.name, 140),
        company: sanitizeString(r.company, 140),
        sourceChannel: r.source_channel,
        status: r.status,
        intent: r.intent,
        assignedTo: sanitizeString(r.assigned_to, 100),
        tags: sanitizeStringArray(r.tags),
        createdAt: r.created_at,
        lastInteraction: r.last_interaction,
      }));

      return formatSuccess(toolName, { customers: sanitizedRows }, sanitizedRows.length);
    }

    case 'get_customer': {
      const objCheck = assertPlainObject(rawArgs, new Set(['customerId']));
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      if (!isUuid(objCheck.obj.customerId)) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: 'Invalid customerId.' };
      }
      const customerId = objCheck.obj.customerId;

      const { data: customer, error: custErr } = await ctx.supabaseUser
        .from('customers')
        .select(
          'id, name, email, phone, company, source_channel, status, intent, assigned_to, tags, memory, created_at, last_interaction'
        )
        .eq('workspace_id', ctx.workspaceId)
        .eq('id', customerId)
        .maybeSingle();

      if (custErr) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to fetch customer.' };
      }
      if (!customer) {
        return { ok: false, toolName, code: 'NOT_FOUND', error: 'Customer not found.' };
      }

      const { data: notesData, error: notesErr } = await ctx.supabaseUser
        .from('customer_notes')
        .select('id, author, text, created_at')
        .eq('workspace_id', ctx.workspaceId)
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (notesErr) {
        return {
          ok: false,
          toolName,
          code: 'QUERY_FAILED',
          error: 'Unable to fetch customer notes.',
        };
      }

      const perms = getRoleToolPermissions(ctx.role);
      const notes = (Array.isArray(notesData) ? notesData : []).map((n) => ({
        id: n.id,
        author: sanitizeString(n.author, 100),
        text: sanitizeString(n.text, 500),
        createdAt: n.created_at,
      }));

      const sanitizedCustomer = {
        id: customer.id,
        name: sanitizeString(customer.name, 140),
        email: perms.canViewCustomerContactPii
          ? sanitizeString(customer.email, 160)
          : maskEmail(customer.email),
        phone: perms.canViewCustomerContactPii
          ? sanitizeString(customer.phone, 40)
          : maskPhone(customer.phone),
        company: sanitizeString(customer.company, 140),
        sourceChannel: customer.source_channel,
        status: customer.status,
        intent: customer.intent,
        assignedTo: sanitizeString(customer.assigned_to, 100),
        tags: sanitizeStringArray(customer.tags),
        memory: sanitizeCustomerMemory(customer.memory, ctx.role),
        createdAt: customer.created_at,
        lastInteraction: customer.last_interaction,
        notes,
      };

      return formatSuccess(toolName, { customer: sanitizedCustomer }, 1);
    }

    case 'search_conversations': {
      const objCheck = assertPlainObject(
        rawArgs,
        new Set(['customerId', 'status', 'priority', 'channel', 'unreadOnly', 'search', 'limit', 'offset'])
      );
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      if (obj.customerId !== undefined && !isUuid(obj.customerId)) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: 'Invalid customerId.' };
      }
      const status = validateEnum(obj.status, CONVERSATION_STATUSES, 'status');
      if (!status.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: status.error };
      const priority = validateEnum(obj.priority, PRIORITIES, 'priority');
      if (!priority.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: priority.error };
      const channel = validateEnum(obj.channel, CHANNELS, 'channel');
      if (!channel.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: channel.error };
      if (obj.unreadOnly !== undefined && typeof obj.unreadOnly !== 'boolean') {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: 'unreadOnly must be a boolean.' };
      }
      const search = validateAndEscapeSearchTerm(obj.search, 'search');
      if (!search.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: search.error };
      const page = validatePagination(obj, SIDEKICK_DEFAULT_PAGE_LIMIT, SIDEKICK_MAX_PAGE_LIMIT);
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      // Explicitly omit customer_phone and customer_email
      let query = ctx.supabaseUser
        .from('conversations')
        .select(
          'id, customer_id, customer_name, channel, status, priority, last_message_text, last_message_timestamp, unread, intent, updated_at'
        )
        .eq('workspace_id', ctx.workspaceId);

      if (obj.customerId) query = query.eq('customer_id', obj.customerId);
      if (status.value) query = query.eq('status', status.value);
      if (priority.value) query = query.eq('priority', priority.value);
      if (channel.value) query = query.eq('channel', channel.value);
      if (obj.unreadOnly === true) query = query.eq('unread', true);
      if (search.escapedPattern) query = query.ilike('customer_name', search.escapedPattern);

      const { data, error } = await query
        .order('last_message_timestamp', { ascending: false, nullsFirst: false })
        .order('updated_at', { ascending: false })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return {
          ok: false,
          toolName,
          code: 'QUERY_FAILED',
          error: 'Unable to search conversations.',
        };
      }

      const rows = Array.isArray(data) ? data : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        customerId: r.customer_id,
        customerName: sanitizeString(r.customer_name, 140),
        channel: r.channel,
        status: r.status,
        priority: r.priority,
        lastMessageText: sanitizeString(r.last_message_text, 240),
        lastMessageTimestamp: r.last_message_timestamp,
        unread: Boolean(r.unread),
        intent: sanitizeString(r.intent, 64),
        updatedAt: r.updated_at,
      }));

      return formatSuccess(toolName, { conversations: sanitizedRows }, sanitizedRows.length);
    }

    case 'get_messages': {
      const objCheck = assertPlainObject(
        rawArgs,
        new Set(['conversationId', 'includeInternal', 'limit', 'offset'])
      );
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      if (!isUuid(obj.conversationId)) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: 'Invalid conversationId.' };
      }
      if (obj.includeInternal !== undefined && typeof obj.includeInternal !== 'boolean') {
        return {
          ok: false,
          toolName,
          code: 'INVALID_INPUT',
          error: 'includeInternal must be a boolean.',
        };
      }

      const includeInternal = obj.includeInternal === true;
      const perms = getRoleToolPermissions(ctx.role);
      if (includeInternal && !perms.canViewInternalMessages) {
        return {
          ok: false,
          toolName,
          code: 'FORBIDDEN',
          error: 'Viewer role is not authorized to read internal messages.',
        };
      }

      const page = validatePagination(
        obj,
        SIDEKICK_DEFAULT_MESSAGES_LIMIT,
        SIDEKICK_MAX_MESSAGES_LIMIT
      );
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      let query = ctx.supabaseUser
        .from('messages')
        .select(
          'id, conversation_id, sender, sender_name, text, timestamp, channel, tone, is_internal, is_call_audio, call_duration, created_at'
        )
        .eq('workspace_id', ctx.workspaceId)
        .eq('conversation_id', obj.conversationId);

      if (!includeInternal) {
        query = query.eq('is_internal', false);
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to fetch messages.' };
      }

      const rows = Array.isArray(data) ? [...data].reverse() : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        conversationId: r.conversation_id,
        sender: r.sender,
        senderName: sanitizeString(r.sender_name, 100),
        text: sanitizeString(r.text, 800),
        timestamp: r.timestamp,
        channel: r.channel,
        tone: sanitizeString(r.tone, 48),
        isInternal: Boolean(r.is_internal),
        isCallAudio: Boolean(r.is_call_audio),
        callDuration: r.call_duration ?? null,
        createdAt: r.created_at,
      }));

      return formatSuccess(toolName, { messages: sanitizedRows }, sanitizedRows.length);
    }

    case 'list_tasks': {
      const objCheck = assertPlainObject(
        rawArgs,
        new Set(['status', 'priority', 'type', 'customerId', 'assignedUser', 'limit', 'offset'])
      );
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      const status = validateEnum(obj.status, TASK_STATUSES, 'status');
      if (!status.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: status.error };
      const priority = validateEnum(obj.priority, PRIORITIES, 'priority');
      if (!priority.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: priority.error };
      const type = validateEnum(obj.type, TASK_TYPES, 'type');
      if (!type.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: type.error };
      if (obj.customerId !== undefined && !isUuid(obj.customerId)) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: 'Invalid customerId.' };
      }
      const assignedUser = validateAndEscapeSearchTerm(obj.assignedUser, 'assignedUser');
      if (!assignedUser.ok) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: assignedUser.error };
      }
      const page = validatePagination(obj, SIDEKICK_DEFAULT_PAGE_LIMIT, SIDEKICK_MAX_PAGE_LIMIT);
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      let query = ctx.supabaseUser
        .from('tasks')
        .select(
          'id, title, customer_id, customer_name, type, priority, due_date, status, assigned_user, conversation_id, created_at, updated_at'
        )
        .eq('workspace_id', ctx.workspaceId);

      if (status.value) query = query.eq('status', status.value);
      if (priority.value) query = query.eq('priority', priority.value);
      if (type.value) query = query.eq('type', type.value);
      if (obj.customerId) query = query.eq('customer_id', obj.customerId);
      if (assignedUser.value) query = query.eq('assigned_user', assignedUser.value);

      const { data, error } = await query
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to list tasks.' };
      }

      const rows = Array.isArray(data) ? data : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        title: sanitizeString(r.title, 200),
        customerId: r.customer_id,
        customerName: sanitizeString(r.customer_name, 140),
        type: r.type,
        priority: r.priority,
        dueDate: r.due_date,
        status: r.status,
        assignedUser: sanitizeString(r.assigned_user, 100),
        conversationId: r.conversation_id,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

      return formatSuccess(toolName, { tasks: sanitizedRows }, sanitizedRows.length);
    }

    case 'list_products': {
      const objCheck = assertPlainObject(
        rawArgs,
        new Set(['category', 'availability', 'search', 'limit', 'offset'])
      );
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      const category = validateAndEscapeSearchTerm(obj.category, 'category');
      if (!category.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: category.error };
      const availability = validateEnum(obj.availability, PRODUCT_AVAILABILITY, 'availability');
      if (!availability.ok) {
        return { ok: false, toolName, code: 'INVALID_INPUT', error: availability.error };
      }
      const search = validateAndEscapeSearchTerm(obj.search, 'search');
      if (!search.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: search.error };
      const page = validatePagination(obj, SIDEKICK_DEFAULT_PAGE_LIMIT, SIDEKICK_MAX_PAGE_LIMIT);
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      let query = ctx.supabaseUser
        .from('products')
        .select('id, name, sku, description, price, category, availability, features, updated_at')
        .eq('workspace_id', ctx.workspaceId);

      if (category.value) query = query.eq('category', category.value);
      if (availability.value) query = query.eq('availability', availability.value);
      if (search.escapedPattern) query = query.ilike('name', search.escapedPattern);

      const { data, error } = await query
        .order('name', { ascending: true })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to list products.' };
      }

      const rows = Array.isArray(data) ? data : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        name: sanitizeString(r.name, 160),
        sku: sanitizeString(r.sku, 80),
        description: sanitizeString(r.description, 500),
        price: r.price,
        category: sanitizeString(r.category, 100),
        availability: r.availability,
        features: sanitizeStringArray(r.features, 10, 100),
        updatedAt: r.updated_at,
      }));

      return formatSuccess(toolName, { products: sanitizedRows }, sanitizedRows.length);
    }

    case 'search_faqs': {
      const objCheck = assertPlainObject(rawArgs, new Set(['category', 'search', 'limit', 'offset']));
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };
      const obj = objCheck.obj;

      const category = validateAndEscapeSearchTerm(obj.category, 'category');
      if (!category.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: category.error };
      const search = validateAndEscapeSearchTerm(obj.search, 'search');
      if (!search.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: search.error };
      const page = validatePagination(obj, SIDEKICK_DEFAULT_PAGE_LIMIT, SIDEKICK_MAX_PAGE_LIMIT);
      if (!page.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: page.error };

      let query = ctx.supabaseUser
        .from('faqs')
        .select('id, question, answer, category, tags, updated_at')
        .eq('workspace_id', ctx.workspaceId);

      if (category.value) query = query.eq('category', category.value);
      if (search.escapedPattern) query = query.ilike('question', search.escapedPattern);

      const { data, error } = await query
        .order('updated_at', { ascending: false })
        .range(page.offset, page.offset + page.limit - 1);

      if (error) {
        return { ok: false, toolName, code: 'QUERY_FAILED', error: 'Unable to search FAQs.' };
      }

      const rows = Array.isArray(data) ? data : [];
      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        question: sanitizeString(r.question, 300),
        answer: sanitizeString(r.answer, 800),
        category: sanitizeString(r.category, 100),
        tags: sanitizeStringArray(r.tags),
        updatedAt: r.updated_at,
      }));

      return formatSuccess(toolName, { faqs: sanitizedRows }, sanitizedRows.length);
    }

    case 'get_business_settings': {
      const objCheck = assertPlainObject(rawArgs, new Set());
      if (!objCheck.ok) return { ok: false, toolName, code: 'INVALID_INPUT', error: objCheck.error };

      const { data: settings, error } = await ctx.supabaseUser
        .from('business_settings')
        .select(
          'id, name, tagline, description, industry, hours, email, phone, address, website, timezone, updated_at'
        )
        .eq('workspace_id', ctx.workspaceId)
        .maybeSingle();

      if (error) {
        return {
          ok: false,
          toolName,
          code: 'QUERY_FAILED',
          error: 'Unable to fetch business settings.',
        };
      }

      if (!settings) {
        return formatSuccess(toolName, { businessSettings: null }, 0);
      }

      const perms = getRoleToolPermissions(ctx.role);
      const sanitizedSettings = {
        id: settings.id,
        name: sanitizeString(settings.name, 160),
        tagline: sanitizeString(settings.tagline, 200),
        description: sanitizeString(settings.description, 600),
        industry: sanitizeString(settings.industry, 100),
        hours: sanitizeString(settings.hours, 200),
        email: perms.canViewBusinessContactInfo
          ? sanitizeString(settings.email, 160)
          : maskEmail(settings.email),
        phone: perms.canViewBusinessContactInfo
          ? sanitizeString(settings.phone, 40)
          : maskPhone(settings.phone),
        address: perms.canViewBusinessContactInfo
          ? sanitizeString(settings.address, 240)
          : null,
        website: sanitizeString(settings.website, 200),
        timezone: sanitizeString(settings.timezone, 64),
        updatedAt: settings.updated_at,
      };

      return formatSuccess(toolName, { businessSettings: sanitizedSettings }, 1);
    }
  }
}
