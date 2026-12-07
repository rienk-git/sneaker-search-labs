import { realpathSync } from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";

// Runtime files must not be stored where Vite is allowed to serve files.
export function validateDatabasePath(path: string): string {
  if (path === ":memory:") return path;
  const absolute = resolve(path);
  let actual: string;
  try {
    actual = realpathSync(absolute);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    actual = resolve(realpathSync(dirname(absolute)), basename(absolute));
  }
  for (const directory of ["dashboard", "node_modules"]) {
    const root = realpathSync(resolve(directory));
    const rel = relative(root, actual);
    if (
      rel === "" ||
      (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel))
    ) {
      throw new Error(
        "SQLite database must be outside directories served by Vite",
      );
    }
  }
  return path;
}
