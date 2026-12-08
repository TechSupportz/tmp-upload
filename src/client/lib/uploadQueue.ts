import { Effect, Fiber, Schedule } from "effect";
import type { ItemView } from "@/shared/drop";
import { UploadError, xhrUpload } from "./xhrUpload";

export interface QueuedFile {
  key: string;
  file: File;
}

export type UploadEvent =
  | { key: string; type: "progress"; progress: number }
  | { key: string; type: "done"; item: ItemView }
  | { key: string; type: "failed"; error: string };

const CONCURRENCY = 3;

/** One file: XHR wrapped so interruption aborts the request. */
const uploadOne = (url: string, f: QueuedFile, emit: (e: UploadEvent) => void) =>
  Effect.async<ItemView, UploadError>((resume) => {
    const { promise, abort } = xhrUpload(url, f.file, (p) => emit({ key: f.key, type: "progress", progress: p }));
    promise.then(
      (item) => resume(Effect.succeed(item)),
      (e) => resume(Effect.fail(e instanceof UploadError ? e : new UploadError(String(e), true))),
    );
    return Effect.sync(abort);
  }).pipe(
    Effect.retry({
      schedule: Schedule.exponential("500 millis"),
      times: 2,
      while: (e) => e.retryable,
    }),
    Effect.tap((item) => Effect.sync(() => emit({ key: f.key, type: "done", item }))),
    Effect.tapError((e) => Effect.sync(() => emit({ key: f.key, type: "failed", error: e.message }))),
    Effect.either,
  );

/**
 * Uploads files 3 at a time, retrying transient failures. A failed file doesn't stop the others.
 * `cancel` interrupts everything in flight.
 */
export function runUploads(files: QueuedFile[], urlFor: (f: QueuedFile) => string, emit: (e: UploadEvent) => void) {
  const fiber = Effect.runFork(
    Effect.forEach(files, (f) => uploadOne(urlFor(f), f, emit), { concurrency: CONCURRENCY }).pipe(
      Effect.map((results) => ({
        ok: results.filter((r) => r._tag === "Right").length,
        failed: results.filter((r) => r._tag === "Left").length,
      })),
    ),
  );
  return {
    done: Effect.runPromise(Fiber.join(fiber)),
    cancel: () => Effect.runFork(Fiber.interrupt(fiber)),
  };
}
