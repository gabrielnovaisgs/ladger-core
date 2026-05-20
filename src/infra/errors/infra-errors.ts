// domain-errors.ts
export abstract class InfraError extends Error {
  public abstract readonly code: string;

  constructor(message: string, public readonly metadata: Record<string, any> = {}) {
    super(message);

    this.name = "InfraError";
    Error.captureStackTrace(this, this.constructor);
  }
}

// infra-errors.ts
export class DatabaseConnectionError extends InfraError {
  readonly code = "DATABASE_CONNECTION_ERROR";

  constructor(originalError: Error) {
    super("Failed to connect to the database", { originalError });
  }
}

export class EnvironmentError extends InfraError {
  readonly code = "ENVIRONMENT_ERROR";

  constructor(missingVariables: {}) {
    super(`Missing environment variable`, { missingVariables });
  }
}

