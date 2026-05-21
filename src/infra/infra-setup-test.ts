import { PostgreSqlContainer, StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { execSync } from "node:child_process";

let ladgerDatabase: StartedPostgreSqlContainer;

export async function setup() {
  ladgerDatabase = await new PostgreSqlContainer('postgres:18').start();
  process.env.DATABASE_URL = ladgerDatabase.getConnectionUri();

  execSync('bunx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
    stdio: 'inherit',
  });
}

export async function teardown() {
  if (ladgerDatabase) {
    await ladgerDatabase.stop();
  }
}

