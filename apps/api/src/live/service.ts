import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, and, inArray } from "drizzle-orm";
import {
  rehearsals,
  rehearsalParticipants,
  rehearsalAnnotations,
  rehearsalSyncState,
  massPlans,
  planSlots,
  planSlotAssignments,
  memberships,
} from "../db/schema";
import { v4 as uuidv4 } from "uuid";
import { withTenant } from "../db/tenant";
import { WebSocket } from "ws";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// In-memory rehearsal rooms (in production, use Redis pub/sub)
interface RehearsalRoom {
  rehearsalId: string;
  conductorId: string | null;
  participants: Map<string, ParticipantState>;
  syncState: SyncState;
  annotations: Map<string, any[]>;
}

interface ParticipantState {
  userId: string;
  ws: WebSocket;
  role: string;
  currentPage: number;
  scoreId: string | null;
  isSynced: boolean;
  lastPing: number;
}

interface SyncState {
  conductorId: string | null;
  currentScoreId: string | null;
  currentPage: number;
  tempo: number;
  isPlaying: boolean;
  loopStart: number | null;
  loopEnd: number | null;
  lastUpdate: number;
}

const rooms = new Map<string, RehearsalRoom>();

export async function createRehearsal(
  tenantId: string,
  userId: string,
  input: any
) {
  return withTenant(tenantId, userId, async (tx) => {
    const rehearsalId = uuidv4();

    const [rehearsal] = await tx.insert(rehearsals).values({
      id: rehearsalId,
      tenantId,
      title: input.title,
      description: input.description,
      scheduledAt: new Date(input.scheduledAt),
      durationMinutes: input.durationMinutes || 90,
      planId: input.planId,
      status: "scheduled",
      createdBy: userId,
    }).returning();

    // Add creator as conductor
    await tx.insert(rehearsalParticipants).values({
      rehearsalId,
      userId,
      role: "conductor",
    });

    // Initialize sync state
    await tx.insert(rehearsalSyncState).values({
      rehearsalId,
      currentPage: 1,
      tempo: 100,
    });

    // Create room in memory
    rooms.set(rehearsalId, {
      rehearsalId,
      conductorId: userId,
      participants: new Map(),
      syncState: {
        conductorId: userId,
        currentScoreId: null,
        currentPage: 1,
        tempo: 100,
        isPlaying: false,
        loopStart: null,
        loopEnd: null,
        lastUpdate: Date.now(),
      },
      annotations: new Map(),
    });

    return rehearsal;
  });
}

export async function getRehearsal(tenantId: string, userId: string, rehearsalId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    const [rehearsal] = await tx
      .select()
      .from(rehearsals)
      .where(and(eq(rehearsals.id, rehearsalId), eq(rehearsals.tenantId, tenantId)))
      .limit(1);
    return rehearsal;
  });
}

export async function listRehearsals(tenantId: string, userId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    return tx
      .select()
      .from(rehearsals)
      .where(eq(rehearsals.tenantId, tenantId))
      .orderBy(rehearsals.scheduledAt);
  });
}

export async function updateRehearsal(
  tenantId: string,
  userId: string,
  rehearsalId: string,
  input: any
) {
  return withTenant(tenantId, userId, async (tx) => {
    const [rehearsal] = await tx
      .update(rehearsals)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(rehearsals.id, rehearsalId), eq(rehearsals.tenantId, tenantId)))
      .returning();
    return rehearsal;
  });
}

export async function deleteRehearsal(tenantId: string, userId: string, rehearsalId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    await tx.delete(rehearsals).where(and(eq(rehearsals.id, rehearsalId), eq(rehearsals.tenantId, tenantId)));
    rooms.delete(rehearsalId);
    return { success: true };
  });
}

// WebSocket handling
export function handleWebSocket(ws: WebSocket, rehearsalId: string, userId: string, role: string) {
  let room = rooms.get(rehearsalId);
  if (!room) {
    ws.close(4004, "Rehearsal not found");
    return;
  }

  // Add participant
  const participant: ParticipantState = {
    userId,
    ws,
    role,
    currentPage: 1,
    scoreId: null,
    isSynced: true,
    lastPing: Date.now(),
  };
  room.participants.set(userId, participant);

  // Send initial sync state
  ws.send(JSON.stringify({
    type: "sync",
    payload: room.syncState,
  }));

  // Send current annotations
  const annotations = room.annotations.get(`${room.syncState.currentScoreId || ""}:${room.syncState.currentPage}`) || [];
  ws.send(JSON.stringify({
    type: "annotations",
    payload: annotations,
  }));

  // Notify others
  broadcast(room, {
    type: "participant_joined",
    payload: { userId, role },
  }, userId);

  // Handle messages
  ws.on("message", (data) => {
    try {
      const message = JSON.parse(data.toString());
      handleMessage(room, userId, message);
    } catch (err) {
      console.error("WS message error:", err);
    }
  });

  ws.on("close", () => {
    room.participants.delete(userId);
    broadcast(room, {
      type: "participant_left",
      payload: { userId, role },
    });

    // Cleanup empty rooms
    if (room.participants.size === 0) {
      setTimeout(() => {
        const r = rooms.get(rehearsalId);
        if (r && r.participants.size === 0) {
          rooms.delete(rehearsalId);
        }
      }, 60000); // Keep room for 1 minute after last participant leaves
    }
  });

  // Ping/pong for connection health
  ws.on("pong", () => {
    const p = room.participants.get(userId);
    if (p) p.lastPing = Date.now();
  });
}

