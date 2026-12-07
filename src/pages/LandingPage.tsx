import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Gift,
  HeartHandshake,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HERO_WEDDING_IMAGE, formatINR } from '../services/storage';
import { useVivaahStore } from '../hooks/useVivaahStore';
import { useAiStatus } from '../hooks/useAiStatus';

export function LandingPage() {
  const store = useVivaahStore();
  const aiStatus = useAiStatus();

  const totalTarget = store.goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalContributed = store.goals.reduce((s, g) => s + g.contributedAmount, 0);

  const sixAgents = [
    {
      index: '01',
      name: 'Couple Planning Agent',
      role: 'Turns couple wishes into structured INR wedding goals, categories, and realistic targets.',
      icon: Sparkles,
    },
    {
      index: '02',
      name: 'Gift Intelligence Agent',
      role: 'Matches guest budgets against active unfunded goals and excludes completed ones.',
      icon: Gift,
    },
    {
      index: '03',
      name: 'Guest Concierge Agent',
      role: 'Welcomes guests in natural conversation, extracts budgets, and guides contributions.',
      icon: HeartHandshake,
    },
    {
      index: '04',
      name: 'Contribution Coordinator Agent',
      role: 'Enforces positive amounts, blocks overfunding, and prevents duplicates with idempotency keys.',
      icon: ShieldCheck,
    },
    {
      index: '05',
      name: 'Goal Intelligence Agent',
      role: 'Recalculates balances in real time, flips goals to funded at 100%, and surfaces insights.',
      icon: LayoutDashboard,
    },
    {
      index: '06',
      name: 'Appreciation Agent',
      role: 'Drafts personalized thank-you messages in English, Kannada, and Hindi for verified gifts.',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A17]">
      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider text-[#6B1D2F] mb-3">
              Indian Wedding Gifting Coordination · Six-Agent Architecture
            </p>
            <h1 className="font-serif text-[clamp(2.25rem,4.2vw,3.75rem)] font-semibold leading-[1.08] tracking-tight text-[#1F1A17] [text-wrap:balance]">
              Turning Wedding Gifts Into Meaningful Memories
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#5A4F48] max-w-xl">
              VIVAAH replaces duplicate boxed gifts with personalized wedding goals. Guests scan a single wedding QR code, ask the AI Concierge for budget-matched suggestions, and contribute toward experiences and home essentials that truly matter.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/guest/aarav-ananya-2026"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#6B1D2F] rounded-lg hover:bg-[#4F1321] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1D2F]"
              >
                Explore Live Demo
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/couple"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#1F1A17] bg-white border border-[#E6DDD0] rounded-lg hover:bg-[#F3EDE2] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Open Couple Dashboard
              </Link>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E6DDD0] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6B5F57]">
              <span>Demo Couple: {store.couple.coupleNames}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Active Registry: {formatINR(totalContributed)} of {formatINR(totalTarget)} funded
              </span>
              <span aria-hidden="true">·</span>
              <span>
                AI Mode:{' '}
                {aiStatus.loading
                  ? 'Checking...'
                  : aiStatus.geminiConfigured
                    ? 'Gemini 4 Hydrogen Connected'
                    : 'Deterministic AI Fallback (No Key Required)'}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-xl overflow-hidden border border-[#E6DDD0] bg-[#F3EDE2]">
              <img
                src={HERO_WEDDING_IMAGE}
                alt="Golden hour Indian wedding courtyard with champagne silk drapes and jasmine garlands"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-6 text-white">
                <p className="text-xs text-[#E8D9B8] font-medium">
                  Preloaded Wedding · {store.couple.weddingDate}
                </p>
                <p className="font-serif text-2xl font-semibold mt-0.5">
                  {store.couple.coupleNames}
                </p>
                <p className="text-xs text-white/85 mt-1">
                  Public QR Portal: /guest/{store.couple.publicToken} · Demo contributions simulated safely
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="border-y border-[#E6DDD0] bg-white py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16">
            <div>
              <p className="text-xs font-semibold text-[#6B1D2F] mb-2">The Gifting Disconnect</p>
              <h2 className="font-serif text-3xl font-semibold text-[#1F1A17] [text-wrap:balance]">
                Traditional wedding gifts often miss what couples truly need
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#5A4F48]">
                At Indian weddings, guests want to give warmly, yet often default to duplicate photo frames, decorative showpieces, or appliances the couple already owns. Meanwhile, guests lack clarity on a couple's priorities, ideal contribution sizes, or whether an item is already covered.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#B68D40] mb-2">The VIVAAH Solution</p>
              <h2 className="font-serif text-3xl font-semibold text-[#1F1A17] [text-wrap:balance]">
                One QR code backed by six coordinated specialist agents
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#5A4F48]">
                Couples curate meaningful INR goals from honeymoon journeys to home appliances. Guests scan a printed invitation QR code, converse with an intelligent concierge tailored to their budget, and make safe, tracked partial or full contributions without logins or guesswork.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works & Three Interfaces */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-[#6B1D2F] mb-2">Three Connected Interfaces</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1A17]">
              Designed for couples, wedding guests, and live agent inspection
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            to="/couple"
            className="group bg-white border border-[#E6DDD0] rounded-xl p-6 hover:border-[#B68D40] transition-colors flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#6B1D2F] mb-5">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                01. Couple Dashboard
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A4F48]">
                Plan wedding goals with AI, monitor live INR funding progress with Recharts analytics, print your venue QR code, and review multilingual thank-you notes.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B1D2F] group-hover:gap-2.5 transition-all">
              Open Couple Dashboard
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            to="/guest/aarav-ananya-2026"
            className="group bg-white border border-[#E6DDD0] rounded-xl p-6 hover:border-[#B68D40] transition-colors flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#6B1D2F] mb-5">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                02. Public QR Guest Portal
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A4F48]">
                No login required. Guests explore Aarav & Ananya's active goals, chat with the Guest Concierge using a ₹3,000 budget, and complete simulated gifts safely.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B1D2F] group-hover:gap-2.5 transition-all">
              Open Guest Portal
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            to="/control-tower"
            className="group bg-white border border-[#E6DDD0] rounded-xl p-6 hover:border-[#B68D40] transition-colors flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-center text-[#6B1D2F] mb-5">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1A17]">
                03. Agent Control Tower
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A4F48]">
                Inspect the central VIVAAH Orchestrator, live agent-to-agent handoffs, tool calls, idempotency checks, and overfunding protection logs in real time.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B1D2F] group-hover:gap-2.5 transition-all">
              Open Control Tower
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>
      </section>

      {/* Six-Agent Architecture */}
      <section className="border-t border-[#E6DDD0] bg-[#F3EDE2]/60 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold text-[#6B1D2F] mb-2">Six-Agent Architecture</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1A17] [text-wrap:balance]">
              Six specialist AI agents coordinated by one central VIVAAH Orchestrator
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#5A4F48]">
              Every registry creation, guest recommendation, contribution validation, and multilingual thank-you executes through structured TypeScript agent pipelines.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sixAgents.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.index}
                  className="bg-white border border-[#E6DDD0] rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-xs text-[#B68D40] font-medium">
                        Agent {agent.index}
                      </span>
                      <Icon className="w-4 h-4 text-[#6B1D2F]" />
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#1F1A17]">
                      {agent.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5A4F48]">
                      {agent.role}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E6DDD0] bg-[#FAF7F2] py-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5F57]">
          <div className="flex items-center gap-3">
            <span className="font-serif text-base font-semibold text-[#6B1D2F]">VIVAAH</span>
            <span aria-hidden="true">·</span>
            <span>Turning Wedding Gifts Into Meaningful Memories</span>
          </div>
          <p>Demo platform only — all wedding gift contributions are simulated with no real money transferred.</p>
        </div>
      </footer>
    </div>
  );
}
