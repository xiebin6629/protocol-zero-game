/**
 * Faction - Represents the different factions in the game
 * Each node belongs to a faction which determines unit behavior and visuals
 */

// Using const object instead of enum for erasableSyntaxOnly compatibility
export const Faction = {
    /** Neutral nodes - can be captured by any player */
    NEUTRAL: 'neutral',
    /** Player-controlled faction */
    PLAYER: 'player',
    /** Enemy AI-controlled faction */
    ENEMY: 'enemy',
    /** Enemy 2 (Purple) */
    ENEMY_2: 'enemy_2',
    /** Enemy 3 (Orange) */
    ENEMY_3: 'enemy_3',
} as const;

export type Faction = typeof Faction[keyof typeof Faction];

/** Color mapping for each faction */
export const FACTION_COLORS: Record<Faction, string> = {
    [Faction.NEUTRAL]: '#556655',
    [Faction.PLAYER]: '#3366cc',
    [Faction.ENEMY]: '#cc3333',
    [Faction.ENEMY_2]: '#9933cc',
    [Faction.ENEMY_3]: '#ff8800',
};

/** Hex color to Three.js color number conversion */
export const FACTION_COLOR_HEX: Record<Faction, number> = {
    [Faction.NEUTRAL]: 0x556655,
    [Faction.PLAYER]: 0x3366cc,
    [Faction.ENEMY]: 0xcc3333,
    [Faction.ENEMY_2]: 0x9933cc,
    [Faction.ENEMY_3]: 0xff8800,
};
