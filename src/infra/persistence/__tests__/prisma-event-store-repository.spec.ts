import { beforeEach, it, describe, expect } from "vitest";
import { dbClean } from "@/infra/persistence/__tests__/db-commands";
import { PrismaEventStore } from "../prisma-event-store";
import { prisma } from "../prisma";
import { JournalId } from "@domain/model/journal";
import { makeJournal } from "@/domain/__tests__/factories/journal.factory";
beforeEach(async () => {
  await dbClean();
});

describe("PrismaEventStore", () => {
  it("should be able to append events", async () => {
    const journalId = JournalId.generate();

    const journal = makeJournal({id: journalId})
    const events = journal.getUncommittedEvents();
    
    const store = new PrismaEventStore(prisma);
    await store.append(journalId, events);

    const savedEvents = await prisma.journalEvents.findMany({
      where: { journalId: journalId.value }
    });

    expect(savedEvents).toHaveLength(1);
    expect(savedEvents[0]!.eventType).toEqual(events[0]!.eventName);
    expect(savedEvents[0]!.journalId).toEqual(journalId.value);
    expect(savedEvents[0]!.payload).toMatchObject(events[0]!.toPayload());
  });

  it("should be able to retrieve events by journalId", async () => {
    const journal = makeJournal();
    journal.post();
    
    await prisma.journalEvents.createMany({
      data: journal.getUncommittedEvents().map((event) => ({
        journalId: journal.id.value,
        eventType: event.eventName,
        payload: event.toPayload(),
        metadata: {},
        occurredAt: event.occurredAt,
      })),
    });
    
    const store = new PrismaEventStore(prisma);
    

    const retrievedEvents = await store.getEvents(journal.id);
const event1 = journal.getUncommittedEvents()[0];
const event2 = journal.getUncommittedEvents()[1] ;
    expect(retrievedEvents).toHaveLength(2);
    expect(retrievedEvents[0]!.eventName).toEqual(event1!.eventName);
    expect(retrievedEvents[1]!.eventName).toEqual(event2!.eventName);
  });

  it("should be able to retrieve all events since a sequence", async () => {
    const store = new PrismaEventStore(prisma);

    const journal = makeJournal();
    journal.post()
    await prisma.journalEvents.createMany({
      data: journal.getUncommittedEvents().map((event) => ({
        journalId: journal.id.value,
        eventType: event.eventName,
        payload: event.toPayload(),
        metadata: {},
        occurredAt: event.occurredAt,
      })),
    });


    const secondEvent = journal.getUncommittedEvents()[1]!;
    const firstSavedEvent = await prisma.journalEvents.findFirst({
      where: { journalId: journal.id.value },
      orderBy: { sequence: "asc" },
    });
    const retrievedEvents = await store.getAllSince(firstSavedEvent!.sequence );
    
    expect(retrievedEvents).toHaveLength(1);
    expect(retrievedEvents[0]!.toPayload()).toMatchObject(secondEvent.toPayload());
  });
});
