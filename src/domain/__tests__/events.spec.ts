import { describe, it, expect } from 'vitest';
import { AccountOpenedEvent, AccountClosedEvent } from '../events/account-events';
import { BalanceUpdatedEvent } from '../events/balance-events';
import { JournalCreatedEvent, JournalPostedEvent, JournalVoidedEvent } from '../events/journal-events';

describe('Domain Events', () => {
  describe('Account Events', () => {
    it('should create AccountOpenedEvent correctly', () => {
      const payload = {
        accountId: 'acc-123',
        name: 'Main Account',
        type: 'ASSET',
        currency: 'USD',
        openedAt: new Date('2023-01-01T00:00:00Z'),
      };
      
      const event = new AccountOpenedEvent(payload);
      
      expect(event.eventName).toBe('AccountOpened');
      expect(event.aggregateId).toBe('acc-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.payload).toEqual(payload);
    });

    it('should create AccountClosedEvent correctly', () => {
      const payload = {
        accountId: 'acc-123',
        closedAt: new Date('2023-01-02T00:00:00Z'),
        reason: 'Requested by user',
      };
      
      const event = new AccountClosedEvent(payload);
      
      expect(event.eventName).toBe('AccountClosed');
      expect(event.aggregateId).toBe('acc-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
        expect(event.payload).toEqual(payload);
    });
  });

  describe('Balance Events', () => {
    it('should create BalanceUpdatedEvent correctly', () => {
      const payload = {
        accountId: 'acc-123',
        currency: 'USD',
        amount: 1000,
        asOf: new Date('2023-01-01T00:00:00Z'),
      };
      
      const event = new BalanceUpdatedEvent(payload);
      
      expect(event.eventName).toBe('BalanceUpdated');
      expect(event.aggregateId).toBe('acc-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.payload).toEqual(payload);
    });
  });

  describe('Journal Events', () => {
    it('should create JournalCreatedEvent correctly', () => {
      const lines = [
        { accountId: 'acc-1', direction: 'DEBIT' as const, amount: 100, currency: 'USD', index: 0 },
        { accountId: 'acc-2', direction: 'CREDIT' as const, amount: 100, currency: 'USD', index: 1 },
      ];
      const event = new JournalCreatedEvent('jnl-123', lines, 'Test journal', 'idemp-key', { source: 'api' });
      
      expect(event.eventName).toBe('JournalCreated');
      expect(event.aggregateId).toBe('jnl-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.journalId).toBe('jnl-123');
      expect(event.lines).toEqual(lines);
      expect(event.description).toBe('Test journal');
      expect(event.idempotencyKey).toBe('idemp-key');
      expect(event.metadata).toEqual({ source: 'api' });
    });

    it('should create JournalPostedEvent correctly', () => {
      const postedAt = new Date('2023-01-01T00:00:00Z');
      const event = new JournalPostedEvent('jnl-123', postedAt);
      
      expect(event.eventName).toBe('JournalPosted');
      expect(event.aggregateId).toBe('jnl-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.postedAt).toEqual(postedAt);
    });

    it('should create JournalVoidedEvent correctly', () => {
      const payload = {
        journalId: 'jnl-123',
        reason: 'Error',
        voidedAt: new Date('2023-01-01T00:00:00Z'),
      };
      const event = new JournalVoidedEvent(payload);
      
      expect(event.eventName).toBe('JournalVoided');
      expect(event.aggregateId).toBe('jnl-123');
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.payload).toEqual(payload);
    });
  });
});
