import z from "zod";
import { EnvironmentError } from "./errors/infra-errors";

const envSchema = z.object({
  DATABASE_URL: z.url(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    throw new EnvironmentError(z.treeifyError(result.error));
}

export const env = result.data;