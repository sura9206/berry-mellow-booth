import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { buildBackup, parseBackup } from "./backup";
import { showMetrics } from "./calc";
import { blankLead } from "./factories";
import { matchesLead } from "./filter";
import { compressImage } from "./image";
import { compareShows, readMirror, writeMirror } from "./persist";
import { touchRecent } from "./recent";
import type { BoothStore } from "./db";
import { loadInitial, LocalStore, openStore } from "./db";
import { clearPhotoUrls, dropPhotoUrl } from "./usePhotoUrl";
import type { FilterId, Lead, LeadPatch, Persisted, Show, StoredPhoto } from "./types";
import { uid } from "./types";

export type SaveState = "saved" | "saving" | "error";

interface BoothState {
  ready: boolean;
  storage: "indexeddb" | "localstorage";
  savedAt: number;
  shows: Show[];
  leads: Lead[];
  activeShowId: string;
  recentStyles: Persisted["recentStyles"];
  selectedId: string | null;
  filter: FilterId;
  query: string;
  photoVersion: number;
}

type Action =
  | { type: "hydrate"; data: Persisted; storage: BoothState["storage"] }
  | { type: "select"; id: string | null }
  | { type: "patch-lead"; id: string; patch: LeadPatch; now: number }
  | { type: "add-lead"; lead: Lead }
  | { type: "delete-lead"; id: string; now: number }
  | { type: "add-show"; show: Show; now: number }
  | { type: "remove-show"; id: string; now: number }
  | { type: "set-show"; id: string; now: number }
  | { type: "touch-style"; showId: string; styleNumber: string; now: number }
  | { type: "replace"; data: Persisted }
  | { type: "set-filter"; filter: FilterId }
  | { type: "set-query"; query: string };

const initialState: BoothState = {
  ready: false,
  storage: "indexeddb",
  savedAt: 0,
  shows: [],
  leads: [],
  activeShowId: "",
  recentStyles: [],
  selectedId: null,
  filter: "all",
  query: "",
  photoVersion: 0,
};

function toPersisted(state: BoothState): Persisted {
  return {
    version: 1,
    savedAt: state.savedAt,
    activeShowId: state.activeShowId,
    shows: state.shows,
    leads: state.leads,
    recentStyles: state.recentStyles,
  };
}

function reduce(state: BoothState, action: Action): BoothState {
  switch (action.type) {
    case "hydrate":
      return {
        ...state,
        ready: true,
        storage: action.storage,
        savedAt: action.data.savedAt,
        shows: action.data.shows,
        leads: action.data.leads,
        activeShowId: action.data.activeShowId,
        recentStyles: action.data.recentStyles,
        selectedId: null,
      };
    case "select":
      return state.selectedId === action.id ? state : { ...state, selectedId: action.id };
    case "patch-lead": {
      let found = false;
      const leads = state.leads.map((lead) => {
        if (lead.id !== action.id) return lead;
        found = true;
        return { ...lead, ...action.patch, updatedAt: action.now };
      });
      if (!found) return state;
      return { ...state, leads, savedAt: action.now };
    }
    case "add-lead":
      return {
        ...state,
        leads: [action.lead, ...state.leads],
        selectedId: action.lead.id,
        savedAt: action.lead.updatedAt,
      };
    case "delete-lead":
      return {
        ...state,
        leads: state.leads.filter((lead) => lead.id !== action.id),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
        savedAt: action.now,
      };
    case "add-show":
      return {
        ...state,
        shows: [...state.shows, action.show],
        activeShowId: action.show.id,
        selectedId: null,
        filter: "all",
        query: "",
        savedAt: action.now,
      };
    case "remove-show": {
      const show = state.shows.find((item) => item.id === action.id);
      if (!show?.custom) return state;
      if (state.leads.some((lead) => lead.showId === action.id)) return state;
      const shows = state.shows.filter((item) => item.id !== action.id);
      const activeShowId =
        state.activeShowId === action.id ? (shows.find((item) => !item.custom)?.id ?? shows[0]?.id ?? "") : state.activeShowId;
      return { ...state, shows, activeShowId, selectedId: null, savedAt: action.now };
    }
    case "set-show":
      if (state.activeShowId === action.id || !state.shows.some((show) => show.id === action.id)) return state;
      return { ...state, activeShowId: action.id, selectedId: null, filter: "all", query: "", savedAt: action.now };
    case "touch-style": {
      const recentStyles = touchRecent(state.recentStyles, action.showId, action.styleNumber, action.now);
      if (recentStyles === state.recentStyles) return state;
      return { ...state, recentStyles, savedAt: action.now };
    }
    case "replace":
      return {
        ...state,
        savedAt: action.data.savedAt,
        shows: action.data.shows,
        leads: action.data.leads,
        activeShowId: action.data.activeShowId,
        recentStyles: action.data.recentStyles,
        selectedId: null,
        filter: "all",
        query: "",
        photoVersion: state.photoVersion + 1,
      };
    case "set-filter":
      return state.filter === action.filter ? state : { ...state, filter: action.filter };
    case "set-query":
      return state.query === action.query ? state : { ...state, query: action.query };
    default:
      return state;
  }
}

