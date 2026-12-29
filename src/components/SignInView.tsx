import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Flame, LineChart, Target } from 'lucide-react';
import { BrandLogo, Button } from './ui/Primitives';
import { useKaizen } from '../context/KaizenContext';

const HERO_IMAGE = '/src/assets/images/kaizen_sign_in_backdrop_1798563230508.jpg';

export function SignInView() {
  const { signInWithGoogle } = useKaizen();

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 grid lg:grid-cols-2">
      {/* Left panel: visual architectural showcase */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-[#0B0B0E] p-12">
        <img
          src={HERO_IMAGE}
          alt="KaizenOS architectural smoked glass layers"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-[#09090B]/30" />

        <div className="relative z-10 flex items-center gap-3">
          <BrandLogo />
          <span className="font-display text-xl font-semibold tracking-tight text-white">
            KaizenOS
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Become 1% better every day.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">
            Your private engineering learning operating system. Track technical mastery, run
            focused study sessions, reflect daily, and measure real progress over time.
          </p>
          <div className="space-y-3 border-t border-white/10 pt-5 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <Target className="h-4 w-4 text-violet-400 shrink-0" />
              <span>10 core AI &amp; software engineering tracks with topic mastery gates</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Flame className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Verified focus timer, streak calendar, and contribution heatmap</span>
            </div>
            <div className="flex items-center gap-2.5">
              <LineChart className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Honest analytics, daily Kaizen score, XP levels, and reward shop</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-zinc-500">
          Private single-owner workspace · Synced securely across devices
        </div>
      </div>

      {/* Right panel: sign-in action */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-sm space-y-8"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <BrandLogo />
              <span className="font-display text-lg font-semibold tracking-tight text-white">
                KaizenOS
              </span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">
              Sign in to your workspace
            </h2>
            <p className="text-sm text-zinc-400">
              Every subject, task, confirmed session, reflection, and achievement is stored
              privately under your Google account.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#111115] p-6 space-y-5">
            <Button
              size="lg"
              className="w-full justify-between"
              onClick={() => void signInWithGoogle()}
            >
              <span>Continue with Google</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <div className="space-y-2 border-t border-white/[0.06] pt-4 text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Private owner-only database rules</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>No fake data, no public profiles, no telemetry</span>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-zinc-500">
            Track your progress. Master your skills. Build your future.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
