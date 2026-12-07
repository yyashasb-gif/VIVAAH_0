import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gift,
  Heart,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useVivaahStore } from '../hooks/useVivaahStore';
import { useAiStatus } from '../hooks/useAiStatus';
import { formatINR } from '../services/storage';
import {
  orchestrateContribution,
  orchestrateGuestConcierge,
  resetDemoData,
} from '../services/orchestrator';
import type {
  AppreciationLanguage,
  ConciergeResponse,
  ContributionExecutionResult,
  WeddingGoal,
} from '../types/vivaah';

interface ChatMessage {
  id: string;
  sender: 'guest' | 'concierge';
  text: string;
  conciergeData?: ConciergeResponse;
}

function makeFreshIdempotencyKey(goalId: string): string {
  return `idem-${goalId.replace('goal-', '')}-${Date.now().toString(36)}`;
}

export function GuestPortalPage() {
  const { token } = useParams<{ token: string }>();
  const store = useVivaahStore();
  const aiStatus = useAiStatus();

  const tokenMismatch =
    Boolean(token) && token !== store.couple.publicToken;

  // Guest Concierge Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'concierge',
      text: `Namaste! Welcome to ${store.couple.coupleNames}'s wedding registry. Share your gifting budget or preferences (for example, "I have a budget of ₹3,000. What would be a good gift?") and I will match you with a meaningful goal.`,
    },
  ]);

  // Contribution Modal/Panel state
  const [selectedGoal, setSelectedGoal] = useState<WeddingGoal | null>(
    () => store.goals.find((g) => g.status !== 'FUNDED') || store.goals[0] || null
  );
  const [guestName, setGuestName] = useState('Ananya Rao');
  const [guestNote, setGuestNote] = useState('Wishing Aarav & Ananya a lifetime of happiness!');
  const [contribAmount, setContribAmount] = useState('2000');
  const [thankYouLang, setThankYouLang] = useState<AppreciationLanguage>('English');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    makeFreshIdempotencyKey(store.goals[0]?.id || 'kerala')
  );
  const [lastSubmittedKey, setLastSubmittedKey] = useState<string | null>(null);
  const [contribLoading, setContribLoading] = useState(false);
  const [lastResult, setLastResult] = useState<ContributionExecutionResult | null>(null);

  const activeGoalInStore =
    store.goals.find((g) => g.id === selectedGoal?.id) || store.goals[0] || null;

  const handleSelectGoalForContribution = (goal: WeddingGoal, suggestedAmt?: number) => {
    setSelectedGoal(goal);
    setLastResult(null);
    const defaultAmt =
      suggestedAmt ??
      (goal.remainingAmount > 0 ? Math.min(2000, goal.remainingAmount) : 500);
    setContribAmount(String(defaultAmt));
    setIdempotencyKey(makeFreshIdempotencyKey(goal.id));
    const el = document.getElementById('contribution-panel');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const sendConciergeMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const guestMsg: ChatMessage = {
      id: `g-${Date.now()}`,
      sender: 'guest',
      text: trimmed,
    };
    setMessages((prev) => [...prev, guestMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const response = await orchestrateGuestConcierge(trimmed);
      const botMsg: ChatMessage = {
        id: `c-${Date.now()}`,
        sender: 'concierge',
        text: response.reply,
        conciergeData: response,
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendConciergeMessage(chatInput);
  };

  const handleConfirmContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoalInStore) return;
    setContribLoading(true);
    try {
      const result = await orchestrateContribution({
        goalId: activeGoalInStore.id,
        guestName,
        guestNote,
        amount: Number(contribAmount),
        idempotencyKey,
        language: thankYouLang,
      });
      setLastResult(result);
      if (result.accepted) {
        setLastSubmittedKey(result.contribution.idempotencyKey);
      }
    } finally {
      setContribLoading(false);
    }
  };

  const handleTestDuplicateKey = async () => {
    const keyToReplay =
      lastSubmittedKey ||
      store.contributions.find((c) => c.status === 'VERIFIED')?.idempotencyKey;
    if (!keyToReplay || !activeGoalInStore) return;
    setIdempotencyKey(keyToReplay);
    setContribLoading(true);
    try {
      const result = await orchestrateContribution({
        goalId: activeGoalInStore.id,
        guestName,
        guestNote,
        amount: Number(contribAmount) || 2000,
        idempotencyKey: keyToReplay,
        language: thankYouLang,
      });
      setLastResult(result);
    } finally {
      setContribLoading(false);
    }
  };

  const handleTestOverfunding = async (goal: WeddingGoal) => {
    setSelectedGoal(goal);
    setContribAmount('500');
    const freshKey = makeFreshIdempotencyKey(goal.id);
    setIdempotencyKey(freshKey);
    setContribLoading(true);
    try {
      const result = await orchestrateContribution({
        goalId: goal.id,
        guestName: 'Test Safeguard Guest',
        guestNote: 'Testing overfunding protection on funded goal.',
        amount: 500,
        idempotencyKey: freshKey,
        language: 'English',
      });
      setLastResult(result);
    } finally {
      setContribLoading(false);
    }
  };

  const handleReset = () => {
    const fresh = resetDemoData();
    setSelectedGoal(fresh.goals[0]);
    setContribAmount('2000');
    setIdempotencyKey(makeFreshIdempotencyKey(fresh.goals[0].id));
    setLastSubmittedKey(null);
    setLastResult(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'concierge',
        text: `Namaste! Welcome to ${fresh.couple.coupleNames}'s wedding registry. Share your gifting budget or preferences (for example, "I have a budget of ₹3,000. What would be a good gift?") and I will match you with a meaningful goal.`,
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A17] pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {tokenMismatch && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-[#F3EDE2] border border-[#B68D40]/40 text-xs text-[#1F1A17] flex flex-wrap items-center justify-between gap-2">
            <span>
              Registry token "{token}" redirected to active wedding demo ({store.couple.publicToken}).
            </span>
            <Link to={`/guest/${store.couple.publicToken}`} className="font-semibold text-[#6B1D2F] underline">
              Go to /guest/{store.couple.publicToken}
            </Link>
          </div>
        )}

        {/* Public Wedding Banner */}
        <section className="bg-white border border-[#E6DDD0] rounded-xl overflow-hidden mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 min-h-[240px] sm:min-h-[300px] bg-[#F3EDE2]">
              <img
                src={store.couple.coverImage}
                alt={store.couple.coupleNames}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-semibold text-[#6B1D2F]">
                    Wedding Gift Registry · {store.couple.weddingDate}
                  </p>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#5A4F48] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Demo
                  </button>
                </div>

                <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1F1A17] leading-tight">
                  {store.couple.coupleNames}
                </h1>
                <p className="text-xs text-[#6B5F57] mt-1">{store.couple.venue}</p>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#5A4F48]">
                  {store.couple.welcomeMessage}
                </p>
              </div>

              <div className="mt-6 pt-5 border-t border-[#E6DDD0] flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B5F57]">
                <span>Demo contribution only — no real payment is processed.</span>
                <span className="font-medium text-[#1F1A17]">
                  AI Mode:{' '}
                  {aiStatus.geminiConfigured
                    ? 'Gemini 4 Hydrogen'
                    : 'Deterministic Fallback'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Main Guest Experience: Goals Left (7 cols) + AI Concierge & Contribution Simulator Right (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Gift Goals List */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">
                  Meaningful Registry Goals
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#1F1A17]">
                  Choose a Gift Goal
                </h2>
              </div>
              <span className="text-xs text-[#6B5F57] tabular-nums">
                {store.goals.filter((g) => g.status !== 'FUNDED').length} active ·{' '}
                {store.goals.filter((g) => g.status === 'FUNDED').length} funded
              </span>
            </div>

            <div className="space-y-5">
              {store.goals.map((goal) => {
                const isFunded = goal.status === 'FUNDED' || goal.remainingAmount <= 0;
                const isSelected = activeGoalInStore?.id === goal.id;

                return (
                  <article
                    key={goal.id}
                    className={`bg-white border rounded-xl overflow-hidden transition-colors ${
                      isSelected ? 'border-[#6B1D2F]' : 'border-[#E6DDD0]'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
                      <div className="sm:col-span-4 min-h-[180px] bg-[#F3EDE2] flex items-center justify-center">
                        {goal.imageUrl ? (
                          <img
                            src={goal.imageUrl}
                            alt={goal.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="p-6 text-center">
                            <Gift className="w-8 h-8 text-[#6B1D2F] mx-auto mb-2" />
                            <span className="text-xs font-medium text-[#5A4F48]">
                              {goal.category}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-8 p-5 sm:p-6 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                            <span className="text-[#6B5F57]">
                              {goal.category} · Priority: {goal.priority}
                            </span>
                            <span
                              className={`font-semibold ${
                                isFunded ? 'text-[#1E6B4B]' : 'text-[#6B1D2F]'
                              }`}
                            >
                              {isFunded ? 'FULLY FUNDED' : 'OPEN FOR GIFTS'}
                            </span>
                          </div>

                          <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                            {goal.title}
                          </h3>
                          <p className="mt-1.5 text-sm text-[#5A4F48] leading-relaxed">
                            {goal.description}
                          </p>
                        </div>

                        <div className="mt-5">
                          <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                            <span className="text-[#5A4F48]">
                              Contributed:{' '}
                              <strong className="text-[#1E6B4B]">
                                {formatINR(goal.contributedAmount)}
                              </strong>{' '}
                              of {formatINR(goal.targetAmount)}
                            </span>
                            <span className="font-mono font-semibold text-[#1F1A17]">
                              {goal.progressPercent}%
                            </span>
                          </div>

                          <div className="h-2 w-full bg-[#F3EDE2] rounded-full overflow-hidden mb-4">
                            <div
                              className={`h-full transition-all duration-300 ${
                                isFunded ? 'bg-[#1E6B4B]' : 'bg-[#6B1D2F]'
                              }`}
                              style={{ width: `${goal.progressPercent}%` }}
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs font-medium text-[#1F1A17] tabular-nums">
                              Remaining: {formatINR(goal.remainingAmount)}
                            </span>

                            {isFunded ? (
                              <button
                                type="button"
                                onClick={() => void handleTestOverfunding(goal)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#6B1D2F] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2]"
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Test Overfunding Block (₹500)
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSelectGoalForContribution(goal)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] transition-colors whitespace-nowrap shrink-0"
                              >
                                Contribute to Goal
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* RIGHT: AI Guest Concierge & Simulated Contribution Panel */}
          <div className="lg:col-span-5 space-y-6">
            {/* AI Guest Concierge Chat (Agent 3 -> Agent 2) */}
            <section className="bg-white border border-[#E6DDD0] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E6DDD0] bg-[#FAF7F2] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#6B1D2F]" />
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#1F1A17] leading-none">
                      AI Guest Concierge
                    </h2>
                    <p className="text-[11px] text-[#6B5F57] mt-1">
                      Powered by Guest Concierge & Gift Intelligence Agents
                    </p>
                  </div>
                </div>
                <Sparkles className="w-4 h-4 text-[#B68D40]" />
              </div>

              <div className="p-4 space-y-3 max-h-[360px] overflow-y-auto bg-white">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.sender === 'guest' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.sender === 'guest'
                          ? 'bg-[#6B1D2F] text-white'
                          : 'bg-[#FAF7F2] border border-[#E6DDD0] text-[#1F1A17]'
                      }`}
                    >
                      <p>{m.text}</p>

                      {m.conciergeData?.recommendation && (
                        <div className="mt-3 pt-3 border-t border-[#E6DDD0] space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#6B1D2F]">
                              Recommended Match
                            </span>
                            <span className="font-mono text-[#6B5F57] tabular-nums">
                              Budget:{' '}
                              {m.conciergeData.extractedBudget
                                ? formatINR(m.conciergeData.extractedBudget)
                                : 'Flexible'}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#1F1A17]">
                            {m.conciergeData.recommendation.goal.title} — Suggest{' '}
                            <span className="font-mono text-[#1E6B4B]">
                              {formatINR(m.conciergeData.recommendation.suggestedAmount)}
                            </span>
                          </p>
                          <p className="text-xs text-[#5A4F48]">
                            {m.conciergeData.recommendation.reason}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectGoalForContribution(
                                m.conciergeData!.recommendation!.goal,
                                m.conciergeData!.recommendation!.suggestedAmount
                              )
                            }
                            className="w-full mt-1 px-3 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] transition-colors"
                          >
                            Select {formatINR(m.conciergeData.recommendation.suggestedAmount)} for{' '}
                            {m.conciergeData.recommendation.goal.title}
                          </button>
                        </div>
                      )}

                      {m.conciergeData && (
                        <p className="mt-2 text-[11px] text-[#6B5F57]">
                          Engine:{' '}
                          {m.conciergeData.engineMode === 'gemini'
                            ? 'Gemini 4 Hydrogen'
                            : 'Deterministic AI Fallback'}
                        </p>
                      )}
                    </div>
                  </div>
                ))}

                {chatLoading && (
                  <p className="text-xs text-[#6B5F57]">
                    Concierge is consulting Gift Intelligence Agent...
                  </p>
                )}
              </div>

              <div className="px-4 py-3 border-t border-[#E6DDD0] bg-[#FAF7F2] space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void sendConciergeMessage(
                        'I have a budget of ₹3,000. What would be a good gift?'
                      )
                    }
                    className="text-left text-xs px-3 py-1.5 rounded-lg bg-white border border-[#E6DDD0] text-[#6B1D2F] font-medium hover:bg-[#F3EDE2] transition-colors"
                  >
                    Try: "I have a budget of ₹3,000. What would be a good gift?"
                  </button>
                </div>

                <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask about goals or share your budget (e.g. ₹3,000)..."
                    className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#E6DDD0] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    aria-label="Send message to Guest Concierge"
                    className="px-4 py-2.5 text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </section>

            {/* Simulated Contribution Coordinator Form (Agent 4 -> Agent 5 -> Agent 6) */}
            <section
              id="contribution-panel"
              className="bg-white border border-[#E6DDD0] rounded-xl p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs font-semibold text-[#6B1D2F]">
                    Simulated Gift Checkout
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                    Confirm Your Contribution
                  </h2>
                </div>
                <Heart className="w-5 h-5 text-[#B68D40]" />
              </div>

              <p className="text-xs text-[#6B5F57] mb-4">
                Demo contribution only — no real payment is processed. Protected by Contribution Coordinator overfunding and idempotency checks.
              </p>

              <form onSubmit={handleConfirmContribution} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                    Selected Wedding Goal
                  </label>
                  <select
                    value={activeGoalInStore?.id || ''}
                    onChange={(e) => {
                      const found = store.goals.find((g) => g.id === e.target.value);
                      if (found) handleSelectGoalForContribution(found);
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                  >
                    {store.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({formatINR(g.remainingAmount)} remaining · {g.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                      Contribution Amount (INR)
                    </label>
                    <input
                      type="number"
                      value={contribAmount}
                      onChange={(e) => setContribAmount(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                      Thank-You Language
                    </label>
                    <select
                      value={thankYouLang}
                      onChange={(e) => setThankYouLang(e.target.value as AppreciationLanguage)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                    >
                      <option value="English">English</option>
                      <option value="Kannada">Kannada</option>
                      <option value="Hindi">Hindi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                      Idempotency Key
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={idempotencyKey}
                        onChange={(e) => setIdempotencyKey(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          activeGoalInStore &&
                          setIdempotencyKey(makeFreshIdempotencyKey(activeGoalInStore.id))
                        }
                        className="px-2.5 py-2 text-xs font-medium bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] shrink-0"
                      >
                        New
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A4F48] mb-1">
                    Blessing / Message for the Couple
                  </label>
                  <input
                    type="text"
                    value={guestNote}
                    onChange={(e) => setGuestNote(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={contribLoading || !activeGoalInStore}
                  className="w-full py-3 text-sm font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] disabled:opacity-50 transition-colors"
                >
                  {contribLoading
                    ? 'Coordinating Agents...'
                    : `Confirm Simulated Contribution (${formatINR(Number(contribAmount) || 0)})`}
                </button>

                {lastSubmittedKey && (
                  <button
                    type="button"
                    onClick={() => void handleTestDuplicateKey()}
                    className="w-full py-2 text-xs font-semibold text-[#5A4F48] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors"
                  >
                    Replay Last Idempotency Key (Test Duplicate Protection)
                  </button>
                )}
              </form>

              {lastResult && (
                <div
                  role="status"
                  className={`mt-5 p-4 rounded-xl border ${
                    lastResult.accepted
                      ? 'bg-[#1E6B4B]/8 border-[#1E6B4B]/30 text-[#1F1A17]'
                      : 'bg-[#B91C1C]/8 border-[#B91C1C]/30 text-[#1F1A17]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {lastResult.accepted ? (
                      <CheckCircle2 className="w-5 h-5 text-[#1E6B4B] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold">
                        {lastResult.accepted
                          ? 'Simulated Contribution Verified'
                          : `Contribution Rejected (${lastResult.code})`}
                      </p>
                      <p className="text-xs text-[#5A4F48] leading-relaxed">
                        {lastResult.message}
                      </p>

                      {lastResult.thankYou && (
                        <div className="pt-2 border-t border-[#1E6B4B]/20">
                          <p className="text-[11px] font-semibold text-[#1E6B4B] mb-1">
                            Appreciation Agent ({lastResult.thankYou.language})
                          </p>
                          <p className="text-xs italic text-[#1F1A17]">
                            "{lastResult.thankYou.message}"
                          </p>
                        </div>
                      )}

                      <div className="pt-1">
                        <Link
                          to="/control-tower"
                          className="text-xs font-semibold text-[#6B1D2F] hover:underline"
                        >
                          Inspect execution trace in Agent Control Tower →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
