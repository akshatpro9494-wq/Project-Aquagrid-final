import { create } from 'zustand';
import { loadDatasetBundle } from '../data/loaders';
import type { DatasetBundle, Incident, SupplyStatus, Tanker } from '../data/types';
import {
  DEFAULT_HOUSEHOLD_WATER_INPUT,
  DEFAULT_TARGET_LITRES_PER_PERSON,
  allocateTankers,
  auditFairness,
  buildAllocationZoneInputs,
  buildDependencyGraph,
  calculateHouseholdWater,
  clearCitizenReports,
  computeDataFreshness,
  computeForecast,
  computeResilienceScores,
  createCitizenReport,
  createDefaultSimulationScenario,
  deriveStatus,
  getReplayFrameAt,
  getReplayFrames,
  loadCitizenReports,
  runCascade,
  runSimulation,
  saveCitizenReports,
  type AllocationResult,
  type CitizenReport,
  type CitizenReportDraft,
  type CoordinatesNullable,
  type CreateCitizenReportResult,
  type DependencyGraph,
  type FairnessAuditResult,
  type ForecastReport,
  type HouseholdWaterInput,
  type HouseholdWaterResult,
  type ReplayFrame,
  type ResilienceReport,
  type SimulationResult,
  type SimulationScenario,
} from '../engine';
import type { Language } from '../i18n';

export type UserRole = 'citizen' | 'admin';
export type ThemeMode = 'light' | 'dark' | 'system';
export type DataLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AllocationParams {
  /** Number of active tankers to deploy (`>= 0`). */
  availableTankerCount: number;
  /** Number of trips per active tanker (`>= 0`). */
  tripsPerTanker: number;
  /** Outage duration in hours (`>= 1`). */
  outageHours: number;
  /** Target litres per person `R_ref` (`> 0`, default `15`). */
  targetLitresPerPerson: number;
  /** Prior relief already delivered per zone in litres per person. */
  previousReliefLitresPerPerson: Record<string, number>;
  /** Optional explicit depot coordinate override. */
  depotCoords?: CoordinatesNullable;
  /** If true, stop filling a zone once it hits `P_i * R_ref`. */
  capAtTargetDemand: boolean;
  /**
   * Optional explicit list of zone IDs to treat as affected.
   * When empty, falls back to active simulator scenario cascade (or all zones if scenario has no failures).
   */
  targetZoneIds: string[];
}

export interface AllocationComparison {
  needWeighted: AllocationResult;
  nearestFirst: AllocationResult;
  fairness: FairnessAuditResult;
  provenance: 'MODEL_OUTPUT';
}

export interface DerivedIncidentStatus {
  incident: Incident;
  status: SupplyStatus;
}

export type AuthShellMode = 'guest' | 'demo';

export interface AuthShellState {
  mode: AuthShellMode;
  modalOpen: boolean;
  email: string | null;
}

const STORAGE_KEYS = {
  role: 'aquagrid.role',
  theme: 'aquagrid.theme',
  language: 'aquagrid.language',
  pinnedZoneId: 'aquagrid.pinnedZoneId',
} as const;

function readFreeStringStorage(key: string): string | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

function getInitialSidebarExpanded(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.innerWidth === 'number') {
      return window.innerWidth >= 1024;
    }
  } catch {
    // Default expanded in non-browser environments
  }
  return true;
}

function readStorage<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw && (allowed as readonly string[]).includes(raw)) {
      return raw as T;
    }
  } catch {
    // Ignore storage access errors (private browsing, SSR, Node tests, etc.)
  }
  return fallback;
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors
  }
}

export function createDefaultAllocationParams(tankerCount = 4): AllocationParams {
  return {
    availableTankerCount: Math.max(0, Math.floor(tankerCount)),
    tripsPerTanker: 3,
    outageHours: 24,
    targetLitresPerPerson: DEFAULT_TARGET_LITRES_PER_PERSON,
    previousReliefLitresPerPerson: {},
    capAtTargetDemand: false,
    targetZoneIds: [],
  };
}

