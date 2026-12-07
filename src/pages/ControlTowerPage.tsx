import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useVivaahStore } from '../hooks/useVivaahStore';
import { useAiStatus } from '../hooks/useAiStatus';
import { formatINR } from '../services/storage';
import { getStoreState, resetDemoData } from '../services/orchestrator';
import type { AgentId } from '../types/vivaah';

type LogFilter = 'runs' | 'tools' | 'validations';

const AGENT_ORDER: AgentId[] = [
  'ORCHESTRATOR',
  'COUPLE_PLANNING',
  'GIFT_INTELLIGENCE',
  'GUEST_CONCIERGE',
  'CONTRIBUTION_COORDINATOR',
  'GOAL_INTELLIGENCE',
  'APPRECIATION',
];

function formatTime(iso: string | null): string {
  if (!iso) return 'Not yet executed';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function ControlTowerPage() {
  const store = useVivaahStore();
  const aiStatus = useAiStatus();
  const [activeLogTab, setActiveLogTab] = useState<LogFilter>('runs');
  const [selectedRunId, setSelectedRunId] = useState<string>(
    () => store.agentRuns[0]?.id || ''
  );
  const [refreshTick, setRefreshTick] = useState(0);

  const selectedRun =
    store.agentRuns.find((r) => r.id === selectedRunId) || store.agentRuns[0] || null;

  const totalExecutions = Object.values(store.agents).reduce(
    (s, a) => s + a.successCount,
    0
  );
  const rejectedCount = store.contributions.filter((c) => c.status === 'REJECTED').length;

  const handleRefresh = () => {
    getStoreState();
    setRefreshTick((t) => t + 1);
  };

  const handleReset = () => {
    const fresh = resetDemoData();
    setSelectedRunId(fresh.agentRuns[0]?.id || '');
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A17] pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Control Tower Header */}
        <div className="bg-white border border-[#E6DDD0] rounded-xl p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#6B1D2F]">
                Live Multi-Agent System Monitor · {store.couple.coupleNames}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1A17] mt-0.5">
                VIVAAH Agent Control Tower
              </h1>
              <p className="text-xs text-[#6B5F57] mt-1">
                Real-time orchestration pipeline, specialist agent handoffs, tool logs, and contribution guardrails · AI Mode:{' '}
                <span className="font-medium text-[#1F1A17]">
                  {aiStatus.geminiConfigured
                    ? 'Gemini 4 Hydrogen Connected'
                    : 'Deterministic AI Fallback'}
                </span>
                <span className="sr-only">Refresh tick {refreshTick}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1F1A17] bg-[#FAF7F2] border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh History
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#6B5F57] bg-white border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
              <Link
                to={`/guest/${store.couple.publicToken}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] whitespace-nowrap shrink-0"
              >
                Trigger Guest Flow
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E6DDD0] grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
            <div>
              <p className="text-xs text-[#6B5F57]">Active Agents</p>
              <p className="font-serif text-2xl font-semibold text-[#1F1A17]">
                1 Orchestrator + 6 Specialists
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5F57]">Successful Executions</p>
              <p className="font-serif text-2xl font-semibold text-[#1E6B4B]">
                {totalExecutions}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5F57]">Recorded Pipeline Runs</p>
              <p className="font-serif text-2xl font-semibold text-[#1F1A17]">
                {store.agentRuns.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5F57]">Blocked Guardrail Attempts</p>
              <p className="font-serif text-2xl font-semibold text-[#B91C1C]">
                {rejectedCount}
              </p>
            </div>
          </div>
        </div>

        {/* Orchestration Architecture & Handoff Diagram */}
        <section className="bg-white border border-[#E6DDD0] rounded-xl p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                Central Orchestrator Delegation Map
              </h2>
              <p className="text-xs text-[#6B5F57]">
                Every user request routes through the VIVAAH Orchestrator before invoking specialist agents and persistence tools.
              </p>
            </div>
            <Cpu className="w-5 h-5 text-[#B68D40] shrink-0" />
          </div>

          <div className="bg-[#FAF7F2] border border-[#E6DDD0] rounded-xl p-5">
            {/* Top Hub: Central Orchestrator */}
            <div className="max-w-md mx-auto bg-white border border-[#6B1D2F] rounded-xl p-4 text-center">
              <p className="font-mono text-[11px] font-semibold text-[#6B1D2F]">
                CENTRAL COORDINATOR · STATUS: {store.agents.ORCHESTRATOR.status}
              </p>
              <h3 className="font-serif text-xl font-semibold text-[#1F1A17] mt-0.5">
                VIVAAH Orchestrator
              </h3>
              <p className="text-xs text-[#5A4F48] mt-1">
                {store.agents.ORCHESTRATOR.responsibility}
              </p>
            </div>

            {/* Connecting Flow Bars */}
            <div className="hidden lg:flex justify-center py-2">
              <div className="w-4/5 h-5 border-x border-t border-[#B68D40] rounded-t-lg relative">
                <div className="absolute left-1/2 -top-2 w-px h-2 bg-[#6B1D2F]" />
              </div>
            </div>

            {/* 6 Specialist Agents Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-3 lg:mt-0">
              {AGENT_ORDER.filter((id) => id !== 'ORCHESTRATOR').map((agentId, idx) => {
                const agent = store.agents[agentId];
                const isLatestTarget = selectedRun?.steps.some(
                  (s) => s.agentId === agentId
                );

                return (
                  <div
                    key={agentId}
                    className={`bg-white border rounded-xl p-4 transition-colors ${
                      isLatestTarget ? 'border-[#B68D40]' : 'border-[#E6DDD0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-mono text-[#B68D40] font-medium">
                        Agent 0{idx + 1}
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          agent.status === 'ERROR'
                            ? 'text-[#B91C1C]'
                            : agent.status === 'ONLINE'
                              ? 'text-[#1E6B4B]'
                              : 'text-[#6B5F57]'
                        }`}
                      >
                        {agent.status}
                      </span>
                    </div>

                    <h4 className="font-serif text-lg font-semibold text-[#1F1A17]">
                      {agent.name}
                    </h4>
                    <p className="text-xs text-[#5A4F48] mt-1 leading-relaxed">
                      {agent.responsibility}
                    </p>

                    <div className="mt-3 pt-3 border-t border-[#E6DDD0] flex items-center justify-between text-[11px] text-[#6B5F57] tabular-nums">
                      <span>Successes: {agent.successCount}</span>
                      <span>Errors: {agent.errorCount}</span>
                      <span>Last: {formatTime(agent.lastExecutionAt)}</span>
                    </div>

                    <p className="mt-2 text-xs text-[#1F1A17] bg-[#FAF7F2] rounded-lg px-2.5 py-2">
                      {agent.recentActivities[0] || 'No recent activity'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Execution Timeline & Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Tabbed Logs */}
          <div className="lg:col-span-7 bg-white border border-[#E6DDD0] rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                Execution & Audit Logs
              </h2>

              <div className="flex items-center gap-1 p-1 bg-[#F3EDE2] rounded-lg">
                {(
                  [
                    { id: 'runs', label: 'Pipeline Runs' },
                    { id: 'tools', label: 'Tool Calls' },
                    { id: 'validations', label: 'Validations & Rejections' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveLogTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activeLogTab === tab.id
                        ? 'bg-white text-[#6B1D2F] shadow-sm'
                        : 'text-[#5A4F48] hover:text-[#1F1A17]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {activeLogTab === 'runs' && (
              <div className="divide-y divide-[#E6DDD0]">
                {store.agentRuns.map((run) => {
                  const isSelected = selectedRun?.id === run.id;
                  return (
                    <button
                      key={run.id}
                      type="button"
                      onClick={() => setSelectedRunId(run.id)}
                      className={`w-full text-left py-4 px-3 rounded-lg transition-colors ${
                        isSelected ? 'bg-[#FAF7F2]' : 'hover:bg-[#FAF7F2]/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-mono font-medium text-[#6B1D2F]">
                          {run.requestType}
                        </span>
                        <span
                          className={`font-semibold ${
                            run.status === 'COMPLETED'
                              ? 'text-[#1E6B4B]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {run.status} · {run.durationMs}ms
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#1F1A17]">{run.summary}</p>
                      <p className="text-xs text-[#6B5F57] mt-1">
                        {formatTime(run.startedAt)} · {run.steps.length} steps ·{' '}
                        {run.handoffs.length} handoffs · Engine:{' '}
                        {run.engineMode === 'gemini'
                          ? 'Gemini 4 Hydrogen'
                          : 'Deterministic Fallback'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {activeLogTab === 'tools' && (
              <div className="divide-y divide-[#E6DDD0]">
                {store.toolLogs.map((tool) => (
                  <div key={tool.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#1F1A17] inline-flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-[#B68D40]" />
                        {tool.toolName}
                      </span>
                      <span
                        className={`font-semibold ${
                          tool.status === 'SUCCESS' ? 'text-[#1E6B4B]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {tool.status} · {formatTime(tool.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#6B5F57]">
                      Agent: {tool.agentId} · Args: {tool.argsSummary}
                    </p>
                    <p className="text-xs text-[#1F1A17]">{tool.resultSummary}</p>
                  </div>
                ))}
              </div>
            )}

            {activeLogTab === 'validations' && (
              <div className="divide-y divide-[#E6DDD0]">
                {store.contributions.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        {c.status === 'VERIFIED' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1E6B4B]" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
                        )}
                        <span
                          className={`font-semibold ${
                            c.status === 'VERIFIED' ? 'text-[#1E6B4B]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {c.status}
                        </span>
                        <span className="text-[#6B5F57]">· {formatTime(c.createdAt)}</span>
                      </div>
                      <p className="text-sm font-medium text-[#1F1A17]">
                        {c.guestName} → {c.goalTitle} ({formatINR(c.amount)})
                      </p>
                      <p className="text-xs font-mono text-[#6B5F57]">
                        Idempotency Key: {c.idempotencyKey}
                      </p>
                      {c.rejectionReason && (
                        <p className="text-xs text-[#B91C1C] font-medium">
                          {c.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Selected Run Step-by-Step Handoff Inspector */}
          <div className="lg:col-span-5 bg-white border border-[#E6DDD0] rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">Run Trace Inspector</p>
                <h2 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                  Agent-to-Agent Handoffs
                </h2>
              </div>
              <Activity className="w-5 h-5 text-[#B68D40]" />
            </div>

            {selectedRun ? (
              <div className="space-y-5">
                <div className="bg-[#FAF7F2] rounded-lg p-3.5 text-xs space-y-1">
                  <p className="font-mono text-[#6B1D2F] font-semibold">
                    {selectedRun.requestType} ({selectedRun.status})
                  </p>
                  <p className="text-[#1F1A17] font-medium">{selectedRun.summary}</p>
                  <p className="text-[#6B5F57] tabular-nums">
                    Run ID: {selectedRun.id} · Duration: {selectedRun.durationMs}ms
                  </p>
                </div>

                {selectedRun.handoffs.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#5A4F48] mb-2">
                      Handoff Sequence
                    </h3>
                    <div className="space-y-2">
                      {selectedRun.handoffs.map((h, i) => (
                        <div
                          key={i}
                          className="text-xs bg-[#FAF7F2] rounded-lg px-3 py-2 border border-[#E6DDD0]"
                        >
                          <p className="font-mono font-semibold text-[#1F1A17]">
                            {h.from} → {h.to}
                          </p>
                          <p className="text-[#5A4F48] mt-0.5">{h.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-[#5A4F48] mb-2">
                    Step Execution Timeline
                  </h3>
                  <div className="divide-y divide-[#E6DDD0]">
                    {selectedRun.steps.map((step) => (
                      <div key={step.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#1F1A17]">
                            {step.agentName}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              step.status === 'SUCCESS'
                                ? 'text-[#1E6B4B]'
                                : 'text-[#B91C1C]'
                            }`}
                          >
                            {step.status} · {step.durationMs}ms
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#6B1D2F]">{step.action}</p>
                        <p className="text-xs text-[#6B5F57]">In: {step.inputSummary}</p>
                        <p className="text-xs text-[#1F1A17]">Out: {step.outputSummary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#5A4F48]">
                Select any pipeline run from the log to inspect agent handoffs and tool calls.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
