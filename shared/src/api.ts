export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorDetails {
  field?: string;
  message: string;
}

export interface ApiFailure {
  success: false;
  message: string;
  error: {
    code: string;
    details?: ApiErrorDetails[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface HealthStatus {
  status: "healthy" | "degraded";
  database: "connected" | "connecting" | "disconnecting" | "disconnected";
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

