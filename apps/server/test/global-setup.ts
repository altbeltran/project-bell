import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { startLocalDatabase } from "../../../scripts/local-postgres.ts";

declare module "vitest" {
  export interface ProvidedContext {
    appUrl: string;
    ownerUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const database = await startLocalDatabase(join(await mkdtemp(join(tmpdir(), "bell-test-")), "data"), false);
  project.provide("appUrl", database.appUrl);
  project.provide("ownerUrl", database.ownerUrl);
  return () => database.stop();
}
