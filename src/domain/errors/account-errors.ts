import { DomainError } from "./domain-errors";
import { AccountId } from "../model/account";

export class AccountInvalidIDError extends DomainError {
    public readonly code = 'ACCOUNT_ID_ERROR';
    constructor(invalidId: string) {
        super('Invalid AccountID', {invalidId});
        this.name = 'AccountIDError';
    }
}

export class AccountAlreadyClosedError extends DomainError {
    public readonly code = 'ACCOUNT_ALREADY_CLOSED';
    constructor(accountId: AccountId) {
        super('Account is already closed', {accountId: accountId.value});
        this.name = 'AccountAlreadyClosedError';
    }
}
