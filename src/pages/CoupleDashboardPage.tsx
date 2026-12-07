import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Languages,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useVivaahStore } from '../hooks/useVivaahStore';
import { useAiStatus } from '../hooks/useAiStatus';
import { formatINR } from '../services/storage';
import {
  createOrUpdateGoal,
  deleteWeddingGoal,
  getCoupleInsights,
  orchestrateCouplePlanning,
  orchestrateRegenerateThankYou,
  resetDemoData,
  updateCoupleProfile,
  updateThankYouMessage,
} from '../services/orchestrator';
import type {
  AppreciationLanguage,
  GoalCategory,
  GoalPriority,
  PlannedGoalDraft,
  WeddingGoal,
} from '../types/vivaah';

type DashboardTab = 'goals' | 'contributions' | 'appreciation' | 'qr';

const GOAL_CATEGORIES: GoalCategory[] = [
  'Experience',
  'Home Appliances',
  'Furniture',
  'Kitchen Essentials',
  'Wedding Expenses',
  'Personal Goals',
];

const PRIORITIES: GoalPriority[] = ['Essential', 'High', 'Medium'];

export function CoupleDashboardPage() {
  const store = useVivaahStore();
  const aiStatus = useAiStatus();
  const [activeTab, setActiveTab] = useState<DashboardTab>('goals');

  // Couple Planning Agent state
  const [plannerPrompt, setPlannerPrompt] = useState('');
  const [plannerLoading, setPlannerLoading] = useState(false);
  const [plannerResult, setPlannerResult] = useState<{
    drafts: PlannedGoalDraft[];
    rationale: string;
    engineMode: string;
  } | null>(null);

  // Manual Goal Modal/Inline Form state
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalCategory>('Experience');
  const [goalTarget, setGoalTarget] = useState('15000');
  const [goalPriority, setGoalPriority] = useState<GoalPriority>('High');
  const [goalDescription, setGoalDescription] = useState('');
  const [goalError, setGoalError] = useState('');

  // Couple Profile Edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [coupleNamesInput, setCoupleNamesInput] = useState(store.couple.coupleNames);
  const [weddingDateInput, setWeddingDateInput] = useState(store.couple.weddingDate);
  const [venueInput, setVenueInput] = useState(store.couple.venue);
  const [welcomeInput, setWelcomeInput] = useState(store.couple.welcomeMessage);

  // QR & Share state
  const [copiedLink, setCopiedLink] = useState(false);
  const qrCanvasWrapperRef = useRef<HTMLDivElement>(null);

  // Appreciation Agent state
  const [thankYouLoadingId, setThankYouLoadingId] = useState<string | null>(null);
  const [editingThankYouId, setEditingThankYouId] = useState<string | null>(null);
  const [editingThankYouText, setEditingThankYouText] = useState('');

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/guest/${store.couple.publicToken}`
      : `/guest/${store.couple.publicToken}`;

  // Metrics
  const totalGoals = store.goals.length;
  const totalTarget = store.goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalContributed = store.goals.reduce((s, g) => s + g.contributedAmount, 0);
  const totalRemaining = store.goals.reduce((s, g) => s + g.remainingAmount, 0);
  const fundedGoalsCount = store.goals.filter((g) => g.status === 'FUNDED').length;
  const verifiedContributions = store.contributions.filter((c) => c.status === 'VERIFIED');
  const uniqueContributors = new Set(
    verifiedContributions.map((c) => c.guestName.trim().toLowerCase())
  ).size;

  const insights = getCoupleInsights(store);

  const chartData = store.goals.map((g) => ({
    name: g.title.length > 20 ? `${g.title.slice(0, 18)}…` : g.title,
    Contributed: g.contributedAmount,
    Remaining: g.remainingAmount,
  }));

  const handlePlanGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plannerPrompt.trim()) return;
    setPlannerLoading(true);
    try {
      const res = await orchestrateCouplePlanning(plannerPrompt);
      setPlannerResult({
        drafts: res.drafts,
        rationale: res.rationale,
        engineMode: res.engineMode,
      });
    } finally {
      setPlannerLoading(false);
    }
  };

  const handleAcceptDraft = (draft: PlannedGoalDraft) => {
    createOrUpdateGoal(draft);
    showToast(`Added "${draft.title}" (${formatINR(draft.targetAmount)}) to your registry.`);
  };

  const openCreateForm = () => {
    setEditingGoalId(null);
    setGoalTitle('');
    setGoalCategory('Experience');
    setGoalTarget('15000');
    setGoalPriority('High');
    setGoalDescription('');
    setGoalError('');
    setShowGoalForm(true);
  };

  const openEditForm = (goal: WeddingGoal) => {
    setEditingGoalId(goal.id);
    setGoalTitle(goal.title);
    setGoalCategory(goal.category);
    setGoalTarget(String(goal.targetAmount));
    setGoalPriority(goal.priority);
    setGoalDescription(goal.description);
    setGoalError('');
    setShowGoalForm(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numericTarget = Number(goalTarget);
    if (!goalTitle.trim()) {
      setGoalError('Please enter a goal title.');
      return;
    }
    if (!Number.isFinite(numericTarget) || numericTarget < 500) {
      setGoalError('Target amount must be at least ₹500.');
      return;
    }
    createOrUpdateGoal({
      id: editingGoalId || undefined,
      title: goalTitle,
      category: goalCategory,
      targetAmount: numericTarget,
      priority: goalPriority,
      description: goalDescription || 'Meaningful wedding gift goal.',
    });
    setShowGoalForm(false);
    showToast(editingGoalId ? 'Goal updated successfully.' : 'New gift goal created.');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCoupleProfile({
      coupleNames: coupleNamesInput.trim() || store.couple.coupleNames,
      weddingDate: weddingDateInput.trim() || store.couple.weddingDate,
      venue: venueInput.trim() || store.couple.venue,
      welcomeMessage: welcomeInput.trim() || store.couple.welcomeMessage,
    });
    setEditingProfile(false);
    showToast('Wedding profile updated.');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast(`Copy link: ${publicUrl}`);
    }
  };

  const handleDownloadQR = () => {
    const canvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `vivaah-qr-${store.couple.publicToken}.png`;
    a.click();
    showToast('Wedding QR code downloaded as PNG.');
  };

  const handleRegenerateThankYou = async (
    contributionId: string,
    lang: AppreciationLanguage
  ) => {
    setThankYouLoadingId(contributionId);
    try {
      await orchestrateRegenerateThankYou(contributionId, lang);
      showToast(`Drafted ${lang} thank-you message.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate thank-you note.');
    } finally {
      setThankYouLoadingId(null);
    }
  };

  const handleResetDemo = () => {
    const fresh = resetDemoData();
    setCoupleNamesInput(fresh.couple.coupleNames);
    setWeddingDateInput(fresh.couple.weddingDate);
    setVenueInput(fresh.couple.venue);
    setWelcomeInput(fresh.couple.welcomeMessage);
    setPlannerResult(null);
    showToast('Demo registry reset to Aarav & Ananya initial state.');
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A17] pb-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {toast && (
          <div
            role="status"
            className="mb-6 px-4 py-3 rounded-lg bg-[#1E6B4B] text-white text-sm font-medium flex items-center justify-between"
          >
            <span>{toast}</span>
          </div>
        )}

        {/* Workspace Header & Couple Profile Strip */}
        <div className="bg-white border border-[#E6DDD0] rounded-xl p-6 mb-6 no-print">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-5">
              <img
                src={store.couple.coverImage}
                alt={store.couple.coupleNames}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-xl object-cover border border-[#E6DDD0] shrink-0"
              />
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">
                  Couple Registry Studio · {store.couple.weddingDate}
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1A17] mt-0.5">
                  {store.couple.coupleNames}
                </h1>
                <p className="text-xs text-[#6B5F57] mt-1">
                  {store.couple.venue} · Public Token: <span className="font-mono">{store.couple.publicToken}</span> · AI Engine:{' '}
                  {aiStatus.geminiConfigured ? 'Gemini 4 Hydrogen' : 'Deterministic Fallback'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setEditingProfile((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1F1A17] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Profile
              </button>
              <Link
                to={`/guest/${store.couple.publicToken}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#6B1D2F] bg-[#6B1D2F]/8 border border-[#6B1D2F]/20 rounded-lg hover:bg-[#6B1D2F]/15 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Guest Portal
              </Link>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#6B5F57] bg-white border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            </div>
          </div>

          {editingProfile && (
            <form
              onSubmit={handleSaveProfile}
              className="mt-6 pt-6 border-t border-[#E6DDD0] grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                  Couple Names
                </label>
                <input
                  type="text"
                  value={coupleNamesInput}
                  onChange={(e) => setCoupleNamesInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                  Wedding Date
                </label>
                <input
                  type="text"
                  value={weddingDateInput}
                  onChange={(e) => setWeddingDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                  Venue
                </label>
                <input
                  type="text"
                  value={venueInput}
                  onChange={(e) => setVenueInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                  Guest Welcome Message
                </label>
                <textarea
                  rows={2}
                  value={welcomeInput}
                  onChange={(e) => setWelcomeInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <div className="md:col-span-3 flex items-center gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321]"
                >
                  Save Profile
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#5A4F48] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 6 Mandatory Dashboard Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6 no-print">
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Total Gift Goals</p>
            <p className="font-serif text-3xl font-semibold text-[#1F1A17] mt-1 tabular-nums">
              {totalGoals}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Total Target</p>
            <p className="font-serif text-3xl font-semibold text-[#1F1A17] mt-1 tabular-nums">
              {formatINR(totalTarget)}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Contributed</p>
            <p className="font-serif text-3xl font-semibold text-[#1E6B4B] mt-1 tabular-nums">
              {formatINR(totalContributed)}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Remaining</p>
            <p className="font-serif text-3xl font-semibold text-[#6B1D2F] mt-1 tabular-nums">
              {formatINR(totalRemaining)}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Funded Goals</p>
            <p className="font-serif text-3xl font-semibold text-[#1F1A17] mt-1 tabular-nums">
              {fundedGoalsCount}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-4">
            <p className="text-xs text-[#6B5F57]">Contributors</p>
            <p className="font-serif text-3xl font-semibold text-[#1F1A17] mt-1 tabular-nums">
              {uniqueContributors}
            </p>
          </div>
        </div>

        {/* Workspace Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#F3EDE2] rounded-xl w-fit mb-6 no-print">
          {(
            [
              { id: 'goals', label: 'Goals & AI Planner' },
              { id: 'contributions', label: 'Contribution History' },
              { id: 'appreciation', label: 'Appreciation Agent' },
              { id: 'qr', label: 'Wedding QR Studio' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-[#6B1D2F] shadow-sm'
                  : 'text-[#5A4F48] hover:text-[#1F1A17]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: GOALS, PLANNING AGENT & ANALYTICS */}
        {activeTab === 'goals' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Couple Planning Agent (Agent 1) */}
              <div className="lg:col-span-7 bg-white border border-[#E6DDD0] rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div>
                    <p className="text-xs font-semibold text-[#6B1D2F]">
                      Agent 01 · Couple Planning Agent
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                      Describe what you need for your new life together
                    </h2>
                  </div>
                  <Sparkles className="w-5 h-5 text-[#B68D40] shrink-0" />
                </div>

                <form onSubmit={handlePlanGoals} className="space-y-3">
                  <textarea
                    rows={2}
                    value={plannerPrompt}
                    onChange={(e) => setPlannerPrompt(e.target.value)}
                    placeholder='e.g. "We want to go to Kerala for our honeymoon and need a washing machine and dining table."'
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerPrompt(
                          'We want to go to Kerala for our honeymoon and need a washing machine and modern kitchen cookware.'
                        )
                      }
                      className="text-xs font-medium text-[#6B1D2F] hover:underline"
                    >
                      Try sample couple preference
                    </button>
                    <button
                      type="submit"
                      disabled={plannerLoading || !plannerPrompt.trim()}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {plannerLoading ? 'Planning Goals...' : 'Suggest Structured Goals'}
                    </button>
                  </div>
                </form>

                {plannerResult && (
                  <div className="mt-5 pt-5 border-t border-[#E6DDD0] space-y-3">
                    <p className="text-xs text-[#6B5F57]">
                      {plannerResult.rationale} · Engine:{' '}
                      {plannerResult.engineMode === 'gemini'
                        ? 'Gemini 4 Hydrogen'
                        : 'Deterministic Fallback'}
                    </p>
                    <div className="divide-y divide-[#E6DDD0]">
                      {plannerResult.drafts.map((draft, idx) => (
                        <div
                          key={`${draft.title}-${idx}`}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#1F1A17]">
                              {draft.title}{' '}
                              <span className="font-mono text-[#6B1D2F] tabular-nums">
                                — {formatINR(draft.targetAmount)}
                              </span>
                            </p>
                            <p className="text-xs text-[#6B5F57] mt-0.5">
                              {draft.category} · Priority: {draft.priority} · {draft.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAcceptDraft(draft)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#6B1D2F] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] whitespace-nowrap shrink-0"
                          >
                            Add to Registry
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Goal Intelligence Insights & Chart */}
              <div className="lg:col-span-5 bg-white border border-[#E6DDD0] rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#B68D40]">
                    Agent 05 · Goal Intelligence Insights
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1A17] mb-3">
                    Progress & Funding Analytics
                  </h2>
                  <ul className="space-y-2 mb-5">
                    {insights.map((line, i) => (
                      <li key={i} className="text-xs leading-relaxed text-[#5A4F48]">
                        • {line}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6DDD0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A4F48' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#5A4F48' }} />
                      <Tooltip
                        formatter={(value) => formatINR(Number(value ?? 0))}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E6DDD0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="Contributed" stackId="a" fill="#6B1D2F" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Remaining" stackId="a" fill="#E8D9B8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Goals Registry List */}
            <div className="bg-white border border-[#E6DDD0] rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                    Active Wedding Gift Goals
                  </h2>
                  <p className="text-xs text-[#6B5F57]">
                    All updates immediately reflect on your public guest QR portal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Create Gift Goal
                </button>
              </div>

              {showGoalForm && (
                <form
                  onSubmit={handleSaveGoal}
                  className="mb-6 p-5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-semibold text-[#1F1A17]">
                      {editingGoalId ? 'Edit Gift Goal' : 'Create New Gift Goal'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowGoalForm(false)}
                      className="text-xs text-[#6B5F57] hover:text-[#1F1A17]"
                    >
                      Close
                    </button>
                  </div>
                  {goalError && <p className="text-xs font-medium text-[#B91C1C]">{goalError}</p>}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                        Goal Title
                      </label>
                      <input
                        type="text"
                        value={goalTitle}
                        onChange={(e) => setGoalTitle(e.target.value)}
                        placeholder="e.g. Artisanal Espresso Maker"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6DDD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                        Category
                      </label>
                      <select
                        value={goalCategory}
                        onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6DDD0] rounded-lg"
                      >
                        {GOAL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                        Target Amount (INR)
                      </label>
                      <input
                        type="number"
                        min={500}
                        step={500}
                        value={goalTarget}
                        onChange={(e) => setGoalTarget(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6DDD0] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                        Priority
                      </label>
                      <select
                        value={goalPriority}
                        onChange={(e) => setGoalPriority(e.target.value as GoalPriority)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6DDD0] rounded-lg"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                        Description for Guests
                      </label>
                      <input
                        type="text"
                        value={goalDescription}
                        onChange={(e) => setGoalDescription(e.target.value)}
                        placeholder="Share why this goal is meaningful for your new home or trip"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E6DDD0] rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321]"
                    >
                      {editingGoalId ? 'Update Goal' : 'Save Goal'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGoalForm(false)}
                      className="px-4 py-2 text-xs font-semibold text-[#5A4F48] bg-white border border-[#E6DDD0] rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {store.goals.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-[#5A4F48] mb-3">
                    No wedding gift goals yet. Use the Couple Planning Agent or create one manually.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg"
                  >
                    Create First Gift Goal
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E6DDD0]">
                  {store.goals.map((goal) => (
                    <div key={goal.id} className="py-5 first:pt-1 last:pb-1">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5F57]">
                            <span>{goal.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>Priority: {goal.priority}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                goal.status === 'FUNDED'
                                  ? 'text-[#1E6B4B]'
                                  : goal.status === 'UNDERFUNDED'
                                    ? 'text-[#9A6B16]'
                                    : 'text-[#6B1D2F]'
                              }`}
                            >
                              Status: {goal.status}
                            </span>
                          </div>
                          <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                            {goal.title}
                          </h3>
                          <p className="text-sm text-[#5A4F48]">{goal.description}</p>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-6 shrink-0">
                          <div className="grid grid-cols-3 gap-5 text-right tabular-nums">
                            <div>
                              <p className="text-xs text-[#6B5F57]">Contributed</p>
                              <p className="text-sm font-semibold text-[#1E6B4B]">
                                {formatINR(goal.contributedAmount)}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-[#6B5F57]">Remaining</p>
                              <p className="text-sm font-semibold text-[#6B1D2F]">
                                {formatINR(goal.remainingAmount)}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-[#6B5F57]">Target</p>
                              <p className="text-sm font-semibold text-[#1F1A17]">
                                {formatINR(goal.targetAmount)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditForm(goal)}
                              aria-label={`Edit ${goal.title}`}
                              className="p-2 rounded-lg border border-[#E6DDD0] text-[#5A4F48] hover:text-[#1F1A17] hover:bg-[#FAF7F2]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteWeddingGoal(goal.id);
                                showToast(`Removed "${goal.title}".`);
                              }}
                              aria-label={`Delete ${goal.title}`}
                              className="p-2 rounded-lg border border-[#E6DDD0] text-[#5A4F48] hover:text-[#B91C1C] hover:bg-[#FAF7F2]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-4">
                        <div className="flex-1 h-2 bg-[#F3EDE2] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              goal.status === 'FUNDED' ? 'bg-[#1E6B4B]' : 'bg-[#6B1D2F]'
                            }`}
                            style={{ width: `${goal.progressPercent}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-medium text-[#1F1A17] tabular-nums w-12 text-right">
                          {goal.progressPercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CONTRIBUTION HISTORY */}
        {activeTab === 'contributions' && (
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-6">
            <div className="mb-5">
              <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                Guest Contribution Ledger
              </h2>
              <p className="text-xs text-[#6B5F57]">
                Includes both verified simulated gifts and blocked overfunding/duplicate attempts enforced by Contribution Coordinator Agent.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DDD0] text-xs font-semibold text-[#6B5F57]">
                    <th className="py-3 pr-4">Guest</th>
                    <th className="py-3 pr-4">Gift Goal</th>
                    <th className="py-3 pr-4 text-right">Amount</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Idempotency Key</th>
                    <th className="py-3">Notes / Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DDD0] text-sm">
                  {store.contributions.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="py-3 pr-4 font-medium text-[#1F1A17] whitespace-nowrap">
                        {c.guestName}
                      </td>
                      <td className="py-3 pr-4 text-[#5A4F48]">{c.goalTitle}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium">
                        {formatINR(c.amount)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            c.status === 'VERIFIED' ? 'text-[#1E6B4B]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {c.status === 'VERIFIED' ? 'VERIFIED (Simulated)' : 'REJECTED'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#6B5F57]">
                        {c.idempotencyKey}
                      </td>
                      <td className="py-3 text-xs text-[#5A4F48]">
                        {c.rejectionReason ? c.rejectionReason : c.guestNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: APPRECIATION AGENT */}
        {activeTab === 'appreciation' && (
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">
                  Agent 06 · Appreciation Agent
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                  Multilingual Thank-You Notes (Verified Gifts Only)
                </h2>
                <p className="text-xs text-[#6B5F57]">
                  Switch between English, Kannada, and Hindi, or edit any message before sending. Rejected or unverified attempts are strictly excluded.
                </p>
              </div>
              <Languages className="w-5 h-5 text-[#B68D40] shrink-0" />
            </div>

            <div className="divide-y divide-[#E6DDD0]">
              {verifiedContributions.map((contrib) => {
                const note = store.thankYous.find((t) => t.contributionId === contrib.id);
                const isEditing = editingThankYouId === note?.id;
                const isLoading = thankYouLoadingId === contrib.id;

                return (
                  <div key={contrib.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#1F1A17]">
                          {contrib.guestName} ·{' '}
                          <span className="font-mono text-[#1E6B4B] tabular-nums">
                            {formatINR(contrib.amount)}
                          </span>{' '}
                          toward {contrib.goalTitle}
                        </p>
                        {note && (
                          <p className="text-xs text-[#6B5F57] mt-0.5">
                            Language: {note.language} · Status: {note.sentStatus}
                            {note.editedByCouple ? ' · Edited by couple' : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(['English', 'Kannada', 'Hindi'] as AppreciationLanguage[]).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleRegenerateThankYou(contrib.id, lang)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                              note?.language === lang
                                ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]'
                                : 'bg-[#FAF7F2] text-[#1F1A17] border-[#E6DDD0] hover:bg-[#F3EDE2]'
                            }`}
                          >
                            {lang}
                          </button>
                        ))}
                      </div>
                    </div>

                    {note ? (
                      isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={editingThankYouText}
                            onChange={(e) => setEditingThankYouText(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                updateThankYouMessage(note.id, editingThankYouText, 'Ready');
                                setEditingThankYouId(null);
                                showToast('Thank-you message updated.');
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg"
                            >
                              Save Message
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingThankYouId(null)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#5A4F48] border border-[#E6DDD0] rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#FAF7F2] rounded-lg p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <p className="text-sm leading-relaxed text-[#1F1A17]">{note.message}</p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingThankYouId(note.id);
                                setEditingThankYouText(note.message);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-[#1F1A17] bg-white border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateThankYouMessage(note.id, note.message, 'Sent');
                                showToast(`Marked note to ${note.guestName} as Sent.`);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-[#1E6B4B] bg-white border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2]"
                            >
                              {note.sentStatus === 'Sent' ? 'Sent' : 'Mark Sent'}
                            </button>
                          </div>
                        </div>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRegenerateThankYou(contrib.id, 'English')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg"
                      >
                        Draft Thank-You Note
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: WEDDING QR STUDIO */}
        {activeTab === 'qr' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-[#E6DDD0] rounded-xl p-8 text-center flex flex-col items-center justify-center">
              <p className="text-xs font-semibold text-[#6B1D2F] mb-2">
                Printable Invitation & Venue Card
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#1F1A17]">
                {store.couple.coupleNames}
              </h2>
              <p className="text-xs text-[#6B5F57] mt-1 mb-6">
                {store.couple.weddingDate} · {store.couple.venue}
              </p>

              <div className="p-5 bg-[#FAF7F2] border border-[#E6DDD0] rounded-xl">
                <QRCodeSVG
                  value={publicUrl}
                  size={200}
                  bgColor="#FAF7F2"
                  fgColor="#1F1A17"
                  level="M"
                />
              </div>

              {/* Hidden high-res canvas for clean PNG download */}
              <div ref={qrCanvasWrapperRef} className="hidden" aria-hidden="true">
                <QRCodeCanvas
                  value={publicUrl}
                  size={512}
                  bgColor="#FFFFFF"
                  fgColor="#1F1A17"
                  level="H"
                  includeMargin
                />
              </div>

              <p className="mt-5 text-xs text-[#5A4F48] max-w-sm leading-relaxed">
                Scan this code to open our wedding gift registry, ask the VIVAAH Guest Concierge for gift ideas, and celebrate with us.
              </p>
              <p className="mt-2 font-mono text-xs text-[#6B1D2F] break-all">{publicUrl}</p>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E6DDD0] rounded-xl p-6 flex flex-col justify-between no-print">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                  Share & Print Controls
                </h3>
                <p className="mt-2 text-sm text-[#5A4F48] leading-relaxed">
                  Print this card for reception welcome tables, place inside wedding invitation envelopes, or share the direct guest link via WhatsApp. Guests require zero login or app install.
                </p>

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] transition-colors"
                  >
                    {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedLink ? 'Public Wedding Link Copied' : 'Copy Public Wedding Page Link'}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadQR}
                      className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#1F1A17] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download QR PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#1F1A17] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                      Print QR Card
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-5 border-t border-[#E6DDD0] flex items-center justify-between text-xs text-[#6B5F57]">
                <span>Public Registry Route</span>
                <Link
                  to={`/guest/${store.couple.publicToken}`}
                  className="font-semibold text-[#6B1D2F] hover:underline"
                >
                  Open /guest/{store.couple.publicToken} →
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
