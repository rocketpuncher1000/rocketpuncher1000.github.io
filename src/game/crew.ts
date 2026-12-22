import type { CrewMember, Relation } from "../lib/githubCrew";
import { findRoute, ROOM_POSITIONS, ROOM_SIZE, walkable, type FlightDeckId, type Point } from "./flightDeck";
import { CREW_SUITS, PALETTE, type SuitName } from "./palette";

export type Npc = CrewMember & Point & {
  room: FlightDeckId;
  route: Point[];
  wait: number;
  facing: -1 | 1;
  /** Walking away from the camera, so the sprite shows its back. */
  back: boolean;
  moving: boolean;
  stride: number;
  seed: number;
};

export const RELATION_COLORS: Record<Relation, string> = {
  mutual: PALETTE.accent.lime,
  follower: PALETTE.accent.amber,
  following: PALETTE.accent.indigo,
};

const ROOMS: FlightDeckId[] = ["central", "bio", "research", "gallery"];
const MAX_CREW = 40;
const WALK_SPEED = 1.3;
const GREET_DISTANCE = 1.3;

/** Crew are quiet palette swaps. Relation shows on the name pill, never on the suit. */
export function crewSuit({ seed }: Pick<Npc, "seed">): SuitName {
  return CREW_SUITS[seed % CREW_SUITS.length];
}

export function crewSeed(login: string) {
  return [...login].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7);
}

// A random spot on the same half-tile grid that route finding uses.
function randomSpot(room: FlightDeckId): Point {
  const origin = ROOM_POSITIONS[room];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const x = origin.x + Math.round(Math.random() * ROOM_SIZE.width * 2) / 2;
    const y = origin.y + Math.round(Math.random() * ROOM_SIZE.depth * 2) / 2;
    if (walkable(x, y)) return { x, y };
  }
  return { x: origin.x + 6, y: origin.y + 7 };
}

export function createCrew(members: CrewMember[]): Npc[] {
  return members.slice(0, MAX_CREW).map((member, index) => {
    const room = ROOMS[index % ROOMS.length];
    const seed = crewSeed(member.login);
    return { ...member, ...randomSpot(room), room, route: [], wait: Math.random() * 3, facing: seed % 2 ? 1 : -1, back: false, moving: false, stride: 0, seed };
  });
}

export function crewNear(crew: Npc[], point: Point): Npc | undefined {
  const distance = (npc: Npc) => Math.hypot(npc.x - point.x, npc.y - point.y);
  return crew.filter((npc) => distance(npc) < GREET_DISTANCE).sort((a, b) => distance(a) - distance(b))[0];
}

export function stepCrew(crew: Npc[], pilot: Point, dt: number) {
  for (const npc of crew) {
    npc.moving = false;
    // Stop and turn toward a visiting pilot, which also makes them easier to click.
    if (Math.hypot(npc.x - pilot.x, npc.y - pilot.y) < GREET_DISTANCE) {
      npc.facing = pilot.x - pilot.y < npc.x - npc.y ? -1 : 1;
      npc.back = pilot.x + pilot.y < npc.x + npc.y;
      continue;
    }
    if (npc.wait > 0) {
      npc.wait -= dt;
      continue;
    }
    const waypoint = npc.route[0];
    if (!waypoint) {
      npc.route = findRoute(npc, randomSpot(npc.room));
      npc.wait = npc.route.length ? 0 : 1;
      continue;
    }
    const dx = waypoint.x - npc.x;
    const dy = waypoint.y - npc.y;
    const distance = Math.hypot(dx, dy);
    const step = Math.min(distance, WALK_SPEED * dt);
    if (distance) {
      npc.x += dx / distance * step;
      npc.y += dy / distance * step;
      if (dx !== dy) npc.facing = dx < dy ? -1 : 1;
      if (dx !== -dy) npc.back = dx + dy < 0;
    }
    npc.moving = true;
    npc.stride += step * 10;
    if (distance - step < .01) {
      npc.route.shift();
      if (!npc.route.length) npc.wait = 1 + Math.random() * 4;
    }
  }
}
