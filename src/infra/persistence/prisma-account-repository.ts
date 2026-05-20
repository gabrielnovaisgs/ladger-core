import type { PrismaClient } from '@prisma-generated/client';
import type { AccountRepository } from "@domain/repository/account-repository";
import {
  Account,
  AccountId,
} from "@domain/model/account";
import { AccountMapper } from './prisma-account-mapper';
import type { InputJsonValue } from '@prisma-generated/internal/prismaNamespace';

export class PrismaAccountRepository implements AccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(account: Account): Promise<void> {
    const row = AccountMapper.toPersistence(account);
    
    await this.prisma.accounts.upsert({
      where: { id: account.id.value },
      create: {
        id: row.id,
        name: row.name,
        type: row.type,
        currency: row.currency,
        status: row.status,
        metadata: row.metadata as InputJsonValue,
        closedAt: row.closedAt,
      },
      update: {
        name: row.name,
        status: row.status,
        closedAt: row.closedAt,
      },
    });
  }

  async findById(id: AccountId): Promise<Account | null> {
    const row = await this.prisma.accounts.findUnique({
      where: { id: id.value },
    });

    if (row === null) return null;

    return AccountMapper.toDomain(row);
  }
}
