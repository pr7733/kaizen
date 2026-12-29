import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useKaizen } from '../context/KaizenContext';
import { ACCENT_COLORS, PROFICIENCY_LEVELS } from '../lib/constants';
import {
  createSubject,
  createTask,
  logStudySession,
  updateTask,
} from '../lib/firestoreService';
import type {
  AccentColor,
  ProficiencyLevel,
  SessionType,
  StudyTask,
  TaskPriority,
  TaskType,
} from '../types/kaizen';
import { Button, FieldLabel, Input, Modal, Select, Textarea } from './ui/Primitives';

export function TaskModal({
  open,
  onClose,
  editingTask,
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  editingTask?: StudyTask | null;
  defaultDate?: string;
}) {
  const { user, subjects, topics, todayKey } = useKaizen();
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState('45');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [taskType, setTaskType] = useState<TaskType>('Study');
  const [scheduledDate, setScheduledDate] = useState(todayKey);
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setSubjectId(editingTask.subjectId);
      setTopicId(editingTask.topicId);
      setPlannedMinutes(String(editingTask.plannedMinutes));
      setPriority(editingTask.priority);
      setTaskType(editingTask.taskType);
      setScheduledDate(editingTask.scheduledDate);
      setDeadline(editingTask.deadline);
      setNotes(editingTask.notes);
    } else {
      setTitle('');
      setSubjectId(subjects[0]?.id || '');
      setTopicId('');
      setPlannedMinutes('45');
      setPriority('Medium');
      setTaskType('Study');
      setScheduledDate(defaultDate || todayKey);
      setDeadline('');
      setNotes('');
    }
  }, [open, editingTask, subjects, defaultDate, todayKey]);

  const subjectTopics = topics.filter((t) => t.subjectId === subjectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !subjectId) {
      toast.error('Please enter a task title and choose a subject.');
      return;
    }
    setSaving(true);
    try {
      const mins = Math.max(5, Math.min(480, Number(plannedMinutes) || 45));
      if (editingTask) {
        await updateTask(user.uid, editingTask.id, {
          title,
          subjectId,
          topicId,
          plannedMinutes: mins,
          priority,
          taskType,
          scheduledDate,
          deadline,
          notes,
        });
        toast.success('Task updated');
      } else {
        await createTask(user.uid, {
          title,
          subjectId,
          topicId,
          plannedMinutes: mins,
          priority,
          taskType,
          scheduledDate,
          deadline,
          notes,
        });
        toast.success('Study task added');
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit study task' : 'Add study task'}
      description="Schedule focused work linked directly to a subject and optional topic."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <FieldLabel htmlFor="task-title">Task title</FieldLabel>
          <Input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Implement scaled dot-product attention in PyTorch"
            required
            maxLength={160}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="task-subject">Subject</FieldLabel>
            <Select
              id="task-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setTopicId('');
              }}
              required
            >
              {subjects.length === 0 && <option value="">Create a subject first</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="task-topic">Topic (optional)</FieldLabel>
            <Select
              id="task-topic"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              <option value="">General subject work</option>
              {subjectTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <FieldLabel htmlFor="task-mins">Duration (min)</FieldLabel>
            <Input
              id="task-mins"
              type="number"
              min={5}
              max={480}
              value={plannedMinutes}
              onChange={(e) => setPlannedMinutes(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="task-priority">Priority</FieldLabel>
            <Select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="task-type">Category</FieldLabel>
            <Select
              id="task-type"
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as TaskType)}
            >
              <option value="Study">Study</option>
              <option value="Coding">Coding</option>
              <option value="Revision">Revision</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="task-date">Scheduled date</FieldLabel>
            <Input
              id="task-date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="task-deadline">Deadline (optional)</FieldLabel>
            <Input
              id="task-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="task-notes">Notes</FieldLabel>
          <Textarea
            id="task-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key goal, resource link, or implementation target..."
            maxLength={1000}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || subjects.length === 0}>
            {saving ? 'Saving...' : editingTask ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LogSessionModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, subjects, topics, tasks, todayKey, notifyXp } = useKaizen();
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>('Manual');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [sessionDate, setSessionDate] = useState(todayKey);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubjectId(subjects[0]?.id || '');
    setTopicId('');
    setTaskId('');
    setSessionType('Manual');
    setDurationMinutes('45');
    setSessionDate(todayKey);
    setNotes('');
  }, [open, subjects, todayKey]);

  const subjectTopics = topics.filter((t) => t.subjectId === subjectId);
  const subjectTasks = tasks.filter((t) => t.subjectId === subjectId && !t.completed);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subjectId) {
      toast.error('Select a subject first.');
      return;
    }
    const mins = Math.max(1, Math.min(720, Number(durationMinutes) || 0));
    const linkedTask = tasks.find((t) => t.id === taskId);
    setSaving(true);
    try {
      const res = await logStudySession(
        user.uid,
        {
          subjectId,
          topicId,
          taskId,
          sessionType,
          durationMinutes: mins,
          sessionDate,
          confirmed: true,
          notes,
        },
        linkedTask?.actualMinutes
      );
      toast.success(`Logged ${mins}m confirmed session`);
      if (res.xpAwarded) {
        notifyXp(res.xpAmount, `${sessionType} session completed`);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log completed study session"
      description="Only confirmed study sessions count toward actual study hours and streaks."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="sess-subject">Subject</FieldLabel>
            <Select
              id="sess-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setTopicId('');
                setTaskId('');
              }}
              required
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="sess-topic">Topic (optional)</FieldLabel>
            <Select
              id="sess-topic"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              <option value="">General</option>
              {subjectTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <FieldLabel htmlFor="sess-type">Session type</FieldLabel>
            <Select
              id="sess-type"
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value as SessionType)}
            >
              <option value="Focus">Focus (+15 XP)</option>
              <option value="Coding">Coding (+15 XP)</option>
              <option value="Revision">Revision (+15 XP)</option>
              <option value="Manual">Manual log</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="sess-mins">Minutes</FieldLabel>
            <Input
              id="sess-mins"
              type="number"
              min={1}
              max={720}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="sess-date">Date</FieldLabel>
            <Input
              id="sess-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              required
            />
          </div>
        </div>

        {subjectTasks.length > 0 && (
          <div>
            <FieldLabel htmlFor="sess-task">Link to task (optional)</FieldLabel>
            <Select
              id="sess-task"
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
            >
              <option value="">No linked task</option>
              {subjectTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
        )}

        <div>
          <FieldLabel htmlFor="sess-notes">What did you accomplish?</FieldLabel>
          <Textarea
            id="sess-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes, key takeaways, or code implemented..."
            maxLength={500}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || subjects.length === 0}>
            {saving ? 'Logging...' : 'Confirm & Log'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function AddSubjectModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, subjects } = useKaizen();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState<AccentColor>('violet');
  const [proficiency, setProficiency] = useState<ProficiencyLevel>('Beginner');
  const [goalTopics, setGoalTopics] = useState('6');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setAccentColor('violet');
    setProficiency('Beginner');
    setGoalTopics('6');
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      await createSubject(user.uid, {
        name,
        description,
        accentColor,
        proficiency,
        goalTopics: Number(goalTopics) || 6,
        sortOrder: subjects.length,
      });
      toast.success(`Added subject: ${name.trim()}`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add new subject"
      description="Create a technical track to organize topics, study tasks, and time."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <FieldLabel htmlFor="subj-name">Subject name</FieldLabel>
          <Input
            id="subj-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Distributed Systems"
            required
            maxLength={100}
          />
        </div>
        <div>
          <FieldLabel htmlFor="subj-desc">Description</FieldLabel>
          <Textarea
            id="subj-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What skills or outcomes will you master?"
            maxLength={500}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <FieldLabel htmlFor="subj-color">Accent</FieldLabel>
            <Select
              id="subj-color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value as AccentColor)}
            >
              {(Object.keys(ACCENT_COLORS) as AccentColor[]).map((k) => (
                <option key={k} value={k}>
                  {ACCENT_COLORS[k].label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="subj-prof">Proficiency</FieldLabel>
            <Select
              id="subj-prof"
              value={proficiency}
              onChange={(e) => setProficiency(e.target.value as ProficiencyLevel)}
            >
              {PROFICIENCY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="subj-goal">Goal topics</FieldLabel>
            <Input
              id="subj-goal"
              type="number"
              min={0}
              max={200}
              value={goalTopics}
              onChange={(e) => setGoalTopics(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Creating...' : 'Create subject'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
