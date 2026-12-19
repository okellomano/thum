import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, and } from "drizzle-orm";
import { users, credentials, tenants, memberships, invites, memberRole } from "../db/schema";
import { hashPassword, verifyPassword, generateToken, hashToken } from "./crypto";
import {
  SignUpInput,
  SignInInput,
  CreateTenantInput,
  CreateInviteInput,
  AcceptInviteInput,
} from "./schema";
import { randomUUID } from "crypto";
import { withUserOnly, withTenant } from "../db/tenant";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// JWT secret should come from env
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
const JWT_EXPIRY = "15m";
const REFRESH_EXPIRY = "7d";

export interface TokenPayload {
  userId: string;
  email: string;
}

export async function signUp(input: SignUpInput) {
  const userId = randomUUID();
  const passwordHash = await hashPassword(input.password);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT bootstrap_user_and_credential($1, $2, $3, $4)", [
      userId,
      input.email.toLowerCase(),
      input.displayName,
      passwordHash,
    ]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return user[0];
}

export async function signIn(input: SignInInput) {
  const client = await pool.connect();
  try {
    const result = await client.query("SELECT * FROM find_credential_by_email($1)", [
      input.email.toLowerCase(),
    ]);

    if (result.rows.length === 0) {
      throw new Error("Invalid credentials");
    }

    const { user_id, password_hash, email, display_name } = result.rows[0];
    const valid = await verifyPassword(password_hash, input.password);

    if (!valid) {
      throw new Error("Invalid credentials");
    }

    return { id: user_id, email, displayName: display_name };
  } finally {
    client.release();
  }
}

export async function createTenant(adminUserId: string, input: CreateTenantInput) {
  const tenantId = randomUUID();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT bootstrap_tenant_and_admin($1, $2, $3, $4)", [
      tenantId,
      input.name,
      input.liturgicalTradition,
      adminUserId,
    ]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  const tenant = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  return tenant[0];
}

export async function listMemberships(userId: string) {
  return withUserOnly(userId, async (tx) => {
    return tx
      .select({
        tenantId: memberships.tenantId,
        role: memberships.role,
        tenantName: tenants.name,
        liturgicalTradition: tenants.liturgicalTradition,
      })
      .from(memberships)
      .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
      .where(eq(memberships.userId, userId));
  });
}

export async function createInvite(creatorId: string, input: CreateInviteInput) {
  // Verify creator is admin of the tenant (needs tenant context)
  const auth = await withTenant(input.tenantId, creatorId, async (tx) => {
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, input.tenantId),
          eq(memberships.userId, creatorId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to create invites for this tenant");
    }

    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresInDays = input.expiresInDays ?? 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    const [invite] = await tx
      .insert(invites)
      .values({
        tenantId: input.tenantId,
        tokenHash,
        role: input.role,
        email: input.email?.toLowerCase(),
        maxUses: input.maxUses,
        expiresAt,
        createdBy: creatorId,
      })
      .returning();

    return { invite, token };
  });

  return auth;
}

export async function acceptInvite(input: AcceptInviteInput, userId: string) {
  const tokenHash = hashToken(input.token);

  const client = await pool.connect();
  try {
    const result = await client.query("SELECT * FROM accept_invite($1, $2)", [
      tokenHash,
      userId,
    ]);

    if (result.rows.length === 0) {
      throw new Error("Invalid or expired invite");
    }

    return result.rows[0];
  } finally {
    client.release();
  }
}

export async function getUserMemberships(userId: string) {
  return listMemberships(userId);
}

// JWT utilities (to be used with fastify-jwt)
export { JWT_SECRET, JWT_EXPIRY, REFRESH_EXPIRY };