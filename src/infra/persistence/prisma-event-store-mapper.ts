import type { JournalEvents } from "@prisma-generated/client";
import type { IDomainEvent } from "@domain/events/idomain-event";
import type { JsonValue } from "@prisma/client/runtime/client";
import { JournalEventType } from "@/domain/events/journal-events";
import type { JournalCreatedPayload, JournalPostedPayload, JournalVoidedPayload } from "@/domain/events/journal-events";
import z from "zod";
import { EntryDirection } from "@/domain/model/entry";

const journalCreatedPayloadSchema = z.object({
    lines: z.array(z.object({
        accountId: z.string(),
        direction: z.enum(EntryDirection),
        amount: z.number(),
        currency: z.string(),
        index: z.number(),
    })),
    description: z.string(),
    idempotencyKey: z.string(),
    metadata: z.object({}).optional(),
    version: z.number(),
}) satisfies z.ZodType<JournalCreatedPayload>;

const journalPostedPayloadSchema = z.object({
    postedAt: z.coerce.date(),
    version: z.number(),
}) satisfies z.ZodType<JournalPostedPayload>;

const journalVoidedPayloadSchema = z.object({
    journalId: z.string(),
    reason: z.string(),
    voidedAt: z.coerce.date(),
    version: z.number(),
}) satisfies z.ZodType<JournalVoidedPayload>;

export class PrismaEventStoreMapper {

    private static validatePayload(eventType: string, payload: JsonValue){

        switch (eventType) {
            case JournalEventType.JournalCreated:
                return journalCreatedPayloadSchema.parse(payload);
            case JournalEventType.JournalPosted:
                return journalPostedPayloadSchema.parse(payload);
            case JournalEventType.JournalVoided:
                return journalVoidedPayloadSchema.parse(payload);
            default:
                throw new Error(`Unknown event type: ${eventType}`);
        }
    }
    static toDomain(row: Partial<JournalEvents>): IDomainEvent {
        const payload = PrismaEventStoreMapper.validatePayload(row.eventType!, row.payload!);
        return {
            aggregateId: row.journalId!,
            eventName: row.eventType!,
            occurredAt: new Date(row.occurredAt!),
            version: payload.version,
            toPayload: () => payload,
        }
    }
}