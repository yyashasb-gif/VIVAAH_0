import type {
  AgentId,
  AgentMetadata,
  Contribution,
  CoupleProfile,
  ThankYouMessage,
  VivaahStoreState,
  WeddingGoal,
} from '../types/vivaah';

const STORAGE_KEY = 'vivaah_registry_state_v1';

export const HERO_WEDDING_IMAGE = '/src/assets/images/hero_indian_wedding_1796638118101.jpg';
export const COUPLE_PORTRAIT_IMAGE = '/src/assets/images/couple_aarav_ananya_1796638118334.jpg';
export const KERALA_GOAL_IMAGE = '/src/assets/images/goal_kerala_honeymoon_1796638119532.jpg';
export const WASHING_MACHINE_GOAL_IMAGE = '/src/assets/images/goal_washing_machine_1796638120360.jpg';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function createInitialAgentMap(nowIso: string): Record<AgentId, AgentMetadata> {
  return {
    ORCHESTRATOR: {
      id: 'ORCHESTRATOR',
      name: 'VIVAAH Orchestrator',
      shortRole: 'Central Coordinator',
      responsibility: 'Routes user intents, coordinates specialist handoffs, validates outputs, and logs every tool execution.',
      status: 'ONLINE',
      lastExecutionAt: nowIso,
      successCount: 1,
      errorCount: 0,
      recentActivities: ['Initialized Aarav & Ananya wedding registry state and verified seeded goal balances.'],
    },
    COUPLE_PLANNING: {
      id: 'COUPLE_PLANNING',
      name: 'Couple Planning Agent',
      shortRole: 'Registry Architect',
      responsibility: 'Translates couple preferences into structured gift goals with realistic INR targets and categories.',
      status: 'IDLE',
      lastExecutionAt: null,
      successCount: 0,
      errorCount: 0,
      recentActivities: ['Ready to transform couple wishes into structured gift goals.'],
    },
    GIFT_INTELLIGENCE: {
      id: 'GIFT_INTELLIGENCE',
      name: 'Gift Intelligence Agent',
      shortRole: 'Smart Recommender',
      responsibility: 'Matches guest budgets against active unfunded goals, calculates partial gifts, and prevents recommending funded items.',
      status: 'IDLE',
      lastExecutionAt: null,
      successCount: 0,
      errorCount: 0,
      recentActivities: ['Indexing 2 active wedding goals for guest matching.'],
    },
    GUEST_CONCIERGE: {
      id: 'GUEST_CONCIERGE',
      name: 'Guest Concierge Agent',
      shortRole: 'Conversational Host',
      responsibility: 'Welcomes guests, extracts budgets from natural language, answers questions, and guides simulated contributions.',
      status: 'IDLE',
      lastExecutionAt: null,
      successCount: 0,
      errorCount: 0,
      recentActivities: ['Standing by at public guest portal /guest/aarav-ananya-2026.'],
    },
    CONTRIBUTION_COORDINATOR: {
      id: 'CONTRIBUTION_COORDINATOR',
      name: 'Contribution Coordinator Agent',
      shortRole: 'Transaction Guard',
      responsibility: 'Validates positive INR amounts, blocks overfunding, enforces idempotency keys, and records simulated gifts.',
      status: 'IDLE',
      lastExecutionAt: null,
      successCount: 0,
      errorCount: 0,
      recentActivities: ['Idempotency guard and overfunding protection rules active.'],
    },
    GOAL_INTELLIGENCE: {
      id: 'GOAL_INTELLIGENCE',
      name: 'Goal Intelligence Agent',
      shortRole: 'Progress Monitor',
      responsibility: 'Recalculates balances, updates completion percentages, detects funded goals, and generates couple insights.',
      status: 'ONLINE',
      lastExecutionAt: nowIso,
      successCount: 1,
      errorCount: 0,
      recentActivities: ['Audited initial balances: Kerala Backwaters Honeymoon at 60%, Front-Load Washing Machine at 0%.'],
    },
    APPRECIATION: {
      id: 'APPRECIATION',
      name: 'Appreciation Agent',
      shortRole: 'Multilingual Gratitude',
      responsibility: 'Crafts personalized thank-you messages in English, Kannada, and Hindi strictly for verified contributions.',
      status: 'IDLE',
      lastExecutionAt: null,
      successCount: 0,
      errorCount: 0,
      recentActivities: ['Verified-contribution gate active for English, Kannada, and Hindi notes.'],
    },
  };
}

