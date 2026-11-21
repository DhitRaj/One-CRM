import { isSupabaseConfigured } from '../lib/supabase';
import { customerService } from './customer.service';
import { taskService } from './task.service';
import { businessBrainService } from './business-brain.service';
import type { Customer, Task, Product, FAQ } from '../types';

export interface LocalDataSummary {
  customersCount: number;
  tasksCount: number;
  productsCount: number;
  faqsCount: number;
  hasLocalData: boolean;
}

export const syncService = {
  getLocalDataSummary(): LocalDataSummary {
    try {
      const customers = JSON.parse(localStorage.getItem('nexora_customers') || '[]');
      const tasks = JSON.parse(localStorage.getItem('nexora_tasks') || '[]');
      const products = JSON.parse(localStorage.getItem('nexora_products') || '[]');
      const faqs = JSON.parse(localStorage.getItem('nexora_faqs') || '[]');

      return {
        customersCount: customers.length,
        tasksCount: tasks.length,
        productsCount: products.length,
        faqsCount: faqs.length,
        hasLocalData: Boolean(customers.length || tasks.length || products.length || faqs.length)
      };
    } catch {
      return {
        customersCount: 0,
        tasksCount: 0,
        productsCount: 0,
        faqsCount: 0,
        hasLocalData: false
      };
    }
  },

  /**
   * Safely imports local storage items into a specified Supabase workspace.
   * Compares against existing workspace records to prevent duplicate insertion.
   */
  async importLocalDataToWorkspace(workspaceId: string): Promise<{
    importedCustomers: number;
    importedTasks: number;
    importedProducts: number;
    importedFAQs: number;
    error: Error | null;
  }> {
    if (!isSupabaseConfigured()) {
      return {
        importedCustomers: 0,
        importedTasks: 0,
        importedProducts: 0,
        importedFAQs: 0,
        error: new Error('Supabase is not configured.')
      };
    }

    try {
      let importedCustomers = 0;
      let importedTasks = 0;
      let importedProducts = 0;
      let importedFAQs = 0;

      // 1. Existing remote data check
      const [existingCusts, existingTasks, existingProds, existingFaqs] = await Promise.all([
        customerService.getCustomers(workspaceId),
        taskService.getTasks(workspaceId),
        businessBrainService.getProducts(workspaceId),
        businessBrainService.getFAQs(workspaceId)
      ]);

      const existingEmails = new Set((existingCusts.data || []).map(c => c.email?.toLowerCase()));
      const existingTaskTitles = new Set((existingTasks.data || []).map(t => t.title.toLowerCase()));
      const existingSkus = new Set((existingProds.data || []).map(p => p.sku.toLowerCase()));
      const existingQuestions = new Set((existingFaqs.data || []).map(f => f.question.toLowerCase()));

      // 2. Read local data
      const localCustomers: Customer[] = JSON.parse(localStorage.getItem('nexora_customers') || '[]');
      const localTasks: Task[] = JSON.parse(localStorage.getItem('nexora_tasks') || '[]');
      const localProducts: Product[] = JSON.parse(localStorage.getItem('nexora_products') || '[]');
      const localFAQs: FAQ[] = JSON.parse(localStorage.getItem('nexora_faqs') || '[]');

      // 3. Migrate Customers
      for (const c of localCustomers) {
        if (!existingEmails.has(c.email?.toLowerCase())) {
          await customerService.createCustomer(workspaceId, {
            name: c.name,
            email: c.email,
            phone: c.phone,
            avatar: c.avatar,
            company: c.company,
            sourceChannel: c.sourceChannel,
            status: c.status,
            intent: c.intent,
            assignedTo: c.assignedTo,
            tags: c.tags
          });
          importedCustomers++;
        }
      }

      // 4. Migrate Tasks
      for (const t of localTasks) {
        if (!existingTaskTitles.has(t.title.toLowerCase())) {
          await taskService.createTask(workspaceId, {
            title: t.title,
            customerName: t.customerName,
            type: t.type,
            priority: t.priority,
            dueDate: t.dueDate,
            status: t.status,
            assignedUser: t.assignedUser
          });
          importedTasks++;
        }
      }

      // 5. Migrate Products
      for (const p of localProducts) {
        if (!existingSkus.has(p.sku.toLowerCase())) {
          await businessBrainService.createProduct(workspaceId, {
            name: p.name,
            sku: p.sku,
            description: p.description,
            price: p.price,
            category: p.category,
            availability: p.availability,
            features: p.features
          });
          importedProducts++;
        }
      }

      // 6. Migrate FAQs
      for (const f of localFAQs) {
        if (!existingQuestions.has(f.question.toLowerCase())) {
          await businessBrainService.createFAQ(workspaceId, {
            question: f.question,
            answer: f.answer,
            category: f.category,
            tags: f.tags
          });
          importedFAQs++;
        }
      }

      return {
        importedCustomers,
        importedTasks,
        importedProducts,
        importedFAQs,
        error: null
      };
    } catch (err: any) {
      return {
        importedCustomers: 0,
        importedTasks: 0,
        importedProducts: 0,
        importedFAQs: 0,
        error: err
      };
    }
  }
};
