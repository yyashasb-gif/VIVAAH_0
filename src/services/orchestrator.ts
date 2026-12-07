import {
  formatINR,
  loadStoreState,
  resetStoreState,
  saveStoreState,
} from './storage';
import type {
  AgentHandoff,
  AgentId,
  AgentRun,
  AgentStep,
  AppreciationLanguage,
  ConciergeResponse,
  Contribution,
  ContributionExecutionResult,
  CoupleProfile,
  EngineMode,
  GiftRecommendation,
  GoalCategory,
  GoalPriority,
  PlannedGoalDraft,
  ThankYouMessage,
  ToolExecutionLog,
  VivaahStoreState,
  WeddingGoal,
} from '../types/vivaah';

type Listener = (state: VivaahStoreState) => void;

const listeners = new Set<Listener>();
let memoryState: VivaahStoreState = loadStoreState();

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function emit(next: VivaahStoreState): VivaahStoreState {
  next.lastUpdatedAt = new Date().toISOString();
  memoryState = next;
  saveStoreState(next);
  listeners.forEach((fn) => fn(next));
  return next;
}

export function subscribeStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStoreState(): VivaahStoreState {
  return memoryState;
}

export function resetDemoData(): VivaahStoreState {
  const fresh = resetStoreState();
  memoryState = fresh;
  listeners.forEach((fn) => fn(fresh));
  return fresh;
}

function recordAgentExecution(
  state: VivaahStoreState,
  agentId: AgentId,
  activity: string,
  isError = false
) {
  const nowIso = new Date().toISOString();
  const agent = state.agents[agentId];
  agent.lastExecutionAt = nowIso;
  agent.status = isError ? 'ERROR' : 'ONLINE';
  if (isError) {
    agent.errorCount += 1;
  } else {
    agent.successCount += 1;
  }
  agent.recentActivities = [activity, ...agent.recentActivities].slice(0, 8);
}

function appendRunAndLogs(
  state: VivaahStoreState,
  run: AgentRun,
  tools: ToolExecutionLog[]
) {
  state.agentRuns = [run, ...state.agentRuns].slice(0, 50);
  state.toolLogs = [...tools, ...state.toolLogs].slice(0, 100);
}

// ============================================================================
// AGENT 5 — GOAL INTELLIGENCE AGENT
// ============================================================================
export function recalculateAllGoals(state: VivaahStoreState): {
  updatedGoals: WeddingGoal[];
  insights: string[];
} {
  const verifiedByGoal = new Map<string, number>();
  for (const c of state.contributions) {
    if (c.status === 'VERIFIED') {
      verifiedByGoal.set(c.goalId, (verifiedByGoal.get(c.goalId) || 0) + c.amount);
    }
  }

  const nowIso = new Date().toISOString();
  const updatedGoals = state.goals.map((goal) => {
    const contributedAmount = verifiedByGoal.get(goal.id) || 0;
    const remainingAmount = Math.max(0, goal.targetAmount - contributedAmount);
    const progressPercent =
      goal.targetAmount > 0
        ? Math.min(100, Math.round((contributedAmount / goal.targetAmount) * 100))
        : 0;
    const status =
      remainingAmount === 0
        ? 'FUNDED'
        : progressPercent < 25
          ? 'UNDERFUNDED'
          : 'ACTIVE';

    return {
      ...goal,
      contributedAmount,
      remainingAmount,
      progressPercent,
      status,
      updatedAt: nowIso,
    } satisfies WeddingGoal;
  });

  state.goals = updatedGoals;

  const fundedCount = updatedGoals.filter((g) => g.status === 'FUNDED').length;
  const underfunded = updatedGoals.filter((g) => g.status === 'UNDERFUNDED');
  const nearCompletion = updatedGoals.filter(
    (g) => g.status === 'ACTIVE' && g.progressPercent >= 60
  );

  const insights: string[] = [];
  if (nearCompletion.length > 0) {
    const top = nearCompletion[0];
    insights.push(
      `${top.title} is ${top.progressPercent}% funded with only ${formatINR(top.remainingAmount)} remaining.`
    );
  }
  if (fundedCount > 0) {
    insights.push(
      `${fundedCount} gift ${fundedCount === 1 ? 'goal has' : 'goals have'} reached 100% funding and will no longer be recommended to guests.`
    );
  }
  if (underfunded.length > 0) {
    insights.push(
      `${underfunded.map((g) => g.title).join(', ')} ${underfunded.length === 1 ? 'is' : 'are'} currently underfunded (<25%) and prioritized for larger guest budgets.`
    );
  }
  if (insights.length === 0) {
    insights.push('All active wedding gift goals are progressing steadily.');
  }

  return { updatedGoals, insights };
}

export function getCoupleInsights(state: VivaahStoreState): string[] {
  const funded = state.goals.filter((g) => g.status === 'FUNDED');
  const near = state.goals.filter((g) => g.status !== 'FUNDED' && g.progressPercent >= 60);
  const under = state.goals.filter((g) => g.status === 'UNDERFUNDED');
  const list: string[] = [];

  for (const g of near) {
    list.push(
      `${g.title} is ${g.progressPercent}% complete — just ${formatINR(g.remainingAmount)} more to fully fund.`
    );
  }
  for (const g of funded) {
    list.push(
      `${g.title} is 100% funded (${formatINR(g.targetAmount)}). Gift Intelligence automatically stopped recommending it.`
    );
  }
  for (const g of under) {
    list.push(
      `${g.title} sits at ${g.progressPercent}% (${formatINR(g.remainingAmount)} remaining). Consider sharing your QR card with family circles.`
    );
  }
  return list;
}

