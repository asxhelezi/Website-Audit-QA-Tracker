// Errors thrown by the data layer. api-errors.ts maps them to HTTP responses.
export class RepoError extends Error {
  code: "NOT_FOUND" | "CONFLICT" | "VALIDATION_ERROR";
  constructor(code: RepoError["code"], message: string) {
    super(message);
    this.code = code;
  }
}
