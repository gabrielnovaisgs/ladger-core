import { beforeEach, it, describe, expect } from "vitest";
import { dbClean } from "@/infra/persistence/__tests__/db-commands";
import { makeAccount, makeAccountId } from "@/domain/__tests__/factories/account.factory";
import { PrismaAccountRepository } from "../prisma-account-repository";
import { prisma } from "../prisma";
import { AccountStatus } from "@domain/model/account";
import { STATUS_PERSISTENCE_TO_DOMAIN_MAP } from "../prisma-account-mapper";

beforeEach(async () => {
  await dbClean();
});

describe("PrismaAccountRepository", () => {
  it("should be able to save a new account", async () => {
    const account = makeAccount();
    const repo = new PrismaAccountRepository(prisma);
    await repo.save(account);

    const saved = await prisma.accounts.findUnique({
      where: { id: account.id.value },
    });

    expect(saved).not.toBeNull();
    expect(saved!.id).toEqual(account.id.value);
    expect(saved!.name).toEqual(account.name);
    expect(saved!.type).toEqual(account.type);
    expect(saved!.currency).toEqual(account.currency);
    expect(saved!.status).toEqual(STATUS_PERSISTENCE_TO_DOMAIN_MAP[account.status]);
    expect(saved!.closedAt).toBeNull();
  });

  it("should be able to update an existing account", async () => {
    const account = makeAccount();
    const repo = new PrismaAccountRepository(prisma);
    await repo.save(account);

    account.close();
    await repo.save(account);

    const saved = await prisma.accounts.findUnique({
      where: { id: account.id.value },
    });

    expect(saved).not.toBeNull();
    expect(saved!.id).toEqual(account.id.value);
    expect(saved!.status).toEqual(AccountStatus.CLOSED);
    expect(saved!.closedAt).not.toBeNull();
  });

  it("should be able to find an account by id", async () => {
    const account = makeAccount();
    const repo = new PrismaAccountRepository(prisma);
    await repo.save(account);

    const found = await repo.findById(account.id);

    expect(found).not.toBeNull();
    expect(found!.id.value).toEqual(account.id.value);
    expect(found!.name).toEqual(account.name);
    expect(found!.type).toEqual(account.type);
    expect(found!.currency).toEqual(account.currency);
    expect(found!.status).toEqual(account.status);
    expect(found?.closedAt).toEqual(account.closedAt);
  });

  it("should return null when account is not found", async () => {
    const accountId = makeAccountId();
    const repo = new PrismaAccountRepository(prisma);

    const found = await repo.findById(accountId);

    expect(found).toBeNull();
  });
});
