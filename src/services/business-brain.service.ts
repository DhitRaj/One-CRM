import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { 
  Product, 
  FAQ, 
  Policy, 
  DocumentItem, 
  AIInstructionConfig, 
  AutomationRule 
} from '../types';

export const businessBrainService = {
  // =========================================================================
  // PRODUCTS
  // =========================================================================
  async getProducts(workspaceId: string): Promise<{ data: Product[]; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('name', { ascending: true });

      if (error) throw error;
      const formatted: Product[] = (data || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        description: p.description || '',
        price: Number(p.price) || 0,
        category: p.category,
        availability: p.availability,
        features: p.features || []
      }));
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createProduct(workspaceId: string, product: Omit<Product, 'id'>): Promise<{ data: Product | null; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: null, error: new Error('Supabase not configured') };
    try {
      const { data, error } = await supabase
        .from('products')
        .insert({
          workspace_id: workspaceId,
          name: product.name,
          sku: product.sku,
          description: product.description,
          price: product.price,
          category: product.category,
          availability: product.availability,
          features: product.features
        })
        .select()
        .single();

      if (error) throw error;
      if (!data) {
        return { data: null, error: new Error('Product creation did not return a persisted record.') };
      }
      return {
        data: {
          id: data.id,
          name: data.name,
          sku: data.sku,
          description: data.description || '',
          price: Number(data.price) || 0,
          category: data.category,
          availability: data.availability,
          features: data.features || []
        },
        error: null
      };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateProduct(workspaceId: string, productId: string, updates: Partial<Product>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const payload: any = {};
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.sku !== undefined) payload.sku = updates.sku;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.price !== undefined) payload.price = updates.price;
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.availability !== undefined) payload.availability = updates.availability;
      if (updates.features !== undefined) payload.features = updates.features;

      if (Object.keys(payload).length === 0) {
        return { error: new Error('No product fields provided to update.') };
      }

      const { data, error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', productId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('Product record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  async deleteProduct(workspaceId: string, productId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { data, error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('Product record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // FAQS
  // =========================================================================
  async getFAQs(workspaceId: string): Promise<{ data: FAQ[]; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    try {
      const { data, error } = await supabase
        .from('faqs')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const formatted: FAQ[] = (data || []).map((f: any) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        category: f.category,
        updatedAt: f.updated_at,
        tags: f.tags || []
      }));
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createFAQ(workspaceId: string, faq: Omit<FAQ, 'id' | 'updatedAt'>): Promise<{ data: FAQ | null; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: null, error: new Error('Supabase not configured') };
    try {
      const { data, error } = await supabase
        .from('faqs')
        .insert({
          workspace_id: workspaceId,
          question: faq.question,
          answer: faq.answer,
          category: faq.category,
          tags: faq.tags
        })
        .select()
        .single();

      if (error) throw error;
      if (!data) {
        return { data: null, error: new Error('FAQ creation did not return a persisted record.') };
      }
      return {
        data: {
          id: data.id,
          question: data.question,
          answer: data.answer,
          category: data.category,
          updatedAt: data.updated_at,
          tags: data.tags || []
        },
        error: null
      };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateFAQ(workspaceId: string, faqId: string, updates: Partial<FAQ>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const payload: any = {};
      if (updates.question !== undefined) payload.question = updates.question;
      if (updates.answer !== undefined) payload.answer = updates.answer;
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.tags !== undefined) payload.tags = updates.tags;

      if (Object.keys(payload).length === 0) {
        return { error: new Error('No FAQ fields provided to update.') };
      }

      const { data, error } = await supabase
        .from('faqs')
        .update(payload)
        .eq('id', faqId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('FAQ record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  async deleteFAQ(workspaceId: string, faqId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { data, error } = await supabase
        .from('faqs')
        .delete()
        .eq('id', faqId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('FAQ record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // POLICIES
  // =========================================================================
  async getPolicies(workspaceId: string): Promise<{ data: Policy[]; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    try {
      const { data, error } = await supabase
        .from('policies')
        .select('*')
        .eq('workspace_id', workspaceId);

      if (error) throw error;
      const formatted: Policy[] = (data || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        summary: p.summary || '',
        content: p.content,
        lastUpdated: p.last_updated
      }));
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async updatePolicy(workspaceId: string, policyIdOrSlug: string, content: string, summary: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const isUUID = policyIdOrSlug.includes('-');
      const query = supabase.from('policies').update({
        content,
        summary,
        last_updated: new Date().toISOString()
      }).eq('workspace_id', workspaceId);

      const { data, error } = isUUID
        ? await query.eq('id', policyIdOrSlug).select('id').maybeSingle()
        : await query.eq('slug', policyIdOrSlug).select('id').maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('Policy record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // DOCUMENTS
  // =========================================================================
  async getDocuments(workspaceId: string): Promise<{ data: DocumentItem[]; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    try {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('upload_date', { ascending: false });

      if (error) throw error;
      const formatted: DocumentItem[] = (data || []).map((d: any) => ({
        id: d.id,
        name: d.name,
        size: d.size,
        type: d.type,
        uploadDate: d.upload_date,
        status: d.status,
        vectorChunks: d.vector_chunks || 0
      }));
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createDocument(workspaceId: string, doc: Omit<DocumentItem, 'id'>): Promise<{ data: DocumentItem | null; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: null, error: new Error('Supabase not configured') };
    try {
      const { data, error } = await supabase
        .from('documents')
        .insert({
          workspace_id: workspaceId,
          name: doc.name,
          size: doc.size,
          type: doc.type,
          status: doc.status,
          vector_chunks: doc.vectorChunks
        })
        .select()
        .single();

      if (error) throw error;
      if (!data) {
        return { data: null, error: new Error('Document creation did not return a persisted record.') };
      }
      return {
        data: {
          id: data.id,
          name: data.name,
          size: data.size,
          type: data.type,
          uploadDate: data.upload_date,
          status: data.status,
          vectorChunks: data.vector_chunks
        },
        error: null
      };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async deleteDocument(workspaceId: string, docId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { error } = await supabase
        .from('documents')
        .delete()
        .eq('id', docId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // AI INSTRUCTIONS
  // =========================================================================
  async getAIInstructions(workspaceId: string): Promise<{ data: AIInstructionConfig | null; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: null, error: null };
    try {
      const { data, error } = await supabase
        .from('ai_instructions')
        .select('*')
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return { data: null, error: null };

      const formatted: AIInstructionConfig = {
        identity: data.identity,
        tone: data.tone,
        generalRules: data.general_rules || [],
        allowedTopics: data.allowed_topics || [],
        forbiddenTopics: data.forbidden_topics || [],
        escalationTriggers: data.escalation_triggers || [],
        autoReplyChannels: data.auto_reply_channels || [],
        responseSpeedSeconds: data.response_speed_seconds || 3
      };
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateAIInstructions(workspaceId: string, updates: Partial<AIInstructionConfig>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const payload: any = {};
      if (updates.identity !== undefined) payload.identity = updates.identity;
      if (updates.tone !== undefined) payload.tone = updates.tone;
      if (updates.generalRules !== undefined) payload.general_rules = updates.generalRules;
      if (updates.allowedTopics !== undefined) payload.allowed_topics = updates.allowedTopics;
      if (updates.forbiddenTopics !== undefined) payload.forbidden_topics = updates.forbiddenTopics;
      if (updates.escalationTriggers !== undefined) payload.escalation_triggers = updates.escalationTriggers;
      if (updates.autoReplyChannels !== undefined) payload.auto_reply_channels = updates.autoReplyChannels;
      if (updates.responseSpeedSeconds !== undefined) payload.response_speed_seconds = updates.responseSpeedSeconds;

      if (Object.keys(payload).length === 0) {
        return { error: new Error('No AI instruction fields provided to update.') };
      }

      const { data, error } = await supabase
        .from('ai_instructions')
        .update(payload)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('AI instructions record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // AUTOMATIONS
  // =========================================================================
  async getAutomations(workspaceId: string): Promise<{ data: AutomationRule[]; error: Error | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    try {
      const { data, error } = await supabase
        .from('automations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('name', { ascending: true });

      if (error) throw error;
      const formatted: AutomationRule[] = (data || []).map((a: any) => ({
        id: a.id,
        name: a.name,
        description: a.description || '',
        trigger: a.trigger,
        action: a.action,
        status: a.status,
        lastRun: a.last_run,
        runsCount: a.runs_count || 0,
        successRate: Number(a.success_rate) || 100,
        recentLogs: []
      }));
      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async toggleAutomation(workspaceId: string, automationId: string, status: 'active' | 'paused'): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { data, error } = await supabase
        .from('automations')
        .update({ status })
        .eq('id', automationId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('Automation record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  // =========================================================================
  // STARTER KNOWLEDGE SEED FUNCTION
  // =========================================================================
  async seedWorkspaceStarterData(workspaceId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { error } = await supabase.rpc('seed_workspace_starter_data', {
        target_workspace_id: workspaceId
      });
      return { error };
    } catch (err: any) {
      return { error: err };
    }
  }
};
