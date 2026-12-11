export class AppError extends Error {
  constructor(public status: number, message: string, public code = "ERROR", public details?: unknown) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new AppError(400, m, "BAD_REQUEST", d);
export const unauthorized = (m = "Please sign in") => new AppError(401, m, "UNAUTHORIZED");
export const forbidden = (m = "You do not have permission to do this") => new AppError(403, m, "FORBIDDEN");
export const notFound = (m = "Not found") => new AppError(404, m, "NOT_FOUND");
export const conflict = (m: string) => new AppError(409, m, "CONFLICT");
export const tooMany = (m = "Too many requests. Please wait a moment.") => new AppError(429, m, "RATE_LIMITED");
