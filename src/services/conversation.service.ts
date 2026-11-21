import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Conversation, Message, ConversationStatus, PriorityLevel } from '../types';

export const conversationService = {
  async getConversations(workspaceId: string): Promise<{ data: Conversation[]; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: [], error: null };
    }

    try {
      const { data: convRows, error: convError } = await supabase
        .from('conversations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('last_message_timestamp', { ascending: false });

      if (convError) throw convError;

      const convIds = (convRows || []).map((c: any) => c.id);

      // Fetch messages for these conversations
      let messagesMap: Record<string, Message[]> = {};
      if (convIds.length > 0) {
        const { data: msgRows, error: msgError } = await supabase
          .from('messages')
          .select('*')
          .in('conversation_id', convIds)
          .order('timestamp', { ascending: true });

        if (msgError) throw msgError;

        (msgRows || []).forEach((m: any) => {
          if (!messagesMap[m.conversation_id]) messagesMap[m.conversation_id] = [];
          messagesMap[m.conversation_id].push({
            id: m.id,
            conversationId: m.conversation_id,
            sender: m.sender,
            senderName: m.sender_name,
            text: m.text,
            timestamp: m.timestamp,
            channel: m.channel,
            tone: m.tone,
            isInternal: m.is_internal,
            isCallAudio: m.is_call_audio,
            callDuration: m.call_duration
          });
        });
      }

      const formatted: Conversation[] = (convRows || []).map((c: any) => ({
        id: c.id,
        customerId: c.customer_id || '',
        customerName: c.customer_name,
        customerAvatar: c.customer_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        customerPhone: c.customer_phone,
        customerEmail: c.customer_email,
        channel: c.channel,
        status: c.status,
        priority: c.priority,
        lastMessageText: c.last_message_text,
        lastMessageTimestamp: c.last_message_timestamp,
        unread: c.unread,
        intent: c.intent,
        messages: messagesMap[c.id] || []
      }));

      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async sendMessage(
    workspaceId: string, 
    conversationId: string, 
    message: Omit<Message, 'id' | 'conversationId'>
  ): Promise<{ data: Message | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }

    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          workspace_id: workspaceId,
          conversation_id: conversationId,
          sender: message.sender,
          sender_name: message.senderName,
          text: message.text,
          timestamp: message.timestamp,
          channel: message.channel,
          tone: message.tone,
          is_internal: Boolean(message.isInternal),
          is_call_audio: Boolean(message.isCallAudio),
          call_duration: message.callDuration
        })
        .select()
        .single();

      if (error) throw error;

      // Note: Triggers automatically update the conversation's last_message_text and timestamp
      const createdMessage: Message = {
        id: data.id,
        conversationId: data.conversation_id,
        sender: data.sender,
        senderName: data.sender_name,
        text: data.text,
        timestamp: data.timestamp,
        channel: data.channel,
        tone: data.tone,
        isInternal: data.is_internal,
        isCallAudio: data.is_call_audio,
        callDuration: data.call_duration
      };

      return { data: createdMessage, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateConversationStatus(workspaceId: string, conversationId: string, status: ConversationStatus): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase
        .from('conversations')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async toggleConversationPriority(workspaceId: string, conversationId: string, priority: PriorityLevel): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase
        .from('conversations')
        .update({ priority, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async markConversationRead(workspaceId: string, conversationId: string, unread: boolean): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase
        .from('conversations')
        .update({ unread, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  }
};
