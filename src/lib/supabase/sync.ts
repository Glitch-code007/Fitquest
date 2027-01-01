import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityEntry,
  AchievementState,
  Exercise,
  Goal,
  PlannedExercise,
  QuestClaim,
  Redemption,
  Reward,
  UserProfile,
  UserSettings,
  UserWorkspace,
  WeightEntry,
  WorkoutSession,
} from "@/types";
import { DEFAULT_SETTINGS, createDefaultWorkspace } from "@/data/defaults";

type SB = SupabaseClient;
type Row = Record<string, unknown>;

const UPSERT_CHUNK = 200;

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function bool(v: unknown): boolean {
  return v === true;
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function optStr(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}
function toTimestampMs(v: unknown): number | null {
  if (typeof v !== "string" || v.length === 0) return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? ms : null;
}
function isoTimestamp(v: unknown): string | undefined {
  const ms = toTimestampMs(v);
  return ms !== null ? new Date(ms).toISOString() : optStr(v);
}

function isMissingTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (error.message ?? "").toLowerCase().includes("does not exist")
  );
}

function throwIf(error: { message: string; code?: string } | null, context: string) {
  if (!error || isMissingTable(error)) return;
  throw new Error(`${context}: ${error.message}`);
}

function pickNewer<T extends { updatedAt?: string }>(preferred: T, fallback: T): T {
  const pMs = toTimestampMs(preferred.updatedAt);
  const fMs = toTimestampMs(fallback.updatedAt);
  if (pMs !== null && fMs !== null) return fMs > pMs ? fallback : preferred;
  if (fMs !== null && pMs === null) return fallback;
  return preferred;
}

function isUniqueTargetMismatch(error: { code?: string } | null): boolean {
  return !!error && error.code === "42P10";
}

function canWriteLocal(remoteUpdatedAt: unknown, localUpdatedAt: string | undefined): boolean {
  const remoteMs = toTimestampMs(remoteUpdatedAt);
  if (remoteMs === null) return true;
  const localMs = toTimestampMs(localUpdatedAt);
  return localMs !== null && localMs >= remoteMs;
}

function remoteMovedSinceBase(
  remoteItem: object,
  remoteUpdatedAt: unknown,
  baseItem: object,
  exclude: string[] = ["updatedAt"]
): boolean {
  return (
    !sameContent(remoteItem, baseItem, exclude) ||
    isoTimestamp(remoteUpdatedAt) !== (baseItem as { updatedAt?: string }).updatedAt
  );
}

function decideWrite(
  localDirty: boolean,
  remoteDirty: boolean,
  remoteUpdatedAt: unknown,
  localUpdatedAt: string | undefined,
  baseProvided: boolean
): "local" | "remote" {
  if (!baseProvided) {
    return canWriteLocal(remoteUpdatedAt, localUpdatedAt) ? "local" : "remote";
  }
  if (localDirty && !remoteDirty) return "local";
  if (!localDirty && remoteDirty) return "remote";
  if (localDirty && remoteDirty) {
    return canWriteLocal(remoteUpdatedAt, localUpdatedAt) ? "local" : "remote";
  }
  return "remote";
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) {
    return (a === null || a === undefined) && (b === null || b === undefined);
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => deepEqual(item, b[i]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(ao), ...Object.keys(bo)]);
    for (const k of keys) {
      if (!deepEqual(ao[k], bo[k])) return false;
    }
    return true;
  }
  return false;
}

function comparableFields(obj: object, exclude: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (exclude.includes(k) || v === undefined) continue;
    out[k] = k === "createdAt" || k === "completedAt" ? toTimestampMs(v) : v;
  }
  return out;
}

function sameContent(a: object, b: object, exclude: string[] = ["updatedAt"]): boolean {
  return deepEqual(comparableFields(a, exclude), comparableFields(b, exclude));
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? "null" : stableStringify(v))).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

function mapProfileRow(r: Row): UserProfile {
  return {
    name: str(r.name, "Athlete"),
    email: str(r.email),
    avatar: str(r.avatar, (str(r.name, "A") || "A").slice(0, 2).toUpperCase()),
    heightCm: num(r.height_cm, 178),
    weightKg: num(r.weight_kg, 80),
    age: num(r.age, 28),
    goalWeightKg: num(r.goal_weight_kg, 75),
    units: r.units === "imperial" ? "imperial" : "metric",
    updatedAt: isoTimestamp(r.updated_at),
  };
}

function mapSettingsRow(s: Row | null): UserSettings {
  return {
    ...DEFAULT_SETTINGS,
    scoring: { ...DEFAULT_SETTINGS.scoring, ...((s?.scoring as Partial<UserSettings["scoring"]>) ?? {}) },
    streakMilestones: Array.isArray(s?.streak_milestones)
      ? (s?.streak_milestones as number[])
      : DEFAULT_SETTINGS.streakMilestones,
    showSampleData: s?.show_sample_data === undefined ? false : bool(s.show_sample_data),
    soundEffects: s?.sound_effects === undefined ? true : bool(s.sound_effects),
    theme: str(s?.theme, DEFAULT_SETTINGS.theme) as UserSettings["theme"],
    updatedAt: isoTimestamp(s?.updated_at),
  };
}

function mapPlannedExercise(e: Row): PlannedExercise {
  return {
    id: str(e.id),
    exerciseId: str(e.exercise_id),
    name: str(e.name),
    sets: num(e.sets, 3),
    reps: num(e.reps, 10),
    weight: num(e.weight),
    restSeconds: num(e.rest_seconds, 60),
    completed: bool(e.completed),
    notes: optStr(e.notes),
    updatedAt: isoTimestamp(e.updated_at),
  };
}

