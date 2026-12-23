import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, FileText, Map as MapIcon, Maximize, Minimize, Tag, Users, X, Zap } from "lucide-react";
import CrewDialog, { type CrewView } from "../components/CrewDialog";
import { RocketStationContent } from "../components/RocketInfoPanel";
import { createPilot, DECKS, EXHIBITS, exhibitName, exhibitNear, findRoute, jumpPilot, MISSION_COUNT, pilotHeight, reaches, roomAt, stepPilot, stopPilot, type Exhibit, type FlightDeckId, type Point } from "../game/flightDeck";
import { createCrew, crewNear, RELATION_COLORS, stepCrew, type Npc } from "../game/crew";
import { PALETTE } from "../game/palette";
import { characterAt, createRoomRenderer, exhibitAt, project, ROOM_VIEW, screenPoint, worldFromScreen, type Camera } from "../game/room";
import { setPageSeo } from "../lib/seo";
import { GITHUB_LOGIN, loadCrew, type Crew } from "../lib/githubCrew";
import { useMediaQuery } from "../lib/useMediaQuery";
import "../components/RocketStation.css";
import "./RocketPuncher.css";

const ContributionGrass = lazy(() => import("../components/ContributionGrass"));
const directions = [
  { keys: ["arrowup", "w"], x: 0, y: -1 },
  { keys: ["arrowleft", "a"], x: -1, y: 0 },
  { keys: ["arrowdown", "s"], x: 0, y: 1 },
  { keys: ["arrowright", "d"], x: 1, y: 0 },
];
type Direction = (typeof directions)[number];
type Selection = NonNullable<ReturnType<typeof exhibitAt>>;
type Route = { points: Point[]; exhibit?: Selection; idle: number };
type Touch = { start: Point; point: Point; dragging: boolean };
const FOLLOW_ZOOM = 1;
const OVERVIEW_ZOOM = .51;
const MIN_ZOOM = .42;
const MAX_ZOOM = 2.1;
const PILOT_CAMERA_HEIGHT = 13;
const NEAR_PILL_DISTANCE = 1.7;
// How far dragging can carry the view: the ship's extent in canvas pixels.
const PAN_BOUNDS = { left: -137, right: 563, top: 50, bottom: 470 };
const MAP_CENTER: Point = { x: 213, y: 248 };
const LOG_ORDER = EXHIBITS.map((exhibit) => exhibit.id);
const LOG_DECK = Object.fromEntries(LOG_ORDER.map((id) => [id, (Object.keys(DECKS) as FlightDeckId[]).find((deckId) => id === "aquarium" ? deckId === "bio" : DECKS[deckId].consoles.some((station) => station.id === id))!])) as Record<Exhibit, FlightDeckId>;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

// Keeps the dragged offset from pushing the view's center off the ship.
function limitPan(view: Camera, base: Point) {
  view.x = clamp(base.x + view.x, PAN_BOUNDS.left, PAN_BOUNDS.right) - base.x;
  view.y = clamp(base.y + view.y, PAN_BOUNDS.top, PAN_BOUNDS.bottom) - base.y;
}

