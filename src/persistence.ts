import { DatabaseSync } from "node:sqlite";
import { closeSync, openSync } from "node:fs";
import type { SearchRequest, searchOffers } from "./search.js";

export type SearchResult = Awaited<ReturnType<typeof searchOffers>>;
export type SearchRecord = {
  id: string;
  createdAt: string;
  status: "running" | "completed" | "failed";
  request: SearchRequest;
  result: SearchResult | null;
};
export interface SearchStore {
  create(userId: string, record: SearchRecord): void;
  finish(
    userId: string,
    id: string,
    status: "completed" | "failed",
    result: SearchResult | null,
  ): void;
  list(userId: string): SearchRecord[];
  remove(userId: string, id: string): boolean;
  removeAll(userId: string, protectedIds: string[]): number;
}

export class SQLiteSearchStore implements SearchStore {
  private db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") {
      try {
        closeSync(openSync(path, "wx", 0o600));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
    this.db = new DatabaseSync(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS searches (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL,
      status TEXT NOT NULL, request TEXT NOT NULL, result TEXT
    )`);
  }
  create(userId: string, record: SearchRecord): void {
    this.db
      .prepare(
        "INSERT INTO searches (id, user_id, created_at, status, request, result) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        record.id,
        userId,
        record.createdAt,
        record.status,
        JSON.stringify(record.request),
        null,
      );
  }
  finish(
    userId: string,
    id: string,
    status: "completed" | "failed",
    result: SearchResult | null,
  ): void {
    const updated = this.db
      .prepare(
        "UPDATE searches SET status = ?, result = ? WHERE id = ? AND user_id = ? AND status = 'running'",
      )
      .run(status, result === null ? null : JSON.stringify(result), id, userId);
    if (Number(updated.changes) !== 1)
      throw new Error("Search not found or already finished");
  }
  list(userId: string): SearchRecord[] {
    const rows = this.db
      .prepare(
        "SELECT id, created_at, status, request, result FROM searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 100",
      )
      .all(userId);
    return rows.map((row) => ({
      id: String(row.id),
      createdAt: String(row.created_at),
      status: row.status as SearchRecord["status"],
      request: JSON.parse(String(row.request)) as SearchRequest,
      result:
        row.result === null
          ? null
          : (JSON.parse(String(row.result)) as SearchResult),
    }));
  }
  remove(userId: string, id: string): boolean {
    return (
      Number(
        this.db
          .prepare("DELETE FROM searches WHERE user_id = ? AND id = ?")
          .run(userId, id).changes,
      ) > 0
    );
  }
  removeAll(userId: string, protectedIds: string[]): number {
    const condition = protectedIds.length
      ? ` AND id NOT IN (${protectedIds.map(() => "?").join(", ")})`
      : "";
    return Number(
      this.db
        .prepare(`DELETE FROM searches WHERE user_id = ?${condition}`)
        .run(userId, ...protectedIds).changes,
    );
  }
  close(): void {
    this.db.close();
  }
}