export function useBooth() {
  const [state, dispatch] = useReducer(reduce, initialState);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveGen, setSaveGen] = useState(0);
  const storeRef = useRef<BoothStore | null>(null);
  const stateRef = useRef(state);
  const snapshotRef = useRef<Persisted | null>(null);
  const skipPersist = useRef(true);
  const running = useRef(false);
  const dirty = useRef(false);
  const runSaveRef = useRef<() => Promise<void>>(async () => {});
  stateRef.current = state;
  if (state.ready) snapshotRef.current = toPersisted(state);

  const runSave = useCallback(async () => {
    const store = storeRef.current;
    if (!store) return;
    if (running.current) {
      dirty.current = true;
      return;
    }
    running.current = true;
    setSaveState("saving");
    try {
      do {
        dirty.current = false;
        const snapshot = snapshotRef.current;
        if (!snapshot) break;
        await store.save(snapshot);
      } while (dirty.current);
      setSaveState("saved");
      setSaveGen((value) => value + 1);
    } catch {
      setSaveState("error");
    } finally {
      running.current = false;
      if (dirty.current) void runSaveRef.current();
    }
  }, []);
  runSaveRef.current = runSave;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const store = await openStore();
        if (cancelled) return;
        storeRef.current = store;
        const data = await loadInitial(store, readMirror(localStorage));
        if (cancelled) return;
        dispatch({ type: "hydrate", data, storage: store.kind });
      } catch {
        if (cancelled) return;
        const store = new LocalStore(localStorage);
        storeRef.current = store;
        const data = await loadInitial(store, readMirror(localStorage));
        if (cancelled) return;
        dispatch({ type: "hydrate", data, storage: "localstorage" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!state.ready) return;
    const snapshot = toPersisted(state);
    snapshotRef.current = snapshot;
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    writeMirror(snapshot, localStorage);
    void runSave();
  }, [state.ready, state.savedAt, state.activeShowId, state.shows, state.leads, state.recentStyles, runSave]);

  useEffect(() => {
    const flush = () => {
      const current = stateRef.current;
      if (!current.ready) return;
      const snapshot = toPersisted(current);
      snapshotRef.current = snapshot;
      writeMirror(snapshot, localStorage);
      void runSave();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [runSave]);

  const shows = useMemo(() => [...state.shows].sort(compareShows), [state.shows]);
  const activeShow = shows.find((show) => show.id === state.activeShowId) ?? shows[0] ?? null;
  const showLeads = useMemo(
    () => state.leads.filter((lead) => lead.showId === state.activeShowId),
    [state.leads, state.activeShowId],
  );
  const visibleLeads = useMemo(
    () =>
      showLeads
        .filter((lead) => matchesLead(lead, state.filter, state.query))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [showLeads, state.filter, state.query],
  );
  const metrics = useMemo(() => showMetrics(showLeads), [showLeads]);
  const selected = state.leads.find((lead) => lead.id === state.selectedId) ?? null;

  const createLead = useCallback(() => {
    const lead = blankLead(stateRef.current.activeShowId || shows[0]?.id || "");
    dispatch({ type: "add-lead", lead });
    return lead.id;
  }, [shows]);

  const patchLead = useCallback((id: string, patch: LeadPatch) => {
    dispatch({ type: "patch-lead", id, patch, now: Date.now() });
  }, []);

  const deleteLead = useCallback((id: string) => {
    const photoId = stateRef.current.leads.find((lead) => lead.id === id)?.photoId;
    if (photoId) {
      dropPhotoUrl(photoId);
      void storeRef.current?.deletePhoto(photoId);
    }
    dispatch({ type: "delete-lead", id, now: Date.now() });
  }, []);

  const selectLead = useCallback((id: string | null) => dispatch({ type: "select", id }), []);
  const setActiveShow = useCallback((id: string) => dispatch({ type: "set-show", id, now: Date.now() }), []);
  const setFilter = useCallback((filter: FilterId) => dispatch({ type: "set-filter", filter }), []);
  const setQuery = useCallback((query: string) => dispatch({ type: "set-query", query }), []);

  const addShow = useCallback((name: string): string | null => {
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) return "Enter a show name.";
    const exists = stateRef.current.shows.some((show) => show.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) return "That show is already in the list.";
    const now = Date.now();
    dispatch({
      type: "add-show",
      show: { id: `show-${uid()}`, name: trimmed, custom: true, createdAt: now },
      now,
    });
    return null;
  }, []);

  const removeShow = useCallback((id: string) => {
    dispatch({ type: "remove-show", id, now: Date.now() });
  }, []);

  const rememberStyle = useCallback((showId: string, styleNumber: string) => {
    dispatch({ type: "touch-style", showId, styleNumber, now: Date.now() });
  }, []);

  const getPhoto = useCallback(async (id: string) => storeRef.current?.getPhoto(id) ?? null, []);

  const attachPhoto = useCallback(async (leadId: string, file: Blob) => {
    const store = storeRef.current;
    if (!store) throw new Error("storage");
    const compressed = await compressImage(file);
    const photo: StoredPhoto = {
      id: uid(),
      mime: "image/jpeg",
      blob: compressed.blob,
      width: compressed.width,
      height: compressed.height,
      createdAt: Date.now(),
    };
    await store.savePhoto(photo);
    const previous = stateRef.current.leads.find((lead) => lead.id === leadId)?.photoId ?? null;
    dispatch({ type: "patch-lead", id: leadId, patch: { photoId: photo.id }, now: Date.now() });
    if (previous && previous !== photo.id) {
      dropPhotoUrl(previous);
      void store.deletePhoto(previous);
    }
  }, []);

  const removePhoto = useCallback((leadId: string) => {
    const previous = stateRef.current.leads.find((lead) => lead.id === leadId)?.photoId;
    if (previous) {
      dropPhotoUrl(previous);
      void storeRef.current?.deletePhoto(previous);
    }
    dispatch({ type: "patch-lead", id: leadId, patch: { photoId: null }, now: Date.now() });
  }, []);

  const makeBackup = useCallback(async () => {
    const store = storeRef.current;
    if (!store || !stateRef.current.ready) throw new Error("storage");
    return buildBackup(toPersisted(stateRef.current), await store.allPhotos());
  }, []);

  const restoreBackup = useCallback(async (raw: string) => {
    const parsed = parseBackup(raw);
    if (!parsed.ok) return parsed;
    const store = storeRef.current;
    if (!store) return { ok: false as const, message: "Storage is not open yet." };
    const stamped: Persisted = { ...parsed.value.persisted, savedAt: Date.now() };
    clearPhotoUrls();
    writeMirror(stamped, localStorage);
    await store.replaceAll(stamped, parsed.value.photos);
    dispatch({ type: "replace", data: stamped });
    return { ok: true as const, leadCount: stamped.leads.length, photoCount: parsed.value.photoCount };
  }, []);

  return {
    ready: state.ready,
    storage: state.storage,
    saveState,
    saveGen,
    photoVersion: state.photoVersion,
    shows,
    leads: state.leads,
    activeShow,
    visibleLeads,
    metrics,
    recentStyles: state.recentStyles,
    filter: state.filter,
    query: state.query,
    selected,
    createLead,
    patchLead,
    deleteLead,
    selectLead,
    setActiveShow,
    addShow,
    removeShow,
    rememberStyle,
    setFilter,
    setQuery,
    getPhoto,
    attachPhoto,
    removePhoto,
    makeBackup,
    restoreBackup,
  };
}