export default function RocketPuncher() {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pilot = useRef(createPilot());
  const camera = useRef<Camera>({ ...project(pilot.current.x, pilot.current.y, PILOT_CAMERA_HEIGHT), zoom: FOLLOW_ZOOM });
  const zoomView = useRef<Camera>({ x: 0, y: 0, zoom: FOLLOW_ZOOM });
  const overview = useRef(false);
  const touches = useRef(new Map<number, Touch>());
  const suppressClick = useRef(false);
  const held = useRef(new Map<string, Direction>());
  const visited = useRef(new Set<Exhibit>());
  const currentExhibit = useRef<Exhibit | null>(null);
  const currentRoom = useRef<FlightDeckId | undefined>("central");
  const route = useRef<Route | null>(null);
  const wake = useRef(() => {});
  const returnFocus = useRef<HTMLElement | null>(null);
  const activePanel = useRef<Exhibit | "crew" | null>(null);
  const npcs = useRef<Npc[]>([]);
  const pillLayer = useRef<HTMLDivElement>(null);
  const hoverLogin = useRef<string | null>(null);
  const showNames = useRef(true);
  const [crew, setCrew] = useState<Crew | null>(null);
  const [crewFailed, setCrewFailed] = useState(false);
  const [crewView, setCrewView] = useState<CrewView | null>(null);
  const [deck, setDeck] = useState<FlightDeckId | undefined>("central");
  const [mapOpen, setMapOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [near, setNear] = useState<Exhibit | null>(null);
  const [panel, setPanel] = useState<Exhibit | null>(null);
  const [logs, setLogs] = useState(0);
  const [logsOpen, setLogsOpen] = useState(false);
  const [names, setNames] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  useLayoutEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
  }, [panel]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setPageSeo({
      title: "Rocket Puncher | Flight Deck",
      description: "Explore a connected pixel-art spacecraft in 2.5D and recover Rocket Puncher’s mission logs.",
      path: "/rocket-puncher",
    });
    window.scrollTo({ top: 0, behavior: "instant" });
    const onFullscreen = () => setFullscreen(document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  useEffect(() => {
    let live = true;
    loadCrew().then((data) => {
      if (!live) return;
      npcs.current = createCrew(data.members);
      setCrew(data);
      wake.current();
    }, () => live && setCrewFailed(true));
    return () => { live = false; };
  }, []);

  // Freezes the ship while a dialog is open and remembers where focus was.
  const pause = useCallback((id: Exhibit | "crew") => {
    if (activePanel.current) return false;
    activePanel.current = id;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    route.current = null;
    held.current.clear();
    stopPilot(pilot.current);
    wake.current();
    return true;
  }, []);

  const resume = useCallback(() => {
    activePanel.current = null;
    returnFocus.current?.focus({ preventScroll: true });
    returnFocus.current = null;
    wake.current();
  }, []);

  const openCrew = useCallback((view: CrewView) => {
    if (pause("crew")) {
      setLogsOpen(false);
      setCrewView(view);
    }
  }, [pause]);

  const openPanel = useCallback((id: Exhibit) => {
    if (!pause(id)) return;
    if (!visited.current.has(id)) {
      visited.current.add(id);
      setLogs(visited.current.size);
      setToast(`Log ${visited.current.size} of ${MISSION_COUNT} recorded`);
    }
    setLogsOpen(false);
    setPanel(id);
  }, [pause]);

  const cameraBase = useCallback(() => overview.current ? MAP_CENTER : project(pilot.current.x, pilot.current.y, PILOT_CAMERA_HEIGHT), []);

  // Drops any dragged offset so the camera returns to the pilot when they're sent somewhere.
  const recenter = useCallback(() => {
    if (overview.current) return;
    zoomView.current.x = 0;
    zoomView.current.y = 0;
  }, []);

  // Moves the view with a drag, given in screen pixels, so the ship stays under the finger or cursor.
  const panBy = useCallback((dx: number, dy: number) => {
    const scene = canvas.current;
    if (!scene || activePanel.current) return;
    const view = zoomView.current;
    const scale = scene.width / scene.getBoundingClientRect().width / view.zoom;
    view.x -= dx * scale;
    view.y -= dy * scale;
    limitPan(view, cameraBase());
    wake.current();
  }, [cameraBase]);

  const zoomAt = useCallback((factor: number, center: Point) => {
    const scene = canvas.current;
    if (!scene || activePanel.current) return;
    const view = zoomView.current;
    const zoom = clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (zoom === view.zoom) return;
    if (overview.current) {
      const bounds = scene.getBoundingClientRect();
      const anchorX = ((center.x - bounds.left) / bounds.width - .5) * scene.width;
      const anchorY = ((center.y - bounds.top) / bounds.height - .5) * scene.height;
      const offset = 1 / view.zoom - 1 / zoom;
      view.x += anchorX * offset;
      view.y += anchorY * offset;
      limitPan(view, MAP_CENTER);
    }
    view.zoom = zoom;
    wake.current();
  }, []);

  useLayoutEffect(() => {
    const scene = canvas.current;
    const context = scene?.getContext("2d", { alpha: false });
    if (!scene || !context) return;
    const render = createRoomRenderer(context);
    let frame: number | null = null;
    let previous: number | null = null;
    let elapsed = 0;

    function schedule() {
      if (frame === null && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function resize() {
      if (!scene) return;
      const { width, height } = scene.getBoundingClientRect();
      const scale = Math.min(width / ROOM_VIEW.width, height / ROOM_VIEW.height);
      if (!scale) return;
      const nextWidth = Math.round(width / scale);
      const nextHeight = Math.round(height / scale);
      if (scene.width !== nextWidth) scene.width = nextWidth;
      if (scene.height !== nextHeight) scene.height = nextHeight;
      schedule();
    }

    const pills = new Map<string, HTMLElement>();
    function pill(key: string, text: string, color: string, you = false) {
      let element = pills.get(key);
      if (!element) {
        element = document.createElement("div");
        element.className = you ? "flight-deck-pill flight-deck-pill-you" : "flight-deck-pill";
        const dot = document.createElement("i");
        dot.style.background = color;
        element.append(dot, text);
        pillLayer.current?.appendChild(element);
        pills.set(key, element);
      }
      return element;
    }

    // Name pills are DOM, not canvas: crisp text at any zoom, and only crew near the pilot or under the cursor show one.
    function placePills(player: Point) {
      if (!scene || !pillLayer.current) return;
      const scale = scene.clientWidth / scene.width;
      const view = { width: scene.width, height: scene.height };
      const place = (element: HTMLElement, foot: Point, lift: number) => {
        const spot = screenPoint(foot, lift, camera.current, view);
        element.style.transform = `translate3d(${Math.round(spot.x * scale)}px, ${Math.round(spot.y * scale)}px, 0) translate(-50%, -100%)`;
      };
      // With Names on, every crew member is labelled at any zoom; with it off only nearby or hovered crew are.
      const everyone = showNames.current;
      const readable = everyone || camera.current.zoom >= .64;
      const you = pill("you", GITHUB_LOGIN, PALETTE.accent.amber, true);
      you.classList.toggle("on", readable);
      if (readable) place(you, project(player.x, player.y), 24 + pilotHeight(pilot.current));
      for (const npc of npcs.current) {
        const on = readable && (everyone || hoverLogin.current === npc.login || Math.hypot(npc.x - player.x, npc.y - player.y) < NEAR_PILL_DISTANCE);
        const element = pill(npc.login, npc.login, RELATION_COLORS[npc.relation]);
        element.classList.toggle("on", on);
        if (on) place(element, project(npc.x, npc.y), 23);
      }
    }

    function tick(now: number) {
      frame = null;
      const dt = previous === null ? 1 / 60 : Math.min((now - previous) / 1000, .034);
      previous = now;
      elapsed += dt * 1000;
      const player = pilot.current;
      const input: Point = { x: 0, y: 0 };
      for (const direction of new Set(held.current.values())) {
        input.x += direction.x;
        input.y += direction.y;
      }
      const walking = route.current;
      if (walking && !activePanel.current) {
        if (walking.exhibit && reaches(player, walking.exhibit)) {
          openPanel(walking.exhibit.id);
        } else {
          let waypoint = walking.points[0];
          if (waypoint && Math.hypot(waypoint.x - player.x, waypoint.y - player.y) < .13) {
            walking.points.shift();
            waypoint = walking.points[0];
          }
          if (waypoint) {
            const dx = waypoint.x - player.x;
            const dy = waypoint.y - player.y;
            input.x = (dx - dy) * 4;
            input.y = (dx + dy) * 4;
            walking.idle = player.moving ? 0 : walking.idle + dt;
            if (walking.idle > .9) route.current = null;
          } else {
            route.current = null;
          }
        }
      }
      if (!activePanel.current) {
        const from = project(player.x, player.y);
        stepPilot(player, input, dt);
        // Carry the camera by the pilot's exact pixel step. Easing toward a moving pilot rounds the two out of sync,
        // which shakes the sprite by a pixel; the easing below is left for zoom and map transitions.
        if (!overview.current) {
          const to = project(player.x, player.y);
          camera.current.x += to.x - from.x;
          camera.current.y += to.y - from.y;
        }
        if (!reducedMotion) stepCrew(npcs.current, player, dt);
      }

      const nextRoom = roomAt(player);
      if (nextRoom !== currentRoom.current) {
        currentRoom.current = nextRoom;
        setDeck(nextRoom);
      }
      const next = exhibitNear(player);
      if (next !== currentExhibit.current) {
        currentExhibit.current = next;
        setNear(next);
      }

      const view = zoomView.current;
      const base = cameraBase();
      // Whole pixels only, for the same reason the camera steps with the pilot.
      const aim = { x: base.x + Math.round(view.x), y: base.y + Math.round(view.y) };
      const dragging = [...touches.current.values()].some((touch) => touch.dragging);
      const blend = reducedMotion || dragging ? 1 : 1 - Math.exp(-dt * 9);
      camera.current.x += (aim.x - camera.current.x) * blend;
      camera.current.y += (aim.y - camera.current.y) * blend;
      camera.current.zoom += (view.zoom - camera.current.zoom) * blend;
      // Land on the exact target so a leftover fraction can't flip the renderer's rounding.
      if (Math.abs(aim.x - camera.current.x) < .05) camera.current.x = aim.x;
      if (Math.abs(aim.y - camera.current.y) < .05) camera.current.y = aim.y;
      const destination = route.current?.points.at(-1) ?? null;
      render({ pilot: player, camera: camera.current, near: next, visited: visited.current, elapsed, target: destination, reduceMotion: reducedMotion, crew: npcs.current });
      placePills(player);

      if (!reducedMotion || held.current.size || player.moving || (!activePanel.current && player.cooldown > 0) || route.current) schedule();
      else previous = null;
    }

    function pauseMovement() {
      held.current.clear();
      touches.current.clear();
      route.current = null;
      stopPilot(pilot.current);
    }

    function onVisibility() {
      if (document.hidden) {
        pauseMovement();
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        previous = null;
      } else schedule();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || activePanel.current || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable], [role='textbox']")) return;
      const key = event.key.toLowerCase();
      const direction = directions.find(({ keys }) => keys.includes(key));
      if (direction) {
        event.preventDefault();
        route.current = null;
        if (!event.repeat) recenter();
        held.current.set(key, direction);
        schedule();
      } else if (!target?.closest("a, button") && (key === "enter" || key === "e" || key === " ")) {
        event.preventDefault();
        if (event.repeat) return;
        if (key === " ") jumpPilot(pilot.current);
        else {
          const exhibit = exhibitNear(pilot.current);
          const neighbor = crewNear(npcs.current, pilot.current);
          if (exhibit) openPanel(exhibit);
          else if (neighbor) openCrew({ login: neighbor.login });
        }
        schedule();
      }
    }

    const onKeyUp = (event: KeyboardEvent) => held.current.delete(event.key.toLowerCase());
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY || activePanel.current) return;
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scene.clientHeight : 1);
      zoomAt(Math.exp(-clamp(pixels, -160, 160) * .0025), { x: event.clientX, y: event.clientY });
    };
    wake.current = schedule;
    const observer = new ResizeObserver(resize);
    observer.observe(scene);
    scene.addEventListener("wheel", onWheel, { passive: false });
    resize();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", pauseMovement);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      scene.removeEventListener("wheel", onWheel);
      if (frame !== null) cancelAnimationFrame(frame);
      wake.current = () => {};
      pills.forEach((element) => element.remove());
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", pauseMovement);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cameraBase, openCrew, openPanel, recenter, reducedMotion, zoomAt]);

  function startTouch(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!touches.current.size) suppressClick.current = false;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const point = { x: event.clientX, y: event.clientY };
    touches.current.set(event.pointerId, { start: point, point, dragging: false });
    event.currentTarget.setPointerCapture(event.pointerId);
    if (touches.current.size > 1) {
      suppressClick.current = true;
      touches.current.forEach((touch) => { touch.dragging = true; });
    }
  }

  function moveTouch(event: ReactPointerEvent<HTMLCanvasElement>) {
    const touch = touches.current.get(event.pointerId);
    if (!touch) return;
    const [first, second] = touches.current.values();
    const before = second ? Math.hypot(first.point.x - second.point.x, first.point.y - second.point.y) : 0;
    const last = touch.point;
    touch.point = { x: event.clientX, y: event.clientY };
    // A little wobble is still a click or tap; past that it's a drag.
    const slop = event.pointerType === "mouse" ? 5 : 12;
    if (!touch.dragging && Math.hypot(touch.point.x - touch.start.x, touch.point.y - touch.start.y) > slop) {
      touch.dragging = true;
      suppressClick.current = true;
    }
    if (!touch.dragging) return;
    // With two fingers the view follows their midpoint, which moves half as far as the one finger did.
    const share = second ? .5 : 1;
    panBy((touch.point.x - last.x) * share, (touch.point.y - last.y) * share);
    if (before < 8 || !second) return;
    const after = Math.hypot(first.point.x - second.point.x, first.point.y - second.point.y);
    if (after < 8) return;
    zoomAt(after / before, {
      x: (first.point.x + second.point.x) / 2,
      y: (first.point.y + second.point.y) / 2,
    });
  }

  function endTouch(event: ReactPointerEvent<HTMLCanvasElement>) {
    touches.current.delete(event.pointerId);
  }

  function scenePoint(scene: HTMLCanvasElement, clientX: number, clientY: number): Point {
    const bounds = scene.getBoundingClientRect();
    return {
      x: (clientX - bounds.left) * scene.width / bounds.width,
      y: (clientY - bounds.top) * scene.height / bounds.height,
    };
  }

  // Walks the pilot to a log from the Logs list; the dialog opens on arrival.
  function goToLog(id: Exhibit) {
    const exhibit = EXHIBITS.find((item) => item.id === id);
    if (!exhibit) return;
    setLogsOpen(false);
    if (reaches(pilot.current, exhibit)) {
      openPanel(id);
      return;
    }
    const points = findRoute(pilot.current, exhibit, exhibit);
    held.current.clear();
    stopPilot(pilot.current);
    route.current = points.length ? { points, exhibit, idle: 0 } : null;
    recenter();
    wake.current();
  }

  function loginAt(scene: HTMLCanvasElement, point: Point) {
    const characters = [{ ...pilot.current, login: GITHUB_LOGIN }, ...npcs.current];
    return characterAt(characters, point, camera.current, scene)?.login;
  }

  function selectAt(clientX: number, clientY: number) {
    const scene = canvas.current;
    if (!scene) return;
    const point = scenePoint(scene, clientX, clientY);
    const login = loginAt(scene, point);
    if (login) {
      openCrew({ login });
      return;
    }
    const exhibit = exhibitAt(point, camera.current, scene);
    if (exhibit && reaches(pilot.current, exhibit)) {
      openPanel(exhibit.id);
      return;
    }
    const goal = exhibit ?? worldFromScreen(point, camera.current, scene);
    const points = findRoute(pilot.current, goal, exhibit);
    held.current.clear();
    stopPilot(pilot.current);
    route.current = points.length ? { points, exhibit, idle: 0 } : null;
    recenter();
    wake.current();
  }

  const objective = near ? `${exhibitName(near)} within reach.`
    : logs === MISSION_COUNT ? "All mission logs recovered."
    : "Follow the hallways to discover the ship’s rooms and terminals.";

  const ramp = deck ? PALETTE.deckRamps[deck] : PALETTE.deckRamps.central;
  const deckStyle = { "--deck-dark": ramp[0], "--deck": ramp[1], "--deck-light": ramp[2] } as CSSProperties;
  const unread = (id: Exhibit) => !visited.current.has(id);
  const promptLabel = near ? `${visited.current.has(near) ? "Read again" : "Read log"} · ${exhibitName(near)}` : "";

  return (
    <main className="flight-deck" ref={stage} style={deckStyle}>
      <header className="flight-deck-top">
        <Link to="/"><ArrowLeft size={16} aria-hidden="true" /> Back to portfolio</Link>
        <h1><i aria-hidden="true" />Rocket Puncher</h1>
      </header>
      <div className="flight-deck-main">
        <div className="flight-deck-frame">
          <div className="flight-deck-hud">
            <div className="flight-deck-id">
              <span className="flight-deck-num" aria-hidden="true">{deck ? DECKS[deck].number : "--"}</span>
              <div>
                <strong>{deck ? DECKS[deck].name : "Connecting corridor"}</strong>
                <p className="flight-deck-objective" role="status">{objective}</p>
              </div>
            </div>
            <div className="flight-deck-hud-actions">
              <button type="button" className="flight-deck-button" aria-expanded={logsOpen} aria-controls="flight-deck-logs" onClick={(event) => {
                if (event.detail) event.currentTarget.blur();
                setLogsOpen((open) => !open);
              }}>
                <FileText size={16} aria-hidden="true" /> <span className="flight-deck-label">Logs</span> <b>{logs}/{MISSION_COUNT}</b>
              </button>
              <button type="button" className="flight-deck-button" onClick={(event) => {
                if (event.detail) event.currentTarget.blur();
                openCrew("roster");
              }}>
                <Users size={16} aria-hidden="true" /> <span className="flight-deck-label">Crew</span>{crew && <b>{crew.members.length}</b>}
              </button>
              <button type="button" className="flight-deck-button" aria-pressed={names} onClick={(event) => {
                showNames.current = !showNames.current;
                setNames(showNames.current);
                if (event.detail) event.currentTarget.blur();
                wake.current();
              }}>
                <Tag size={16} aria-hidden="true" /> <span className="flight-deck-label">Names</span>
              </button>
              <button type="button" className="flight-deck-button" aria-pressed={mapOpen} onClick={(event) => {
                overview.current = !overview.current;
                zoomView.current = { x: 0, y: 0, zoom: overview.current ? OVERVIEW_ZOOM : FOLLOW_ZOOM };
                setMapOpen(overview.current);
                if (event.detail) event.currentTarget.blur();
                wake.current();
              }}>
                <MapIcon size={17} aria-hidden="true" /> <span className="flight-deck-label">{mapOpen ? "Follow pilot" : "Ship map"}</span>
              </button>
              {document.fullscreenEnabled && (
                <button type="button" className="flight-deck-button" aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"} onClick={(event) => {
                  if (event.detail) event.currentTarget.blur();
                  const toggle = fullscreen ? document.exitFullscreen() : stage.current?.requestFullscreen();
                  void toggle?.catch(() => { /* The game can already fill the browser viewport. */ });
                }}>
                  {fullscreen ? <Minimize size={16} aria-hidden="true" /> : <Maximize size={16} aria-hidden="true" />}
                </button>
              )}
            </div>
          </div>
          <div className="flight-deck-scene">
          <canvas
            ref={canvas}
            className="flight-deck-canvas"
            width={ROOM_VIEW.width}
            height={ROOM_VIEW.height}
            aria-label="Interactive spacecraft map"
            aria-describedby="flight-deck-controls"
            onPointerDown={(event) => {
              setLogsOpen(false);
              startTouch(event);
            }}
            onPointerMove={(event) => {
              moveTouch(event);
              if (event.pointerType === "mouse") {
                const scene = event.currentTarget;
                const login = loginAt(scene, scenePoint(scene, event.clientX, event.clientY));
                scene.style.cursor = touches.current.get(event.pointerId)?.dragging ? "grabbing" : login ? "pointer" : "";
                if ((login ?? null) !== hoverLogin.current) {
                  hoverLogin.current = login ?? null;
                  wake.current();
                }
              }
            }}
            onPointerLeave={() => {
              if (hoverLogin.current) {
                hoverLogin.current = null;
                wake.current();
              }
            }}
            onPointerUp={(event) => {
              endTouch(event);
              event.currentTarget.style.cursor = "";
            }}
            onPointerCancel={endTouch}
            onLostPointerCapture={endTouch}
            onClick={(event) => {
              if (!suppressClick.current) selectAt(event.clientX, event.clientY);
            }}
          >
            Your browser needs Canvas to play. <Link to="/#projects">Browse selected work.</Link>
          </canvas>
          <div className="flight-deck-pills" ref={pillLayer} aria-hidden="true" />
          <div className="flight-deck-crt" aria-hidden="true" />
          {logsOpen && (
            <div className="flight-deck-logs" id="flight-deck-logs" role="group" aria-label="Mission logs" onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                setLogsOpen(false);
              }
            }}>
              <h2>Mission logs</h2>
              <ul>
                {LOG_ORDER.map((id) => (
                  <li key={id}>
                    <button type="button" onClick={() => goToLog(id)}>
                      <i style={{ background: PALETTE.deckRamps[LOG_DECK[id]][1] }} aria-hidden="true" />
                      {exhibitName(id)}
                      <small className={unread(id) ? undefined : "flight-deck-read"}>{unread(id) ? `Deck ${DECKS[LOG_DECK[id]].number}` : "Read"}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {near && !panel && !crewView && (
            <button type="button" className="flight-deck-prompt" onClick={() => openPanel(near)}>
              <kbd aria-hidden="true">E</kbd>{promptLabel}
            </button>
          )}
          <p className="flight-deck-toast" role="status">{toast}</p>
          <div className="flight-deck-touch-actions">
            <button type="button" className="flight-deck-button" onClick={(event) => {
              if (event.detail) event.currentTarget.blur();
              jumpPilot(pilot.current);
              wake.current();
            }}>
              <Zap size={15} aria-hidden="true" /> Jump
            </button>
          </div>
          </div>
        </div>
      </div>
      <p id="flight-deck-controls" className="sr-only">Drag to look around. Scroll or pinch to zoom. Tap or click to move, or select a character to see their ID card. WASD or arrows move, Space jumps, and Enter opens a nearby terminal or crew ID. The Crew button lists everyone.</p>

      <dialog
        ref={dialog}
        className="flight-deck-dialog"
        aria-labelledby="flight-deck-exhibit"
        style={{ "--rp-station-accent": deck ? DECKS[deck].accent : "#60a5fa" } as CSSProperties}
        onClose={() => {
          setPanel(null);
          resume();
        }}
      >
        {panel && (
          <>
            <header>
              <h2 id="flight-deck-exhibit">{exhibitName(panel)}</h2>
              <button className="flight-deck-button" type="button" aria-label="Close exhibit" onClick={() => dialog.current?.close()}><X size={20} /></button>
            </header>
            {panel === "aquarium" ? (
              <Suspense fallback={<p role="status">Loading the contribution aquarium…</p>}>
                <ContributionGrass />
              </Suspense>
            ) : <RocketStationContent stationId={panel} />}
          </>
        )}
      </dialog>

      {crewView && (
        <CrewDialog view={crewView} crew={crew} failed={crewFailed} onSelect={setCrewView} onClose={() => {
          setCrewView(null);
          resume();
        }} />
      )}
    </main>
  );
}