function mapSession(r: Row, exercises: PlannedExercise[]): WorkoutSession {
  return {
    id: str(r.id),
    date: str(r.date),
    title: str(r.title, "Custom Workout"),
    kind: r.kind === "rest" ? "rest" : "workout",
    focus: str(r.focus, "Full Body"),
    exercises,
    completed: bool(r.completed),
    completedAt: isoTimestamp(r.completed_at),
    durationMinutes: r.duration_minutes == null ? undefined : num(r.duration_minutes),
    notes: optStr(r.notes),
    isSample: bool(r.is_sample),
    updatedAt: isoTimestamp(r.updated_at),
  };
}

function mapGoal(g: Row): Goal {
  return {
    id: str(g.id),
    type: str(g.type) as Goal["type"],
    title: str(g.title),
    description: str(g.description),
    target: num(g.target),
    current: num(g.current),
    unit: str(g.unit, "units"),
    deadline: optStr(g.deadline),
    startValue: g.start_value == null ? undefined : num(g.start_value),
    createdAt: isoTimestamp(g.created_at) ?? new Date().toISOString(),
    completed: bool(g.completed),
    updatedAt: isoTimestamp(g.updated_at),
  };
}

function mapWeight(w: Row): WeightEntry {
  return {
    id: str(w.id),
    date: str(w.date),
    weightKg: num(w.weight_kg),
    updatedAt: isoTimestamp(w.updated_at),
  };
}

function mapRedemption(r: Row): Redemption {
  return {
    id: str(r.id),
    rewardId: str(r.reward_id),
    rewardName: str(r.reward_name),
    cost: num(r.cost),
    redeemedAt: isoTimestamp(r.redeemed_at) ?? "",
  };
}

function mapCustomReward(r: Row): Reward {
  return {
    id: str(r.id),
    name: str(r.name),
    description: str(r.description),
    cost: num(r.cost),
    category: str(r.category, "custom") as Reward["category"],
    icon: str(r.icon, "Gift"),
    isCustom: true,
    updatedAt: isoTimestamp(r.updated_at),
  };
}

function mapCustomExercise(e: Row): Exercise {
  return {
    id: str(e.id),
    name: str(e.name),
    category: str(e.category) as Exercise["category"],
    muscleGroups: arr(e.muscle_groups) as Exercise["muscleGroups"],
    equipment: str(e.equipment, "None") as Exercise["equipment"],
    difficulty: str(e.difficulty, "Beginner") as Exercise["difficulty"],
    instructions: arr(e.instructions).map((i) => str(i)),
    tips: optStr(e.tips),
    defaultSets: num(e.default_sets, 3),
    defaultReps: num(e.default_reps, 10),
    isTimed: bool(e.is_timed),
    isCustom: true,
    updatedAt: isoTimestamp(e.updated_at),
  };
}

export function isRemoteWorkspaceEmpty(ws: UserWorkspace | null): boolean {
  if (!ws) return true;
  return (
    ws.sessions.length === 0 &&
    ws.goals.length === 0 &&
    ws.weightLog.length === 0 &&
    ws.achievements.length === 0 &&
    ws.redemptions.length === 0 &&
    ws.questClaims.length === 0 &&
    ws.activity.length === 0 &&
    ws.customRewards.length === 0 &&
    ws.customExercises.length === 0
  );
}

function mergeById<T extends { id: string; updatedAt?: string }>(preferred: T[], fallback: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of fallback) map.set(item.id, item);
  for (const item of preferred) {
    const prev = map.get(item.id);
    map.set(item.id, prev ? pickNewer(item, prev) : item);
  }
  return Array.from(map.values());
}

function mergeSessions(preferred: WorkoutSession[], fallback: WorkoutSession[]): WorkoutSession[] {
  const map = new Map<string, WorkoutSession>();
  for (const s of fallback) map.set(s.id, s);
  for (const s of preferred) {
    const prev = map.get(s.id);
    if (!prev) {
      map.set(s.id, s);
      continue;
    }
    const winner = pickNewer(s, prev);
    const loser = winner === s ? prev : s;
    map.set(s.id, {
      ...winner,
      exercises: mergeById(winner.exercises, loser.exercises),
    });
  }
  return Array.from(map.values());
}

