import {
  Account as DomainAccount,
  AccountStatus as DomainAccountStatus,
  AccountType,
} from "@domain/model/account";
import  {  AccountStatus as PrismaAccountStatus } from '@prisma-generated/client';
import type { Accounts as PrismaAccounts} from '@prisma-generated/client';
import { Currency } from "@domain/model/money";



export const STATUS_DOMAIN_TO_PERSISTENCE_MAP: Record<DomainAccountStatus, PrismaAccountStatus> = {
    [DomainAccountStatus.ACTIVE]: PrismaAccountStatus.ACTIVE,
    [DomainAccountStatus.CLOSED]: PrismaAccountStatus.CLOSED,
}

export const STATUS_PERSISTENCE_TO_DOMAIN_MAP: Record<PrismaAccountStatus, DomainAccountStatus> = {
    [PrismaAccountStatus.ACTIVE]: DomainAccountStatus.ACTIVE,
    [PrismaAccountStatus.CLOSED]: DomainAccountStatus.CLOSED,
}

export class AccountMapper {
    static toDomain(row: PrismaAccounts): DomainAccount {
        const domainStatus = STATUS_PERSISTENCE_TO_DOMAIN_MAP[row.status];

        return DomainAccount.open(
            row.name,
            row.type as AccountType,
            row.currency as Currency,
            row.id,
            domainStatus 
        );
    }



    static toPersistence(account: DomainAccount): PrismaAccounts {
        const persistenceStatus = STATUS_DOMAIN_TO_PERSISTENCE_MAP[account.status];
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