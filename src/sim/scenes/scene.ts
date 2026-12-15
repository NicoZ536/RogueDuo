/**
 * Scene abstraction. A scene owns the room flow of one mode (hub, training, benchmark, expedition):
 * it builds layouts, spawns enemies / interactables, maintains RunState.phase and reacts to commands.
 *
 * Scene kinds are looked up in a registry — later registrations replace earlier ones, so the world agent can
 * swap in the real ExpeditionScene / HubScene with `registerScene('expedition', factory)`.
 */
import type { ExpeditionSetup, PlayerCommand, RoomLayout } from '../api';
import type { Actor, Interactable, PropEnt } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

export interface Scene {
  readonly id: string;
  /** Build the first room and initialise RunState. Players already exist (0, 1 or 2). */
  enter(): void;
  /** Called once per tick before the entity systems run. */
  step(dt: number): void;
  /** Handle a player command; return true if consumed (generic commands like 'cast' never reach scenes). */
  command?(player: number, cmd: PlayerCommand): boolean;
  /** The scene is being replaced. */
  leave?(): void;
  /** An enemy or summon died (called after triggers and death effects). */
  onActorDeath?(a: Actor, killer: Actor | null): void;
  onPropDestroyed?(prop: PropEnt, src: Actor | null): void;
  /** No player is standing anymore (co-op rules only). */
  onAllDown?(): void;
  /** An interactable was used (after its own onUse callback). */
  onInteract?(it: Interactable, player: number): void;
  /** A player joined or re-joined while the scene is running. */
  onPlayerJoined?(p: PlayerState): void;
}

/** What scenes may ask the sim facade to do. */
export interface SceneHost {
  readonly w: World;
  enterHub(): void;
  startExpedition(setup: ExpeditionSetup): void;
  enterTraining(): void;
}

export type SceneKind = 'hub' | 'training' | 'benchmark' | 'expedition';
export type SceneFactory = (host: SceneHost, arg: unknown) => Scene;

const factories = new Map<string, SceneFactory>();
/** Register (or replace) the scene implementation for a kind. arg: expedition → ExpeditionSetup, benchmark → load (number). */
export function registerScene(kind: SceneKind | string, factory: SceneFactory): void {
  factories.set(kind, factory);
}
export function getSceneFactory(kind: string): SceneFactory | undefined {
  return factories.get(kind);
}

/** Arena layout builders (BossDef.arena, challenge rooms …): id → layout. */
export type ArenaBuilder = (w: World, seed: number, roomId: number) => RoomLayout;
const arenas = new Map<string, ArenaBuilder>();
export function registerArena(id: string, builder: ArenaBuilder): void {
  arenas.set(id, builder);
}
export function getArena(id: string): ArenaBuilder | undefined {
  return arenas.get(id);
}

/** Placeholder scene used before the first real scene is entered. */
export const NULL_SCENE: Scene = {
  id: 'none',
  enter(): void {},
  step(): void {},
};
