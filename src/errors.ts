export enum SearchCommonErrorCode {
  MissingParameter = "MissingParameter",
  InvalidParameter = "InvalidParameter",
  InvalidRequestFormat = "InvalidRequestFormat",
  InvalidAction = "InvalidAction",
  SignatureNotMatch = "SignatureNotMatch",
  ApiKeyNotValid = "ApiKeyNotValid",
  AccessDenied = "AccessDenied",
  QuotaExceeded = "QuotaExceeded",
  InternalServiceError = "InternalServiceError"
}

export interface SearchApiErrorOptions {
  status: number;
  code?: string;
  message: string;
  requestId?: string;
  details?: unknown;
  responseText?: string;
}

export class SearchApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details?: unknown;
  readonly responseText?: string;

  constructor(options: SearchApiErrorOptions) {
    super(options.message);
    this.name = "SearchApiError";
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.details = options.details;
    this.responseText = options.responseText;
  }
}

export interface SearchTimeoutErrorOptions {
  timeout: number;
  message?: string;
  details?: unknown;
}

export class SearchTimeoutError extends Error {
  readonly timeout: number;
  readonly details?: unknown;

  constructor(options: SearchTimeoutErrorOptions) {
    super(options.message ?? `Request timed out after ${options.timeout} ms.`);
    this.name = "SearchTimeoutError";
    this.timeout = options.timeout;
    this.details = options.details;
  }
}
