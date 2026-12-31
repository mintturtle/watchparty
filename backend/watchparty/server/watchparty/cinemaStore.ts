import type { Pool } from 'pg';
import { Cinema } from './cinema.ts';
import { logHandledException } from './diagnostics.ts';

export const holdMs = 30_000;

type Saved = {
  world: ReturnType<Cinema['checkpoint']>;
  away: [string, number][];
};

// One writer per venue. Collapse intermediate poses while PostgreSQL is busy.
export class CinemaStore {
  private db: Pool;
  private writes = new Map<string, { next?: string; done: Promise<void> }>();
  constructor(db: Pool) {
    this.db = db;
  }

  async load() {
    const { rows } = await this.db.query<{
      room_id: string;
      state: Saved;
      members: { membershipId: string; isOwner: boolean }[];
    }>(`SELECT c.room_id, c.state,
      ARRAY(SELECT json_build_object('membershipId', m.id, 'isOwner', m.is_owner)
            FROM memberships m WHERE m.room_id=c.room_id AND m.left_at IS NULL
            AND m.joined_at<=c.saved_at) AS members
      FROM cinema_checkpoints c JOIN rooms r ON r.id=c.room_id WHERE r.ended_at IS NULL`);
    return rows.map(({ room_id, state, members }) => {
      const world = Cinema.restore(state.world, members);
      const away = new Map(state.away);
      const now = Date.now();
      for (const id of away.keys()) if (!world.active(id)) away.delete(id);
      for (const id of world.actors.keys()) {
        if (world.active(id) && !away.has(id)) away.set(id, now + holdMs);
      }
      return { roomId: room_id, world, away };
    });
  }

  save(room: string, world: Cinema, away: Map<string, number>, failed: () => void) {
    const next = JSON.stringify({ world: world.checkpoint(), away: [...away] });
    const running = this.writes.get(room);
    if (running) {
      running.next = next;
      return;
    }
    const job: { next?: string; done: Promise<void> } = { next, done: Promise.resolve() };
    this.writes.set(room, job);
    job.done = (async () => {
      try {
        while (job.next) {
          const value = job.next;
          job.next = undefined;
          await this.db.query(
            `INSERT INTO cinema_checkpoints(room_id,state)
             SELECT id,$2::jsonb FROM rooms WHERE id=$1 AND ended_at IS NULL
             ON CONFLICT(room_id) DO UPDATE SET state=excluded.state,saved_at=clock_timestamp()`,
            [room, value]
          );
        }
      } catch (error) {
        logHandledException('cinema.save', error);
        failed();
      } finally {
        this.writes.delete(room);
      }
    })();
  }

  async remove(room: string) {
    await this.writes.get(room)?.done;
    try {
      await this.db.query('DELETE FROM cinema_checkpoints WHERE room_id=$1', [room]);
    } catch (error) {
      logHandledException('cinema.remove', error);
    }
  }

  async flush() {
    await Promise.all([...this.writes.values()].map(job => job.done));
  }
}
