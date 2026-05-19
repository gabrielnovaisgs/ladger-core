// domain-errors.ts
export abstract class DomainError extends Error {
  public abstract readonly code: string;

  constructor(message: string, public readonly metadata: Record<string, any> = {}) {
    super(message);

    this.name = "DomainError";
    Error.captureStackTrace(this, this.constructor);
  }
}
