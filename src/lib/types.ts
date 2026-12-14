export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type AuthType = "basic" | "none";

export interface ParamDef {
  name: string;
  in: "path" | "query";
  required?: boolean;
  description?: string;
  example?: string | number | boolean;
}

export interface HeaderDef {
  name: string;
  required?: boolean;
  description?: string;
  example?: string;
}

export interface EndpointDef {
  id: string;
  name: string;
  category: string;
  method: HttpMethod;
  path: string;
  description: string;
  verified: boolean;
  auth: AuthType | "server-config";
  headers?: Record<string, string>;
  headerDefs?: HeaderDef[];
  params?: ParamDef[];
  bodyExample?: unknown;
  bodyRawExample?: string;
  responseExample?: unknown;
  errorExample?: unknown;
  destructive?: boolean;
  /** Dihapus/berubah di GOWA v10; tetap ada agar server v9 bisa diuji. */
  deprecated?: boolean;
  custom?: boolean;
}

export interface ServerConfig {
  baseUrl: string;
  username: string;
  password: string;
  authType: AuthType;
  basicAuthExternal?: boolean;
  basicAuthUser?: string;
  basicAuthPass?: string;
  deviceId: string;
  status: "connected" | "unverified" | "disconnected";
  connectedAt?: number;
  /** Versi server dari GET /app/info (mis. "v10.3.0"), bila terbaca. */
  version?: string;
}

export type Transport = "direct" | "proxy";

export interface ExplorerSettings {
  transport: Transport;
  proxyUrl: string;
  allowedHosts: string[];
  authCheckPath: string;
  directHealthPath: string;
  confirmDestructive: boolean;
}

export interface SessionSnapshot {
  server: ServerConfig | null;
  settings: ExplorerSettings;
}

export interface RequestRecord {
  id: string;
  timestamp: number;
  method: HttpMethod;
  endpoint: string;
  url: string;
  transport: Transport;
  status: number | null;
  ok: boolean;
  responseTime: number;
  error?: string;
  requestHeaders: Record<string, string>;
  requestBody?: string;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
}

export interface CustomEndpointStore {
  custom: EndpointDef[];
  overrides: Record<string, Partial<EndpointDef>>;
  hidden: string[];
}

export interface ApiResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  responseTime: number;
  transport: Transport;
}

export type ApiErrorKind =
  | "invalid-url"
  | "connection-refused"
  | "timeout"
  | "cors"
  | "invalid-json"
  | "proxy-unavailable"
  | "network"
  | "http";

export class ApiError extends Error {
  kind: ApiErrorKind;
  status?: number;
  response?: ApiResponse;
  constructor(kind: ApiErrorKind, message: string, status?: number, response?: ApiResponse) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.response = response;
  }
}
