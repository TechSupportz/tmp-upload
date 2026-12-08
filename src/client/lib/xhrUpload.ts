import type { ItemView } from "@/shared/drop";

export class UploadError extends Error {
  constructor(
    message: string,
    /** Network failures and 5xx are worth retrying; 4xx are not. */
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

/**
 * PUTs one file as a raw body. XHR rather than fetch because fetch can't report upload progress,
 * which is why this sits outside the Hono RPC client.
 */
export function xhrUpload(
  url: string,
  file: File,
  onProgress: (fraction: number) => void,
): { promise: Promise<ItemView>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<ItemView>((resolve, reject) => {
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("X-Filename", encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve(JSON.parse(xhr.responseText));
      let msg = "Upload failed";
      try {
        msg = JSON.parse(xhr.responseText).error ?? msg;
      } catch {}
      reject(new UploadError(msg, xhr.status >= 500 || xhr.status === 429));
    };
    xhr.onerror = () => reject(new UploadError("Connection lost", true));
    xhr.onabort = () => reject(new UploadError("Cancelled", false));
    xhr.send(file);
  });
  return { promise, abort: () => xhr.abort() };
}