// ============================================================================
// AGENT 2 — GIFT INTELLIGENCE AGENT
// ============================================================================
export function computeGiftRecommendations(
  goals: WeddingGoal[],
  budget: number | null,
  preferenceText = ''
): GiftRecommendation[] {
  const activeGoals = goals.filter(
    (g) => g.status !== 'FUNDED' && g.remainingAmount > 0
  );

  if (activeGoals.length === 0) {
    return [];
  }

  const pref = preferenceText.toLowerCase();

  const scored = activeGoals.map((goal) => {
    let score = 50;
    const text = `${goal.title} ${goal.category} ${goal.description}`.toLowerCase();

    // Preference keyword match
    if (pref) {
      const words = pref.split(/\s+/).filter((w) => w.length > 3);
      for (const w of words) {
        if (text.includes(w)) score += 25;
      }
      if (
        (pref.includes('travel') || pref.includes('trip') || pref.includes('honeymoon')) &&
        goal.category === 'Experience'
      ) {
        score += 30;
      }
      if (
        (pref.includes('home') || pref.includes('appliance') || pref.includes('useful')) &&
        (goal.category === 'Home Appliances' || goal.category === 'Kitchen Essentials')
      ) {
        score += 20;
      }
    }

    // Prioritize goals closer to completion or affordable relative to budget
    if (goal.progressPercent >= 50) score += 25;
    if (goal.priority === 'High' || goal.priority === 'Essential') score += 10;

    let suggestedAmount: number;
    if (budget && budget > 0) {
      if (budget >= goal.remainingAmount) {
        suggestedAmount = goal.remainingAmount;
        score += 15;
      } else if (goal.remainingAmount <= 5000 && budget >= 2500) {
        // Classic thoughtful partial contribution leaving cushion in guest's ₹3,000 budget
        suggestedAmount = Math.min(2000, goal.remainingAmount, budget);
        score += 22;
      } else {
        suggestedAmount = Math.min(budget, goal.remainingAmount);
      }
    } else {
      suggestedAmount = Math.min(2000, goal.remainingAmount);
    }

    // Ensure suggested amount is positive and clean
    suggestedAmount = Math.max(100, Math.min(suggestedAmount, goal.remainingAmount));

    const remainingAfterContribution = Math.max(0, goal.remainingAmount - suggestedAmount);

    let reason = '';
    if (goal.progressPercent >= 50) {
      reason = `${goal.title} is already ${goal.progressPercent}% funded with ${formatINR(goal.remainingAmount)} remaining. Contributing ${formatINR(suggestedAmount)} fits comfortably within your ${budget ? formatINR(budget) : 'gift'} budget and brings the couple meaningfully closer to completing this goal.`;
    } else {
      reason = `${goal.title} (${goal.category}) currently has ${formatINR(goal.remainingAmount)} remaining toward its ${formatINR(goal.targetAmount)} target. A partial gift of ${formatINR(suggestedAmount)} gives a strong boost to this essential registry item.`;
    }

    return {
      goal,
      suggestedAmount,
      reason,
      remainingAfterContribution,
      fitScore: score,
    } satisfies GiftRecommendation;
  });

  return scored.sort((a, b) => b.fitScore - a.fitScore);
}

// ============================================================================
// AGENT 3 — GUEST CONCIERGE AGENT (NLP + Budget Extraction)
// ============================================================================
export function extractBudgetFromText(message: string): number | null {
  const cleaned = message.replace(/,/g, '');
  // Match "₹3000", "Rs 3000", "INR 3000", "budget of 3000", "3k"
  const kMatch = cleaned.match(/(?:₹|rs\.?|inr|budget(?:\s+of)?|spend|have)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Math.round(parseFloat(kMatch[1]) * 1000);
    if (val > 0) return val;
  }
  const numMatch = cleaned.match(/(?:₹|rs\.?|inr|budget(?:\s+of|\s+is)?|spend|around|about)\s*(\d{3,7})/i);
  if (numMatch) {
    const val = parseInt(numMatch[1], 10);
    if (val > 0) return val;
  }
  const bareNum = cleaned.match(/\b(\d{3,7})\b/);
  if (bareNum) {
    const val = parseInt(bareNum[1], 10);
    if (val >= 100) return val;
  }
  return null;
}

