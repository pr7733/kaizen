import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Edit2,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import {
  ACCENT_COLORS,
  PROFICIENCY_LEVELS,
  STARTER_SUBJECTS,
  TOPIC_STATUSES,
  XP_VALUES,
} from '../../lib/constants';
import {
  addSuggestedTopicsBatch,
  createSubject,
  createTopic,
  deleteSubjectCascade,
  deleteTopic,
  updateSubject,
  updateTopic,
} from '../../lib/firestoreService';
import { formatReadableDate } from '../../lib/kaizenMath';
import { cn, formatMinutes } from '../../lib/utils';
import type {
  AccentColor,
  ProficiencyLevel,
  Subject,
  Topic,
  TopicStatus,
} from '../../types/kaizen';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '../ui/Primitives';

const STATUS_STYLES: Record<TopicStatus, string> = {
  'Not Started': 'text-zinc-500 dark:text-zinc-400',
  Learning: 'text-blue-600 dark:text-blue-400',
  Practicing: 'text-violet-600 dark:text-violet-400',
  'Revision Required': 'text-amber-600 dark:text-amber-400',
  Mastered: 'text-emerald-600 dark:text-emerald-400',
};

export function LearningView() {
  const {
    user,
    subjects,
    topics,
    tasks,
    sessions,
    subjectStats,
    seedWorkspace,
    notifyXp,
  } = useKaizen();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | TopicStatus>('All');

  // Subject modal state
  const [subjModalOpen, setSubjModalOpen] = useState(false);
  const [editingSubj, setEditingSubj] = useState<Subject | null>(null);
  const [sName, setSName] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sColor, setSColor] = useState<AccentColor>('violet');
  const [sProf, setSProf] = useState<ProficiencyLevel>('Beginner');
  const [sGoal, setSGoal] = useState('6');

  // Topic creation state
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicStatus, setNewTopicStatus] = useState<TopicStatus>('Not Started');
  const [newTopicNotes, setNewTopicNotes] = useState('');

  // Mastery confirmation modal
  const [masteryTarget, setMasteryTarget] = useState<Topic | null>(null);
  const [confirmCheck, setConfirmCheck] = useState(false);

  // Delete subject confirmation
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  const selectedStats = useMemo(
    () => subjectStats.find((s) => s.subject.id === selectedSubjectId) || null,
    [subjectStats, selectedSubjectId]
  );

  const subjectTopics = useMemo(() => {
    if (!selectedSubjectId) return [];
    return topics
      .filter((t) => t.subjectId === selectedSubjectId)
      .filter((t) => statusFilter === 'All' || t.status === statusFilter)
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [topics, selectedSubjectId, statusFilter]);

  const starterMatch = useMemo(() => {
    if (!selectedStats) return null;
    return (
      STARTER_SUBJECTS.find(
        (s) => s.id === selectedStats.subject.id || s.name === selectedStats.subject.name
      ) || null
    );
  }, [selectedStats]);

  const openCreateSubject = () => {
    setEditingSubj(null);
    setSName('');
    setSDesc('');
    setSColor('violet');
    setSProf('Beginner');
    setSGoal('6');
    setSubjModalOpen(true);
  };

  const openEditSubject = (subj: Subject) => {
    setEditingSubj(subj);
    setSName(subj.name);
    setSDesc(subj.description);
    setSColor(subj.accentColor);
    setSProf(subj.proficiency);
    setSGoal(String(subj.goalTopics));
    setSubjModalOpen(true);
  };

  const saveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sName.trim()) return;
    if (editingSubj) {
      await updateSubject(user.uid, editingSubj.id, {
        name: sName,
        description: sDesc,
        accentColor: sColor,
        proficiency: sProf,
        goalTopics: Number(sGoal) || 0,
      });
      toast.success('Subject updated');
    } else {
      await createSubject(user.uid, {
        name: sName,
        description: sDesc,
        accentColor: sColor,
        proficiency: sProf,
        goalTopics: Number(sGoal) || 0,
        sortOrder: subjects.length,
      });
      toast.success('Subject created');
    }
    setSubjModalOpen(false);
  };

  const confirmDeleteSubject = async () => {
    if (!user || !deleteTarget) return;
    await deleteSubjectCascade(user.uid, deleteTarget.id, topics, tasks, sessions);
    toast.success(`Deleted ${deleteTarget.name}`);
    if (selectedSubjectId === deleteTarget.id) {
      setSelectedSubjectId(null);
    }
    setDeleteTarget(null);
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedSubjectId || !newTopicTitle.trim()) return;
    await createTopic(user.uid, {
      subjectId: selectedSubjectId,
      title: newTopicTitle,
      status: newTopicStatus,
      notes: newTopicNotes,
    });
    setNewTopicTitle('');
    setNewTopicNotes('');
    setNewTopicStatus('Not Started');
    toast.success('Topic added');
  };

  const handleTopicStatusChange = async (topic: Topic, nextStatus: TopicStatus) => {
    if (!user) return;
    if (nextStatus === 'Mastered') {
      setMasteryTarget(topic);
      setConfirmCheck(false);
      return;
    }
    await updateTopic(user.uid, topic.id, topic.title, {
      status: nextStatus,
      understandingConfirmed: false,
    });
    toast.success(`Updated to ${nextStatus}`);
  };

  const confirmTopicMastery = async () => {
    if (!user || !masteryTarget || !confirmCheck) return;
    const awarded = await updateTopic(user.uid, masteryTarget.id, masteryTarget.title, {
      status: 'Mastered',
      understandingConfirmed: true,
    });
    if (awarded) {
      notifyXp(XP_VALUES.topic_mastered, `Mastered ${masteryTarget.title}`);
    } else {
      toast.success(`Marked ${masteryTarget.title} as Mastered`);
    }
    setMasteryTarget(null);
  };

  const handleLoadSuggestedTopics = async () => {
    if (!user || !selectedStats || !starterMatch) return;
    const existingNames = new Set(
      topics
        .filter((t) => t.subjectId === selectedStats.subject.id)
        .map((t) => t.title.toLowerCase())
    );
    const missing = starterMatch.suggestedTopics.filter(
      (name) => !existingNames.has(name.toLowerCase())
    );
    if (missing.length === 0) {
      toast.info('All suggested topics are already in this subject.');
      return;
    }
    await addSuggestedTopicsBatch(user.uid, selectedStats.subject.id, missing);
    toast.success(`Added ${missing.length} suggested topics`);
  };

  // ---------------- Detail View ----------------
  if (selectedStats) {
    const subj = selectedStats.subject;
    const accent = ACCENT_COLORS[subj.accentColor];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedSubjectId(null);
                setStatusFilter('All');
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All subjects</span>
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {starterMatch && (
              <Button size="sm" variant="secondary" onClick={() => void handleLoadSuggestedTopics()}>
                <ListPlus className="h-3.5 w-3.5" />
                <span>Add suggested topics</span>
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => openEditSubject(subj)}>
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit subject</span>
            </Button>
            <Button size="sm" variant="danger" onClick={() => setDeleteTarget(subj)}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </div>
        </div>

        <Card className="p-6 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className={accent.text}>{subj.proficiency}</span>
                <span aria-hidden="true">·</span>
                <span>Last studied: {formatReadableDate(selectedStats.lastStudiedDate)}</span>
              </div>
              <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                {subj.name}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{subj.description}</p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <div className="font-mono text-2xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {selectedStats.completionPct}%
              </div>
              <div className="text-xs text-zinc-500 tabular-nums">
                {selectedStats.masteredTopics} / {selectedStats.totalTopics} topics mastered ·{' '}
                {formatMinutes(selectedStats.totalMinutes)}
              </div>
            </div>
          </div>
          <ProgressBar value={selectedStats.completionPct} barClassName={accent.bar} heightClass="h-2" />
        </Card>

        {/* Add Topic Form */}
        <Card className="p-5">
          <form onSubmit={(e) => void handleAddTopic(e)} className="grid gap-3 md:grid-cols-12 items-end">
            <div className="md:col-span-5">
              <FieldLabel htmlFor="new-topic-title">Add topic</FieldLabel>
              <Input
                id="new-topic-title"
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="e.g., Scaled Dot-Product Attention"
                required
                maxLength={140}
              />
            </div>
            <div className="md:col-span-3">
              <FieldLabel htmlFor="new-topic-status">Starting status</FieldLabel>
              <Select
                id="new-topic-status"
                value={newTopicStatus}
                onChange={(e) => setNewTopicStatus(e.target.value as TopicStatus)}
              >
                {TOPIC_STATUSES.filter((s) => s !== 'Mastered').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <FieldLabel htmlFor="new-topic-notes">Note (optional)</FieldLabel>
              <Input
                id="new-topic-notes"
                value={newTopicNotes}
                onChange={(e) => setNewTopicNotes(e.target.value)}
                placeholder="Key focus"
                maxLength={1000}
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit dark:bg-zinc-900">
          {(['All', ...TOPIC_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                statusFilter === st
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              )}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Topics Table */}
        <Card className="overflow-hidden">
          {subjectTopics.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No topics match this view"
                description="Add a topic above or load the suggested roadmap for this subject."
                action={
                  starterMatch ? (
                    <Button size="sm" onClick={() => void handleLoadSuggestedTopics()}>
                      Load suggested topics
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {subjectTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {topic.title}
                      </span>
                      {topic.status === 'Mastered' && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className={STATUS_STYLES[topic.status]}>{topic.status}</span>
                      {topic.masteredAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Mastered {formatReadableDate(topic.masteredAt)}</span>
                        </>
                      )}
                      {topic.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-sm">{topic.notes}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Select
                      aria-label={`Status for ${topic.title}`}
                      value={topic.status}
                      onChange={(e) =>
                        void handleTopicStatusChange(topic, e.target.value as TopicStatus)
                      }
                      className="w-44 py-1.5 text-xs"
                    >
                      {TOPIC_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:text-rose-500"
                      aria-label={`Delete ${topic.title}`}
                      onClick={() => {
                        if (user) {
                          void deleteTopic(user.uid, topic.id);
                          toast.success('Topic deleted');
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Mastery Confirmation Gate Modal */}
        <Modal
          open={Boolean(masteryTarget)}
          onClose={() => setMasteryTarget(null)}
          title="Confirm topic mastery"
          description="Mastered topics earn +50 XP and update your overall curriculum score."
        >
          <div className="space-y-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Are you ready to mark{' '}
              <strong className="text-zinc-900 dark:text-white">{masteryTarget?.title}</strong> as
              Mastered?
            </p>
            <label className="flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 cursor-pointer dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-300">
              <input
                type="checkbox"
                checked={confirmCheck}
                onChange={(e) => setConfirmCheck(e.target.checked)}
                className="mt-0.5 accent-emerald-500"
              />
              <span>
                I confirm that I genuinely understand this topic and can explain or implement it
                independently without blindly copying notes.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setMasteryTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="emerald"
                disabled={!confirmCheck}
                onClick={() => void confirmTopicMastery()}
              >
                Confirm mastery (+50 XP)
              </Button>
            </div>
          </div>
        </Modal>

        {/* Delete Subject Confirm */}
        <Modal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Delete subject"
          description="This removes the subject along with its linked topics, tasks, and sessions."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void confirmDeleteSubject()}>
              Delete permanently
            </Button>
          </div>
        </Modal>

        {/* Edit Subject Modal */}
        <Modal
          open={subjModalOpen}
          onClose={() => setSubjModalOpen(false)}
          title={editingSubj ? 'Edit subject' : 'Add subject'}
        >
          <form onSubmit={(e) => void saveSubject(e)} className="space-y-4">
            <div>
              <FieldLabel htmlFor="edit-s-name">Name</FieldLabel>
              <Input
                id="edit-s-name"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                required
                maxLength={100}
              />
            </div>
            <div>
              <FieldLabel htmlFor="edit-s-desc">Description</FieldLabel>
              <Textarea
                id="edit-s-desc"
                rows={2}
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
                maxLength={500}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="edit-s-color">Accent</FieldLabel>
                <Select
                  id="edit-s-color"
                  value={sColor}
                  onChange={(e) => setSColor(e.target.value as AccentColor)}
                >
                  {(Object.keys(ACCENT_COLORS) as AccentColor[]).map((k) => (
                    <option key={k} value={k}>
                      {ACCENT_COLORS[k].label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="edit-s-prof">Proficiency</FieldLabel>
                <Select
                  id="edit-s-prof"
                  value={sProf}
                  onChange={(e) => setSProf(e.target.value as ProficiencyLevel)}
                >
                  {PROFICIENCY_LEVELS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="edit-s-goal">Goal topics</FieldLabel>
                <Input
                  id="edit-s-goal"
                  type="number"
                  min={0}
                  max={200}
                  value={sGoal}
                  onChange={(e) => setSGoal(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSubjModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ---------------- Subjects Grid View ----------------
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            My Learning
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {subjects.length} subjects · {topics.filter((t) => t.status === 'Mastered').length} of{' '}
            {topics.length} topics mastered
          </p>
        </div>
        <div className="flex items-center gap-2">
          {subjects.length === 0 && (
            <Button variant="secondary" onClick={() => void seedWorkspace()}>
              Load 10 core subjects
            </Button>
          )}
          <Button onClick={openCreateSubject}>
            <Plus className="h-4 w-4" />
            <span>Add subject</span>
          </Button>
        </div>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No subjects yet"
          description="Initialize the 10 AI & engineering subjects or add your own custom learning track."
          action={
            <div className="flex gap-2">
              <Button onClick={() => void seedWorkspace()}>Load 10 core subjects</Button>
              <Button variant="secondary" onClick={openCreateSubject}>
                Create custom
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {subjectStats.map((st) => {
            const accent = ACCENT_COLORS[st.subject.accentColor];
            return (
              <Card
                key={st.subject.id}
                className="group flex flex-col justify-between p-5 transition-colors hover:border-violet-500/40"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(st.subject.id)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className={accent.text}>{st.subject.proficiency}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatMinutes(st.totalMinutes)}</span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-zinc-900 group-hover:text-violet-600 dark:text-zinc-50 dark:group-hover:text-violet-300 transition-colors">
                        {st.subject.name}
                      </h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSubject(st.subject)}
                      aria-label={`Edit ${st.subject.name}`}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {st.subject.description || 'No description provided yet.'}
                  </p>
                </div>

                <div className="mt-5 space-y-2.5 pt-4 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {st.masteredTopics}/{st.totalTopics} topics mastered
                    </span>
                    <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                      {st.completionPct}%
                    </span>
                  </div>
                  <ProgressBar value={st.completionPct} barClassName={accent.bar} heightClass="h-1.5" />
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>Last studied: {formatReadableDate(st.lastStudiedDate)}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(st.subject.id)}
                      className="font-medium text-violet-600 hover:underline dark:text-violet-400 cursor-pointer"
                    >
                      Open topics →
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Subject Modal */}
      <Modal
        open={subjModalOpen}
        onClose={() => setSubjModalOpen(false)}
        title={editingSubj ? 'Edit subject' : 'Add new subject'}
      >
        <form onSubmit={(e) => void saveSubject(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="s-name">Subject name</FieldLabel>
            <Input
              id="s-name"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              required
              maxLength={100}
            />
          </div>
          <div>
            <FieldLabel htmlFor="s-desc">Description</FieldLabel>
            <Textarea
              id="s-desc"
              rows={2}
              value={sDesc}
              onChange={(e) => setSDesc(e.target.value)}
              maxLength={500}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="s-color">Accent</FieldLabel>
              <Select
                id="s-color"
                value={sColor}
                onChange={(e) => setSColor(e.target.value as AccentColor)}
              >
                {(Object.keys(ACCENT_COLORS) as AccentColor[]).map((k) => (
                  <option key={k} value={k}>
                    {ACCENT_COLORS[k].label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="s-prof">Proficiency</FieldLabel>
              <Select
                id="s-prof"
                value={sProf}
                onChange={(e) => setSProf(e.target.value as ProficiencyLevel)}
              >
                {PROFICIENCY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="s-goal">Goal topics</FieldLabel>
              <Input
                id="s-goal"
                type="number"
                min={0}
                max={200}
                value={sGoal}
                onChange={(e) => setSGoal(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSubjModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingSubj ? 'Save changes' : 'Create subject'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
