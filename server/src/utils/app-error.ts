export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: Array<{ field?: string; message: string }> | undefined;

  public constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, AppError);
  }
}