export async function orchestrateGuestConcierge(
  message: string
): Promise<ConciergeResponse> {
  const startMs = performance.now();
  const startedAt = new Date().toISOString();
  const runId = uid('run');
  const state = structuredClone(memoryState);
  const steps: AgentStep[] = [];
  const tools: ToolExecutionLog[] = [];
  const handoffs: AgentHandoff[] = [];

  const extractedBudget = extractBudgetFromText(message);
  let engineMode: EngineMode = 'deterministic-fallback';
  let fallbackNotice: string | undefined;
  let geminiReply: string | undefined;
  let geminiRecommendedId: string | null | undefined;
  let geminiSuggestedAmount: number | null | undefined;
  let geminiExplanation: string | undefined;
  let intent = extractedBudget ? 'recommendation' : 'inquiry';

  // Step 1: Orchestrator receives message & delegates to Guest Concierge
  handoffs.push({
    from: 'ORCHESTRATOR',
    to: 'GUEST_CONCIERGE',
    reason: 'Parse natural-language guest message and extract budget/preferences.',
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'ORCHESTRATOR',
    agentName: 'VIVAAH Orchestrator',
    action: 'Route guest inquiry',
    inputSummary: `"${message.slice(0, 72)}"`,
    outputSummary: 'Dispatched to Guest Concierge Agent.',
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 4,
  });

  // Call secure server endpoint (which uses Gemini 4 Hydrogen if configured, else clearly flags fallback)
  try {
    const resp = await fetch('/api/ai/concierge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        coupleName: state.couple.coupleNames,
        goals: state.goals,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        mode: EngineMode;
        useFallback?: boolean;
        reason?: string;
        error?: string;
        extractedBudget?: number | null;
        intent?: string;
        recommendedGoalId?: string | null;
        suggestedAmount?: number | null;
        explanation?: string;
        reply?: string;
      };
      if (data.mode === 'gemini' && !data.useFallback) {
        engineMode = 'gemini';
        geminiReply = data.reply;
        geminiRecommendedId = data.recommendedGoalId;
        geminiSuggestedAmount = data.suggestedAmount;
        geminiExplanation = data.explanation;
        if (data.intent) intent = data.intent;
      } else {
        engineMode = 'deterministic-fallback';
        fallbackNotice = data.error || data.reason || 'Using deterministic AI fallback.';
      }
    }
  } catch {
    engineMode = 'deterministic-fallback';
    fallbackNotice = 'Server AI endpoint unreachable; executed deterministic local agent pipeline.';
  }

  tools.push({
    id: uid('tool'),
    runId,
    agentId: 'GUEST_CONCIERGE',
    toolName: 'extract_guest_budget',
    argsSummary: `message="${message.slice(0, 50)}"`,
    resultSummary: extractedBudget
      ? `Extracted budget ${formatINR(extractedBudget)} (${engineMode})`
      : `No numeric budget found; intent=${intent}`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'GUEST_CONCIERGE',
    agentName: 'Guest Concierge Agent',
    action: 'Extract guest budget & intent',
    inputSummary: `Message length ${message.length} chars`,
    outputSummary: extractedBudget
      ? `Detected budget ${formatINR(extractedBudget)}. Delegating to Gift Intelligence.`
      : `Classified intent "${intent}". Checking active gift goals.`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 12,
  });

  // Step 2: Handoff to Gift Intelligence Agent
  handoffs.push({
    from: 'GUEST_CONCIERGE',
    to: 'GIFT_INTELLIGENCE',
    reason: 'Query active unfunded goals and rank best match for guest budget.',
  });

  const ranked = computeGiftRecommendations(state.goals, extractedBudget, message);

  // Enforce strict invariant: NEVER allow Gemini to recommend a funded goal
  let primaryRec: GiftRecommendation | null = ranked[0] || null;
  if (engineMode === 'gemini' && geminiRecommendedId) {
    const matched = ranked.find((r) => r.goal.id === geminiRecommendedId);
    if (matched) {
      const safeAmount =
        geminiSuggestedAmount &&
        geminiSuggestedAmount > 0 &&
        geminiSuggestedAmount <= matched.goal.remainingAmount &&
        (!extractedBudget || geminiSuggestedAmount <= extractedBudget)
          ? Math.round(geminiSuggestedAmount)
          : matched.suggestedAmount;
      primaryRec = {
        ...matched,
        suggestedAmount: safeAmount,
        remainingAfterContribution: Math.max(0, matched.goal.remainingAmount - safeAmount),
        reason: geminiExplanation || matched.reason,
      };
    }
  }

  tools.push({
    id: uid('tool'),
    runId,
    agentId: 'GIFT_INTELLIGENCE',
    toolName: 'rank_active_gift_goals',
    argsSummary: `budget=${extractedBudget ?? 'any'}, activeGoals=${ranked.length}`,
    resultSummary: primaryRec
      ? `Recommended "${primaryRec.goal.title}" (${formatINR(primaryRec.suggestedAmount)}) · Remaining ${formatINR(primaryRec.goal.remainingAmount)}`
      : 'All wedding goals are 100% funded.',
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'GIFT_INTELLIGENCE',
    agentName: 'Gift Intelligence Agent',
    action: 'Evaluate & rank unfunded goals',
    inputSummary: `Active goals: ${ranked.length}, Budget: ${extractedBudget ? formatINR(extractedBudget) : 'Flexible'}`,
    outputSummary: primaryRec
      ? `Top pick: ${primaryRec.goal.title} — suggest ${formatINR(primaryRec.suggestedAmount)} (${formatINR(primaryRec.goal.remainingAmount)} currently remaining).`
      : 'No unfunded goals left to recommend.',
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 8,
  });

  let reply: string;
  if (geminiReply && primaryRec) {
    reply = geminiReply;
  } else if (primaryRec) {
    if (primaryRec.goal.id === 'goal-kerala-honeymoon') {
      reply = `${state.couple.coupleNames} are saving for their ${primaryRec.goal.title} (${formatINR(primaryRec.goal.remainingAmount)} remaining out of ${formatINR(primaryRec.goal.targetAmount)}). You can contribute ${formatINR(primaryRec.suggestedAmount)} toward this goal and help make their trip special!`;
    } else {
      reply = `${state.couple.coupleNames} would love your support toward their ${primaryRec.goal.title} (${formatINR(primaryRec.goal.remainingAmount)} remaining). A thoughtful contribution of ${formatINR(primaryRec.suggestedAmount)} fits your ${extractedBudget ? formatINR(extractedBudget) : 'gifting'} preference nicely.`;
    }
  } else {
    reply = `Wonderful news — all of ${state.couple.coupleNames}'s current gift goals are 100% funded! Thank you for celebrating with them.`;
  }

  const totalMs = Math.max(12, Math.round(performance.now() - startMs));
  const completedAt = new Date().toISOString();

  recordAgentExecution(
    state,
    'ORCHESTRATOR',
    `Coordinated Guest Concierge → Gift Intelligence for "${message.slice(0, 40)}"`
  );
  recordAgentExecution(
    state,
    'GUEST_CONCIERGE',
    extractedBudget
      ? `Extracted ${formatINR(extractedBudget)} budget from guest inquiry`
      : 'Answered guest registry question'
  );
  recordAgentExecution(
    state,
    'GIFT_INTELLIGENCE',
    primaryRec
      ? `Recommended ${primaryRec.goal.title} (${formatINR(primaryRec.suggestedAmount)})`
      : 'Confirmed all goals are funded'
  );

  appendRunAndLogs(
    state,
    {
      id: runId,
      requestType: 'GUEST_CONCIERGE_RECOMMENDATION',
      summary: primaryRec
        ? `Guest Concierge & Gift Intelligence recommended ${primaryRec.goal.title} (${formatINR(primaryRec.suggestedAmount)})`
        : 'All wedding goals are funded',
      status: 'COMPLETED',
      engineMode,
      startedAt,
      completedAt,
      durationMs: totalMs,
      steps,
      handoffs,
    },
    tools
  );

  emit(state);

  return {
    runId,
    extractedBudget,
    intent,
    reply,
    recommendation: primaryRec,
    alternativeRecommendations: ranked.slice(1),
    engineMode,
    fallbackNotice,
  };
}

