"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type {
  ActivityEntry,
  Exercise,
  Goal,
  LocalUser,
  PlannedExercise,
  QuestDefinition,
  Redemption,
  Reward,
  ScoringConfig,
  UserProfile,
  UserSettings,
  UserWorkspace,
  WorkoutSession,
} from "@/types";
import { createDefaultWorkspace, createSampleWorkspace, DEMO_EMAIL, DEMO_PASSWORD } from "@/data/defaults";
import { ACHIEVEMENTS } from "@/data/achievements";
import { getQuestById } from "@/data/quests";
import { getRewardById } from "@/data/rewards";
import { createSession, getTemplateById } from "@/data/templates";
import { getExerciseById } from "@/data/exercises";
import { computeStats } from "@/lib/gamification";
import {
  cloneSessionForDate,
  createBasicWarmupExercises,
  getRepeatDates,
  getWeekDateKeys,
  getWeekPattern,
  type RepeatRange,
} from "@/lib/plan";
import { createSalt, hashPassword, verifyPassword } from "@/lib/auth";
import { parseISO, toDateKey, todayKey, weekKey } from "@/lib/date";
import { uid } from "@/lib/utils";

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface FitQuestState {
  users: LocalUser[];
  workspaces: Record<string, UserWorkspace>;
  currentUserId: string | null;
  hydrated: boolean;

  // lifecycle
  setHydrated: (v: boolean) => void;

  // auth
  register: (name: string, email: string, password: string) => ActionResult;
  login: (email: string, password: string) => ActionResult;
  loginWithGoogle: (name: string, email: string) => ActionResult;
  loginDemo: () => ActionResult;
  logout: () => void;

  // cloud sync helpers
  ensureCloudUser: (user: { id: string; email: string; name: string; avatar?: string }) => void;
  replaceWorkspace: (userId: string, ws: UserWorkspace) => void;
  markUserProvider: (userId: string, provider: "password" | "google") => void;

  // profile & settings
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<Omit<UserSettings, "scoring">>) => void;
  updateScoring: (patch: Partial<ScoringConfig>) => void;

  // sessions / planner
  addSession: (session: WorkoutSession) => void;
  updateSession: (id: string, patch: Partial<WorkoutSession>) => void;
  removeSession: (id: string) => void;
  moveSession: (id: string, date: string) => void;
  duplicateSession: (id: string) => void;
  toggleExercise: (sessionId: string, plannedId: string) => void;
  updatePlannedExercise: (sessionId: string, plannedId: string, patch: Partial<PlannedExercise>) => void;
  addExerciseToSession: (sessionId: string, exerciseId: string, options?: Partial<PlannedExercise>) => void;
  removeExerciseFromSession: (sessionId: string, plannedId: string) => void;
  toggleWorkoutComplete: (sessionId: string) => void;
  scheduleExerciseOnDate: (date: string, exerciseId: string) => void;
  applyTemplateToDate: (date: string, templateId: string, offset: number | null) => void;
  repeatWeekToRange: (
    sourceMondayKey: string,
    range: RepeatRange,
    startDate: string,
    replaceExisting: boolean
  ) => number;

  // custom exercises
  addCustomExercise: (exercise: Omit<Exercise, "id" | "isCustom">) => Exercise;
  removeCustomExercise: (id: string) => void;

  // goals & weight
  addGoal: (goal: Omit<Goal, "id" | "createdAt" | "completed">) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void
  removeGoal: (id: string) => void;
  addWeight: (weightKg: number, date?: string) => void;
  removeWeight: (id: string) => void;

  // rewards
  redeemReward: (rewardId: string) => ActionResult;
  addCustomReward: (reward: Omit<Reward, "id" | "isCustom">) => void;

  // quests
  claimQuest: (questId: string) => ActionResult;

  // progress
  processProgress: () => void;

  // data management
  clearSampleData: () => void;
  resetAllData: () => void;
  exportData: () => string;
  importData: (json: string) => ActionResult;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function emptyWorkspace(): UserWorkspace {
  const ws = createDefaultWorkspace();
  ws.sessions = [];
  return ws;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Rehydrate legacy workspaces that may be missing newer fields. */
function normalizeWorkspace(ws: UserWorkspace): UserWorkspace {
  const base = emptyWorkspace();
  return {
    ...base,
    ...ws,
    profile: { ...base.profile, ...ws.profile },
    settings: {
      ...base.settings,
      ...ws.settings,
      scoring: { ...base.settings.scoring, ...(ws.settings?.scoring ?? {}) },
    },
    goals: ws.goals ?? [],
    weightLog: ws.weightLog ?? [],
    achievements: ws.achievements ?? [],
    redemptions: ws.redemptions ?? [],
    questClaims: ws.questClaims ?? [],
    activity: ws.activity ?? [],
    sessions: ws.sessions ?? [],
    customRewards: ws.customRewards ?? [],
    customExercises: ws.customExercises ?? [],
  };
}

function sameRecord(
  a: object,
  b: object,
  exclude: string[] = ["updatedAt"]
): boolean {
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const keys = new Set(
    [...Object.keys(ao), ...Object.keys(bo)].filter((k) => !exclude.includes(k))
  );
  for (const k of keys) {
    if (JSON.stringify(ao[k]) !== JSON.stringify(bo[k])) return false;
  }
  return true;
}

function stampWorkspaceTimestamps(prev: UserWorkspace | undefined, next: UserWorkspace): void {
  const now = new Date().toISOString();
  if (!prev) {
    next.profile.updatedAt = now;
    next.settings.updatedAt = now;
    next.goals.forEach((g) => (g.updatedAt = now));
    next.weightLog.forEach((w) => (w.updatedAt = now));
    next.customRewards.forEach((r) => (r.updatedAt = now));
    next.customExercises.forEach((e) => (e.updatedAt = now));
    next.sessions.forEach((s) => {
      s.updatedAt = now;
      s.exercises.forEach((e) => (e.updatedAt = now));
    });
    return;
  }
  if (!sameRecord(prev.profile, next.profile)) next.profile.updatedAt = now;
  if (!sameRecord(prev.settings, next.settings)) next.settings.updatedAt = now;

  const prevSessions = new Map(prev.sessions.map((s) => [s.id, s]));
  for (const s of next.sessions) {
    const ps = prevSessions.get(s.id);
    if (!ps || !sameRecord(s, ps, ["updatedAt", "exercises"])) s.updatedAt = now;
    const prevEx = new Map((ps?.exercises ?? []).map((e) => [e.id, e]));
    for (const e of s.exercises) {
      const pe = prevEx.get(e.id);
      if (!pe || !sameRecord(e, pe)) e.updatedAt = now;
    }
  }

  const prevGoals = new Map(prev.goals.map((g) => [g.id, g]));
  for (const g of next.goals) {
    const pg = prevGoals.get(g.id);
    if (!pg || !sameRecord(g, pg)) g.updatedAt = now;
  }

  const prevWeights = new Map(prev.weightLog.map((w) => [w.date, w]));
  for (const w of next.weightLog) {
    const pw = prevWeights.get(w.date);
    if (!pw || !sameRecord(w, pw, ["updatedAt", "id"])) w.updatedAt = now;
  }

  const prevRewards = new Map(prev.customRewards.map((r) => [r.id, r]));
  for (const r of next.customRewards) {
    const pr = prevRewards.get(r.id);
    if (!pr || !sameRecord(r, pr)) r.updatedAt = now;
  }

  const prevExercises = new Map(prev.customExercises.map((e) => [e.id, e]));
  for (const e of next.customExercises) {
    const pe = prevExercises.get(e.id);
    if (!pe || !sameRecord(e, pe)) e.updatedAt = now;
  }
}

function makeActivity(
  type: ActivityEntry["type"],
  dedupeKey: string,
  description: string,
  xp: number,
  points: number,
  date = todayKey()
): ActivityEntry {
  return {
    id: uid("act"),
    type,
    dedupeKey,
    description,
    xp,
    points,
    date,
    at: new Date().toISOString(),
  };
}

export const useFitQuest = create<FitQuestState>()(
  persist(
    (set, get) => {
      /** Apply a mutation to the current user's workspace (immutably). */
      function withWorkspace(mutator: (ws: UserWorkspace) => void): void {
        const { currentUserId, workspaces } = get();
        if (!currentUserId) return;
        const prev = normalizeWorkspace(clone(workspaces[currentUserId]));
        const ws = clone(prev);
        mutator(ws);
        stampWorkspaceTimestamps(prev, ws);
        set({ workspaces: { ...workspaces, [currentUserId]: ws } });
      }

      function award(
        ws: UserWorkspace,
        type: ActivityEntry["type"],
        dedupeKey: string,
        description: string,
        xp: number,
        date = todayKey(),
        pointsOverride?: number
      ): boolean {
        if (ws.activity.some((a) => a.dedupeKey === dedupeKey)) return false;
        if (xp <= 0) return false;
        const points = pointsOverride ?? xp * ws.settings.scoring.pointsPerXp;
        ws.activity.push(makeActivity(type, dedupeKey, description, xp, points, date));
        return true;
      }

      function revoke(ws: UserWorkspace, dedupeKey: string): void {
        ws.activity = ws.activity.filter((a) => a.dedupeKey !== dedupeKey);
      }

      function findOrCreateSession(ws: UserWorkspace, dateKey: string): WorkoutSession {
        let session = ws.sessions.find((s) => s.date === dateKey && s.kind === "workout");
        if (!session) {
          session = createSession(
            dateKey,
            { title: "Custom Workout", focus: "Full Body", kind: "workout", exerciseIds: [] },
            false
          );
          session.exercises = createBasicWarmupExercises();
          ws.sessions.push(session);
        }
        return session;
      }

      return {
        users: [],
        workspaces: {},
        currentUserId: null,
        hydrated: false,

        setHydrated: (v) => set({ hydrated: v }),

        register: (name, email, password) => {
          const clean = email.trim().toLowerCase();
          if (!name.trim()) return { ok: false, error: "Name is required." };
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean))
            return { ok: false, error: "Enter a valid email address." };
          if (password.length < 6)
            return { ok: false, error: "Password must be at least 6 characters." };
          const { users, workspaces } = get();
          if (users.some((u) => u.email === clean))
            return { ok: false, error: "An account with this email already exists." };

          const salt = createSalt();
          const id = uid("usr");
          const user: LocalUser = {
            id,
            email: clean,
            name: name.trim(),
            passwordHash: hashPassword(password, salt),
            salt,
            createdAt: new Date().toISOString(),
          };
          const ws = createDefaultWorkspace({ name: name.trim(), email: clean, avatar: name.trim().slice(0, 2).toUpperCase() });
          set({
            users: [...users, user],
            workspaces: { ...workspaces, [id]: ws },
            currentUserId: id,
          });
          return { ok: true };
        },

        login: (email, password) => {
          const clean = email.trim().toLowerCase();
          const user = get().users.find((u) => u.email === clean);
          if (!user) return { ok: false, error: "No account found for that email." };
          if (user.isDemo) return { ok: false, error: "Use the demo button to enter the demo account." };
          if (!verifyPassword(password, user.salt, user.passwordHash))
            return { ok: false, error: "Incorrect password." };
          set({ currentUserId: user.id });
          return { ok: true };
        },

        loginWithGoogle: (name, email) => {
          const cleanEmail = email.trim().toLowerCase();
          const cleanName = name.trim();
          if (!cleanName) return { ok: false, error: "Name is required." };
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail))
            return { ok: false, error: "Enter a valid email address." };
          const initials =
            cleanName
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase() || "G";
          const { users, workspaces } = get();
          let user = users.find((u) => u.provider === "google" && u.email === cleanEmail);
          if (!user && users.some((u) => u.email === cleanEmail)) {
            return { ok: false, error: "That email already has an account. Sign in with your password." };
          }
          if (!user) {
            const salt = createSalt();
            const id = uid("usr");
            user = {
              id,
              email: cleanEmail,
              name: cleanName,
              passwordHash: hashPassword(uid("g"), salt),
              salt,
              createdAt: new Date().toISOString(),
              provider: "google",
            };
            set({
              users: [...users, user],
              workspaces: {
                ...workspaces,
                [id]: createDefaultWorkspace({ name: cleanName, email: cleanEmail, avatar: initials }),
              },
            });
          } else if (!workspaces[user.id]) {
            set({
              workspaces: {
                ...workspaces,
                [user.id]: createDefaultWorkspace({
                  name: user.name,
                  email: user.email,
                  avatar: initials,
                }),
              },
            });
          }
          set({ currentUserId: user.id });
          return { ok: true };
        },

        loginDemo: () => {
          const { users, workspaces } = get();
          let demo = users.find((u) => u.isDemo);
          if (!demo) {
            const salt = createSalt();
            const id = "usr_demo";
            demo = {
              id,
              email: DEMO_EMAIL,
              name: "Alex Carter",
              passwordHash: hashPassword(DEMO_PASSWORD, salt),
              salt,
              createdAt: new Date().toISOString(),
              isDemo: true,
            };
            set({
              users: [...users, demo],
              workspaces: { ...workspaces, [id]: createSampleWorkspace() },
            });
          } else if (!workspaces[demo.id]) {
            set({ workspaces: { ...workspaces, [demo.id]: createSampleWorkspace() } });
          }
          set({ currentUserId: demo.id });
          return { ok: true };
        },

        logout: () => set({ currentUserId: null }),

        ensureCloudUser: ({ id, email, name, avatar }) => {
          const { users, workspaces } = get();
          const existingUser = users.find((u) => u.id === id);
          const cleanEmail = email.trim().toLowerCase();
          const cleanName = name.trim() || "Athlete";
          const avatarValue =
            avatar && avatar.startsWith("http")
              ? avatar
              : (avatar && avatar.length <= 3 ? avatar : cleanName.slice(0, 2)).toUpperCase();
          if (!existingUser) {
            const salt = createSalt();
            const user: LocalUser = {
              id,
              email: cleanEmail,
              name: cleanName,
              passwordHash: hashPassword(uid("cloud"), salt),
              salt,
              createdAt: new Date().toISOString(),
              provider: "google",
            };
            set({
              users: [...users, user],
              workspaces: {
                ...workspaces,
                [id]:
                  workspaces[id] ??
                  createDefaultWorkspace({ name: cleanName, email: cleanEmail, avatar: avatarValue }),
              },
            });
          } else {
            const ws = normalizeWorkspace(clone(workspaces[id] ?? createDefaultWorkspace({ name: cleanName, email: cleanEmail, avatar: avatarValue })));
            ws.profile.email = cleanEmail || ws.profile.email;
            ws.profile.name = cleanName || ws.profile.name;
            if (avatar && avatar.startsWith("http")) ws.profile.avatar = avatar;
            else if (!ws.profile.avatar) ws.profile.avatar = avatarValue;
            set({
              users: users.map((u) => (u.id === id ? { ...u, email: cleanEmail, name: cleanName, provider: "google" } : u)),
              workspaces: { ...workspaces, [id]: ws },
            });
          }
        },

        replaceWorkspace: (userId, ws) => {
          const { workspaces } = get();
          set({ workspaces: { ...workspaces, [userId]: normalizeWorkspace(ws) } });
        },

        markUserProvider: (userId, provider) => {
          const { users } = get();
          set({
            users: users.map((u) => (u.id === userId ? { ...u, provider } : u)),
          });
        },

        updateProfile: (patch) =>
          withWorkspace((ws) => {
            ws.profile = { ...ws.profile, ...patch };
          }),

        updateSettings: (patch) =>
          withWorkspace((ws) => {
            ws.settings = { ...ws.settings, ...patch };
          }),

        updateScoring: (patch) =>
          withWorkspace((ws) => {
            ws.settings.scoring = { ...ws.settings.scoring, ...patch };
          }),

        addSession: (session) =>
          withWorkspace((ws) => {
            ws.sessions.push(session);
          }),

        updateSession: (id, patch) =>
          withWorkspace((ws) => {
            ws.sessions = ws.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s));
          }),

        removeSession: (id) =>
          withWorkspace((ws) => {
            ws.sessions = ws.sessions.filter((s) => s.id !== id);
            ws.activity = ws.activity.filter(
              (a) => a.dedupeKey !== `session:${id}` && !a.dedupeKey.startsWith(`exercise:${id}:`)
            );
          }),

        moveSession: (id, date) =>
          withWorkspace((ws) => {
            ws.sessions = ws.sessions.map((s) => (s.id === id ? { ...s, date } : s));
          }),

        duplicateSession: (id) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === id);
            if (!session) return;
            ws.sessions.push({
              ...clone(session),
              id: uid("ws"),
              completed: false,
              completedAt: undefined,
              isSample: false,
              exercises: session.exercises.map((e) => ({ ...clone(e), id: uid("pe"), completed: false })),
            });
          }),

        toggleExercise: (sessionId, plannedId) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === sessionId);
            if (!session) return;
            const pe = session.exercises.find((e) => e.id === plannedId);
            if (!pe) return;
            const scoring = ws.settings.scoring;
            pe.completed = !pe.completed;
            const key = `exercise:${sessionId}:${plannedId}`;
            if (pe.completed) {
              award(ws, "exercise", key, `${pe.name} × ${pe.sets}`, scoring.exerciseXp, session.date);
            } else {
              revoke(ws, key);
            }

            // Auto workout completion when every exercise is done.
            const allDone = session.exercises.length > 0 && session.exercises.every((e) => e.completed);
            const hadWorkoutAward = ws.activity.some((a) => a.dedupeKey === `session:${sessionId}`);
            if (allDone && !session.completed) {
              session.completed = true;
              session.completedAt = new Date().toISOString();
              award(ws, "workout", `session:${sessionId}`, `Completed ${session.title}`, scoring.workoutXp, session.date);
            } else if (!allDone && session.completed && hadWorkoutAward) {
              session.completed = false;
              session.completedAt = undefined;
              revoke(ws, `session:${sessionId}`);
            }

            maybeAwardDailyGoals(ws, session.date);
          }),

        updatePlannedExercise: (sessionId, plannedId, patch) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === sessionId);
            if (!session) return;
            session.exercises = session.exercises.map((e) => (e.id === plannedId ? { ...e, ...patch } : e));
          }),

        addExerciseToSession: (sessionId, exerciseId, options) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === sessionId);
            const ex = getExerciseById(exerciseId) ?? ws.customExercises.find((e) => e.id === exerciseId);
            if (!session || !ex) return;
            if (session.exercises.length === 0) {
              session.exercises.push(...createBasicWarmupExercises());
            }
            session.exercises.push({
              id: uid("pe"),
              exerciseId: ex.id,
              name: ex.name,
              sets: ex.defaultSets,
              reps: ex.defaultReps,
              weight: 0,
              restSeconds: 60,
              completed: false,
              ...options,
            });
          }),

        removeExerciseFromSession: (sessionId, plannedId) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === sessionId);
            if (!session) return;
            session.exercises = session.exercises.filter((e) => e.id !== plannedId);
            revoke(ws, `exercise:${sessionId}:${plannedId}`);
          }),

        toggleWorkoutComplete: (sessionId) =>
          withWorkspace((ws) => {
            const session = ws.sessions.find((s) => s.id === sessionId);
            if (!session) return;
            const scoring = ws.settings.scoring;
            if (session.completed) {
              session.completed = false;
              session.completedAt = undefined;
              revoke(ws, `session:${sessionId}`);
              revoke(ws, `dailygoals:${session.date}`);
            } else {
              session.completed = true;
              session.completedAt = new Date().toISOString();
              session.exercises.forEach((e) => {
                e.completed = true;
                award(ws, "exercise", `exercise:${sessionId}:${e.id}`, `${e.name} × ${e.sets}`, scoring.exerciseXp, session.date);
              });
              award(ws, "workout", `session:${sessionId}`, `Completed ${session.title}`, scoring.workoutXp, session.date);
              maybeAwardDailyGoals(ws, session.date);
            }
          }),

        scheduleExerciseOnDate: (date, exerciseId) =>
          withWorkspace((ws) => {
            const session = findOrCreateSession(ws, date);
            const ex = getExerciseById(exerciseId) ?? ws.customExercises.find((e) => e.id === exerciseId);
            if (!ex) return;
            session.exercises.push({
              id: uid("pe"),
              exerciseId: ex.id,
              name: ex.name,
              sets: ex.defaultSets,
              reps: ex.defaultReps,
              weight: 0,
              restSeconds: 60,
              completed: false,
            });
          }),

        applyTemplateToDate: (date, templateId, offset) =>
          withWorkspace((ws) => {
            const tpl = getTemplateById(templateId);
            if (!tpl) return;
            const days = offset === null ? tpl.days : [tpl.days[offset % tpl.days.length]];
            const base = new Date(date);
            days.forEach((day, i) => {
              const d = new Date(base);
              d.setDate(d.getDate() + i);
              const key = toDateKey(d);
              const existing = ws.sessions.find((s) => s.date === key);
              const session = createSession(key, day);
              if (existing) {
                ws.sessions = ws.sessions.map((s) => (s.id === existing.id ? session : s));
              } else {
                ws.sessions.push(session);
              }
            });
          }),

        repeatWeekToRange: (sourceMondayKey, range, startDate, replaceExisting) => {
          let created = 0;
          withWorkspace((ws) => {
            const pattern = getWeekPattern(ws.sessions, sourceMondayKey);
            if (pattern.every((session) => !session)) return;

            const sourceKeys = new Set(getWeekDateKeys(sourceMondayKey));
            for (const key of getRepeatDates(range, startDate)) {
              if (sourceKeys.has(key)) continue;
              const weekday = (parseISO(key).getDay() + 6) % 7;
              const source = pattern[weekday];
              if (!source) continue;

              const existing = ws.sessions.filter((session) => session.date === key);
              if (existing.length > 0) {
                if (!replaceExisting) continue;
                const ids = new Set(existing.map((session) => session.id));
                ws.sessions = ws.sessions.filter((session) => session.date !== key);
                ws.activity = ws.activity.filter((entry) => {
                  for (const id of ids) {
                    if (
                      entry.dedupeKey === `session:${id}` ||
                      entry.dedupeKey.startsWith(`exercise:${id}:`)
                    ) {
                      return false;
                    }
                  }
                  return true;
                });
              }

              ws.sessions.push(cloneSessionForDate(source, key));
              created += 1;
            }
          });
          return created;
        },

        addCustomExercise: (exercise) => {
          const created: Exercise = { ...exercise, id: uid("ex"), isCustom: true };
          withWorkspace((ws) => {
            ws.customExercises.push(created);
          });
          return created;
        },

        removeCustomExercise: (id) =>
          withWorkspace((ws) => {
            ws.customExercises = ws.customExercises.filter((e) => e.id !== id);
          }),

        addGoal: (goal) =>
          withWorkspace((ws) => {
            ws.goals.push({
              ...goal,
              id: uid("goal"),
              createdAt: new Date().toISOString(),
              completed: false,
            });
          }),

        updateGoal: (id, patch) =>
          withWorkspace((ws) => {
            ws.goals = ws.goals.map((g) => (g.id === id ? { ...g, ...patch } : g));
          }),

        removeGoal: (id) =>
          withWorkspace((ws) => {
            ws.goals = ws.goals.filter((g) => g.id !== id);
          }),

        addWeight: (weightKg, date = todayKey()) =>
          withWorkspace((ws) => {
            const existing = ws.weightLog.find((w) => w.date === date);
            if (existing) existing.weightKg = weightKg;
            else ws.weightLog.push({ id: uid("wt"), date, weightKg });
            ws.weightLog.sort((a, b) => a.date.localeCompare(b.date));
            ws.profile.weightKg = weightKg;
            ws.goals = ws.goals.map((g) => {
              if (g.type !== "weight") return g;
              const updated = { ...g, current: weightKg };
              if (!g.completed && Math.abs(weightKg - g.target) <= 0.5) updated.completed = true;
              return updated;
            });
          }),

        removeWeight: (id) =>
          withWorkspace((ws) => {
            ws.weightLog = ws.weightLog.filter((w) => w.id !== id);
          }),

        redeemReward: (rewardId) => {
          const state = get();
          if (!state.currentUserId) return { ok: false, error: "Not signed in." };
          const ws = state.workspaces[state.currentUserId];
          if (!ws) return { ok: false, error: "Workspace unavailable." };
          const reward =
            getRewardById(rewardId) ?? ws.customRewards.find((r) => r.id === rewardId);
          if (!reward) return { ok: false, error: "Reward not found." };
          const stats = computeStats(ws);
          if (stats.pointsBalance < reward.cost) {
            return { ok: false, error: `Not enough points. You need ${reward.cost - stats.pointsBalance} more.` };
          }
          withWorkspace((w) => {
            const redemption: Redemption = {
              id: uid("rd"),
              rewardId: reward.id,
              rewardName: reward.name,
              cost: reward.cost,
              redeemedAt: new Date().toISOString(),
            };
            w.redemptions.push(redemption);
          });
          return { ok: true };
        },

        addCustomReward: (reward) =>
          withWorkspace((ws) => {
            ws.customRewards.push({ ...reward, id: uid("rw"), isCustom: true });
          }),

        claimQuest: (questId) => {
          const state = get();
          if (!state.currentUserId) return { ok: false, error: "Not signed in." };
          const ws = state.workspaces[state.currentUserId];
          if (!ws) return { ok: false, error: "Workspace unavailable." };
          const quest = getQuestById(questId);
          if (!quest) return { ok: false, error: "Quest not found." };
          const periodKey = quest.period === "daily" ? todayKey() : weekKey();
          if (ws.questClaims.some((c) => c.id === questId && c.periodKey === periodKey)) {
            return { ok: false, error: "Already claimed for this period." };
          }
          const metric = questMetricValue(ws, quest.metric, quest.period);
          if (metric < quest.target) {
            return { ok: false, error: "Quest not yet complete." };
          }
          const xp = quest.period === "weekly" ? ws.settings.scoring.weeklyMissionXp : ws.settings.scoring.dailyQuestXp;
          withWorkspace((w) => {
            w.questClaims.push({ id: questId, periodKey, claimedAt: new Date().toISOString() });
            award(w, "quest", `quest:${questId}:${periodKey}`, `Quest reward: ${quest.title}`, xp);
          });
          return { ok: true };
        },

        processProgress: () => {
          const { currentUserId, workspaces } = get();
          if (!currentUserId) return;
          const current = workspaces[currentUserId];
          if (!current) return;

          const stats = computeStats(current);
          const unlocked = new Set(current.achievements.map((a) => a.id));
          const toUnlock = ACHIEVEMENTS.filter((a) => !unlocked.has(a.id) && a.check(stats));

          // No state change -> return without writing (prevents render/subscription loops).
          if (toUnlock.length === 0) return;

          withWorkspace((ws) => {
            for (const ach of toUnlock) {
              ws.achievements.push({ id: ach.id, unlockedAt: new Date().toISOString() });
              award(
                ws,
                "achievement",
                `ach:${ach.id}`,
                `Achievement unlocked: ${ach.name}`,
                ach.xpReward,
                todayKey(),
                ach.pointsReward
              );
            }
          });
        },

        clearSampleData: () =>
          withWorkspace((ws) => {
            const sampleSessionIds = new Set(ws.sessions.filter((s) => s.isSample).map((s) => s.id));
            ws.sessions = ws.sessions.filter((s) => !s.isSample);
            ws.activity = ws.activity.filter((a) => {
              if (a.dedupeKey.startsWith("session:") || a.dedupeKey.startsWith("exercise:")) {
                const id = a.dedupeKey.split(":")[1];
                return !sampleSessionIds.has(id);
              }
              if (a.type === "achievement" || a.type === "quest") return true;
              return true;
            });
            ws.redemptions = ws.redemptions.filter(
              (r) => !["rw-movie", "rw-cheat-meal", "rw-rest-day"].includes(r.rewardId)
            );
            ws.isDemo = false;
          }),

        resetAllData: () => {
          const { currentUserId, workspaces, users } = get();
          if (!currentUserId) return;
          const user = users.find((u) => u.id === currentUserId);
          const fresh = createDefaultWorkspace({
            name: user?.name ?? "Athlete",
            email: user?.email ?? "",
            avatar: (user?.name ?? "A").slice(0, 2).toUpperCase(),
          });
          stampWorkspaceTimestamps(workspaces[currentUserId], fresh);
          set({ workspaces: { ...workspaces, [currentUserId]: fresh } });
        },

        exportData: () => {
          const { currentUserId, workspaces } = get();
          if (!currentUserId) return "{}";
          return JSON.stringify(workspaces[currentUserId], null, 2);
        },

        importData: (json) => {
          try {
            const parsed = JSON.parse(json) as UserWorkspace;
            if (!parsed || typeof parsed !== "object" || !parsed.profile) {
              return { ok: false, error: "That file does not look like a FITQUEST export." };
            }
            const ws = normalizeWorkspace(parsed);
            const { currentUserId, workspaces } = get();
            if (!currentUserId) return { ok: false, error: "Not signed in." };
            stampWorkspaceTimestamps(workspaces[currentUserId], ws);
            set({ workspaces: { ...workspaces, [currentUserId]: ws } });
            return { ok: true };
          } catch {
            return { ok: false, error: "Could not parse the file. Expected JSON." };
          }
        },
      };
    },
    {
      name: "fitquest-store-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({
        users: state.users,
        workspaces: state.workspaces,
        currentUserId: state.currentUserId,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const normalized: Record<string, UserWorkspace> = {};
          for (const [id, ws] of Object.entries(state.workspaces ?? {})) {
            normalized[id] = normalizeWorkspace(ws);
          }
          state.workspaces = normalized;
          state.setHydrated(true);
        }
      },
    }
  )
);

