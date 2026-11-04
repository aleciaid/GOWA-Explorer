import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  CustomEndpointStore,
  EndpointDef,
  ExplorerSettings,
  RequestRecord,
  ServerConfig,
} from "@/lib/types";
import { DEFAULT_SETTINGS, normalizeBaseUrl, redactHeaders, buildUrl, buildHeaders } from "@/lib/api-client";
import { BUILTIN_ENDPOINTS } from "@/lib/endpoints";

const THEME_KEY = "gowa.theme";
const SETTINGS_KEY = "gowa.settings";
const ENDPOINTS_KEY = "gowa.endpoints";
const HISTORY_KEY = "gowa.history";
const SESSION_KEY = "gowa.session";

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota */
  }
}

interface AppState {
  server: ServerConfig | null;
  settings: ExplorerSettings;
  endpoints: EndpointDef[];
  history: RequestRecord[];
  theme: "light" | "dark";
  connect: (server: ServerConfig) => void;
  disconnect: () => void;
  setServerStatus: (s: ServerConfig["status"]) => void;
  updateSettings: (s: Partial<ExplorerSettings>) => void;
  toggleTheme: () => void;
  addRecord: (r: RequestRecord) => void;
  clearHistory: () => void;
  upsertCustom: (e: EndpointDef) => void;
  deleteCustom: (id: string) => void;
  overrideEndpoint: (id: string, patch: Partial<EndpointDef>) => void;
  resetOverride: (id: string) => void;
  hidden: string[];
  setHidden: (ids: string[]) => void;
  importConfig: (data: { custom: EndpointDef[]; overrides: Record<string, Partial<EndpointDef>>; hidden?: string[] }) => void;
  exportConfig: () => CustomEndpointStore;
}

const Ctx = createContext<AppState | null>(null);

export function buildServer(input: {
  baseUrl: string;
  username: string;
  password: string;
  authType: ServerConfig["authType"];
  deviceId?: string;
  status?: ServerConfig["status"];
}): ServerConfig {
  return {
    baseUrl: normalizeBaseUrl(input.baseUrl),
    username: input.username,
    password: input.password,
    authType: input.authType,
    deviceId: input.deviceId ?? "",
    status: input.status ?? "unverified",
    connectedAt: Date.now(),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [server, setServer] = useState<ServerConfig | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as ServerConfig) : null;
    } catch {
      return null;
    }
  });
  const [settings, setSettings] = useState<ExplorerSettings>(() => ({ ...DEFAULT_SETTINGS, ...loadJson(SETTINGS_KEY, {}) }));
  const [store, setStore] = useState<CustomEndpointStore>(() =>
    loadJson<CustomEndpointStore>(ENDPOINTS_KEY, { custom: [], overrides: {}, hidden: [] }),
  );
  const [history, setHistory] = useState<RequestRecord[]>(() => loadJson<RequestRecord[]>(HISTORY_KEY, []));
  const [theme, setTheme] = useState<"light" | "dark">(() => (localStorage.getItem(THEME_KEY) as "light" | "dark") || "light");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (server) sessionStorage.setItem(SESSION_KEY, JSON.stringify(server));
    else sessionStorage.removeItem(SESSION_KEY);
  }, [server]);

  useEffect(() => saveJson(SETTINGS_KEY, settings), [settings]);
  useEffect(() => saveJson(ENDPOINTS_KEY, store), [store]);
  useEffect(() => saveJson(HISTORY_KEY, history), [history]);

  const endpoints = useMemo<EndpointDef[]>(() => {
    const builtin = BUILTIN_ENDPOINTS.filter((e) => !store.hidden.includes(e.id)).map((e) =>
      store.overrides[e.id] ? { ...e, ...store.overrides[e.id] } : e,
    );
    return [...builtin, ...store.custom];
  }, [store]);

  const connect = useCallback((s: ServerConfig) => setServer(s), []);
  const disconnect = useCallback(() => setServer(null), []);

  const setServerStatus = useCallback((status: ServerConfig["status"]) => {
    setServer((prev) => (prev ? { ...prev, status } : prev));
  }, []);

  const value: AppState = {
    server,
    settings,
    endpoints,
    history,
    theme,
    connect,
    disconnect,
    setServerStatus,
    updateSettings: (s) => setSettings((prev) => ({ ...prev, ...s })),
    toggleTheme: () => setTheme((t) => (t === "light" ? "dark" : "light")),
    addRecord: (r) => setHistory((h) => [r, ...h].slice(0, 200)),
    clearHistory: () => setHistory([]),
    upsertCustom: (e) =>
      setStore((s) => {
        const exists = s.custom.some((c) => c.id === e.id);
        return { ...s, custom: exists ? s.custom.map((c) => (c.id === e.id ? e : c)) : [...s.custom, e] };
      }),
    deleteCustom: (id) => setStore((s) => ({ ...s, custom: s.custom.filter((c) => c.id !== id) })),
    overrideEndpoint: (id, patch) => setStore((s) => ({ ...s, overrides: { ...s.overrides, [id]: { ...s.overrides[id], ...patch } } })),
    resetOverride: (id) =>
      setStore((s) => {
        const overrides = { ...s.overrides };
        delete overrides[id];
        return { ...s, overrides };
      }),
    hidden: store.hidden,
    setHidden: (ids) => setStore((s) => ({ ...s, hidden: ids })),
    importConfig: (data) =>
      setStore((s) => ({
        custom: data.custom ?? s.custom,
        overrides: data.overrides ?? s.overrides,
        hidden: data.hidden ?? s.hidden,
      })),
    exportConfig: () => store,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export function makeRecord(
  server: ServerConfig,
  settings: ExplorerSettings,
  endpoint: EndpointDef,
  args: { pathValues: Record<string, string>; queryValues: Record<string, string>; body?: string; extraHeaders?: Record<string, string>; transport: ExplorerSettings["transport"] },
  result: { status: number | null; ok: boolean; responseTime: number; error?: string; responseHeaders?: Record<string, string>; responseBody?: string },
): RequestRecord {
  const reqArgs = { server, settings, endpoint, pathValues: args.pathValues, queryValues: args.queryValues, body: args.body, extraHeaders: args.extraHeaders };
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    method: endpoint.method,
    endpoint: endpoint.path,
    url: buildUrl(reqArgs, { includeQuery: true }),
    transport: args.transport,
    status: result.status,
    ok: result.ok,
    responseTime: result.responseTime,
    error: result.error,
    requestHeaders: redactHeaders(buildHeaders(reqArgs)),
    requestBody: args.body,
    responseHeaders: result.responseHeaders ? redactHeaders(result.responseHeaders) : undefined,
    responseBody: result.responseBody,
  };
}