function mergeWeightLogs(preferred: WeightEntry[], fallback: WeightEntry[]): WeightEntry[] {
  const map = new Map<string, WeightEntry>();
  for (const w of fallback) map.set(w.date, w);
  for (const w of preferred) {
    const prev = map.get(w.date);
    map.set(w.date, prev ? pickNewer(w, prev) : w);
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function mergeAchievements(preferred: AchievementState[], fallback: AchievementState[]): AchievementState[] {
  const map = new Map<string, AchievementState>();
  for (const a of fallback) map.set(a.id, a);
  for (const a of preferred) map.set(a.id, a);
  return Array.from(map.values());
}

function mergeClaims(preferred: QuestClaim[], fallback: QuestClaim[]): QuestClaim[] {
  const map = new Map<string, QuestClaim>();
  const key = (c: QuestClaim) => `${c.id}::${c.periodKey}`;
  for (const c of fallback) map.set(key(c), c);
  for (const c of preferred) map.set(key(c), c);
  return Array.from(map.values());
}

function mergeActivity(preferred: ActivityEntry[], fallback: ActivityEntry[]): ActivityEntry[] {
  const map = new Map<string, ActivityEntry>();
  for (const a of fallback) map.set(a.dedupeKey, a);
  for (const a of preferred) map.set(a.dedupeKey, a);
  return Array.from(map.values());
}

export function mergeWorkspaces(preferred: UserWorkspace, fallback: UserWorkspace): UserWorkspace {
  const profileWinner = pickNewer(preferred.profile, fallback.profile);
  const settingsWinner = pickNewer(preferred.settings, fallback.settings);
  const settingsLoser = settingsWinner === preferred.settings ? fallback.settings : preferred.settings;

  return {
    ...fallback,
    ...preferred,
    profile: {
      ...profileWinner,
      name: profileWinner.name || preferred.profile.name || fallback.profile.name,
      email: preferred.profile.email || fallback.profile.email || profileWinner.email,
    },
    settings: {
      ...settingsLoser,
      ...settingsWinner,
      scoring: { ...settingsLoser.scoring, ...settingsWinner.scoring },
    },
    sessions: mergeSessions(preferred.sessions, fallback.sessions),
    goals: mergeById(preferred.goals, fallback.goals),
    weightLog: mergeWeightLogs(preferred.weightLog, fallback.weightLog),
    achievements: mergeAchievements(preferred.achievements, fallback.achievements),
    redemptions: mergeById(preferred.redemptions, fallback.redemptions),
    questClaims: mergeClaims(preferred.questClaims, fallback.questClaims),
    activity: mergeActivity(preferred.activity, fallback.activity),
    customRewards: mergeById(preferred.customRewards, fallback.customRewards),
    customExercises: mergeById(preferred.customExercises, fallback.customExercises),
    isDemo: false,
  };
}

export async function fetchWorkspace(supabase: SB, userId: string): Promise<UserWorkspace | null> {
  const [profileRes, settingsRes, sessionsRes, goalsRes, weightRes, achRes, redRes, claimRes, actRes, customRewardsRes, customExRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("sessions").select("*").eq("user_id", userId),
      supabase.from("goals").select("*").eq("user_id", userId),
      supabase.from("weight_log").select("*").eq("user_id", userId),
      supabase.from("achievements").select("*").eq("user_id", userId),
      supabase.from("redemptions").select("*").eq("user_id", userId),
      supabase.from("quest_claims").select("*").eq("user_id", userId),
      supabase.from("activity").select("*").eq("user_id", userId),
      supabase.from("custom_rewards").select("*").eq("user_id", userId),
      supabase.from("custom_exercises").select("*").eq("user_id", userId),
    ]);

  if ([profileRes.error, settingsRes.error, sessionsRes.error].some((e) => isMissingTable(e ?? null))) {
    return null;
  }
  for (const r of [profileRes, settingsRes, sessionsRes, goalsRes, weightRes, achRes, redRes, claimRes, actRes, customRewardsRes, customExRes]) {
    throwIf(r.error, "Fetch failed");
  }

  const p = (profileRes.data ?? null) as Row | null;
  const s = (settingsRes.data ?? null) as Row | null;
  if (!p && arr(sessionsRes.data).length === 0 && arr(actRes.data).length === 0) return null;

  const exBySession = new Map<string, PlannedExercise[]>();
  if (arr(sessionsRes.data).length > 0) {
    const exRes = await supabase
      .from("session_exercises")
      .select("*")
      .eq("user_id", userId)
      .order("position", { ascending: true });
    throwIf(exRes.error, "Fetch session exercises failed");
    for (const raw of arr(exRes.data) as Row[]) {
      const sid = str(raw.session_id);
      const list = exBySession.get(sid) ?? [];
      list.push(mapPlannedExercise(raw));
      exBySession.set(sid, list);
    }
  }

  const base = createDefaultWorkspace();
  const profile: UserProfile = p ? mapProfileRow(p) : { ...base.profile };
  const settings = mapSettingsRow(s);

  const sessions: WorkoutSession[] = (arr(sessionsRes.data) as Row[]).map((r) =>
    mapSession(r, exBySession.get(str(r.id)) ?? [])
  );

  const goals: Goal[] = (arr(goalsRes.data) as Row[]).map(mapGoal);
  const weightLog: WeightEntry[] = mergeWeightLogs(
    (arr(weightRes.data) as Row[]).map(mapWeight),
    []
  );

  const achievements: AchievementState[] = (arr(achRes.data) as Row[]).map((a) => ({
    id: str(a.achievement_id ?? a.id),
    unlockedAt: isoTimestamp(a.unlocked_at) ?? new Date().toISOString(),
  }));

  const redemptions: Redemption[] = (arr(redRes.data) as Row[]).map(mapRedemption);

  const questClaims: QuestClaim[] = (arr(claimRes.data) as Row[]).map((c) => ({
    id: str(c.quest_id ?? c.id),
    periodKey: str(c.period_key),
    claimedAt: isoTimestamp(c.claimed_at) ?? "",
  }));

  const activity: ActivityEntry[] = (arr(actRes.data) as Row[]).map((a) => ({
    id: str(a.id),
    type: str(a.type) as ActivityEntry["type"],
    dedupeKey: str(a.dedupe_key),
    description: str(a.description),
    xp: num(a.xp),
    points: num(a.points),
    date: str(a.date),
    at: isoTimestamp(a.at) ?? "",
  }));

  const customRewards: Reward[] = (arr(customRewardsRes.data) as Row[]).map(mapCustomReward);
  const customExercises: Exercise[] = (arr(customExRes.data) as Row[]).map(mapCustomExercise);

  return {
    profile,
    sessions,
    goals,
    weightLog,
    achievements,
    redemptions,
    questClaims,
    activity,
    settings,
    customRewards,
    customExercises,
    createdAt: isoTimestamp(p?.created_at) ?? new Date().toISOString(),
    isDemo: false,
  };
}

interface MutableTableConfig<T extends { id: string; updatedAt?: string }> {
  table: string;
  items: T[];
  userId: string;
  toRow: (item: T) => Row;
  fromRow: (row: Row) => T;
  normalize?: (item: T) => T;
  base?: T[];
}

async function syncMutableTable<T extends { id: string; updatedAt?: string }>(
  supabase: SB,
  cfg: MutableTableConfig<T>
): Promise<T[]> {
  const { data: existing, error: readErr } = await supabase
    .from(cfg.table)
    .select("*")
    .eq("user_id", cfg.userId);
  if (isMissingTable(readErr)) return cfg.items;
  throwIf(readErr, `Sync ${cfg.table} read failed`);

  const remoteRows = new Map<string, Row>();
  const remoteItems = new Map<string, T>();
  for (const row of arr(existing) as Row[]) {
    const id = str(row.id);
    remoteRows.set(id, row);
    remoteItems.set(id, cfg.fromRow(row));
  }

  const baseMap = new Map<string, T>();
  for (const b of cfg.base ?? []) {
    baseMap.set(b.id, cfg.normalize ? cfg.normalize(b) : b);
  }
  const baseProvided = cfg.base !== undefined;

  const localItems = cfg.items.map((i) => (cfg.normalize ? cfg.normalize(i) : i));
  const localIds = new Set(localItems.map((i) => i.id));
  const delIds = [...remoteRows.keys()].filter(
    (id) => !localIds.has(id) && (!baseProvided || baseMap.has(id))
  );
  for (let i = 0; i < delIds.length; i += UPSERT_CHUNK) {
    const { error } = await supabase
      .from(cfg.table)
      .delete()
      .eq("user_id", cfg.userId)
      .in("id", delIds.slice(i, i + UPSERT_CHUNK));
    throwIf(error, `Sync ${cfg.table} delete failed`);
  }

  const toUpsert: Row[] = [];
  const result = new Map<string, T>();
  for (const item of localItems) {
    const remoteRow = remoteRows.get(item.id);
    const remoteItem = remoteItems.get(item.id);
    const baseItem = baseMap.get(item.id);
    if (!remoteRow || !remoteItem) {
      const deletedRemotelyUnchanged =
        baseProvided &&
        baseItem !== undefined &&
        sameContent(item, baseItem);
      if (deletedRemotelyUnchanged) continue;
      toUpsert.push(cfg.toRow(item));
      result.set(item.id, item);
    } else if (sameContent(item, remoteItem)) {
      result.set(item.id, { ...item, updatedAt: remoteItem.updatedAt ?? item.updatedAt });
    } else {
      const localDirty = baseItem ? !sameContent(item, baseItem) : !sameContent(item, remoteItem);
      const remoteDirty =
        baseItem !== undefined
          ? remoteMovedSinceBase(remoteItem, remoteRow.updated_at, baseItem)
          : true;
      const decision = decideWrite(
        localDirty,
        remoteDirty,
        remoteRow.updated_at,
        item.updatedAt,
        baseProvided
      );
      if (decision === "local") {
        toUpsert.push(cfg.toRow(item));
        result.set(item.id, item);
      } else {
        result.set(item.id, remoteItem);
      }
    }
  }

  for (const [id, remoteItem] of remoteItems) {
    if (!localIds.has(id) && (!baseProvided || !baseMap.has(id))) {
      result.set(id, remoteItem);
    }
  }

  for (let i = 0; i < toUpsert.length; i += UPSERT_CHUNK) {
    const { data, error } = await supabase
      .from(cfg.table)
      .upsert(toUpsert.slice(i, i + UPSERT_CHUNK), { onConflict: "id" })
      .select("*");
    if (isMissingTable(error)) return cfg.items;
    throwIf(error, `Sync ${cfg.table} upsert failed`);
    for (const saved of arr(data) as Row[]) {
      const mapped = cfg.fromRow(saved);
      result.set(mapped.id, mapped);
    }
  }

  return Array.from(result.values());
}

async function syncWeightLog(
  supabase: SB,
  userId: string,
  items: WeightEntry[],
  base?: WeightEntry[]
): Promise<WeightEntry[]> {
  const byDate = new Map<string, WeightEntry>();
  for (const w of items) {
    const prev = byDate.get(w.date);
    byDate.set(w.date, prev ? pickNewer(w, prev) : w);
  }

  const { data: existing, error: readErr } = await supabase
    .from("weight_log")
    .select("*")
    .eq("user_id", userId);
  if (isMissingTable(readErr)) return Array.from(byDate.values());
  throwIf(readErr, "Sync weight_log read failed");

  const remoteByDate = new Map<string, Row>();
  for (const row of arr(existing) as Row[]) {
    remoteByDate.set(str(row.date), row);
  }

  const baseMap = new Map<string, WeightEntry>();
  for (const b of base ?? []) baseMap.set(b.date, b);
  const baseProvided = base !== undefined;

  const localDates = new Set(byDate.keys());
  const delIds = [...remoteByDate.values()]
    .filter((row) => !localDates.has(str(row.date)) && (!baseProvided || baseMap.has(str(row.date))))
    .map((row) => str(row.id));
  for (let i = 0; i < delIds.length; i += UPSERT_CHUNK) {
    const { error } = await supabase
      .from("weight_log")
      .delete()
      .eq("user_id", userId)
      .in("id", delIds.slice(i, i + UPSERT_CHUNK));
    throwIf(error, "Sync weight_log delete failed");
  }

  const weightExclude = ["updatedAt", "id"];
  const toUpsert: Row[] = [];
  const result = new Map<string, WeightEntry>();
  for (const [date, w] of byDate) {
    const remoteRow = remoteByDate.get(date);
    const baseItem = baseMap.get(date);
    if (!remoteRow) {
      const deletedRemotelyUnchanged =
        baseProvided && baseItem !== undefined && sameContent(w, baseItem, weightExclude);
      if (deletedRemotelyUnchanged) continue;
      toUpsert.push({ id: w.id, user_id: userId, date, weight_kg: w.weightKg });
      result.set(date, { ...w, id: w.id });
    } else {
      const remoteEntry = mapWeight(remoteRow);
      const stableId = str(remoteRow.id) || w.id;
      if (sameContent(w, remoteEntry, weightExclude)) {
        result.set(date, { ...remoteEntry, id: stableId });
      } else {
        const localDirty = baseItem
          ? !sameContent(w, baseItem, weightExclude)
          : !sameContent(w, remoteEntry, weightExclude);
        const remoteDirty =
          baseItem !== undefined
            ? remoteMovedSinceBase(remoteEntry, remoteRow.updated_at, baseItem, weightExclude)
            : true;
        const decision = decideWrite(
          localDirty,
          remoteDirty,
          remoteRow.updated_at,
          w.updatedAt,
          baseProvided
        );
        if (decision === "local") {
          toUpsert.push({ id: stableId, user_id: userId, date, weight_kg: w.weightKg });
          result.set(date, { ...w, id: stableId });
        } else {
          result.set(date, { ...remoteEntry, id: stableId });
        }
      }
    }
  }

  for (const [date, row] of remoteByDate) {
    if (!localDates.has(date) && (!baseProvided || !baseMap.has(date))) {
      result.set(date, mapWeight(row));
    }
  }

  for (let i = 0; i < toUpsert.length; i += UPSERT_CHUNK) {
    const chunk = toUpsert.slice(i, i + UPSERT_CHUNK);
    let { data, error } = await supabase
      .from("weight_log")
      .upsert(chunk, { onConflict: "user_id,date" })
      .select("*");
    if (isUniqueTargetMismatch(error)) {
      ({ data, error } = await supabase
        .from("weight_log")
        .upsert(chunk, { onConflict: "id" })
        .select("*"));
    }
    if (isMissingTable(error)) return Array.from(byDate.values());
    throwIf(error, "Sync weight_log upsert failed");
    for (const saved of arr(data) as Row[]) {
      const entry = mapWeight(saved);
      result.set(entry.date, entry);
    }
  }

  return Array.from(result.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function sessionRow(s: WorkoutSession, userId: string): Row {
  return {
    id: s.id,
    user_id: userId,
    date: s.date,
    title: s.title,
    kind: s.kind,
    focus: s.focus,
    completed: s.completed,
    completed_at: s.completedAt ?? null,
    duration_minutes: s.durationMinutes ?? null,
    notes: s.notes ?? null,
    is_sample: s.isSample ?? false,
  };
}

async function syncSessions(
  supabase: SB,
  userId: string,
  sessions: WorkoutSession[],
  base?: WorkoutSession[]
): Promise<WorkoutSession[]> {
  const [sRes, exRes] = await Promise.all([
    supabase.from("sessions").select("*").eq("user_id", userId),
    supabase.from("session_exercises").select("*").eq("user_id", userId).order("position", { ascending: true }),
  ]);
  if (isMissingTable(sRes.error)) return sessions;
  throwIf(sRes.error, "Sync sessions read failed");
  if (isMissingTable(exRes.error)) return sessions;
  throwIf(exRes.error, "Sync session exercises read failed");

  const remoteSessionRows = new Map<string, Row>();
  const remoteSessionItems = new Map<string, WorkoutSession>();
  for (const row of arr(sRes.data) as Row[]) {
    const id = str(row.id);
    remoteSessionRows.set(id, row);
    remoteSessionItems.set(id, mapSession(row, []));
  }

  const remoteExRows = new Map<string, Row>();
  const remoteExItems = new Map<string, PlannedExercise>();
  for (const row of arr(exRes.data) as Row[]) {
    const id = str(row.id);
    remoteExRows.set(id, row);
    remoteExItems.set(id, mapPlannedExercise(row));
  }

  const baseProvided = base !== undefined;
  const baseSessionMap = new Map<string, WorkoutSession>();
  const baseExMap = new Map<string, { ex: PlannedExercise; sessionId: string; position: number }>();
  for (const b of base ?? []) {
    baseSessionMap.set(b.id, { ...b, isSample: b.isSample ?? false });
    b.exercises.forEach((e, i) => {
      baseExMap.set(e.id, { ex: e, sessionId: b.id, position: i });
    });
  }

  const localSessions = sessions.map((s) => ({
    ...s,
    isSample: s.isSample ?? false,
  }));
  const localSessionIds = new Set(localSessions.map((s) => s.id));
  const delSessionIds = [...remoteSessionRows.keys()].filter(
    (id) => !localSessionIds.has(id) && (!baseProvided || baseSessionMap.has(id))
  );

  for (let i = 0; i < delSessionIds.length; i += UPSERT_CHUNK) {
    const chunk = delSessionIds.slice(i, i + UPSERT_CHUNK);
    const { error: exDelErr } = await supabase
      .from("session_exercises")
      .delete()
      .eq("user_id", userId)
      .in("session_id", chunk);
    throwIf(exDelErr, "Sync deleted session exercises failed");
    const { error: sDelErr } = await supabase
      .from("sessions")
      .delete()
      .eq("user_id", userId)
      .in("id", chunk);
    throwIf(sDelErr, "Sync sessions delete failed");
  }

  const sessionUpserts: Row[] = [];
  const sessionMetaFinal = new Map<string, WorkoutSession>();
  const exUpserts: Row[] = [];
  const exFinal = new Map<string, PlannedExercise>();
  const exPlacement = new Map<string, { sessionId: string; position: number }>();

  for (const s of localSessions) {
    const remoteRow = remoteSessionRows.get(s.id);
    const remoteItem = remoteSessionItems.get(s.id);
    const baseS = baseSessionMap.get(s.id);
    const metaExclude = ["updatedAt", "exercises"];
    if (!remoteRow || !remoteItem) {
      const deletedRemotelyUnchanged =
        baseProvided && baseS !== undefined && sameContent(s, baseS, metaExclude);
      if (!deletedRemotelyUnchanged) {
        sessionUpserts.push(sessionRow(s, userId));
        sessionMetaFinal.set(s.id, s);
      }
    } else if (sameContent(s, remoteItem, metaExclude)) {
      sessionMetaFinal.set(s.id, {
        ...s,
        updatedAt: isoTimestamp(remoteRow.updated_at) ?? s.updatedAt,
      });
    } else {
      const localDirty = baseS
        ? !sameContent(s, baseS, metaExclude)
        : !sameContent(s, remoteItem, metaExclude);
      const remoteDirty =
        baseS !== undefined
          ? remoteMovedSinceBase(remoteItem, remoteRow.updated_at, baseS, metaExclude)
          : true;
      const decision = decideWrite(
        localDirty,
        remoteDirty,
        remoteRow.updated_at,
        s.updatedAt,
        baseProvided
      );
      if (decision === "local") {
        sessionUpserts.push(sessionRow(s, userId));
        sessionMetaFinal.set(s.id, s);
      } else {
        sessionMetaFinal.set(s.id, remoteItem);
      }
    }

    const sessionKept = sessionMetaFinal.has(s.id);
    s.exercises.forEach((e, i) => {
      const remoteExRow = remoteExRows.get(e.id);
      const remoteEx = remoteExItems.get(e.id);
      const baseEx = baseExMap.get(e.id);
      if (sessionKept) {
        const row: Row = {
          id: e.id,
          session_id: s.id,
          user_id: userId,
          exercise_id: e.exerciseId,
          name: e.name,
          sets: e.sets,
          reps: e.reps,
          weight: e.weight,
          rest_seconds: e.restSeconds,
          completed: e.completed,
          notes: e.notes ?? null,
          position: i,
        };
        if (!remoteExRow || !remoteEx) {
          const deletedRemotelyUnchanged =
            baseProvided &&
            Boolean(remoteRow && remoteItem) &&
            baseEx !== undefined &&
            baseEx.sessionId === s.id &&
            sameContent(e, baseEx.ex);
          if (deletedRemotelyUnchanged) return;
          exUpserts.push(row);
          exFinal.set(e.id, e);
          exPlacement.set(e.id, { sessionId: s.id, position: i });
        } else if (
          sameContent(e, remoteEx) &&
          str(remoteExRow.session_id) === s.id &&
          num(remoteExRow.position) === i
        ) {
          exFinal.set(e.id, { ...e, updatedAt: remoteEx.updatedAt ?? e.updatedAt });
          exPlacement.set(e.id, { sessionId: s.id, position: i });
        } else {
          const localDirty = baseEx
            ? !sameContent(e, baseEx.ex) || baseEx.sessionId !== s.id || baseEx.position !== i
            : true;
          const remoteDirty =
            baseEx !== undefined
              ? !sameContent(remoteEx, baseEx.ex) ||
                str(remoteExRow.session_id) !== baseEx.sessionId ||
                num(remoteExRow.position) !== baseEx.position ||
                isoTimestamp(remoteExRow.updated_at) !== baseEx.ex.updatedAt
              : true;
          const decision = decideWrite(
            localDirty,
            remoteDirty,
            remoteExRow.updated_at,
            e.updatedAt,
            baseProvided
          );
          if (decision === "local") {
            exUpserts.push(row);
            exFinal.set(e.id, e);
            exPlacement.set(e.id, { sessionId: s.id, position: i });
          } else {
            exFinal.set(e.id, remoteEx);
            exPlacement.set(e.id, {
              sessionId: str(remoteExRow.session_id) || s.id,
              position: num(remoteExRow.position),
            });
          }
        }
      }
    });
  }

  for (let i = 0; i < sessionUpserts.length; i += UPSERT_CHUNK) {
    const { data, error } = await supabase
      .from("sessions")
      .upsert(sessionUpserts.slice(i, i + UPSERT_CHUNK), { onConflict: "id" })
      .select("*");
    if (isMissingTable(error)) return sessions;
    throwIf(error, "Sync sessions failed");
    for (const saved of arr(data) as Row[]) {
      const id = str(saved.id);
      const prev = sessionMetaFinal.get(id);
      const meta = mapSession(saved, []);
      sessionMetaFinal.set(id, { ...meta, exercises: prev?.exercises ?? [] });
    }
  }

  if (baseProvided) {
    for (const [id, row] of remoteExRows) {
      if (exFinal.has(id) || baseExMap.has(id)) continue;
      const sid = str(row.session_id);
      if (!sessionMetaFinal.has(sid)) continue;
      exFinal.set(id, mapPlannedExercise(row));
      exPlacement.set(id, { sessionId: sid, position: num(row.position) });
    }
  }

  const localExIds = new Set(exFinal.keys());
  const delExIds = [...remoteExRows.keys()].filter(
    (id) => !localExIds.has(id) && (!baseProvided || baseExMap.has(id))
  );
  for (let i = 0; i < delExIds.length; i += UPSERT_CHUNK) {
    const { error } = await supabase
      .from("session_exercises")
      .delete()
      .eq("user_id", userId)
      .in("id", delExIds.slice(i, i + UPSERT_CHUNK));
    throwIf(error, "Sync session exercises delete failed");
  }

  for (let i = 0; i < exUpserts.length; i += UPSERT_CHUNK) {
    const { data, error } = await supabase
      .from("session_exercises")
      .upsert(exUpserts.slice(i, i + UPSERT_CHUNK), { onConflict: "id" })
      .select("*");
    if (isMissingTable(error)) return sessions;
    throwIf(error, "Sync session exercises failed");
    for (const saved of arr(data) as Row[]) {
      const ex = mapPlannedExercise(saved);
      exFinal.set(ex.id, ex);
      exPlacement.set(ex.id, {
        sessionId: str(saved.session_id) || exPlacement.get(ex.id)?.sessionId || "",
        position: num(saved.position, exPlacement.get(ex.id)?.position ?? 0),
      });
    }
  }

  for (const [id, row] of remoteSessionRows) {
    if (localSessionIds.has(id) || (baseProvided && baseSessionMap.has(id))) continue;
    sessionMetaFinal.set(id, mapSession(row, []));
  }

  const orderedSessionIds = [
    ...localSessions.map((s) => s.id).filter((id) => sessionMetaFinal.has(id)),
    ...[...sessionMetaFinal.keys()].filter((id) => !localSessionIds.has(id)),
  ];
  const orderIndexBySession = new Map<string, Map<string, number>>();
  for (const s of localSessions) {
    orderIndexBySession.set(s.id, new Map(s.exercises.map((e, idx) => [e.id, idx])));
  }

  return orderedSessionIds.map((sid) => {
    const meta = sessionMetaFinal.get(sid)!;
    const localOrder = orderIndexBySession.get(sid);
    const ids: string[] = [];
    for (const [eid, p] of exPlacement) {
      if (p.sessionId === sid && exFinal.has(eid)) ids.push(eid);
    }
    ids.sort((a, b) => {
      const pa = exPlacement.get(a)!.position;
      const pb = exPlacement.get(b)!.position;
      if (pa !== pb) return pa - pb;
      const ia = localOrder?.get(a) ?? Number.MAX_SAFE_INTEGER;
      const ib = localOrder?.get(b) ?? Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
    return {
      ...meta,
      exercises: ids.map((id) => exFinal.get(id)!),
    };
  });
}

async function upsertUserSettingsRow(supabase: SB, payload: Row): Promise<Row | null> {
  let { data, error } = await supabase
    .from("user_settings")
    .upsert(payload)
    .select("*")
    .maybeSingle();
  if (error && (error.message ?? "").includes("theme")) {
    const rest: Row = { ...payload };
    delete rest.theme;
    ({ data, error } = await supabase
      .from("user_settings")
      .upsert(rest)
      .select("*")
      .maybeSingle());
  }
  if (isMissingTable(error)) return null;
  throwIf(error, "Sync settings failed");
  return (data ?? null) as Row | null;
}

export async function pushWorkspace(
  supabase: SB,
  userId: string,
  ws: UserWorkspace,
  base?: UserWorkspace
): Promise<UserWorkspace> {
  const baseProvided = base !== undefined;
  let profileOut: UserProfile = ws.profile;
  {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (!isMissingTable(error)) {
      throwIf(error, "Sync profile read failed");
      const remoteRow = (data ?? null) as Row | null;
      const remoteItem = remoteRow ? mapProfileRow(remoteRow) : null;
      const same = remoteItem ? sameContent(ws.profile, remoteItem) : false;
      const baseProfile = base?.profile;
      const localDirty = baseProfile
        ? !sameContent(ws.profile, baseProfile)
        : !same;
      const remoteDirty =
        baseProfile && remoteItem
          ? remoteMovedSinceBase(remoteItem, remoteRow?.updated_at, baseProfile)
          : true;
      const shouldWrite =
        !remoteRow ||
        (!same &&
          decideWrite(
            localDirty,
            remoteDirty,
            remoteRow.updated_at,
            ws.profile.updatedAt,
            baseProvided
          ) === "local");

      if (shouldWrite) {
        const { data: saved, error: upErr } = await supabase
          .from("profiles")
          .upsert({
            id: userId,
            name: ws.profile.name,
            email: ws.profile.email,
            avatar: ws.profile.avatar,
            height_cm: ws.profile.heightCm,
            weight_kg: ws.profile.weightKg,
            age: ws.profile.age,
            goal_weight_kg: ws.profile.goalWeightKg,
            units: ws.profile.units,
          })
          .select("*")
          .maybeSingle();
        throwIf(upErr, "Sync profile failed");
        const savedRow = (saved ?? null) as Row | null;
        profileOut = savedRow
          ? mapProfileRow(savedRow)
          : { ...ws.profile, updatedAt: ws.profile.updatedAt };
      } else if (remoteItem && same) {
        profileOut = { ...ws.profile, updatedAt: remoteItem.updatedAt ?? ws.profile.updatedAt };
      } else if (remoteItem) {
        profileOut = { ...remoteItem, email: remoteItem.email || ws.profile.email };
      }
    }
  }

  let settingsOut: UserSettings = ws.settings;
  {
    const { data, error } = await supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (!isMissingTable(error)) {
      throwIf(error, "Sync settings read failed");
      const remoteRow = (data ?? null) as Row | null;
      const remoteSettings = mapSettingsRow(remoteRow);
      const same = remoteRow ? sameContent(ws.settings, remoteSettings) : false;
      const baseSettings = base?.settings;
      const localDirty = baseSettings
        ? !sameContent(ws.settings, baseSettings)
        : !same;
      const remoteDirty =
        baseSettings && remoteRow
          ? remoteMovedSinceBase(remoteSettings, remoteRow.updated_at, baseSettings)
          : true;
      const shouldWrite =
        !remoteRow ||
        (!same &&
          decideWrite(
            localDirty,
            remoteDirty,
            remoteRow.updated_at,
            ws.settings.updatedAt,
            baseProvided
          ) === "local");

      if (shouldWrite) {
        const savedRow = await upsertUserSettingsRow(supabase, {
          user_id: userId,
          scoring: ws.settings.scoring,
          streak_milestones: ws.settings.streakMilestones,
          show_sample_data: ws.settings.showSampleData,
          sound_effects: ws.settings.soundEffects,
          theme: ws.settings.theme,
        });
        settingsOut = {
          ...ws.settings,
          updatedAt: isoTimestamp(savedRow?.updated_at) ?? ws.settings.updatedAt,
        };
      } else if (same) {
        settingsOut = { ...ws.settings, updatedAt: remoteSettings.updatedAt ?? ws.settings.updatedAt };
      } else {
        settingsOut = remoteSettings;
      }
    }
  }

  const sessions = await syncSessions(supabase, userId, ws.sessions, base?.sessions);

  const goals = await syncMutableTable<Goal>(supabase, {
    table: "goals",
    items: ws.goals,
    base: base?.goals,
    userId,
    fromRow: mapGoal,
    toRow: (g) => ({
      id: g.id,
      user_id: userId,
      type: g.type,
      title: g.title,
      description: g.description,
      target: g.target,
      current: g.current,
      unit: g.unit,
      deadline: g.deadline ?? null,
      start_value: g.startValue ?? null,
      completed: g.completed,
      created_at: g.createdAt,
    }),
  });

  const weightLog = await syncWeightLog(supabase, userId, ws.weightLog, base?.weightLog);

  {
    const { data: existing, error: readErr } = await supabase
      .from("achievements")
      .select("achievement_id")
      .eq("user_id", userId);
    if (!isMissingTable(readErr)) {
      throwIf(readErr, "Sync achievements read failed");
      const existingIds = new Set((arr(existing) as Row[]).map((r) => str(r.achievement_id)));
      const localIds = new Set(ws.achievements.map((a) => a.id));
      const del = [...existingIds].filter((id) => !localIds.has(id));
      if (del.length > 0) {
        const { error } = await supabase
          .from("achievements")
          .delete()
          .eq("user_id", userId)
          .in("achievement_id", del);
        throwIf(error, "Sync achievements delete failed");
      }
      if (ws.achievements.length > 0) {
        const { error } = await supabase.from("achievements").upsert(
          ws.achievements.map((a) => ({ user_id: userId, achievement_id: a.id, unlocked_at: a.unlockedAt })),
          { onConflict: "user_id,achievement_id" }
        );
        throwIf(error, "Sync achievements failed");
      }
    }
  }

  const redemptions = await syncMutableTable<Redemption>(supabase, {
    table: "redemptions",
    items: ws.redemptions,
    base: base?.redemptions,
    userId,
    fromRow: mapRedemption,
    toRow: (r) => ({
      id: r.id,
      user_id: userId,
      reward_id: r.rewardId,
      reward_name: r.rewardName,
      cost: r.cost,
      redeemed_at: r.redeemedAt,
    }),
  });

  const questClaims = await (async (): Promise<QuestClaim[]> => {
    const { data: existing, error: readErr } = await supabase
      .from("quest_claims")
      .select("quest_id,period_key")
      .eq("user_id", userId);
    if (isMissingTable(readErr)) return ws.questClaims;
    throwIf(readErr, "Sync quest claims read failed");
    const localKeys = new Set(ws.questClaims.map((c) => `${c.id}::${c.periodKey}`));
    for (const row of arr(existing) as Row[]) {
      const key = `${str(row.quest_id)}::${str(row.period_key)}`;
      if (!localKeys.has(key)) {
        const { error } = await supabase
          .from("quest_claims")
          .delete()
          .eq("user_id", userId)
          .eq("quest_id", str(row.quest_id))
          .eq("period_key", str(row.period_key));
        throwIf(error, "Sync quest claims delete failed");
      }
    }
    if (ws.questClaims.length > 0) {
      const { error } = await supabase.from("quest_claims").upsert(
        ws.questClaims.map((c) => ({ user_id: userId, quest_id: c.id, period_key: c.periodKey, claimed_at: c.claimedAt })),
        { onConflict: "user_id,quest_id,period_key" }
      );
      throwIf(error, "Sync quest claims failed");
    }
    return ws.questClaims;
  })();

  {
    const { data: existing, error: readErr } = await supabase
      .from("activity")
      .select("id,dedupe_key")
      .eq("user_id", userId);
    if (!isMissingTable(readErr)) {
      throwIf(readErr, "Sync activity read failed");
      const localKeys = new Set(ws.activity.map((a) => a.dedupeKey));
      const del = (arr(existing) as Row[]).filter((r) => !localKeys.has(str(r.dedupe_key))).map((r) => str(r.id));
      if (del.length > 0) {
        const { error } = await supabase.from("activity").delete().eq("user_id", userId).in("id", del);
        throwIf(error, "Sync activity delete failed");
      }
      if (ws.activity.length > 0) {
        const rows = ws.activity.map((a) => ({
          id: a.id, user_id: userId, type: a.type, dedupe_key: a.dedupeKey,
          description: a.description, xp: a.xp, points: a.points, date: a.date, at: a.at,
        }));
        for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
          const { error } = await supabase
            .from("activity")
            .upsert(rows.slice(i, i + UPSERT_CHUNK), { onConflict: "user_id,dedupe_key" });
          throwIf(error, "Sync activity failed");
        }
      }
    }
  }

  const customRewards = await syncMutableTable<Reward>(supabase, {
    table: "custom_rewards",
    items: ws.customRewards,
    base: base?.customRewards,
    userId,
    fromRow: mapCustomReward,
    toRow: (r) => ({
      id: r.id,
      user_id: userId,
      name: r.name,
      description: r.description,
      cost: r.cost,
      category: r.category,
      icon: r.icon,
    }),
  });

  const customExercises = await syncMutableTable<Exercise>(supabase, {
    table: "custom_exercises",
    items: ws.customExercises,
    base: base?.customExercises,
    userId,
    fromRow: mapCustomExercise,
    normalize: (e) => ({ ...e, isTimed: e.isTimed ?? false }),
    toRow: (e) => ({
      id: e.id,
      user_id: userId,
      name: e.name,
      category: e.category,
      muscle_groups: e.muscleGroups,
      equipment: e.equipment,
      difficulty: e.difficulty,
      instructions: e.instructions,
      tips: e.tips ?? null,
      default_sets: e.defaultSets,
      default_reps: e.defaultReps,
      is_timed: e.isTimed ?? false,
    }),
  });

  return {
    ...ws,
    profile: profileOut,
    settings: settingsOut,
    sessions,
    goals,
    weightLog,
    achievements: ws.achievements,
    redemptions,
    questClaims,
    activity: ws.activity,
    customRewards,
    customExercises,
  };
}