function handleMessage(room: RehearsalRoom, userId: string, message: any) {
  const participant = room.participants.get(userId);
  if (!participant) return;

  switch (message.type) {
    case "ping":
      participant.lastPing = Date.now();
      participant.ws.send(JSON.stringify({ type: "pong" }));
      break;

    case "page_change":
      if (participant.role !== "conductor") return;
      handlePageChange(room, message.payload);
      break;

    case "annotation":
      handleAnnotation(room, userId, message.payload);
      break;

    case "sync_request":
      handleSyncRequest(room, userId);
      break;

    case "tempo_change":
      if (participant.role !== "conductor") return;
      handleTempoChange(room, message.payload);
      break;

    case "play_pause":
      if (participant.role !== "conductor") return;
      handlePlayPause(room, message.payload);
      break;

    case "loop_set":
      if (participant.role !== "conductor") return;
      handleLoopSet(room, message.payload);
      break;

    case "score_change":
      if (participant.role !== "conductor") return;
      handleScoreChange(room, message.payload);
      break;
  }
}

function handlePageChange(room: RehearsalRoom, payload: any) {
  room.syncState.currentScoreId = payload.scoreId;
  room.syncState.currentPage = payload.pageNumber;
  room.syncState.lastUpdate = Date.now();

  broadcast(room, {
    type: "page_change",
    payload: {
      scoreId: payload.scoreId,
      pageNumber: payload.pageNumber,
    },
  });

  // Send annotations for new page
  const key = `${payload.scoreId}:${payload.pageNumber}`;
  const annotations = room.annotations.get(key) || [];
  broadcast(room, {
    type: "annotations",
    payload: annotations,
  });
}

function handleAnnotation(room: RehearsalRoom, userId: string, payload: any) {
  const key = `${payload.scoreId}:${payload.pageNumber}`;
  if (!room.annotations.has(key)) {
    room.annotations.set(key, []);
  }
  const annotation = {
    id: crypto.randomUUID(),
    ...payload,
    authorId: userId,
    timestamp: Date.now(),
  };
  room.annotations.get(key)!.push(annotation);

  // Broadcast to all except author
  broadcast(room, {
    type: "annotation",
    payload: annotation,
  }, userId);
}

function handleSyncRequest(room: RehearsalRoom, userId: string) {
  const participant = room.participants.get(userId);
  if (!participant) return;

  participant.ws.send(JSON.stringify({
    type: "sync",
    payload: room.syncState,
  }));

  const key = `${room.syncState.currentScoreId}:${room.syncState.currentPage}`;
  const annotations = room.annotations.get(key) || [];
  participant.ws.send(JSON.stringify({
    type: "annotations",
    payload: annotations,
  }));
}

function handleTempoChange(room: RehearsalRoom, payload: any) {
  room.syncState.tempo = payload.tempo;
  room.syncState.lastUpdate = Date.now();
  broadcast(room, {
    type: "tempo_change",
    payload: { tempo: payload.tempo },
  });
}

function handlePlayPause(room: RehearsalRoom, payload: any) {
  room.syncState.isPlaying = payload.isPlaying;
  room.syncState.lastUpdate = Date.now();
  broadcast(room, {
    type: "play_pause",
    payload: { isPlaying: payload.isPlaying },
  });
}

function handleLoopSet(room: RehearsalRoom, payload: any) {
  room.syncState.loopStart = payload.loopStart;
  room.syncState.loopEnd = payload.loopEnd;
  room.syncState.lastUpdate = Date.now();
  broadcast(room, {
    type: "loop_set",
    payload: {
      loopStart: payload.loopStart,
      loopEnd: payload.loopEnd,
    },
  });
}

function handleScoreChange(room: RehearsalRoom, payload: any) {
  room.syncState.currentScoreId = payload.scoreId;
  room.syncState.currentPage = 1;
  room.syncState.lastUpdate = Date.now();
  broadcast(room, {
    type: "score_change",
    payload: { scoreId: payload.scoreId },
  });
}

function broadcast(room: RehearsalRoom, message: any, excludeUserId?: string) {
  const data = JSON.stringify(message);
  for (const [userId, participant] of room.participants) {
    if (userId !== excludeUserId && participant.ws.readyState === 1) {
      participant.ws.send(data);
    }
  }
}

// Periodic health check
setInterval(() => {
  const now = Date.now();
  for (const [rehearsalId, room] of rooms) {
    for (const [userId, participant] of room.participants) {
      if (now - participant.lastPing > 30000) { // 30 second timeout
        participant.ws.close(4000, "Ping timeout");
      }
    }
  }
}, 10000);

export { rooms };