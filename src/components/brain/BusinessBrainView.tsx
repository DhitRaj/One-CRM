import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Building2, 
  ShoppingBag, 
  HelpCircle, 
  ShieldCheck, 
  FileText, 
  Cpu, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  Search, 
  Sparkles, 
  Check, 
  AlertTriangle, 
  Clock, 
  Sliders
} from 'lucide-react';
import type { Product, FAQ, AIInstructionConfig } from '../../types';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import {
  resolveSelectedPolicy,
  syncPolicyDraftOnSelection,
  type PolicyDraftState
} from './policy-helpers';

export const BusinessBrainView: React.FC = () => {
  const {
    businessProfile,
    updateBusinessProfile,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    faqs,
    addFAQ,
    updateFAQ,
    deleteFAQ,
    policies,
    updatePolicy,
    documents,
    deleteDocument,
    aiInstructions,
    updateAIInstructions
  } = useApp();

  const [activeTab, setActiveTab] = useState<'profile' | 'products' | 'faqs' | 'policies' | 'documents' | 'instructions'>('instructions');

  // Business Profile local edit state
  const [profileForm, setProfileForm] = useState(businessProfile);

  // Product modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productName, setProductName] = useState('');
  const [productSku, setProductSku] = useState('');
  const [productDesc, setProductDesc] = useState('');
  const [productPrice, setProductPrice] = useState<number>(0);
  const [productCategory, setProductCategory] = useState('Hardware Core');
  const [productAvail, setProductAvail] = useState<'in_stock' | 'low_stock' | 'out_of_stock' | 'preorder'>('in_stock');

  // FAQ state
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState('Pricing & Licensing');
  const [faqSearch, setFaqSearch] = useState('');

  // Policy selected
  const [selectedPolicySlug, setSelectedPolicySlug] = useState<'refund' | 'cancellation' | 'delivery' | 'warranty' | 'booking'>('refund');
  const selectedPolicy = resolveSelectedPolicy(policies, selectedPolicySlug);
  const [policyDraft, setPolicyDraft] = useState<PolicyDraftState>(() =>
    syncPolicyDraftOnSelection(
      policies,
      { policyId: null, content: '', summary: '' },
      selectedPolicySlug
    ).draft
  );

  // Derive active policy draft during render so async hydration/removal stays in sync without effect cascades
  const activePolicyDraft = syncPolicyDraftOnSelection(
    policies,
    policyDraft,
    selectedPolicySlug
  ).draft;

  // Sync policy editor on switch
  const handleSelectPolicy = (slug: 'refund' | 'cancellation' | 'delivery' | 'warranty' | 'booking') => {
    setSelectedPolicySlug(slug);
    setPolicyDraft((prev) => syncPolicyDraftOnSelection(policies, prev, slug).draft);
  };

  // AI Instructions local edit state
  const [instructionsState, setInstructionsState] = useState<AIInstructionConfig>(aiInstructions);
  const [newRule, setNewRule] = useState('');
  const [newAllowed, setNewAllowed] = useState('');
  const [newForbidden, setNewForbidden] = useState('');
  const [newEscalation, setNewEscalation] = useState('');
  const [showPromptPreview, setShowPromptPreview] = useState(false);

  // Save product
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingProductId
      ? await updateProduct(editingProductId, {
          name: productName,
          sku: productSku,
          description: productDesc,
          price: Number(productPrice),
          category: productCategory,
          availability: productAvail
        })
      : Boolean(
          await addProduct({
            name: productName,
            sku: productSku || `NXR-${Date.now().toString().slice(-4)}`,
            description: productDesc,
            price: Number(productPrice),
            category: productCategory,
            availability: productAvail,
            features: ['Enterprise Certified', 'Commercial Grade Hardware']
          })
        );
    if (ok) {
      setIsProductModalOpen(false);
    }
  };

  const openAddProduct = () => {
    setEditingProductId(null);
    setProductName('');
    setProductSku('');
    setProductDesc('');
    setProductPrice(1500);
    setProductCategory('Hardware Core');
    setProductAvail('in_stock');
    setIsProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProductName(p.name);
    setProductSku(p.sku);
    setProductDesc(p.description);
    setProductPrice(p.price);
    setProductCategory(p.category);
    setProductAvail(p.availability);
    setIsProductModalOpen(true);
  };

  // Save FAQ
  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingFaqId
      ? await updateFAQ(editingFaqId, {
          question: faqQuestion,
          answer: faqAnswer,
          category: faqCategory
        })
      : Boolean(
          await addFAQ({
            question: faqQuestion,
            answer: faqAnswer,
            category: faqCategory,
            tags: ['General', faqCategory.split(' ')[0]]
          })
        );
    if (ok) {
      setIsFaqModalOpen(false);
    }
  };

  const openAddFaq = () => {
    setEditingFaqId(null);
    setFaqQuestion('');
    setFaqAnswer('');
    setFaqCategory('Pricing & Licensing');
    setIsFaqModalOpen(true);
  };

  const openEditFaq = (f: FAQ) => {
    setEditingFaqId(f.id);
    setFaqQuestion(f.question);
    setFaqAnswer(f.answer);
    setFaqCategory(f.category);
    setIsFaqModalOpen(true);
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Business Brain — Knowledge Core</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#635BFF]/10 text-[#635BFF] border border-[#635BFF]/20">
              Intelligence Foundation
            </span>
          </div>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            The single source of truth that powers autonomous customer responses, agent recommendations, and memory indexing.
          </p>
        </div>

        {/* Knowledge Core Pill */}
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg border border-indigo-100 bg-indigo-50/50 text-xs text-[#635BFF] flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span className="font-semibold">Knowledge Core</span>
          </div>
        </div>
      </div>

      {/* Knowledge Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E5E7EB] overflow-x-auto pb-px text-xs font-medium no-scrollbar">
        {[
          { id: 'instructions', label: 'AI Instructions & Guardrails', icon: <Cpu className="w-3.5 h-3.5 text-[#635BFF]" /> },
          { id: 'products', label: `Products & Catalog (${products.length})`, icon: <ShoppingBag className="w-3.5 h-3.5" /> },
          { id: 'faqs', label: `Knowledge FAQs (${faqs.length})`, icon: <HelpCircle className="w-3.5 h-3.5" /> },
          { id: 'policies', label: `Commercial Policies (${policies.length})`, icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          { id: 'documents', label: `Documents & Files (${documents.length})`, icon: <FileText className="w-3.5 h-3.5" /> },
          { id: 'profile', label: 'Business Profile', icon: <Building2 className="w-3.5 h-3.5" /> }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#635BFF] text-[#635BFF] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. AI INSTRUCTIONS SECTION */}
      {activeTab === 'instructions' && (
        <div className="space-y-6">
          <div className="p-4 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/60 via-white to-white flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#635BFF]" />
                Autonomous Response Behavior & Guardrails
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                Define the voice, permissible answers, legal boundaries, and human handoff triggers.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowPromptPreview(!showPromptPreview)}
                icon={<Sliders className="w-3.5 h-3.5" />}
              >
                {showPromptPreview ? 'Hide Prompt' : 'Preview System Prompt'}
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => updateAIInstructions(instructionsState)}
                icon={<Save className="w-3.5 h-3.5" />}
              >
                Save Instructions
              </Button>
            </div>
          </div>

          {/* Compiled Prompt Preview Dialog/Box */}
          {showPromptPreview && (
            <div className="p-4 rounded-xl border border-slate-300 bg-slate-900 text-slate-200 text-xs font-mono space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-slate-400 pb-2 border-b border-slate-800">
                <span className="font-semibold text-white">System Prompt Compilation Preview</span>
                <span className="text-[10px]">Compiled from Workspace Rules</span>
              </div>
              <pre className="whitespace-pre-wrap leading-relaxed text-[11px] text-indigo-300">
{`# IDENTITY
You are "${instructionsState.identity}". Tone: ${instructionsState.tone.toUpperCase()}.

# GENERAL BEHAVIOR RULES
${instructionsState.generalRules.map((r, i) => `${i + 1}. ${r}`).join('\n')}

# PERMITTED KNOWLEDGE SCOPE
${instructionsState.allowedTopics.map((t) => `- ${t}`).join('\n')}

# STRICT FORBIDDEN GUARDRAILS (DO NOT ANSWER)
${instructionsState.forbiddenTopics.map((f) => `- ${f}`).join('\n')}

# MANDATORY HUMAN ESCALATION CRITERIA
${instructionsState.escalationTriggers.map((e) => `- ${e}`).join('\n')}`}
              </pre>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Col: Identity & Tone */}
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-4">
              <h4 className="text-xs font-bold text-[#172033] uppercase tracking-wider">Identity & Voice</h4>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">AI Assistant Name / Persona</label>
                <input
                  type="text"
                  value={instructionsState.identity}
                  onChange={(e) => setInstructionsState({ ...instructionsState, identity: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-xs outline-none focus:border-[#635BFF]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Communication Tone</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'professional', label: 'Professional & Authoritative' },
                    { id: 'warm_approachable', label: 'Warm & Approachable' },
                    { id: 'direct_concise', label: 'Direct & Highly Concise' },
                    { id: 'technical', label: 'Technical & Engineering' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInstructionsState({ ...instructionsState, tone: t.id as any })}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        instructionsState.tone === t.id
                          ? 'border-[#635BFF] bg-indigo-50/50 text-[#635BFF] font-semibold'
                          : 'border-[#E5E7EB] hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* General Rules List */}
              <div className="pt-2">
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Core Behavioral Guidelines</label>
                <div className="space-y-1.5 mb-2">
                  {instructionsState.generalRules.map((rule, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                      <span className="text-slate-800">{rule}</span>
                      <button
                        onClick={() => {
                          const updated = instructionsState.generalRules.filter((_, i) => i !== idx);
                          setInstructionsState({ ...instructionsState, generalRules: updated });
                        }}
                        className="text-slate-400 hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRule}
                    onChange={(e) => setNewRule(e.target.value)}
                    placeholder="Add a new general behavioral rule..."
                    className="flex-1 text-xs p-2 border border-[#E5E7EB] rounded-lg outline-none"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!newRule.trim()) return;
                      setInstructionsState({
                        ...instructionsState,
                        generalRules: [...instructionsState.generalRules, newRule]
                      });
                      setNewRule('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {/* Right Col: Allowed Topics & Forbidden Guardrails */}
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-5">
              <h4 className="text-xs font-bold text-[#172033] uppercase tracking-wider">Guardrails & Escalations</h4>

              {/* Allowed Topics */}
              <div>
                <label className="text-[11px] font-semibold text-emerald-700 block mb-1 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> What the AI Can Answer (Approved Knowledge)
                </label>
                <div className="space-y-1.5 mb-2">
                  {instructionsState.allowedTopics.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 p-2 rounded-lg bg-emerald-50/40 border border-emerald-100 text-xs">
                      <span className="text-emerald-900">{item}</span>
                      <button
                        onClick={() => {
                          const updated = instructionsState.allowedTopics.filter((_, i) => i !== idx);
                          setInstructionsState({ ...instructionsState, allowedTopics: updated });
                        }}
                        className="text-emerald-400 hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newAllowed}
                    onChange={(e) => setNewAllowed(e.target.value)}
                    placeholder="Add approved knowledge topic..."
                    className="flex-1 text-xs p-2 border border-[#E5E7EB] rounded-lg outline-none"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!newAllowed.trim()) return;
                      setInstructionsState({
                        ...instructionsState,
                        allowedTopics: [...instructionsState.allowedTopics, newAllowed]
                      });
                      setNewAllowed('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>

              {/* Forbidden Topics */}
              <div className="pt-2 border-t border-slate-100">
                <label className="text-[11px] font-semibold text-rose-700 block mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Forbidden Topics (AI Must Never Speculate / Disclose)
                </label>
                <div className="space-y-1.5 mb-2">
                  {instructionsState.forbiddenTopics.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 p-2 rounded-lg bg-rose-50/40 border border-rose-100 text-xs">
                      <span className="text-rose-900">{item}</span>
                      <button
                        onClick={() => {
                          const updated = instructionsState.forbiddenTopics.filter((_, i) => i !== idx);
                          setInstructionsState({ ...instructionsState, forbiddenTopics: updated });
                        }}
                        className="text-rose-400 hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newForbidden}
                    onChange={(e) => setNewForbidden(e.target.value)}
                    placeholder="Add strict restriction..."
                    className="flex-1 text-xs p-2 border border-[#E5E7EB] rounded-lg outline-none"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!newForbidden.trim()) return;
                      setInstructionsState({
                        ...instructionsState,
                        forbiddenTopics: [...instructionsState.forbiddenTopics, newForbidden]
                      });
                      setNewForbidden('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>

              {/* Escalation Triggers */}
              <div className="pt-2 border-t border-slate-100">
                <label className="text-[11px] font-semibold text-amber-800 block mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-600" /> When to Immediately Transfer to Human
                </label>
                <div className="space-y-1.5 mb-2">
                  {instructionsState.escalationTriggers.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 p-2 rounded-lg bg-amber-50/40 border border-amber-100 text-xs">
                      <span className="text-amber-950">{item}</span>
                      <button
                        onClick={() => {
                          const updated = instructionsState.escalationTriggers.filter((_, i) => i !== idx);
                          setInstructionsState({ ...instructionsState, escalationTriggers: updated });
                        }}
                        className="text-amber-400 hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newEscalation}
                    onChange={(e) => setNewEscalation(e.target.value)}
                    placeholder="Add human escalation condition..."
                    className="flex-1 text-xs p-2 border border-[#E5E7EB] rounded-lg outline-none"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!newEscalation.trim()) return;
                      setInstructionsState({
                        ...instructionsState,
                        escalationTriggers: [...instructionsState.escalationTriggers, newEscalation]
                      });
                      setNewEscalation('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS & SERVICES */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">Catalog & Pricing Matrix</h3>
              <p className="text-xs text-[#667085] mt-0.5">Hardware, services, and packages available for quoting.</p>
            </div>
            <Button size="sm" variant="primary" onClick={openAddProduct} icon={<Plus className="w-3.5 h-3.5" />}>
              Add Product / Service
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p) => (
              <div key={p.id} className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {p.category}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      p.availability === 'in_stock' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                      p.availability === 'low_stock' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {p.availability.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-[#172033]">{p.name}</h4>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">SKU: {p.sku}</p>
                  <p className="text-xs text-[#667085] mt-2 line-clamp-2 leading-relaxed">{p.description}</p>
                  
                  {p.features && p.features.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {p.features.slice(0, 3).map((f, i) => (
                        <div key={i} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                          <Check className="w-3 h-3 text-[#635BFF]" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-base font-bold text-[#172033]">${p.price.toLocaleString()}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditProduct(p)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteProduct(p.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. FAQS SECTION */}
      {activeTab === 'faqs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Search FAQs by question, answer, or tags..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-slate-50 text-xs text-[#172033] outline-none focus:bg-white"
              />
            </div>

            <Button size="sm" variant="primary" onClick={openAddFaq} icon={<Plus className="w-3.5 h-3.5" />}>
              Create FAQ
            </Button>
          </div>

          <div className="space-y-3">
            {faqs
              .filter((f) => !faqSearch || f.question.toLowerCase().includes(faqSearch.toLowerCase()) || f.answer.toLowerCase().includes(faqSearch.toLowerCase()))
              .map((f) => (
                <div key={f.id} className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#635BFF] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                        {f.category}
                      </span>
                      <span className="text-[11px] text-slate-400">Updated: {f.updatedAt}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditFaq(f)}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteFAQ(f.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-xs font-bold text-[#172033]">{f.question}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.answer}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 4. POLICIES SECTION */}
      {activeTab === 'policies' && (
        selectedPolicy ? (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Policy navigation list */}
            <div className="p-3 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-1">
              <span className="text-[11px] font-semibold text-[#667085] px-2 block mb-2 uppercase tracking-wider">
                Commercial Guidelines
              </span>
              {policies.map((pol) => (
                <button
                  key={pol.id}
                  onClick={() => handleSelectPolicy(pol.slug)}
                  className={`w-full text-left p-2.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    selectedPolicy.slug === pol.slug
                      ? 'bg-indigo-50 text-[#635BFF] font-semibold border border-indigo-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{pol.title}</span>
                </button>
              ))}
            </div>

            {/* Policy Editor */}
            <div className="lg:col-span-3 p-5 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#172033]">{selectedPolicy.title}</h3>
                  <span className="text-[11px] text-slate-400">Last updated: {selectedPolicy.lastUpdated}</span>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => updatePolicy(selectedPolicy.id, activePolicyDraft.content, activePolicyDraft.summary)}
                  icon={<Save className="w-3.5 h-3.5" />}
                >
                  Save Policy
                </Button>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Executive Summary for AI</label>
                <input
                  type="text"
                  value={activePolicyDraft.summary}
                  onChange={(e) =>
                    setPolicyDraft({
                      policyId: selectedPolicy.id,
                      content: activePolicyDraft.content,
                      summary: e.target.value
                    })
                  }
                  className="w-full text-xs p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Full Policy Clauses & Rules</label>
                <textarea
                  rows={8}
                  value={activePolicyDraft.content}
                  onChange={(e) =>
                    setPolicyDraft({
                      policyId: selectedPolicy.id,
                      content: e.target.value,
                      summary: activePolicyDraft.summary
                    })
                  }
                  className="w-full text-xs p-3 border border-[#E5E7EB] rounded-lg font-mono leading-relaxed outline-none focus:border-[#635BFF]"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-sm font-semibold text-[#172033]">No Commercial Policies Configured Yet</h3>
            <p className="text-xs text-[#667085] max-w-md mx-auto leading-relaxed">
              This workspace does not have any saved policies yet. You can seed starter knowledge from Settings → Database & Cloud Backend, or add policies once configured for your workspace.
            </p>
          </div>
        )
      )}

      {/* 5. DOCUMENTS SECTION */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-slate-50/70 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#172033]">Business Manuals & Document Indexing</h4>
                <p className="text-[11px] text-[#667085] mt-0.5">
                  File storage and vector indexing are not yet enabled. Use Products, FAQs, and Policies to ground AI responses.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-slate-500 bg-white px-2.5 py-1 rounded border border-slate-200 shrink-0">
              Unavailable
            </span>
          </div>

          {/* Documents Table */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#667085] font-semibold">
                <tr>
                  <th className="py-3 px-4">Document Title</th>
                  <th className="py-3 px-4">Size & Format</th>
                  <th className="py-3 px-4">Upload Date</th>
                  <th className="py-3 px-4">Vector Chunks</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#172033] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#635BFF]" />
                      <span>{doc.name}</span>
                    </td>
                    <td className="py-3 px-4 text-[#667085]">{doc.size} • {doc.type}</td>
                    <td className="py-3 px-4 text-[#667085]">{doc.uploadDate}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{doc.vectorChunks} vectors</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        doc.status === 'processed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        doc.status === 'processing' ? 'bg-amber-50 text-amber-700 border border-amber-200 animate-pulse' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {doc.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => deleteDocument(doc.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. BUSINESS PROFILE SECTION */}
      {activeTab === 'profile' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4 max-w-3xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">Core Organization Profile</h3>
              <p className="text-xs text-[#667085]">Used in business introductions, auto-responses, and invoice generation.</p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => updateBusinessProfile(profileForm)}
              icon={<Save className="w-3.5 h-3.5" />}
            >
              Save Profile
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Business Name</label>
              <input
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Industry</label>
              <input
                type="text"
                value={profileForm.industry}
                onChange={(e) => setProfileForm({ ...profileForm, industry: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Description & Value Proposition</label>
              <textarea
                rows={3}
                value={profileForm.description}
                onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Operating Hours</label>
              <input
                type="text"
                value={profileForm.hours}
                onChange={(e) => setProfileForm({ ...profileForm, hours: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Primary Email</label>
              <input
                type="text"
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Phone Number</label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Website URL</label>
              <input
                type="text"
                value={profileForm.website}
                onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Physical Address</label>
              <input
                type="text"
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <Modal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        title={editingProductId ? 'Edit Product / Service' : 'Add Product to Knowledge Base'}
        subtitle="Catalog items are referenced by the AI Brain when quoting customers"
        maxWidth="md"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="E.g. Smart Ambient Sensor Node"
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Price (USD) *</label>
              <input
                type="number"
                required
                value={productPrice}
                onChange={(e) => setProductPrice(Number(e.target.value))}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">SKU Code</label>
              <input
                type="text"
                value={productSku}
                onChange={(e) => setProductSku(e.target.value)}
                placeholder="NXR-SKU-01"
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Category</label>
              <input
                type="text"
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Availability</label>
              <select
                value={productAvail}
                onChange={(e) => setProductAvail(e.target.value as any)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              >
                <option value="in_stock">In Stock</option>
                <option value="low_stock">Low Stock</option>
                <option value="preorder">Pre-Order</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Product Description</label>
            <textarea
              rows={3}
              value={productDesc}
              onChange={(e) => setProductDesc(e.target.value)}
              placeholder="Features, specifications, use cases..."
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsProductModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary">
              Save Product
            </Button>
          </div>
        </form>
      </Modal>

      {/* FAQ Modal */}
      <Modal
        isOpen={isFaqModalOpen}
        onClose={() => setIsFaqModalOpen(false)}
        title={editingFaqId ? 'Edit FAQ Entry' : 'Create Knowledge FAQ'}
        subtitle="Answers are retrieved when customers ask questions across any channel"
        maxWidth="md"
      >
        <form onSubmit={handleSaveFaq} className="space-y-4 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Category</label>
            <select
              value={faqCategory}
              onChange={(e) => setFaqCategory(e.target.value)}
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
            >
              <option value="Pricing & Licensing">Pricing & Licensing</option>
              <option value="Hardware & Specs">Hardware & Specs</option>
              <option value="Integrations & Cloud">Integrations & Cloud</option>
              <option value="Policies & Warranty">Policies & Warranty</option>
              <option value="Delivery & Setup">Delivery & Setup</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Customer Question *</label>
            <input
              type="text"
              required
              value={faqQuestion}
              onChange={(e) => setFaqQuestion(e.target.value)}
              placeholder="E.g. What is the delivery turnaround time for corporate orders?"
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Verified Answer *</label>
            <textarea
              rows={4}
              required
              value={faqAnswer}
              onChange={(e) => setFaqAnswer(e.target.value)}
              placeholder="Provide exact factual details for the AI to cite..."
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsFaqModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary">
              Save FAQ
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