// ============================================================================
// AGENT 6 — APPRECIATION AGENT
// ============================================================================
export function generateDeterministicThankYou(
  coupleNames: string,
  guestName: string,
  goalTitle: string,
  amount: number,
  language: AppreciationLanguage
): string {
  const safeGuest = guestName.trim() || 'Dear Friend';
  if (language === 'Kannada') {
    return `ಪ್ರಿಯ ${safeGuest}, ನಮ್ಮ "${goalTitle}" ಕನಸಿಗೆ ${formatINR(amount)} ಕೊಡುಗೆ ನೀಡಿದ್ದಕ್ಕಾಗಿ ಹೃತ್ಪೂರ್ವಕ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಆಶೀರ್ವಾದ ಮತ್ತು ಪ್ರೀತಿ ${coupleNames} ಅವರ ಹೊಸ ಜೀವನಕ್ಕೆ ಅಪಾರ ಸಂತೋಷ ತಂದಿದೆ!`;
  }
  if (language === 'Hindi') {
    return `प्रिय ${safeGuest}, हमारे "${goalTitle}" के लिए ${formatINR(amount)} के आपके स्नेहपूर्ण योगदान के लिए हृदय से धन्यवाद। आपका आशीर्वाद और शुभकामनाएं ${coupleNames} के नए जीवन को और भी खास बनाती हैं!`;
  }
  return `Dear ${safeGuest}, thank you for helping us make our ${goalTitle} special. Your thoughtful contribution of ${formatINR(amount)} means a lot to ${coupleNames}!`;
}

async function createVerifiedThankYou(
  couple: CoupleProfile,
  contribution: Contribution,
  language: AppreciationLanguage
): Promise<{ thankYou: ThankYouMessage; engineMode: EngineMode }> {
  if (contribution.status !== 'VERIFIED') {
    throw new Error('Appreciation Agent cannot generate thank-you notes for unverified contributions.');
  }

  let engineMode: EngineMode = 'deterministic-fallback';
  let text = generateDeterministicThankYou(
    couple.coupleNames,
    contribution.guestName,
    contribution.goalTitle,
    contribution.amount,
    language
  );

  try {
    const resp = await fetch('/api/ai/appreciation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coupleName: couple.coupleNames,
        guestName: contribution.guestName,
        goalTitle: contribution.goalTitle,
        amount: contribution.amount,
        language,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        mode: EngineMode;
        useFallback?: boolean;
        message?: string;
      };
      if (data.mode === 'gemini' && !data.useFallback && data.message) {
        engineMode = 'gemini';
        text = data.message;
      }
    }
  } catch {
    // Keep deterministic multilingual note
  }

  return {
    engineMode,
    thankYou: {
      id: uid('ty'),
      contributionId: contribution.id,
      guestName: contribution.guestName,
      goalTitle: contribution.goalTitle,
      amount: contribution.amount,
      language,
      message: text,
      editedByCouple: false,
      sentStatus: 'Ready',
      engineMode,
      createdAt: new Date().toISOString(),
    },
  };
}

