import { mkdir } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const uploadsDirectory = process.env.VERCEL
  ? join(tmpdir(), "lifelinkai-uploads")
  : fileURLToPath(new URL("../uploads", import.meta.url));

export function uploadDestination(_req, _file, callback) {
  mkdir(uploadsDirectory, { recursive: true }, (error) => {
    callback(error, uploadsDirectory);
  });
}
