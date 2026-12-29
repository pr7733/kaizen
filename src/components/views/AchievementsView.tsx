import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Clock,
  Code2,
  Edit2,
  Flame,
  Footprints,
  Gift,
  Lock,
  NotebookPen,
  Plus,
  Repeat,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { LEVEL_TABLE, XP_VALUES } from '../../lib/constants';
import {
  addStarterRewards,
  createReward,
  deleteReward,
  redeemRewardAtomic,
  updateReward,
} from '../../lib/firestoreService';
import { formatReadableDate } from '../../lib/kaizenMath';
import { cn } from '../../lib/utils';
import type { AchievementDefinition, RewardItem } from '../../types/kaizen';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  ProgressBar,
  Textarea,
} from '../ui/Primitives';

const ICON_MAP: Record<AchievementDefinition['iconKey'], React.FC<{ className?: string }>> = {
  footprints: Footprints,
  flame: Flame,
  trophy: Trophy,
  book: BookOpen,
  code: Code2,
  repeat: Repeat,
  timer: Timer,
  pen: NotebookPen,
  clock: Clock,
  award: Award,
};

export function AchievementsView() {
  const {
    user,
    totalEarnedXp,
    availableXp,
    levelInfo,
    achievements,
    rewards,
    redemptions,
    xpEvents,
  } = useKaizen();

  const [rewardModalOpen, setRewardModalOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [rName, setRName] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rCost, setRCost] = useState('500');
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const openAddReward = () => {
    setEditingReward(null);
    setRName('');
    setRDesc('');
    setRCost('500');
    setRewardModalOpen(true);
  };

  const openEditReward = (rew: RewardItem) => {
    setEditingReward(rew);
    setRName(rew.name);
    setRDesc(rew.description);
    setRCost(String(rew.costXp));
    setRewardModalOpen(true);
  };

  const handleSaveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !rName.trim()) return;
    const cost = Math.max(10, Math.min(100000, Number(rCost) || 500));
    if (editingReward) {
      await updateReward(user.uid, editingReward.id, {
        name: rName,
        description: rDesc,
        costXp: cost,
      });
      toast.success('Reward updated');
    } else {
      await createReward(user.uid, {
        name: rName,
        description: rDesc,
        costXp: cost,
      });
      toast.success('Reward added to shop');
    }
    setRewardModalOpen(false);
  };

  const handleRedeem = async (reward: RewardItem) => {
    if (!user) return;
    if (availableXp < reward.costXp) {
      toast.error(`You need ${reward.costXp - availableXp} more XP to redeem this reward.`);
      return;
    }
    setRedeemingId(reward.id);
    try {
      await redeemRewardAtomic(user.uid, reward);
      toast.success(`Redeemed: ${reward.name}`, {
        description: `-${reward.costXp} XP deducted. Enjoy your reward!`,
      });
    } finally {
      setRedeemingId(null);
    }
  };

  const sortedRedemptions = useMemo(
    () => [...redemptions].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [redemptions]
  );

  const recentXp = useMemo(
    () => [...xpEvents].sort((a, b) => b.dateKey.localeCompare(a.dateKey)).slice(0, 8),
    [xpEvents]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Achievements &amp; Reward Shop
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Earn deduplicated XP from real learning milestones, level up, and redeem personal rewards.
        </p>
      </div>

      {/* Level Banner */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600/25 via-blue-600/20 to-emerald-500/20 border border-violet-500/30">
              <span className="font-mono text-xl font-bold text-violet-500 dark:text-violet-300">
                {levelInfo.level}
              </span>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Current engineering rank</div>
              <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                Level {levelInfo.level}: {levelInfo.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm tabular-nums">
            <div>
              <div className="text-xs text-zinc-500">Total earned</div>
              <div className="font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {totalEarnedXp.toLocaleString()} XP
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Available to spend</div>
              <div className="font-mono text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                {availableXp.toLocaleString()} XP
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Next level</div>
              <div className="font-mono text-lg font-semibold text-violet-600 dark:text-violet-400">
                {levelInfo.xpForNext !== null ? `${levelInfo.xpForNext} XP` : 'Max'}
              </div>
            </div>
          </div>
        </div>

        <ProgressBar
          value={levelInfo.progressPct}
          heightClass="h-2.5"
          barClassName="bg-gradient-to-r from-violet-500 via-blue-500 to-emerald-500"
        />

        {/* Level Ladder */}
        <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-5 lg:grid-cols-10">
          {LEVEL_TABLE.map((lvl) => {
            const reached = totalEarnedXp >= lvl.minXp;
            return (
              <div
                key={lvl.level}
                className={cn(
                  'rounded-lg border px-2.5 py-2 text-center',
                  reached
                    ? 'border-violet-500/35 bg-violet-500/10'
                    : 'border-zinc-200 bg-zinc-50 opacity-60 dark:border-white/[0.06] dark:bg-[#0B0B0F]'
                )}
              >
                <div className="font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                  L{lvl.level}
                </div>
                <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                  {lvl.title}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Achievement Badges Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Achievement badges ({unlockedCount}/{achievements.length})
          </h2>
          <span className="text-xs text-zinc-500">
            Task +{XP_VALUES.task} · Focus +{XP_VALUES.focus_session} · Topic +{XP_VALUES.topic_mastered} XP
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {achievements.map((ach) => {
            const Icon = ICON_MAP[ach.iconKey];
            return (
              <Card
                key={ach.id}
                className={cn(
                  'flex flex-col justify-between p-4',
                  ach.unlocked
                    ? 'border-emerald-500/35'
                    : 'opacity-80'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg',
                        ach.unlocked
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    {ach.unlocked ? (
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        Unlocked
                      </span>
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {ach.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {ach.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between font-mono text-[11px] text-zinc-500 tabular-nums">
                    <span>
                      {ach.progress} / {ach.target}
                    </span>
                    <span>{ach.pct}%</span>
                  </div>
                  <ProgressBar
                    value={ach.pct}
                    heightClass="h-1.5"
                    barClassName={ach.unlocked ? 'bg-emerald-500' : 'bg-violet-500'}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Reward Shop */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                Personal reward shop
              </h2>
              <p className="text-xs text-zinc-500">
                Redeem available XP ({availableXp.toLocaleString()} XP) for guilt-free self-rewards.
              </p>
            </div>
            <div className="flex gap-2">
              {rewards.length === 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => user && void addStarterRewards(user.uid)}
                >
                  Add defaults
                </Button>
              )}
              <Button size="sm" onClick={openAddReward}>
                <Plus className="h-3.5 w-3.5" />
                <span>New reward</span>
              </Button>
            </div>
          </div>

          {rewards.length === 0 ? (
            <EmptyState
              icon={<Gift className="h-5 w-5" />}
              title="No rewards configured"
              description="Add custom rewards like a movie night, relaxing break, or special day off."
              action={
                <Button size="sm" onClick={() => user && void addStarterRewards(user.uid)}>
                  Load default rewards
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {[...rewards]
                .sort((a, b) => a.costXp - b.costXp)
                .map((rew) => {
                  const canAfford = availableXp >= rew.costXp;
                  return (
                    <Card key={rew.id} className="flex flex-col justify-between p-5">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {rew.name}
                            </h3>
                            <div className="font-mono text-xs font-medium text-violet-600 dark:text-violet-400 tabular-nums">
                              {rew.costXp.toLocaleString()} XP
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              aria-label="Edit reward"
                              onClick={() => openEditReward(rew)}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-zinc-400 hover:text-rose-500"
                              aria-label="Delete reward"
                              onClick={() => {
                                if (user) {
                                  void deleteReward(user.uid, rew.id);
                                  toast.success('Reward deleted');
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {rew.description}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={canAfford ? 'emerald' : 'secondary'}
                        disabled={!canAfford || redeemingId === rew.id}
                        className="mt-4 w-full"
                        onClick={() => void handleRedeem(rew)}
                      >
                        {redeemingId === rew.id
                          ? 'Redeeming...'
                          : canAfford
                          ? 'Redeem reward'
                          : `Need ${(rew.costXp - availableXp).toLocaleString()} more XP`}
                      </Button>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>

        {/* Redemption History + Recent XP Ledger */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Redemption history
            </h3>
            {sortedRedemptions.length === 0 ? (
              <p className="text-xs text-zinc-500">No rewards redeemed yet.</p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {sortedRedemptions.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        {r.rewardName}
                      </div>
                      <div className="text-zinc-500">{formatReadableDate(r.dateKey)}</div>
                    </div>
                    <span className="font-mono text-rose-500 tabular-nums">-{r.costXp} XP</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Recent XP earned
            </h3>
            {recentXp.length === 0 ? (
              <p className="text-xs text-zinc-500">Complete tasks or sessions to earn XP.</p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {recentXp.map((e) => (
                  <div key={e.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {e.label}
                      </div>
                      <div className="text-zinc-500">{formatReadableDate(e.dateKey)}</div>
                    </div>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      +{e.amount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Reward Create/Edit Modal */}
      <Modal
        open={rewardModalOpen}
        onClose={() => setRewardModalOpen(false)}
        title={editingReward ? 'Edit reward' : 'Create personal reward'}
      >
        <form onSubmit={(e) => void handleSaveReward(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="rew-name">Reward name</FieldLabel>
            <Input
              id="rew-name"
              value={rName}
              onChange={(e) => setRName(e.target.value)}
              placeholder="e.g., Buy a mechanical keyboard keycap set"
              required
              maxLength={100}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rew-cost">XP cost</FieldLabel>
            <Input
              id="rew-cost"
              type="number"
              min={10}
              max={100000}
              value={rCost}
              onChange={(e) => setRCost(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="rew-desc">Description</FieldLabel>
            <Textarea
              id="rew-desc"
              rows={2}
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              maxLength={300}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRewardModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingReward ? 'Save' : 'Add reward'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