// ============================================================================
// AGENT 4 — CONTRIBUTION COORDINATOR AGENT (Orchestrated Pipeline)
// ============================================================================
export async function orchestrateContribution(params: {
  goalId: string;
  guestName: string;
  guestNote?: string;
  amount: number;
  idempotencyKey?: string;
  language?: AppreciationLanguage;
}): Promise<ContributionExecutionResult> {
  const startMs = performance.now();
  const startedAt = new Date().toISOString();
  const runId = uid('run');
  const state = structuredClone(memoryState);
  const steps: AgentStep[] = [];
  const tools: ToolExecutionLog[] = [];
  const handoffs: AgentHandoff[] = [];

  const idempotencyKey =
    params.idempotencyKey?.trim() ||
    `idem-${params.goalId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const guestName = params.guestName.trim() || 'Wedding Guest';
  const guestNote = params.guestNote?.trim() || 'Best wishes for your life together!';
  const amount = Number(params.amount);

  handoffs.push({
    from: 'ORCHESTRATOR',
    to: 'CONTRIBUTION_COORDINATOR',
    reason: 'Validate contribution rules, idempotency key, and record simulated gift.',
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'ORCHESTRATOR',
    agentName: 'VIVAAH Orchestrator',
    action: 'Initiate contribution pipeline',
    inputSummary: `Guest="${guestName}", Amount=${formatINR(Number.isFinite(amount) ? amount : 0)}, Key=${idempotencyKey}`,
    outputSummary: 'Delegated to Contribution Coordinator Agent.',
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 3,
  });

  const targetGoal = state.goals.find((g) => g.id === params.goalId);

  const rejectWith = (
    code: ContributionExecutionResult['code'],
    reason: string,
    toolName: string
  ): ContributionExecutionResult => {
    const rejectedContrib: Contribution = {
      id: uid('contrib-rej'),
      coupleId: state.couple.id,
      goalId: params.goalId,
      goalTitle: targetGoal?.title || 'Unknown Goal',
      guestName,
      guestNote,
      amount: Number.isFinite(amount) ? amount : 0,
      idempotencyKey,
      status: 'REJECTED',
      rejectionReason: reason,
      isSimulated: true,
      createdAt: new Date().toISOString(),
    };

    // Record rejected attempt for audit visibility without changing any goal balances
    state.contributions = [rejectedContrib, ...state.contributions];

    tools.push({
      id: uid('tool'),
      runId,
      agentId: 'CONTRIBUTION_COORDINATOR',
      toolName,
      argsSummary: `goal=${targetGoal?.title || params.goalId}, amount=${amount}, key=${idempotencyKey}`,
      resultSummary: `REJECTED (${code}): ${reason}`,
      status: 'REJECTED',
      timestamp: new Date().toISOString(),
    });

    steps.push({
      id: uid('step'),
      runId,
      agentId: 'CONTRIBUTION_COORDINATOR',
      agentName: 'Contribution Coordinator Agent',
      action: 'Enforce contribution safeguards',
      inputSummary: `Amount ${formatINR(Number.isFinite(amount) ? amount : 0)}, Key ${idempotencyKey}`,
      outputSummary: `Rejected (${code}): ${reason}`,
      status: 'REJECTED',
      timestamp: new Date().toISOString(),
      durationMs: 6,
    });

    recordAgentExecution(
      state,
      'CONTRIBUTION_COORDINATOR',
      `Blocked ${code}: ${reason}`,
      true
    );
    recordAgentExecution(
      state,
      'ORCHESTRATOR',
      `Contribution safely rejected (${code})`
    );

    appendRunAndLogs(
      state,
      {
        id: runId,
        requestType: 'SIMULATED_CONTRIBUTION',
        summary: `Rejected ${formatINR(Number.isFinite(amount) ? amount : 0)} for ${targetGoal?.title || params.goalId} — ${code}`,
        status: 'REJECTED',
        engineMode: 'deterministic-fallback',
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: Math.max(8, Math.round(performance.now() - startMs)),
        steps,
        handoffs,
      },
      tools
    );

    emit(state);

    return {
      runId,
      accepted: false,
      code,
      message: reason,
      contribution: rejectedContrib,
      updatedGoal: targetGoal,
    };
  };

  // Validation 1: Positive numeric amount
  if (!Number.isFinite(amount) || amount <= 0) {
    return rejectWith(
      'INVALID_AMOUNT',
      'Contribution amount must be greater than ₹0.',
      'validate_positive_amount'
    );
  }

  // Validation 2: Goal exists
  if (!targetGoal) {
    return rejectWith(
      'GOAL_NOT_FOUND',
      'The selected wedding gift goal could not be found.',
      'lookup_wedding_goal'
    );
  }

  // Validation 3: Idempotency check against previously verified contributions
  const existingVerifiedKey = state.contributions.find(
    (c) => c.status === 'VERIFIED' && c.idempotencyKey === idempotencyKey
  );
  if (existingVerifiedKey) {
    return rejectWith(
      'DUPLICATE_IDEMPOTENCY_KEY',
      `Duplicate contribution rejected: idempotency key "${idempotencyKey}" has already been processed for ${existingVerifiedKey.guestName} (${formatINR(existingVerifiedKey.amount)}).`,
      'verify_idempotency_key'
    );
  }

  // Validation 4: Already funded goal
  if (targetGoal.status === 'FUNDED' || targetGoal.remainingAmount <= 0) {
    return rejectWith(
      'GOAL_ALREADY_FUNDED',
      `Overfunding blocked: "${targetGoal.title}" is already 100% funded (₹0 remaining). Please choose another active goal.`,
      'check_remaining_balance'
    );
  }

  // Validation 5: Overfunding check
  if (amount > targetGoal.remainingAmount) {
    return rejectWith(
      'OVERFUNDING_PREVENTED',
      `Contribution of ${formatINR(amount)} exceeds remaining balance of ${formatINR(targetGoal.remainingAmount)} for "${targetGoal.title}".`,
      'prevent_overfunding'
    );
  }

  // All checks passed -> Record verified simulated contribution
  const verifiedContribution: Contribution = {
    id: uid('contrib'),
    coupleId: state.couple.id,
    goalId: targetGoal.id,
    goalTitle: targetGoal.title,
    guestName,
    guestNote,
    amount,
    idempotencyKey,
    status: 'VERIFIED',
    isSimulated: true,
    createdAt: new Date().toISOString(),
  };

  state.contributions = [verifiedContribution, ...state.contributions];

  tools.push({
    id: uid('tool'),
    runId,
    agentId: 'CONTRIBUTION_COORDINATOR',
    toolName: 'record_verified_simulated_contribution',
    argsSummary: `goalId=${targetGoal.id}, amount=${amount}, key=${idempotencyKey}`,
    resultSummary: `Verified contribution ${verifiedContribution.id} recorded.`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'CONTRIBUTION_COORDINATOR',
    agentName: 'Contribution Coordinator Agent',
    action: 'Validate & record simulated gift',
    inputSummary: `${formatINR(amount)} toward ${targetGoal.title} (key: ${idempotencyKey})`,
    outputSummary: `Verified & persisted record ${verifiedContribution.id}.`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 9,
  });

  // Handoff to Agent 5 — Goal Intelligence Agent
  handoffs.push({
    from: 'CONTRIBUTION_COORDINATOR',
    to: 'GOAL_INTELLIGENCE',
    reason: 'Recalculate contributed total, remaining balance, and funded status.',
  });

  const { updatedGoals } = recalculateAllGoals(state);
  const updatedGoal = updatedGoals.find((g) => g.id === targetGoal.id)!;

  tools.push({
    id: uid('tool'),
    runId,
    agentId: 'GOAL_INTELLIGENCE',
    toolName: 'recalculate_goal_balances',
    argsSummary: `goalId=${updatedGoal.id}`,
    resultSummary: `Contributed ${formatINR(updatedGoal.contributedAmount)}/${formatINR(updatedGoal.targetAmount)} (${updatedGoal.progressPercent}%) · Status=${updatedGoal.status}`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'GOAL_INTELLIGENCE',
    agentName: 'Goal Intelligence Agent',
    action: 'Recalculate goal progress & status',
    inputSummary: `Verified ${formatINR(amount)} added to ${updatedGoal.title}`,
    outputSummary: `${updatedGoal.progressPercent}% funded (${formatINR(updatedGoal.remainingAmount)} remaining) — Status: ${updatedGoal.status}`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 7,
  });

  // Handoff to Agent 6 — Appreciation Agent
  handoffs.push({
    from: 'GOAL_INTELLIGENCE',
    to: 'APPRECIATION',
    reason: 'Draft personalized thank-you message for verified contribution.',
  });

  const { thankYou, engineMode } = await createVerifiedThankYou(
    state.couple,
    verifiedContribution,
    params.language || 'English'
  );
  state.thankYous = [thankYou, ...state.thankYous];

  tools.push({
    id: uid('tool'),
    runId,
    agentId: 'APPRECIATION',
    toolName: 'generate_thank_you_note',
    argsSummary: `contributionId=${verifiedContribution.id}, lang=${thankYou.language}`,
    resultSummary: `Prepared verified thank-you note ${thankYou.id} (${engineMode})`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
  });

  steps.push({
    id: uid('step'),
    runId,
    agentId: 'APPRECIATION',
    agentName: 'Appreciation Agent',
    action: 'Generate verified thank-you message',
    inputSummary: `Guest: ${guestName}, Goal: ${updatedGoal.title}, Language: ${thankYou.language}`,
    outputSummary: `Thank-you message prepared (${thankYou.message.slice(0, 64)}...)`,
    status: 'SUCCESS',
    timestamp: new Date().toISOString(),
    durationMs: 11,
  });

  recordAgentExecution(
    state,
    'ORCHESTRATOR',
    `Completed 3-agent contribution pipeline for ${guestName} (${formatINR(amount)})`
  );
  recordAgentExecution(
    state,
    'CONTRIBUTION_COORDINATOR',
    `Verified ${formatINR(amount)} simulated gift for ${updatedGoal.title} (key: ${idempotencyKey})`
  );
  recordAgentExecution(
    state,
    'GOAL_INTELLIGENCE',
    `Updated ${updatedGoal.title} to ${updatedGoal.progressPercent}% (${updatedGoal.status})`
  );
  recordAgentExecution(
    state,
    'APPRECIATION',
    `Generated ${thankYou.language} thank-you for ${guestName}`
  );

  appendRunAndLogs(
    state,
    {
      id: runId,
      requestType: 'SIMULATED_CONTRIBUTION',
      summary: `${guestName} contributed ${formatINR(amount)} toward ${updatedGoal.title} (${updatedGoal.progressPercent}% funded)`,
      status: 'COMPLETED',
      engineMode,
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: Math.max(15, Math.round(performance.now() - startMs)),
      steps,
      handoffs,
    },
    tools
  );

  emit(state);

  return {
    runId,
    accepted: true,
    code: 'SUCCESS',
    message: `Thank you, ${guestName}! Your simulated contribution of ${formatINR(amount)} toward "${updatedGoal.title}" has been verified.`,
    contribution: verifiedContribution,
    updatedGoal,
    thankYou,
  };
}

// ============================================================================
// AGENT 1 — COUPLE PLANNING AGENT
// ============================================================================
function deterministicPlanGoals(promptText: string): {
  goals: PlannedGoalDraft[];
  rationale: string;
} {
  const lower = promptText.toLowerCase();
  const drafts: PlannedGoalDraft[] = [];

  if (lower.includes('kerala') || lower.includes('honeymoon') || lower.includes('trip') || lower.includes('goa')) {
    const isGoa = lower.includes('goa');
    drafts.push({
      title: isGoa ? 'Goa Coastal Honeymoon Retreat' : 'Kerala Backwaters Honeymoon',
      category: 'Experience',
      targetAmount: 10000,
      priority: 'High',
      description: isGoa
        ? 'Boutique beachside retreat and sunset dining along South Goa.'
        : 'Private wooden houseboat stay and candlelit dinner on the serene Kerala backwaters.',
    });
  }

  if (lower.includes('washing machine') || lower.includes('washer') || lower.includes('laundry')) {
    drafts.push({
      title: 'Front-Load Washing Machine',
      category: 'Home Appliances',
      targetAmount: 25000,
      priority: 'Essential',
      description: 'Energy-efficient 8kg inverter front-load washing machine for our new home.',
    });
  }

  if (lower.includes('sofa') || lower.includes('dining') || lower.includes('furniture') || lower.includes('bed')) {
    drafts.push({
      title: 'Handcrafted Teak Dining Table',
      category: 'Furniture',
      targetAmount: 35000,
      priority: 'High',
      description: 'Six-seater solid wood dining table for hosting family dinners.',
    });
  }

  if (lower.includes('kitchen') || lower.includes('mixer') || lower.includes('espresso') || lower.includes('cookware')) {
    drafts.push({
      title: 'Modern Kitchen & Espresso Suite',
      category: 'Kitchen Essentials',
      targetAmount: 12000,
      priority: 'Medium',
      description: 'Daily-use mixer grinder, cast iron cookware, and morning coffee setup.',
    });
  }

  if (lower.includes('fridge') || lower.includes('refrigerator') || lower.includes('ac') || lower.includes('tv')) {
    drafts.push({
      title: 'Smart Double-Door Refrigerator',
      category: 'Home Appliances',
      targetAmount: 32000,
      priority: 'Essential',
      description: 'Convertible frost-free refrigerator for our new kitchen.',
    });
  }

  if (drafts.length === 0) {
    const cleanTitle = promptText.trim().slice(0, 48);
    drafts.push({
      title: cleanTitle.length > 4 ? cleanTitle : 'First Home Setup Fund',
      category: 'Personal Goals',
      targetAmount: 15000,
      priority: 'Medium',
      description: `Personalized wedding registry goal created from preference: "${promptText.trim()}".`,
    });
  }

  return {
    goals: drafts,
    rationale: `Structured ${drafts.length} wedding gift ${drafts.length === 1 ? 'goal' : 'goals'} with practical Indian wedding INR targets.`,
  };
}

export async function orchestrateCouplePlanning(promptText: string): Promise<{
  runId: string;
  drafts: PlannedGoalDraft[];
  rationale: string;
  engineMode: EngineMode;
}> {
  const startMs = performance.now();
  const startedAt = new Date().toISOString();
  const runId = uid('run');
  const state = structuredClone(memoryState);

  let engineMode: EngineMode = 'deterministic-fallback';
  let result = deterministicPlanGoals(promptText);

  try {
    const resp = await fetch('/api/ai/plan-goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ promptText }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        mode: EngineMode;
        useFallback?: boolean;
        goals?: PlannedGoalDraft[];
        rationale?: string;
      };
      if (data.mode === 'gemini' && !data.useFallback && Array.isArray(data.goals) && data.goals.length > 0) {
        engineMode = 'gemini';
        result = {
          goals: data.goals,
          rationale: data.rationale || result.rationale,
        };
      }
    }
  } catch {
    // Use deterministic fallback
  }

  const steps: AgentStep[] = [
    {
      id: uid('step'),
      runId,
      agentId: 'ORCHESTRATOR',
      agentName: 'VIVAAH Orchestrator',
      action: 'Dispatch planning request',
      inputSummary: `"${promptText.slice(0, 64)}"`,
      outputSummary: 'Routed to Couple Planning Agent.',
      status: 'SUCCESS',
      timestamp: new Date().toISOString(),
      durationMs: 3,
    },
    {
      id: uid('step'),
      runId,
      agentId: 'COUPLE_PLANNING',
      agentName: 'Couple Planning Agent',
      action: 'Convert preferences to INR goals',
      inputSummary: promptText.slice(0, 80),
      outputSummary: `Suggested ${result.goals.length} structured goals (${result.goals.map((g) => `${g.title}: ${formatINR(g.targetAmount)}`).join(', ')})`,
      status: 'SUCCESS',
      timestamp: new Date().toISOString(),
      durationMs: 14,
    },
  ];

  const tools: ToolExecutionLog[] = [
    {
      id: uid('tool'),
      runId,
      agentId: 'COUPLE_PLANNING',
      toolName: 'structure_couple_goals',
      argsSummary: `prompt="${promptText.slice(0, 48)}"`,
      resultSummary: `Generated ${result.goals.length} goals (${engineMode})`,
      status: 'SUCCESS',
      timestamp: new Date().toISOString(),
    },
  ];

  recordAgentExecution(
    state,
    'COUPLE_PLANNING',
    `Structured ${result.goals.length} goal suggestions from couple wishes`
  );
  recordAgentExecution(
    state,
    'ORCHESTRATOR',
    `Completed Couple Planning run (${result.goals.length} goals)`
  );

  appendRunAndLogs(
    state,
    {
      id: runId,
      requestType: 'COUPLE_GOAL_PLANNING',
      summary: `Couple Planning Agent structured ${result.goals.length} gift goals`,
      status: 'COMPLETED',
      engineMode,
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: Math.max(12, Math.round(performance.now() - startMs)),
      steps,
      handoffs: [
        {
          from: 'ORCHESTRATOR',
          to: 'COUPLE_PLANNING',
          reason: 'Convert natural-language couple preferences into structured INR gift goals.',
        },
      ],
    },
    tools
  );

  emit(state);

  return {
    runId,
    drafts: result.goals,
    rationale: result.rationale,
    engineMode,
  };
}

// ============================================================================
// COUPLE DASHBOARD CRUD & APPRECIATION ACTIONS (Routed through Orchestrator)
// ============================================================================
export function createOrUpdateGoal(input: {
  id?: string;
  title: string;
  category: GoalCategory;
  targetAmount: number;
  priority: GoalPriority;
  description: string;
}): WeddingGoal {
  const state = structuredClone(memoryState);
  const nowIso = new Date().toISOString();
  const runId = uid('run');

  let savedGoal: WeddingGoal;
  if (input.id) {
    const idx = state.goals.findIndex((g) => g.id === input.id);
    if (idx === -1) throw new Error('Goal not found');
    const existing = state.goals[idx];
    const targetAmount = Math.max(500, Math.round(input.targetAmount));
    savedGoal = {
      ...existing,
      title: input.title.trim(),
      category: input.category,
      targetAmount,
      priority: input.priority,
      description: input.description.trim(),
      updatedAt: nowIso,
    };
    state.goals[idx] = savedGoal;
  } else {
    const targetAmount = Math.max(500, Math.round(input.targetAmount));
    savedGoal = {
      id: uid('goal'),
      coupleId: state.couple.id,
      title: input.title.trim(),
      category: input.category,
      targetAmount,
      contributedAmount: 0,
      remainingAmount: targetAmount,
      progressPercent: 0,
      status: 'UNDERFUNDED',
      priority: input.priority,
      description: input.description.trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.goals = [...state.goals, savedGoal];
  }

  recalculateAllGoals(state);
  const refreshed = state.goals.find((g) => g.id === savedGoal.id)!;

  recordAgentExecution(
    state,
    'COUPLE_PLANNING',
    `${input.id ? 'Updated' : 'Created'} goal "${refreshed.title}" (${formatINR(refreshed.targetAmount)})`
  );
  recordAgentExecution(
    state,
    'GOAL_INTELLIGENCE',
    `Reindexed registry totals with "${refreshed.title}"`
  );

  appendRunAndLogs(
    state,
    {
      id: runId,
      requestType: input.id ? 'GOAL_UPDATED' : 'GOAL_CREATED',
      summary: `${input.id ? 'Updated' : 'Added'} gift goal "${refreshed.title}" (${formatINR(refreshed.targetAmount)})`,
      status: 'COMPLETED',
      engineMode: 'deterministic-fallback',
      startedAt: nowIso,
      completedAt: new Date().toISOString(),
      durationMs: 9,
      handoffs: [
        {
          from: 'COUPLE_PLANNING',
          to: 'GOAL_INTELLIGENCE',
          reason: 'Recalculate registry target & progress after goal modification.',
        },
      ],
      steps: [
        {
          id: uid('step'),
          runId,
          agentId: 'COUPLE_PLANNING',
          agentName: 'Couple Planning Agent',
          action: input.id ? 'Update gift goal' : 'Create gift goal',
          inputSummary: `${refreshed.title} (${formatINR(refreshed.targetAmount)})`,
          outputSummary: `Goal persisted in registry.`,
          status: 'SUCCESS',
          timestamp: nowIso,
          durationMs: 5,
        },
        {
          id: uid('step'),
          runId,
          agentId: 'GOAL_INTELLIGENCE',
          agentName: 'Goal Intelligence Agent',
          action: 'Sync goal status',
          inputSummary: refreshed.id,
          outputSummary: `Status ${refreshed.status}, ${refreshed.progressPercent}% funded.`,
          status: 'SUCCESS',
          timestamp: nowIso,
          durationMs: 4,
        },
      ],
    },
    [
      {
        id: uid('tool'),
        runId,
        agentId: 'COUPLE_PLANNING',
        toolName: input.id ? 'update_wedding_goal' : 'create_wedding_goal',
        argsSummary: `title="${refreshed.title}", target=${refreshed.targetAmount}`,
        resultSummary: `Goal ${refreshed.id} saved`,
        status: 'SUCCESS',
        timestamp: nowIso,
      },
    ]
  );

  emit(state);
  return refreshed;
}

export function deleteWeddingGoal(goalId: string): void {
  const state = structuredClone(memoryState);
  const existing = state.goals.find((g) => g.id === goalId);
  if (!existing) return;

  state.goals = state.goals.filter((g) => g.id !== goalId);
  recalculateAllGoals(state);
  recordAgentExecution(
    state,
    'COUPLE_PLANNING',
    `Removed goal "${existing.title}" from registry`
  );
  emit(state);
}

export async function orchestrateRegenerateThankYou(
  contributionId: string,
  language: AppreciationLanguage
): Promise<ThankYouMessage> {
  const startMs = performance.now();
  const startedAt = new Date().toISOString();
  const runId = uid('run');
  const state = structuredClone(memoryState);

  const contribution = state.contributions.find((c) => c.id === contributionId);
  if (!contribution || contribution.status !== 'VERIFIED') {
    recordAgentExecution(
      state,
      'APPRECIATION',
      `Blocked thank-you generation: contribution ${contributionId} is not verified`,
      true
    );
    emit(state);
    throw new Error('Cannot generate a thank-you note for an unverified contribution.');
  }

  const { thankYou, engineMode } = await createVerifiedThankYou(
    state.couple,
    contribution,
    language
  );

  const existingIdx = state.thankYous.findIndex(
    (t) => t.contributionId === contributionId
  );
  if (existingIdx >= 0) {
    state.thankYous[existingIdx] = thankYou;
  } else {
    state.thankYous = [thankYou, ...state.thankYous];
  }

  recordAgentExecution(
    state,
    'APPRECIATION',
    `Generated ${language} thank-you for ${contribution.guestName}`
  );
  recordAgentExecution(
    state,
    'ORCHESTRATOR',
    `Appreciation run completed (${language})`
  );

  appendRunAndLogs(
    state,
    {
      id: runId,
      requestType: 'APPRECIATION_GENERATION',
      summary: `Appreciation Agent generated ${language} note for ${contribution.guestName}`,
      status: 'COMPLETED',
      engineMode,
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: Math.max(10, Math.round(performance.now() - startMs)),
      handoffs: [
        {
          from: 'ORCHESTRATOR',
          to: 'APPRECIATION',
          reason: `Generate personalized ${language} thank-you message for verified contribution.`,
        },
      ],
      steps: [
        {
          id: uid('step'),
          runId,
          agentId: 'APPRECIATION',
          agentName: 'Appreciation Agent',
          action: `Compose ${language} gratitude note`,
          inputSummary: `Verified contribution ${contribution.id} (${formatINR(contribution.amount)})`,
          outputSummary: `Drafted note mentioning "${contribution.goalTitle}"`,
          status: 'SUCCESS',
          timestamp: new Date().toISOString(),
          durationMs: 10,
        },
      ],
    },
    [
      {
        id: uid('tool'),
        runId,
        agentId: 'APPRECIATION',
        toolName: 'compose_multilingual_thank_you',
        argsSummary: `lang=${language}, verified=${contribution.status}`,
        resultSummary: `Note generated (${engineMode})`,
        status: 'SUCCESS',
        timestamp: new Date().toISOString(),
      },
    ]
  );

  emit(state);
  return thankYou;
}

export function updateThankYouMessage(
  thankYouId: string,
  newMessage: string,
  sentStatus?: ThankYouMessage['sentStatus']
): void {
  const state = structuredClone(memoryState);
  const idx = state.thankYous.findIndex((t) => t.id === thankYouId);
  if (idx === -1) return;

  state.thankYous[idx] = {
    ...state.thankYous[idx],
    message: newMessage,
    editedByCouple: true,
    sentStatus: sentStatus || state.thankYous[idx].sentStatus,
  };

  recordAgentExecution(
    state,
    'APPRECIATION',
    `Couple reviewed & updated thank-you note for ${state.thankYous[idx].guestName}`
  );
  emit(state);
}

export function updateCoupleProfile(patch: Partial<CoupleProfile>): void {
  const state = structuredClone(memoryState);
  state.couple = {
    ...state.couple,
    ...patch,
  };
  emit(state);
}
