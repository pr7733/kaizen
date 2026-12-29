import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  STARTER_REWARDS,
  STARTER_SUBJECTS,
  XP_VALUES,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getLocalDateKey } from './kaizenMath';
import { clamp, generateDocId, truncate } from './utils';
import type {
  AccentColor,
  DailyReflection,
  ProficiencyLevel,
  RewardItem,
  SessionType,
  StudySession,
  StudyTask,
  Subject,
  TaskPriority,
  TaskType,
  Topic,
  TopicStatus,
  UserProfile,
  XpSourceType,
} from '../types/kaizen';

function userDocRef(uid: string) {
  return doc(db, 'users', uid);
}

function userCol(uid: string, name: string) {
  return collection(db, 'users', uid, name);
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const ref = userDocRef(uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid,
      displayName: truncate(displayName.trim() || 'Engineer', 100),
      email: truncate(email.trim(), 150),
      dailyTargetMinutes: 180,
      dailyMinStreakMinutes: 30,
      weeklyTargetMinutes: 1260,
      monthlyTargetMinutes: 5400,
      topicMasteryGoal: 20,
      codingExerciseGoal: 30,
      xpSpent: 0,
      theme: 'dark' as const,
      seededInitialSubjects: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

/** Explicit user-triggered workspace initialization (<= 10 subject docs + 4 starter rewards). */
export async function initializeStarterCurriculum(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    STARTER_SUBJECTS.forEach((subj, idx) => {
      const ref = doc(db, 'users', uid, 'subjects', subj.id);
      batch.set(ref, {
        ownerId: uid,
        name: truncate(subj.name, 100),
        description: truncate(subj.description, 500),
        accentColor: subj.accentColor,
        proficiency: 'Beginner',
        goalTopics: subj.goalTopics,
        lastStudiedDate: '',
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    STARTER_REWARDS.forEach((rew) => {
      const ref = doc(db, 'users', uid, 'rewards', rew.id);
      batch.set(ref, {
        ownerId: uid,
        name: truncate(rew.name, 100),
        description: truncate(rew.description, 300),
        costXp: rew.costXp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.update(userDocRef(uid), {
      seededInitialSubjects: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/subjects`);
  }
}

export async function addStarterRewards(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    STARTER_REWARDS.forEach((rew) => {
      const ref = doc(db, 'users', uid, 'rewards', rew.id);
      batch.set(ref, {
        ownerId: uid,
        name: truncate(rew.name, 100),
        description: truncate(rew.description, 300),
        costXp: rew.costXp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/rewards`);
  }
}

export async function updateProfileSettings(
  uid: string,
  updates: Partial<{
    displayName: string;
    dailyTargetMinutes: number;
    dailyMinStreakMinutes: number;
    weeklyTargetMinutes: number;
    monthlyTargetMinutes: number;
    topicMasteryGoal: number;
    codingExerciseGoal: number;
    theme: 'dark' | 'light';
  }>
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      payload.displayName = truncate(updates.displayName.trim() || 'Engineer', 100);
    }
    if (updates.dailyTargetMinutes !== undefined) {
      payload.dailyTargetMinutes = clamp(Math.round(updates.dailyTargetMinutes), 15, 720);
    }
    if (updates.dailyMinStreakMinutes !== undefined) {
      payload.dailyMinStreakMinutes = clamp(Math.round(updates.dailyMinStreakMinutes), 10, 360);
    }
    if (updates.weeklyTargetMinutes !== undefined) {
      payload.weeklyTargetMinutes = clamp(Math.round(updates.weeklyTargetMinutes), 60, 5040);
    }
    if (updates.monthlyTargetMinutes !== undefined) {
      payload.monthlyTargetMinutes = clamp(Math.round(updates.monthlyTargetMinutes), 120, 21600);
    }
    if (updates.topicMasteryGoal !== undefined) {
      payload.topicMasteryGoal = clamp(Math.round(updates.topicMasteryGoal), 1, 500);
    }
    if (updates.codingExerciseGoal !== undefined) {
      payload.codingExerciseGoal = clamp(Math.round(updates.codingExerciseGoal), 1, 500);
    }
    if (updates.theme !== undefined) {
      payload.theme = updates.theme;
    }
    await updateDoc(userDocRef(uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

/** Deterministic XP award helper — guarantees no duplicate reward for the same eventId. */
export async function awardXpOnce(
  uid: string,
  eventId: string,
  sourceType: XpSourceType,
  sourceId: string,
  label: string,
  dateKey: string = getLocalDateKey()
): Promise<boolean> {
  const path = `users/${uid}/xpEvents/${eventId}`;
  try {
    const ref = doc(db, 'users', uid, 'xpEvents', eventId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return false;
    }
    await setDoc(ref, {
      ownerId: uid,
      sourceType,
      sourceId: truncate(sourceId, 128),
      amount: XP_VALUES[sourceType],
      label: truncate(label, 160),
      dateKey,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------- Subjects ----------------
export async function createSubject(
  uid: string,
  data: {
    name: string;
    description: string;
    accentColor: AccentColor;
    proficiency: ProficiencyLevel;
    goalTopics: number;
    sortOrder: number;
  }
): Promise<string> {
  const id = generateDocId('subj');
  const path = `users/${uid}/subjects/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'subjects', id), {
      ownerId: uid,
      name: truncate(data.name.trim(), 100),
      description: truncate(data.description.trim(), 500),
      accentColor: data.accentColor,
      proficiency: data.proficiency,
      goalTopics: clamp(Math.round(data.goalTopics || 0), 0, 200),
      lastStudiedDate: '',
      sortOrder: clamp(Math.round(data.sortOrder || 0), 0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubject(
  uid: string,
  subjectId: string,
  data: Partial<Pick<Subject, 'name' | 'description' | 'accentColor' | 'proficiency' | 'goalTopics' | 'sortOrder'>>
): Promise<void> {
  const path = `users/${uid}/subjects/${subjectId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (data.name !== undefined) payload.name = truncate(data.name.trim(), 100);
    if (data.description !== undefined) payload.description = truncate(data.description.trim(), 500);
    if (data.accentColor !== undefined) payload.accentColor = data.accentColor;
    if (data.proficiency !== undefined) payload.proficiency = data.proficiency;
    if (data.goalTopics !== undefined) payload.goalTopics = clamp(Math.round(data.goalTopics), 0, 200);
    if (data.sortOrder !== undefined) payload.sortOrder = clamp(Math.round(data.sortOrder), 0, 1000);
    await updateDoc(doc(db, 'users', uid, 'subjects', subjectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubjectCascade(
  uid: string,
  subjectId: string,
  topics: Topic[],
  tasks: StudyTask[],
  sessions: StudySession[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    topics
      .filter((t) => t.subjectId === subjectId)
      .forEach((t) => {
        batch.delete(doc(db, 'users', uid, 'topics', t.id));
        batch.delete(doc(db, 'users', uid, 'xpEvents', `topic_${t.id}`));
      });
    tasks
      .filter((t) => t.subjectId === subjectId)
      .forEach((t) => {
        batch.delete(doc(db, 'users', uid, 'tasks', t.id));
        batch.delete(doc(db, 'users', uid, 'xpEvents', `task_${t.id}`));
      });
    sessions
      .filter((s) => s.subjectId === subjectId)
      .forEach((s) => {
        batch.delete(doc(db, 'users', uid, 'sessions', s.id));
        batch.delete(doc(db, 'users', uid, 'xpEvents', `session_${s.id}`));
      });
    batch.delete(doc(db, 'users', uid, 'subjects', subjectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/subjects/${subjectId}`);
  }
}

// ---------------- Topics ----------------
export async function createTopic(
  uid: string,
  data: { subjectId: string; title: string; status: TopicStatus; notes?: string }
): Promise<string> {
  const id = generateDocId('topic');
  const safeStatus: TopicStatus = data.status === 'Mastered' ? 'Practicing' : data.status;
  const path = `users/${uid}/topics/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'topics', id), {
      ownerId: uid,
      subjectId: data.subjectId,
      title: truncate(data.title.trim(), 140),
      status: safeStatus,
      notes: truncate((data.notes || '').trim(), 1000),
      masteredAt: '',
      understandingConfirmed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addSuggestedTopicsBatch(
  uid: string,
  subjectId: string,
  titles: string[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    titles.forEach((title) => {
      const id = generateDocId('topic');
      batch.set(doc(db, 'users', uid, 'topics', id), {
        ownerId: uid,
        subjectId,
        title: truncate(title.trim(), 140),
        status: 'Not Started',
        notes: '',
        masteredAt: '',
        understandingConfirmed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/topics`);
  }
}

export async function updateTopic(
  uid: string,
  topicId: string,
  topicTitle: string,
  data: {
    title?: string;
    status: TopicStatus;
    notes?: string;
    understandingConfirmed: boolean;
  }
): Promise<boolean> {
  const path = `users/${uid}/topics/${topicId}`;
  const todayKey = getLocalDateKey();
  const isMastered = data.status === 'Mastered' && data.understandingConfirmed;
  try {
    const payload: Record<string, unknown> = {
      status: isMastered ? 'Mastered' : data.status === 'Mastered' ? 'Practicing' : data.status,
      understandingConfirmed: isMastered ? true : data.understandingConfirmed,
      masteredAt: isMastered ? todayKey : '',
      updatedAt: serverTimestamp(),
    };
    if (data.title !== undefined) payload.title = truncate(data.title.trim(), 140);
    if (data.notes !== undefined) payload.notes = truncate(data.notes.trim(), 1000);
    await updateDoc(doc(db, 'users', uid, 'topics', topicId), payload);

    if (isMastered) {
      return await awardXpOnce(
        uid,
        `topic_${topicId}`,
        'topic_mastered',
        topicId,
        `Mastered topic: ${topicTitle}`,
        todayKey
      );
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTopic(uid: string, topicId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'topics', topicId));
    batch.delete(doc(db, 'users', uid, 'xpEvents', `topic_${topicId}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/topics/${topicId}`);
  }
}

// ---------------- Tasks ----------------
export async function createTask(
  uid: string,
  data: {
    title: string;
    subjectId: string;
    topicId?: string;
    plannedMinutes: number;
    priority: TaskPriority;
    taskType: TaskType;
    scheduledDate: string;
    deadline?: string;
    notes?: string;
  }
): Promise<string> {
  const id = generateDocId('task');
  const path = `users/${uid}/tasks/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), {
      ownerId: uid,
      title: truncate(data.title.trim(), 160),
      subjectId: data.subjectId,
      topicId: data.topicId || '',
      plannedMinutes: clamp(Math.round(data.plannedMinutes), 5, 480),
      actualMinutes: 0,
      priority: data.priority,
      taskType: data.taskType,
      scheduledDate: data.scheduledDate,
      deadline: data.deadline || '',
      notes: truncate((data.notes || '').trim(), 1000),
      completed: false,
      completedDate: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  uid: string,
  taskId: string,
  data: {
    title: string;
    subjectId: string;
    topicId: string;
    plannedMinutes: number;
    priority: TaskPriority;
    taskType: TaskType;
    scheduledDate: string;
    deadline: string;
    notes: string;
  }
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      title: truncate(data.title.trim(), 160),
      subjectId: data.subjectId,
      topicId: data.topicId || '',
      plannedMinutes: clamp(Math.round(data.plannedMinutes), 5, 480),
      priority: data.priority,
      taskType: data.taskType,
      scheduledDate: data.scheduledDate,
      deadline: data.deadline || '',
      notes: truncate(data.notes.trim(), 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleTask(
  uid: string,
  taskId: string,
  scheduledDate: string,
  deadline: string = ''
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      scheduledDate,
      deadline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTaskComplete(
  uid: string,
  task: StudyTask,
  completed: boolean
): Promise<boolean> {
  const todayKey = getLocalDateKey();
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
      completed,
      completedDate: completed ? todayKey : '',
      actualMinutes: task.actualMinutes,
      updatedAt: serverTimestamp(),
    });

    if (completed) {
      await updateDoc(doc(db, 'users', uid, 'subjects', task.subjectId), {
        lastStudiedDate: todayKey,
        updatedAt: serverTimestamp(),
      });
      return await awardXpOnce(
        uid,
        `task_${task.id}`,
        'task',
        task.id,
        `Completed task: ${task.title}`,
        todayKey
      );
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'tasks', taskId));
    batch.delete(doc(db, 'users', uid, 'xpEvents', `task_${taskId}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
  }
}

// ---------------- Sessions ----------------
export async function logStudySession(
  uid: string,
  data: {
    subjectId: string;
    topicId?: string;
    taskId?: string;
    sessionType: SessionType;
    durationMinutes: number;
    sessionDate?: string;
    confirmed: boolean;
    notes?: string;
  },
  existingTaskActualMinutes?: number
): Promise<{ id: string; xpAwarded: boolean; xpAmount: number }> {
  const id = generateDocId('sess');
  const sessionDate = data.sessionDate || getLocalDateKey();
  const safeMinutes = clamp(Math.round(data.durationMinutes), 1, 720);
  const path = `users/${uid}/sessions/${id}`;

  try {
    await setDoc(doc(db, 'users', uid, 'sessions', id), {
      ownerId: uid,
      subjectId: data.subjectId,
      topicId: data.topicId || '',
      taskId: data.taskId || '',
      sessionType: data.sessionType,
      durationMinutes: safeMinutes,
      sessionDate,
      confirmed: data.confirmed,
      notes: truncate((data.notes || '').trim(), 500),
      createdAt: serverTimestamp(),
    });

    if (data.confirmed) {
      await updateDoc(doc(db, 'users', uid, 'subjects', data.subjectId), {
        lastStudiedDate: sessionDate,
        updatedAt: serverTimestamp(),
      });

      if (data.taskId) {
        await updateDoc(doc(db, 'users', uid, 'tasks', data.taskId), {
          actualMinutes: clamp(
            Math.round((existingTaskActualMinutes || 0) + safeMinutes),
            0,
            1440
          ),
          updatedAt: serverTimestamp(),
        });
      }

      if (data.sessionType === 'Revision') {
        const awarded = await awardXpOnce(
          uid,
          `session_${id}`,
          'revision_session',
          id,
          `Completed ${safeMinutes}m revision session`,
          sessionDate
        );
        return { id, xpAwarded: awarded, xpAmount: XP_VALUES.revision_session };
      }

      if (data.sessionType === 'Focus' || data.sessionType === 'Coding') {
        const awarded = await awardXpOnce(
          uid,
          `session_${id}`,
          'focus_session',
          id,
          `Completed ${safeMinutes}m ${data.sessionType.toLowerCase()} session`,
          sessionDate
        );
        return { id, xpAwarded: awarded, xpAmount: XP_VALUES.focus_session };
      }
    }

    return { id, xpAwarded: false, xpAmount: 0 };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStudySession(uid: string, sessionId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'sessions', sessionId));
    batch.delete(doc(db, 'users', uid, 'xpEvents', `session_${sessionId}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/sessions/${sessionId}`);
  }
}

// ---------------- Reflections ----------------
export async function saveDailyReflection(
  uid: string,
  dateKey: string,
  data: {
    learnedToday: string;
    independentImplementation: string;
    mistakesEncountered: string;
    improveTomorrow: string;
    kaizenScore: number;
  },
  alreadyExists: boolean
): Promise<boolean> {
  const path = `users/${uid}/reflections/${dateKey}`;
  const completed =
    data.learnedToday.trim().length > 0 &&
    data.independentImplementation.trim().length > 0 &&
    data.mistakesEncountered.trim().length > 0 &&
    data.improveTomorrow.trim().length > 0;

  try {
    const ref = doc(db, 'users', uid, 'reflections', dateKey);
    if (alreadyExists) {
      await updateDoc(ref, {
        learnedToday: truncate(data.learnedToday.trim(), 2000),
        independentImplementation: truncate(data.independentImplementation.trim(), 2000),
        mistakesEncountered: truncate(data.mistakesEncountered.trim(), 2000),
        improveTomorrow: truncate(data.improveTomorrow.trim(), 2000),
        completed,
        kaizenScore: clamp(Math.round(data.kaizenScore), 0, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateKey,
        learnedToday: truncate(data.learnedToday.trim(), 2000),
        independentImplementation: truncate(data.independentImplementation.trim(), 2000),
        mistakesEncountered: truncate(data.mistakesEncountered.trim(), 2000),
        improveTomorrow: truncate(data.improveTomorrow.trim(), 2000),
        completed,
        kaizenScore: clamp(Math.round(data.kaizenScore), 0, 100),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (completed) {
      return await awardXpOnce(
        uid,
        `reflection_${dateKey}`,
        'reflection',
        dateKey,
        `Completed daily Kaizen reflection (${dateKey})`,
        dateKey
      );
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------- Rewards ----------------
export async function createReward(
  uid: string,
  data: { name: string; description: string; costXp: number }
): Promise<string> {
  const id = generateDocId('rew');
  const path = `users/${uid}/rewards/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'rewards', id), {
      ownerId: uid,
      name: truncate(data.name.trim(), 100),
      description: truncate(data.description.trim(), 300),
      costXp: clamp(Math.round(data.costXp), 10, 100000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReward(
  uid: string,
  rewardId: string,
  data: { name: string; description: string; costXp: number }
): Promise<void> {
  const path = `users/${uid}/rewards/${rewardId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'rewards', rewardId), {
      name: truncate(data.name.trim(), 100),
      description: truncate(data.description.trim(), 300),
      costXp: clamp(Math.round(data.costXp), 10, 100000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReward(uid: string, rewardId: string): Promise<void> {
  const path = `users/${uid}/rewards/${rewardId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'rewards', rewardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function redeemRewardAtomic(
  uid: string,
  reward: RewardItem
): Promise<void> {
  const id = generateDocId('rdm');
  const dateKey = getLocalDateKey();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'redemptions', id), {
      ownerId: uid,
      rewardId: reward.id,
      rewardName: truncate(reward.name, 100),
      costXp: reward.costXp,
      dateKey,
      createdAt: serverTimestamp(),
    });
    batch.update(userDocRef(uid), {
      xpSpent: increment(reward.costXp),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/redemptions/${id}`);
  }
}

export { userCol };