export function createSeedState(): VivaahStoreState {
  const now = new Date();
  const nowIso = now.toISOString();
  const earlier1 = new Date(now.getTime() - 1000 * 60 * 60 * 36).toISOString();
  const earlier2 = new Date(now.getTime() - 1000 * 60 * 60 * 14).toISOString();

  const couple: CoupleProfile = {
    id: 'couple-aarav-ananya',
    coupleNames: 'Aarav and Ananya',
    partnerOne: 'Aarav',
    partnerTwo: 'Ananya',
    weddingDate: '20 December 2026',
    venue: 'The Courtyard Heritage, Bengaluru',
    publicToken: 'aarav-ananya-2026',
    welcomeMessage:
      'Your blessings and presence at our wedding mean everything to us. Instead of traditional boxed gifts, you may contribute toward the experiences and home essentials we are building together.',
    coverImage: COUPLE_PORTRAIT_IMAGE,
  };

  const goals: WeddingGoal[] = [
    {
      id: 'goal-kerala-honeymoon',
      coupleId: couple.id,
      title: 'Kerala Backwaters Honeymoon',
      category: 'Experience',
      description:
        'Three peaceful days gliding through the Alleppey and Kumarakom backwaters aboard a traditional kettuvallam houseboat.',
      targetAmount: 10000,
      contributedAmount: 6000,
      remainingAmount: 4000,
      progressPercent: 60,
      status: 'ACTIVE',
      priority: 'High',
      imageUrl: KERALA_GOAL_IMAGE,
      createdAt: earlier1,
      updatedAt: earlier2,
    },
    {
      id: 'goal-washing-machine',
      coupleId: couple.id,
      title: 'Front-Load Washing Machine',
      category: 'Home Appliances',
      description:
        'An 8kg energy-efficient inverter front-load washing machine for setting up our first home utility space in Bengaluru.',
      targetAmount: 25000,
      contributedAmount: 0,
      remainingAmount: 25000,
      progressPercent: 0,
      status: 'UNDERFUNDED',
      priority: 'Essential',
      imageUrl: WASHING_MACHINE_GOAL_IMAGE,
      createdAt: earlier1,
      updatedAt: earlier1,
    },
  ];

  const contributions: Contribution[] = [
    {
      id: 'contrib-seed-1',
      coupleId: couple.id,
      goalId: 'goal-kerala-honeymoon',
      goalTitle: 'Kerala Backwaters Honeymoon',
      guestName: 'Meera & Rohan Deshmukh',
      guestNote: 'Wishing you both calm waters and lifelong joy together!',
      amount: 4000,
      idempotencyKey: 'idem-seed-meera-rohan-4000',
      status: 'VERIFIED',
      isSimulated: true,
      createdAt: earlier1,
    },
    {
      id: 'contrib-seed-2',
      coupleId: couple.id,
      goalId: 'goal-kerala-honeymoon',
      goalTitle: 'Kerala Backwaters Honeymoon',
      guestName: 'Vikram Kulkarni',
      guestNote: 'Enjoy the Kerala sunset cruise, Aarav & Ananya!',
      amount: 2000,
      idempotencyKey: 'idem-seed-vikram-2000',
      status: 'VERIFIED',
      isSimulated: true,
      createdAt: earlier2,
    },
  ];

  const thankYous: ThankYouMessage[] = [
    {
      id: 'ty-seed-1',
      contributionId: 'contrib-seed-1',
      guestName: 'Meera & Rohan Deshmukh',
      goalTitle: 'Kerala Backwaters Honeymoon',
      amount: 4000,
      language: 'English',
      message:
        'Dear Meera & Rohan, thank you for helping us make our Kerala Backwaters Honeymoon special. Your thoughtful contribution means a lot to us as we begin our life together!',
      editedByCouple: false,
      sentStatus: 'Ready',
      engineMode: 'deterministic-fallback',
      createdAt: earlier1,
    },
    {
      id: 'ty-seed-2',
      contributionId: 'contrib-seed-2',
      guestName: 'Vikram Kulkarni',
      goalTitle: 'Kerala Backwaters Honeymoon',
      amount: 2000,
      language: 'English',
      message:
        'Dear Vikram, thank you for contributing toward our Kerala Backwaters Honeymoon. Your warmth and generosity mean the world to both of us!',
      editedByCouple: false,
      sentStatus: 'Ready',
      engineMode: 'deterministic-fallback',
      createdAt: earlier2,
    },
  ];

  const initRunId = 'run-seed-bootstrap';
  return {
    couple,
    goals,
    contributions,
    thankYous,
    agentRuns: [
      {
        id: initRunId,
        requestType: 'REGISTRY_INITIALIZATION',
        summary: 'Bootstrapped Aarav & Ananya wedding registry and audited initial goal balances.',
        status: 'COMPLETED',
        engineMode: 'deterministic-fallback',
        startedAt: nowIso,
        completedAt: nowIso,
        durationMs: 14,
        handoffs: [
          {
            from: 'ORCHESTRATOR',
            to: 'GOAL_INTELLIGENCE',
            reason: 'Verify initial goal totals, percentages, and active statuses.',
          },
        ],
        steps: [
          {
            id: 'step-seed-1',
            runId: initRunId,
            agentId: 'ORCHESTRATOR',
            agentName: 'VIVAAH Orchestrator',
            action: 'Bootstrap demo registry',
            inputSummary: 'Token: aarav-ananya-2026',
            outputSummary: 'Loaded 2 wedding goals and 2 verified seed contributions.',
            status: 'SUCCESS',
            timestamp: nowIso,
            durationMs: 5,
          },
          {
            id: 'step-seed-2',
            runId: initRunId,
            agentId: 'GOAL_INTELLIGENCE',
            agentName: 'Goal Intelligence Agent',
            action: 'Audit goal progress & status',
            inputSummary: 'Kerala Honeymoon (₹6,000/₹10,000), Washing Machine (₹0/₹25,000)',
            outputSummary: 'Goal 1: 60% ACTIVE (₹4,000 left). Goal 2: 0% UNDERFUNDED (₹25,000 left).',
            status: 'SUCCESS',
            timestamp: nowIso,
            durationMs: 9,
          },
        ],
      },
    ],
    toolLogs: [
      {
        id: 'tool-seed-1',
        runId: initRunId,
        agentId: 'GOAL_INTELLIGENCE',
        toolName: 'recalculate_goal_balances',
        argsSummary: 'goals=2, verifiedContributions=2',
        resultSummary: 'Total target ₹35,000 · Contributed ₹6,000 · Remaining ₹29,000',
        status: 'SUCCESS',
        timestamp: nowIso,
      },
    ],
    agents: createInitialAgentMap(nowIso),
    lastUpdatedAt: nowIso,
  };
}

export function loadStoreState(): VivaahStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as VivaahStoreState;
    if (!parsed || !parsed.couple || !Array.isArray(parsed.goals) || !parsed.agents) {
      const seed = createSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    const seed = createSeedState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // Ignore storage quota errors
    }
    return seed;
  }
}

export function saveStoreState(state: VivaahStoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetStoreState(): VivaahStoreState {
  const seed = createSeedState();
  saveStoreState(seed);
  return seed;
}
