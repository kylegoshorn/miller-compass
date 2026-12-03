import type { PGlite } from "@electric-sql/pglite";
export function setupPractice(directory?: string): Promise<PGlite>;
export function register(
  db: PGlite,
  form: Record<string, string>,
): Promise<string>;
export function issueLink(
  db: PGlite,
  uid: string,
  kind: string,
): Promise<string>;
export function signIn(
  db: PGlite,
  email: string,
  password: string,
): Promise<string>;
export function resolveUser(
  db: PGlite,
  token: string,
): Promise<string | undefined>;
export function finishLink(
  db: PGlite,
  token: string,
  kind: string,
  password?: string,
): Promise<void>;
export function runRpc(
  db: PGlite,
  name: string,
  input: unknown,
  role: string,
  uid?: string,
): Promise<unknown>;
export function logout(db: PGlite, token: string): Promise<void>;