function toggleStringItem(list: readonly string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function resolveNow(
  explicitNow?: Date | number | string,
  stateReferenceNow?: string | null,
): string {
  if (explicitNow !== undefined) {
    const ms =
      typeof explicitNow === 'number'
        ? explicitNow
        : explicitNow instanceof Date
          ? explicitNow.getTime()
          : Date.parse(explicitNow);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
  }
  if (stateReferenceNow) {
    return stateReferenceNow;
  }
  return new Date().toISOString();
}

export interface AppState {
  // Preferences (Prompt 1 compatible)
  role: UserRole;
  theme: ThemeMode;
  language: Language;
  setRole: (role: UserRole) => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: Language) => void;

  // Dataset bundle & freshness (>36h stale check)
  data: DatasetBundle | null;
  dataStatus: DataLoadStatus;
  dataError: string | null;
  isDataStale: boolean;
  dataAgeHours: number | null;
  /** Optional deterministic evaluation clock (ISO timestamp). Null uses current system time when loading/selecting. */
  referenceNowIso: string | null;
  setReferenceNowIso: (iso: string | null) => void;
  loadData: (basePath?: string, now?: Date | number | string) => Promise<void>;
  setData: (bundle: DatasetBundle, now?: Date | number | string) => void;

  // What-if simulator scenario
  scenario: SimulationScenario;
  updateScenario: (patch: Partial<SimulationScenario>) => void;
  togglePlantFailure: (plantId: string) => void;
  setPlantCapacityFactor: (plantId: string, factor: number) => void;
  toggleTankFailure: (tankId: string) => void;
  toggleEdgeCut: (edgeId: string) => void;
  resetScenario: () => void;

  // Tanker allocation workspace parameters
  allocationParams: AllocationParams;
  updateAllocationParams: (patch: Partial<AllocationParams>) => void;
  setZonePreviousRelief: (zoneId: string, litresPerPerson: number) => void;
  resetAllocationParams: () => void;

  // Ramnagra crisis replay timeline (25–27 Sep 2026)
  replayActive: boolean;
  setReplayActive: (active: boolean) => void;
  replayFrameIndex: number;
  setReplayFrameIndex: (index: number) => void;
  nextReplayFrame: () => void;
  prevReplayFrame: () => void;
  resetReplay: () => void;

  // Citizen locality pin & UI shell states
  pinnedZoneId: string | null;
  setPinnedZoneId: (zoneId: string | null) => void;
  sidebarExpanded: boolean;
  setSidebarExpanded: (expanded: boolean) => void;
  toggleSidebar: () => void;
  authShell: AuthShellState;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  setAuthShellMode: (mode: AuthShellMode, email?: string | null) => void;
  chatOpen: boolean;
  openChat: () => void;
  closeChat: () => void;
  toggleChat: () => void;

  // Citizen household water calculator
  calculatorInput: HouseholdWaterInput;
  updateCalculatorInput: (patch: Partial<HouseholdWaterInput>) => void;
  resetCalculatorInput: () => void;

  // Citizen local reports (localStorage-backed)
  citizenReports: CitizenReport[];
  addCitizenReport: (
    draft: CitizenReportDraft,
    now?: Date | number | string,
  ) => CreateCitizenReportResult;
  deleteCitizenReport: (reportId: string) => void;
  clearAllCitizenReports: () => void;
  reloadCitizenReports: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Preferences
  role: readStorage<UserRole>(STORAGE_KEYS.role, ['citizen', 'admin'], 'citizen'),
  theme: readStorage<ThemeMode>(STORAGE_KEYS.theme, ['light', 'dark', 'system'], 'system'),
  language: readStorage<Language>(STORAGE_KEYS.language, ['en', 'hi'], 'en'),
  setRole: (role) => {
    writeStorage(STORAGE_KEYS.role, role);
    set({ role });
  },
  setTheme: (theme) => {
    writeStorage(STORAGE_KEYS.theme, theme);
    set({ theme });
  },
  setLanguage: (language) => {
    writeStorage(STORAGE_KEYS.language, language);
    set({ language });
  },

  // Dataset bundle
  data: null,
  dataStatus: 'idle',
  dataError: null,
  isDataStale: false,
  dataAgeHours: null,
  referenceNowIso: null,
  setReferenceNowIso: (iso) => {
    const currentData = get().data;
    if (currentData) {
      const clock = resolveNow(iso ?? undefined, null);
      const { hoursSinceRefresh, isStale } = computeDataFreshness(
        currentData.meta.lastSuccessfulRefresh,
        clock,
      );
      set({ referenceNowIso: iso, isDataStale: isStale, dataAgeHours: hoursSinceRefresh });
    } else {
      set({ referenceNowIso: iso });
    }
  },
  setData: (bundle, now) => {
    const clock = resolveNow(now, get().referenceNowIso);
    const { hoursSinceRefresh, isStale } = computeDataFreshness(
      bundle.meta.lastSuccessfulRefresh,
      clock,
    );
    set({
      data: bundle,
      dataStatus: 'ready',
      dataError: null,
      isDataStale: isStale,
      dataAgeHours: hoursSinceRefresh,
    });
  },
  loadData: async (basePath = '/data', now) => {
    set({ dataStatus: 'loading', dataError: null });
    try {
      const bundle = await loadDatasetBundle(basePath);
      const clock = resolveNow(now, get().referenceNowIso);
      const { hoursSinceRefresh, isStale } = computeDataFreshness(
        bundle.meta.lastSuccessfulRefresh,
        clock,
      );
      set({
        data: bundle,
        dataStatus: 'ready',
        dataError: null,
        isDataStale: isStale,
        dataAgeHours: hoursSinceRefresh,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load AquaGrid dataset.';
      set({ dataStatus: 'error', dataError: message });
    }
  },

  // Simulator scenario
  scenario: createDefaultSimulationScenario(4),
  updateScenario: (patch) =>
    set((state) => ({
      scenario: {
        ...state.scenario,
        ...patch,
      },
    })),
  togglePlantFailure: (plantId) =>
    set((state) => ({
      scenario: {
        ...state.scenario,
        failedPlantIds: toggleStringItem(state.scenario.failedPlantIds, plantId),
      },
    })),
  setPlantCapacityFactor: (plantId, factor) =>
    set((state) => {
      const clamped = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : 1;
      const nextFactors = { ...(state.scenario.plantCapacityFactors ?? {}) };
      if (clamped >= 1) {
        delete nextFactors[plantId];
      } else {
        nextFactors[plantId] = clamped;
      }
      const nextFailed =
        clamped > 0
          ? state.scenario.failedPlantIds.filter((id) => id !== plantId)
          : state.scenario.failedPlantIds;
      return {
        scenario: {
          ...state.scenario,
          failedPlantIds: nextFailed,
          plantCapacityFactors: nextFactors,
        },
      };
    }),
  toggleTankFailure: (tankId) =>
    set((state) => ({
      scenario: {
        ...state.scenario,
        failedTankIds: toggleStringItem(state.scenario.failedTankIds, tankId),
      },
    })),
  toggleEdgeCut: (edgeId) =>
    set((state) => ({
      scenario: {
        ...state.scenario,
        cutEdgeIds: toggleStringItem(state.scenario.cutEdgeIds, edgeId),
      },
    })),
  resetScenario: () => {
    const count = get().data?.tankers.length ?? 4;
    set({ scenario: createDefaultSimulationScenario(count) });
  },

  // Tanker allocation parameters
  allocationParams: createDefaultAllocationParams(4),
  updateAllocationParams: (patch) =>
    set((state) => ({
      allocationParams: {
        ...state.allocationParams,
        ...patch,
      },
    })),
  setZonePreviousRelief: (zoneId, litresPerPerson) =>
    set((state) => {
      const next = { ...state.allocationParams.previousReliefLitresPerPerson };
      if (!Number.isFinite(litresPerPerson) || litresPerPerson <= 0) {
        delete next[zoneId];
      } else {
        next[zoneId] = litresPerPerson;
      }
      return {
        allocationParams: {
          ...state.allocationParams,
          previousReliefLitresPerPerson: next,
        },
      };
    }),
  resetAllocationParams: () => {
    const count = get().data?.tankers.length ?? 4;
    set({ allocationParams: createDefaultAllocationParams(count) });
  },

  // Ramnagra replay state (3 frames: indices 0..2)
  replayActive: false,
  setReplayActive: (active) => set({ replayActive: active }),
  replayFrameIndex: 0,
  setReplayFrameIndex: (index) => {
    const data = get().data;
    const maxIndex = data ? Math.max(0, getReplayFrames(data).length - 1) : 2;
    const safe = Number.isFinite(index) ? Math.floor(index) : 0;
    set({ replayFrameIndex: Math.max(0, Math.min(maxIndex, safe)) });
  },
  nextReplayFrame: () => {
    const { replayFrameIndex, data } = get();
    const maxIndex = data ? Math.max(0, getReplayFrames(data).length - 1) : 2;
    set({ replayFrameIndex: Math.min(maxIndex, replayFrameIndex + 1) });
  },
  prevReplayFrame: () => {
    const { replayFrameIndex } = get();
    set({ replayFrameIndex: Math.max(0, replayFrameIndex - 1) });
  },
  resetReplay: () => set({ replayFrameIndex: 0, replayActive: false }),

  // Citizen locality pin & UI shell states
  pinnedZoneId: readFreeStringStorage(STORAGE_KEYS.pinnedZoneId),
  setPinnedZoneId: (zoneId) => {
    if (zoneId && zoneId.trim()) {
      writeStorage(STORAGE_KEYS.pinnedZoneId, zoneId.trim());
      set({ pinnedZoneId: zoneId.trim() });
    } else {
      removeStorage(STORAGE_KEYS.pinnedZoneId);
      set({ pinnedZoneId: null });
    }
  },
  sidebarExpanded: getInitialSidebarExpanded(),
  setSidebarExpanded: (expanded) => set({ sidebarExpanded: expanded }),
  toggleSidebar: () => set((s) => ({ sidebarExpanded: !s.sidebarExpanded })),
  authShell: {
    mode: 'guest',
    modalOpen: false,
    email: null,
  },
  openAuthModal: () =>
    set((s) => ({ authShell: { ...s.authShell, modalOpen: true } })),
  closeAuthModal: () =>
    set((s) => ({ authShell: { ...s.authShell, modalOpen: false } })),
  setAuthShellMode: (mode, email = null) =>
    set((s) => ({
      authShell: { ...s.authShell, mode, email, modalOpen: false },
    })),
  chatOpen: false,
  openChat: () => set({ chatOpen: true }),
  closeChat: () => set({ chatOpen: false }),
  toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),

  // Citizen household water calculator
  calculatorInput: { ...DEFAULT_HOUSEHOLD_WATER_INPUT },
  updateCalculatorInput: (patch) =>
    set((state) => ({
      calculatorInput: {
        ...state.calculatorInput,
        ...patch,
      },
    })),
  resetCalculatorInput: () =>
    set({ calculatorInput: { ...DEFAULT_HOUSEHOLD_WATER_INPUT } }),

  // Citizen local reports
  citizenReports: loadCitizenReports(),
  addCitizenReport: (draft, now) => {
    const state = get();
    const validZoneIds = state.data
      ? new Set(state.data.zones.map((z) => z.id))
      : undefined;
    const timestamp = resolveNow(now, state.referenceNowIso);
    const result = createCitizenReport(
      draft,
      timestamp,
      state.citizenReports,
      validZoneIds,
    );
    if (result.ok) {
      const next = [result.report, ...state.citizenReports];
      saveCitizenReports(next);
      set({ citizenReports: next });
    }
    return result;
  },
  deleteCitizenReport: (reportId) =>
    set((state) => {
      const next = state.citizenReports.filter((r) => r.id !== reportId);
      saveCitizenReports(next);
      return { citizenReports: next };
    }),
  clearAllCitizenReports: () => {
    clearCitizenReports();
    set({ citizenReports: [] });
  },
  reloadCitizenReports: () => set({ citizenReports: loadCitizenReports() }),
}));

