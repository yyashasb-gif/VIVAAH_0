export type GoalCategory =
  | 'Experience'
  | 'Home Appliances'
  | 'Furniture'
  | 'Kitchen Essentials'
  | 'Wedding Expenses'
  | 'Personal Goals';

export type GoalStatus = 'ACTIVE' | 'UNDERFUNDED' | 'FUNDED';
export type GoalPriority = 'Essential' | 'High' | 'Medium';
export type AppreciationLanguage = 'English' | 'Kannada' | 'Hindi';
export type EngineMode = 'gemini' | 'deterministic-fallback';

export type AgentId =
  | 'ORCHESTRATOR'
  | 'COUPLE_PLANNING'
  | 'GIFT_INTELLIGENCE'
  | 'GUEST_CONCIERGE'
  | 'CONTRIBUTION_COORDINATOR'
  | 'GOAL_INTELLIGENCE'
  | 'APPRECIATION';

export type AgentRuntimeStatus = 'ONLINE' | 'IDLE' | 'RUNNING' | 'ERROR';

export interface CoupleProfile {
  id: string;
  coupleNames: string;
  partnerOne: string;
  partnerTwo: string;
  weddingDate: string;
  venue: string;
  publicToken: string;
  welcomeMessage: string;
  coverImage: string;
}

export interface WeddingGoal {
  id: string;
  coupleId: string;
  title: string;
  category: GoalCategory;
  description: string;
  targetAmount: number;
  contributedAmount: number;
  remainingAmount: number;
  progressPercent: number;
  status: GoalStatus;
  priority: GoalPriority;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Contribution {
  id: string;
  coupleId: string;
  goalId: string;
  goalTitle: string;
  guestName: string;
  guestNote: string;
  amount: number;
  idempotencyKey: string;
  status: 'VERIFIED' | 'REJECTED';
  rejectionReason?: string;
  isSimulated: true;
  createdAt: string;
}

export interface ThankYouMessage {
  id: string;
  contributionId: string;
  guestName: string;
  goalTitle: string;
  amount: number;
  language: AppreciationLanguage;
  message: string;
  editedByCouple: boolean;
  sentStatus: 'Draft' | 'Ready' | 'Sent';
  engineMode: EngineMode;
  createdAt: string;
}

export interface AgentStep {
  id: string;
  runId: string;
  agentId: AgentId;
  agentName: string;
  action: string;
  inputSummary: string;
  outputSummary: string;
  status: 'SUCCESS' | 'REJECTED' | 'ERROR';
  timestamp: string;
  durationMs: number;
}

export interface AgentHandoff {
  from: AgentId;
  to: AgentId;
  reason: string;
}

export interface AgentRun {
  id: string;
  requestType: string;
  summary: string;
  status: 'COMPLETED' | 'REJECTED' | 'FAILED';
  engineMode: EngineMode;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  steps: AgentStep[];
  handoffs: AgentHandoff[];
}

export interface ToolExecutionLog {
  id: string;
  runId: string;
  agentId: AgentId;
  toolName: string;
  argsSummary: string;
  resultSummary: string;
  status: 'SUCCESS' | 'REJECTED' | 'ERROR';
  timestamp: string;
}

export interface AgentMetadata {
  id: AgentId;
  name: string;
  shortRole: string;
  responsibility: string;
  status: AgentRuntimeStatus;
  lastExecutionAt: string | null;
  successCount: number;
  errorCount: number;
  recentActivities: string[];
}

export interface VivaahStoreState {
  couple: CoupleProfile;
  goals: WeddingGoal[];
  contributions: Contribution[];
  thankYous: ThankYouMessage[];
  agentRuns: AgentRun[];
  toolLogs: ToolExecutionLog[];
  agents: Record<AgentId, AgentMetadata>;
  lastUpdatedAt: string;
}

export interface GiftRecommendation {
  goal: WeddingGoal;
  suggestedAmount: number;
  reason: string;
  remainingAfterContribution: number;
  fitScore: number;
}

export interface ConciergeResponse {
  runId: string;
  extractedBudget: number | null;
  intent: string;
  reply: string;
  recommendation: GiftRecommendation | null;
  alternativeRecommendations: GiftRecommendation[];
  engineMode: EngineMode;
  fallbackNotice?: string;
}

export interface ContributionExecutionResult {
  runId: string;
  accepted: boolean;
  code:
    | 'SUCCESS'
    | 'INVALID_AMOUNT'
    | 'GOAL_NOT_FOUND'
    | 'GOAL_ALREADY_FUNDED'
    | 'OVERFUNDING_PREVENTED'
    | 'DUPLICATE_IDEMPOTENCY_KEY';
  message: string;
  contribution: Contribution;
  updatedGoal?: WeddingGoal;
  thankYou?: ThankYouMessage;
}

export interface PlannedGoalDraft {
  title: string;
  category: GoalCategory;
  targetAmount: number;
  priority: GoalPriority;
  description: string;
}
