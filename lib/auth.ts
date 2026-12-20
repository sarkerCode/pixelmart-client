import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { MongoClient, type Db } from "mongodb";

/**
 * Better Auth server instance (Next.js route handler at
 * `app/api/auth/[...all]`). Server-only: never import from client code —
 * browsers use `lib/auth-client.ts`. Secrets come from `.env.local`
 * (owner-provided locally; names in `.env.example`).
 *
 * The Mongo client is cached on globalThis for serverless reuse. The
 * database name is taken from the connection string path (same URI the
 * Express server's Mongoose models use, S3/S5); when the URI has no db
 * name it falls back to "test", Mongoose's own default, so the client
 * auth collections and the server mirror models stay in the same DB.
 */
const globalForMongo = globalThis as typeof globalThis & {
  _pixelmartMongoClient?: MongoClient;
};

function getDb(): Db {
  const uri = process.env.MONGODB_URI ?? "";
  const client =
    globalForMongo._pixelmartMongoClient ??
    (globalForMongo._pixelmartMongoClient = new MongoClient(uri));

  let dbName = "test";
  try {
    const pathname = decodeURIComponent(new URL(uri).pathname).replace(/^\//, "");
    if (pathname) dbName = pathname;
  } catch {
    // Keep the "test" fallback; driver operations will surface real errors.
  }
  return client.db(dbName);
}

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET ?? "",
  baseURL: process.env.BETTER_AUTH_URL ?? undefined,
  database: mongodbAdapter(getDb()),
  emailAndPassword: {
    enabled: true,
    // Aligns with the C6 registration rule (≥6 chars + upper + lower);
    // Better Auth otherwise defaults to a minimum length of 8.
    minPasswordLength: 6,
  },
  // Google provider activates only when both OAuth env vars are set
  // (owner provides them at the C7 gate); the login UI lands with C7 too.
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      // input:false — users can never self-assign role/status at sign-up;
      // only the server (S7 admin flows / S9 approval) changes them.
      role: {
        type: "string",
        required: false,
        defaultValue: "buyer",
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
    },
  },
  plugins: [jwt()],
});
