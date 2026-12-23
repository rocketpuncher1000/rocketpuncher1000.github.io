import { PALETTE } from "./palette";
import { stations, type StationId } from "./world";

export type Point = { x: number; y: number };
export type Exhibit = StationId | "aquarium";
export type FlightDeckId = "central" | "research" | "bio" | "gallery";
export type Fixture = Point & { width: number; depth: number };

type Console = Fixture & { id: StationId };
export type FlightDeck = {
  id: FlightDeckId;
  number: string;
  name: string;
  accent: string;
  consoles: Console[];
  crates: Fixture[];
};

const { accent } = PALETTE;

export const DECKS: Record<FlightDeckId, FlightDeck> = {
  central: {
    id: "central", number: "02", name: "Central Deck", accent: accent.blue,
    consoles: [
      { id: "about", x: 8.75, y: 2.4, width: 1.1, depth: .8 },
      { id: "writing", x: 2.35, y: 5.25, width: 1.05, depth: .8 },
    ],
    crates: [{ x: 10.7, y: 7.5, width: 1, depth: 1 }, { x: 2, y: 1.15, width: 1.2, depth: .77 }],
  },
  research: {
    id: "research", number: "03", name: "Research & Bridge", accent: accent.cyan,
    consoles: [
      { id: "research", x: 2.35, y: 5.25, width: 1.05, depth: .84 },
      { id: "projects", x: 8.85, y: 2.45, width: 1.35, depth: .9 },
    ],
    crates: [{ x: 10.5, y: 6.9, width: 1.25, depth: .9 }],
  },
  bio: {
    id: "bio", number: "01", name: "Hydro Bio-Dome", accent: accent.emerald,
    consoles: [
      { id: "experience", x: 8.8, y: 2.45, width: 1.05, depth: .8 },
      { id: "contact", x: 9.7, y: 6.85, width: 1.1, depth: .76 },
    ],
    crates: [{ x: 2.05, y: 1.15, width: 1.2, depth: .75 }],
  },
  gallery: {
    id: "gallery", number: "00", name: "Exhibition Hall", accent: accent.indigo,
    consoles: [
      { id: "gallery", x: 8.8, y: 2.45, width: 1.2, depth: .85 },
    ],
    crates: [],
  },
};

export const DECK_ORDER: FlightDeckId[] = ["research", "central", "bio", "gallery"];
export const ROOM_SIZE = { width: 12, depth: 9 };
export const ROOM_POSITIONS: Record<FlightDeckId, Point> = {
  central: { x: 0, y: 0 }, research: { x: 16, y: 0 },
  bio: { x: 0, y: 13 }, gallery: { x: 16, y: 13 },
};
export const HALLWAYS = [
  { x: 12, y: 3.25, width: 4, depth: 2.5 },
  { x: 12, y: 16.25, width: 4, depth: 2.5 },
  { x: 4.5, y: 9, width: 3, depth: 4 },
  { x: 20.5, y: 9, width: 3, depth: 4 },
];
export const TANK: Fixture = { x: 2.55, y: 5, width: 2.13, depth: 1.42 };
export const MISSION_COUNT = stations.length + 1;

export const stationDetails = Object.fromEntries(stations.map((station) => [station.id, station])) as Record<StationId, (typeof stations)[number]>;

export function exhibitName(id: Exhibit) {
  if (id === "aquarium") return "Contribution aquarium";
  return stationDetails[id].label.toLowerCase().replace(/^./, (initial) => initial.toUpperCase());
}

export type Pilot = Point & {
  velocity: Point;
  direction: Point;
  facing: -1 | 1;
  stride: number;
  moving: boolean;
  boost: number;
  cooldown: number;
};

const BOOST_TIME = .46;

export function createPilot(): Pilot {
  return {
    x: 5.35,
    y: 5.8,
    velocity: { x: 0, y: 0 },
    direction: { x: 1, y: 0 },
    facing: 1,
    stride: 0,
    moving: false,
    boost: 0,
    cooldown: 0,
  };
}

export const EXHIBITS: (Fixture & { id: Exhibit })[] = Object.values(DECKS).flatMap((deck) => {
  const fixtures: (Fixture & { id: Exhibit })[] = [...deck.consoles];
  if (deck.id === "bio") fixtures.push({ ...TANK, id: "aquarium" });
  return fixtures.map((fixture) => ({ ...fixture, x: fixture.x + ROOM_POSITIONS[deck.id].x, y: fixture.y + ROOM_POSITIONS[deck.id].y }));
});
const obstacles = [
  ...EXHIBITS,
  ...Object.values(DECKS).flatMap((deck) =>
    deck.crates.map((crate) => ({ ...crate, x: crate.x + ROOM_POSITIONS[deck.id].x, y: crate.y + ROOM_POSITIONS[deck.id].y })),
  ),
];

export function roomAt({ x, y }: Point): FlightDeckId | undefined {
  return DECK_ORDER.find((id) => {
    const room = ROOM_POSITIONS[id];
    return x >= room.x && x <= room.x + ROOM_SIZE.width && y >= room.y && y <= room.y + ROOM_SIZE.depth;
  });
}

