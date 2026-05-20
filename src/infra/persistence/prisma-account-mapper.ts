import {
  Account as DomainAccount,
  AccountStatus as DomainAccountStatus,
  AccountType,
} from "@domain/model/account";
import  {  AccountStatus as PrismaAccountStatus } from '@prisma-generated/client';
import type { Accounts as PrismaAccounts} from '@prisma-generated/client';
import { Currency } from "@domain/model/money";
import type { InputJsonValue, JsonObject } from "@prisma-generated/internal/prismaNamespace";
import type { JsonValue } from "@prisma/client/runtime/client";


const statusDommainToPersistenceMap: Record<DomainAccountStatus, PrismaAccountStatus> = {
    [DomainAccountStatus.ACTIVE]: "ACTIVE",
    [DomainAccountStatus.CLOSED]: "INACTIVE",
}

const statusPersistenceToDomainMap: Record<PrismaAccountStatus, DomainAccountStatus> = {
    [PrismaAccountStatus.ACTIVE]: DomainAccountStatus.ACTIVE,
    [PrismaAccountStatus.INACTIVE]: DomainAccountStatus.CLOSED,
}

export class AccountMapper {
    static toDomain(row: PrismaAccounts): DomainAccount {
        const domainStatus = statusPersistenceToDomainMap[row.status];

        return DomainAccount.open(
            row.name,
            row.type as AccountType,
            row.currency as Currency,
            row.id,
            domainStatus 
        );
    }



    static toPersistence(account: DomainAccount): PrismaAccounts {
        const persistenceStatus = statusDommainToPersistenceMap[account.status];
        return {
            id: account.id.value,
            name: account.name,
            type: account.type,
            currency: account.currency,
            status: persistenceStatus,
            createdAt: new Date(),
            metadata: {},
            closedAt: account.closedAt ?? null,
        };
    }
}