// ---------------------------------------------------------------------------
// Derived pure selectors (call inside useMemo or standalone outside React)
// ---------------------------------------------------------------------------

export function selectDependencyGraph(
  state: Pick<AppState, 'data'>,
): DependencyGraph | null {
  if (!state.data) return null;
  return buildDependencyGraph(state.data);
}

export function selectSimulationResult(
  state: Pick<AppState, 'data' | 'scenario' | 'referenceNowIso'>,
  now?: Date | number | string,
): SimulationResult | null {
  if (!state.data) return null;
  const clock = resolveNow(now, state.referenceNowIso);
  return runSimulation(state.data, state.scenario, clock);
}

export function selectReplayFrames(
  state: Pick<AppState, 'data'>,
): ReplayFrame[] {
  if (!state.data) return [];
  return getReplayFrames(state.data);
}

export function selectActiveReplayFrame(
  state: Pick<AppState, 'data' | 'replayFrameIndex'>,
): ReplayFrame | null {
  if (!state.data) return null;
  const frames = getReplayFrames(state.data);
  return getReplayFrameAt(frames, state.replayFrameIndex);
}

function buildFleetForAllocation(
  seedTankers: readonly Tanker[],
  requestedCount: number,
): Tanker[] {
  const count = Math.max(0, Math.floor(requestedCount));
  if (count === 0) return [];
  if (count <= seedTankers.length) return seedTankers.slice(0, count);
  const avgCapacityL =
    seedTankers.length > 0
      ? Math.round(seedTankers.reduce((s, t) => s + t.capacityL, 0) / seedTankers.length)
      : 8000;
  const depotLat = seedTankers[0]?.depotLat ?? null;
  const depotLng = seedTankers[0]?.depotLng ?? null;
  const extended = seedTankers.slice();
  for (let i = seedTankers.length + 1; i <= count; i += 1) {
    extended.push({
      id: `sim-tanker-${String(i).padStart(2, '0')}`,
      capacityL: avgCapacityL,
      depotLat,
      depotLng,
      provenance: 'SYNTHETIC',
    });
  }
  return extended;
}