// ---------------------------------------------------------------------------
// Pure helpers used by the store
// ---------------------------------------------------------------------------
function maybeAwardDailyGoals(ws: UserWorkspace, date: string): void {
  const todays = ws.sessions.filter((s) => s.date === date && s.kind === "workout");
  if (todays.length === 0) return;
  const everyExerciseDone = todays.every(
    (s) => s.exercises.length > 0 && s.exercises.every((e) => e.completed)
  );
  if (!everyExerciseDone) return;
  const key = `dailygoals:${date}`;
  if (!ws.activity.some((a) => a.dedupeKey === key)) {
    const xp = ws.settings.scoring.dailyGoalsXp;
    ws.activity.push(makeActivity("daily-goals", key, "All daily goals complete", xp, xp * ws.settings.scoring.pointsPerXp, date));
  }
}

export function questMetricValue(
  ws: UserWorkspace,
  metric: QuestDefinition["metric"],
  period: "daily" | "weekly"
): number {
  const today = todayKey();
  const wk = weekKey();
  const inPeriod = (date: string) => (period === "daily" ? date === today : weekKey(date) === wk);
  switch (metric) {
    case "exercises-completed":
      return ws.sessions
        .filter((s) => inPeriod(s.date))
        .reduce((sum, s) => sum + s.exercises.filter((e) => e.completed).length, 0);
    case "workouts-completed":
      return ws.sessions.filter((s) => s.completed && s.kind === "workout" && inPeriod(s.date)).length;
    case "xp-earned":
      return ws.activity.filter((a) => inPeriod(a.date)).reduce((sum, a) => sum + a.xp, 0);
    case "cardio-minutes": {
      const stats = computeStats(ws);
      return stats.cardioMinutes;
    }
    case "streak-days":
      return computeStats(ws).currentStreak;
    case "points-spent":
      return ws.redemptions.filter((r) => inPeriod(r.redeemedAt.slice(0, 10))).reduce((sum, r) => sum + r.cost, 0);
    default:
      return 0;
  }
}

// Convenience selectors ------------------------------------------------------
export function useCurrentWorkspace(): UserWorkspace | null {
  const { currentUserId, workspaces } = useFitQuest();
  if (!currentUserId) return null;
  return workspaces[currentUserId] ?? null;
}
