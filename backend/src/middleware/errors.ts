export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly keepText: boolean;
  readonly issues?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: { keepText?: boolean; issues?: Array<{ path: string; message: string }> },
  ) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.keepText = options?.keepText ?? false;
    this.issues = options?.issues;
  }
}
