import { Journal, JournalId } from "@domain/model/journal";

export interface JournalRepository {
    save(journal: Journal): Promise<void>
    findById(id: JournalId): Promise<Journal | null>
    findByIdempotencyKey(key: string): Promise<Journal | null>
}