export function reaches(pilot: Point, exhibit: Point & { id: Exhibit }, margin = 0) {
  return Math.hypot(pilot.x - exhibit.x, pilot.y - exhibit.y) < (exhibit.id === "aquarium" ? 2.1 : 1.75) - margin;
}

export function exhibitNear(pilot: Point): Exhibit | null {
  return EXHIBITS.find((exhibit) => reaches(pilot, exhibit))?.id ?? null;
}

export function jumpPilot(pilot: Pilot) {
  if (pilot.cooldown > 0) return;
  pilot.boost = BOOST_TIME;
  pilot.cooldown = .94;
}

export function stopPilot(pilot: Pilot) {
  pilot.velocity.x = 0;
  pilot.velocity.y = 0;
  pilot.boost = 0;
  pilot.moving = false;
}

export function pilotHeight(pilot: Pilot) {
  return pilot.boost > 0 ? Math.sin(pilot.boost / BOOST_TIME * Math.PI) * 13 : 0;
}

export function walkable(x: number, y: number) {
  const onFloor = Object.values(ROOM_POSITIONS).some((room) =>
    x >= room.x + .52 && y >= room.y + .6 && x <= room.x + 11.52 && y <= room.y + 8.57,
  ) || HALLWAYS.some((hall) => {
    const horizontal = hall.width > hall.depth;
    const marginX = horizontal ? -.64 : .24;
    const marginY = horizontal ? .24 : -.64;
    return x >= hall.x + marginX && x <= hall.x + hall.width - marginX &&
      y >= hall.y + marginY && y <= hall.y + hall.depth - marginY;
  });
  return onFloor && !obstacles.some((fixture) =>
    Math.abs(x - fixture.x) < fixture.width / 2 + .19 && Math.abs(y - fixture.y) < fixture.depth / 2 + .19,
  );
}

export function findRoute(from: Point, target: Point, exhibit?: Point & { id: Exhibit }): Point[] {
  // Search the ship’s half-tile grid. Cardinal neighbors prevent corner cutting at doorways.
  const columns = 57;
  const rows = 45;
  const index = (x: number, y: number) => y * columns + x;
  const point = (node: number) => ({ x: (node % columns) / 2, y: Math.floor(node / columns) / 2 });
  const start = index(Math.round(from.x * 2), Math.round(from.y * 2));
  const parents = new Int16Array(columns * rows).fill(-1);
  const queue = [start];
  parents[start] = start;
  let goal = -1;
  for (let i = 0; i < queue.length; i += 1) {
    const node = queue[i];
    const current = point(node);
    if (exhibit ? reaches(current, exhibit, .25) : Math.hypot(current.x - target.x, current.y - target.y) <= .52) {
      goal = node;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x * 2 + dx;
      const y = current.y * 2 + dy;
      if (x < 0 || x >= columns || y < 0 || y >= rows) continue;
      const next = index(x, y);
      if (parents[next] !== -1 || !walkable(x / 2, y / 2)) continue;
      parents[next] = node;
      queue.push(next);
    }
  }
  const route: Point[] = [];
  for (let node = goal; node !== -1 && node !== start; node = parents[node]) route.push(point(node));
  return route.reverse();
}

export function stepPilot(pilot: Pilot, input: Point, dt: number) {
  const inputLength = Math.hypot(input.x, input.y);
  if (inputLength) {
    pilot.direction.x = input.x / inputLength;
    pilot.direction.y = input.y / inputLength;
    if (input.x !== 0) pilot.facing = input.x < 0 ? -1 : 1;
  }

  const speed = inputLength ? (pilot.boost > 0 ? 5.65 : 4.8) * Math.min(1, inputLength) : 0;
  const blend = 1 - Math.exp(-(pilot.boost ? 19 : 15) * dt);
  pilot.velocity.x += (pilot.direction.x * speed - pilot.velocity.x) * blend;
  pilot.velocity.y += (pilot.direction.y * speed - pilot.velocity.y) * blend;
  if (Math.hypot(pilot.velocity.x, pilot.velocity.y) < .035) {
    pilot.velocity.x = 0;
    pilot.velocity.y = 0;
  }

  const nextX = pilot.x + (pilot.velocity.x + pilot.velocity.y) * dt * Math.SQRT1_2;
  const nextY = pilot.y + (pilot.velocity.y - pilot.velocity.x) * dt * Math.SQRT1_2;
  const distanceX = walkable(nextX, pilot.y) ? nextX - pilot.x : 0;
  pilot.x += distanceX;
  const distanceY = walkable(pilot.x, nextY) ? nextY - pilot.y : 0;
  pilot.y += distanceY;

  const distance = Math.hypot(distanceX, distanceY);
  // Drives the leg frames and 1px bob; any faster and they alias against the frame rate and flicker.
  pilot.stride += distance * 4;
  pilot.moving = distance > .001;
  pilot.boost = Math.max(0, pilot.boost - dt);
  pilot.cooldown = Math.max(0, pilot.cooldown - dt);
}