export function selectAllocationComparison(
  state: Pick<AppState, 'data' | 'allocationParams' | 'scenario'>,
): AllocationComparison | null {
  if (!state.data) return null;
  const { data, allocationParams, scenario } = state;

  let affectedZones;
  if (allocationParams.targetZoneIds.length > 0) {
    const allowed = new Set(allocationParams.targetZoneIds);
    affectedZones = data.zones
      .filter((z) => allowed.has(z.id))
      .map((zone) => ({ zone, severity: 3, deficitFraction: 1 }));
  } else {
    const graph = buildDependencyGraph(data);
    const cascade = runCascade(graph, {
      failedPlantIds: scenario.failedPlantIds,
      plantCapacityFactors: scenario.plantCapacityFactors,
      failedTankIds: scenario.failedTankIds,
      tankCapacityFactors: scenario.tankCapacityFactors,
      cutEdgeIds: scenario.cutEdgeIds,
    });
    affectedZones =
      cascade.affectedZones.length > 0
        ? buildAllocationZoneInputs(data.zones, cascade)
        : data.zones.map((zone) => ({ zone, severity: 1, deficitFraction: 1 }));
  }

  const fleet = buildFleetForAllocation(
    data.tankers,
    allocationParams.availableTankerCount,
  );
  const { needWeighted, nearestFirst } = allocateTankers({
    affectedZones,
    tankers: fleet,
    tripsPerTanker: allocationParams.tripsPerTanker,
    outageHours: allocationParams.outageHours,
    targetLitresPerPerson: allocationParams.targetLitresPerPerson,
    previousReliefLitresPerPerson: allocationParams.previousReliefLitresPerPerson,
    depotCoords: allocationParams.depotCoords,
    capAtTargetDemand: allocationParams.capAtTargetDemand,
  });
  const fairness = auditFairness(needWeighted, nearestFirst, data.zones);

  return {
    needWeighted,
    nearestFirst,
    fairness,
    provenance: 'MODEL_OUTPUT',
  };
}

export function selectCalculatorResult(
  state: Pick<AppState, 'calculatorInput'>,
): HouseholdWaterResult {
  return calculateHouseholdWater(state.calculatorInput);
}

export function selectResilienceReport(
  state: Pick<AppState, 'data' | 'referenceNowIso'>,
  now?: Date | number | string,
): ResilienceReport | null {
  if (!state.data) return null;
  const clock = resolveNow(now, state.referenceNowIso);
  return computeResilienceScores(state.data, clock);
}

export function selectForecastReport(
  state: Pick<AppState, 'data' | 'referenceNowIso'>,
  now?: Date | number | string,
): ForecastReport | null {
  if (!state.data) return null;
  const clock = resolveNow(now, state.referenceNowIso);
  return computeForecast(state.data, clock);
}

export function selectIncidentStatuses(
  state: Pick<AppState, 'data' | 'referenceNowIso'>,
  now?: Date | number | string,
): DerivedIncidentStatus[] {
  if (!state.data) return [];
  const clock = resolveNow(now, state.referenceNowIso);
  return state.data.incidents.map((incident) => ({
    incident,
    status: deriveStatus(incident, clock),
  }));
}
