/**
 * Game Events - Centralized event type definitions
 * All game events should be defined here for type safety and consistency
 */

// Node-related events
export const NODE_EVENTS = {
    /** Fired when a node's unit count changes */
    UNITS_CHANGED: 'node:units_changed',
    /** Fired when a node is selected */
    NODE_SELECTED: 'node:selected',
    /** Fired when a node is deselected */
    NODE_DESELECTED: 'node:deselected',
    /** Fired when a node is captured by another faction */
    NODE_CAPTURED: 'node:captured',
    /** Fired when a node starts generating units */
    GENERATION_STARTED: 'node:generation_started',
    /** Fired when a node stops generating units */
    GENERATION_STOPPED: 'node:generation_stopped',
} as const;

// Protocol-related events
export const PROTOCOL_EVENTS = {
    /** Fired when a protocol is activated */
    PROTOCOL_ACTIVATED: 'protocol:activated',
    /** Fired when a protocol is deactivated */
    PROTOCOL_DEACTIVATED: 'protocol:deactivated',
    /** Fired when a protocol is upgraded */
    PROTOCOL_UPGRADED: 'protocol:upgraded',
} as const;

// Game state events
export const GAME_EVENTS = {
    /** Fired when the game starts */
    GAME_STARTED: 'game:started',
    /** Fired when the game is paused */
    GAME_PAUSED: 'game:paused',
    /** Fired when the game is resumed */
    GAME_RESUMED: 'game:resumed',
    /** Fired when the game ends */
    GAME_ENDED: 'game:ended',
    /** Fired when the game state is updated */
    STATE_UPDATED: 'game:state_updated',
} as const;

// Combat events
export const COMBAT_EVENTS = {
    /** Fired when units are sent from a node */
    UNITS_DISPATCHED: 'combat:units_dispatched',
    /** Fired when units arrive at a node */
    UNITS_ARRIVED: 'combat:units_arrived',
    /** Fired when a battle occurs */
    BATTLE_OCCURRED: 'combat:battle_occurred',
    /** Fired when a neutral node fires on a trespasser */
    NEUTRAL_DEFENSE_FIRE: 'combat:neutral_defense_fire',
    /** Fired when two units collide and destroy each other */
    UNIT_COLLISION: 'combat:unit_collision',
} as const;

// All events combined for convenience
export const EVENTS = {
    ...NODE_EVENTS,
    ...PROTOCOL_EVENTS,
    ...GAME_EVENTS,
    ...COMBAT_EVENTS,
} as const;

// Type for all event names
export type GameEventType = typeof EVENTS[keyof typeof EVENTS];
