/**
 * LevelLoader - JSON-based level loading system
 * Allows creating levels without recompiling
 */

import { useGameStore } from '../state';
import { Faction } from '../domain';
import type { NodeEntityConfig, ProtocolType } from '../domain';

/**
 * JSON Level Schema
 */
export interface LevelSchema {
    version: string;
    name: string;
    description: string;
    author?: string;
    createdAt?: string;

    // Map settings
    settings: {
        playerStartSectors: number;
        enemyStartSectors: number;
        neutralSectors: number;
        aiDifficulty: number;
    };

    // Sector definitions
    sectors: SectorDefinition[];

    // Connections between sectors
    connections: ConnectionDefinition[];
}

export interface SectorDefinition {
    id: string;
    name: string;
    position: { x: number; z: number };
    faction: Faction;
    units: number;
    maxUnits: number;
    generationRate: number;
    protocol?: 'none' | 'accelerator' | 'shield' | 'amplifier';
}

export interface ConnectionDefinition {
    source: string;
    target: string;
}

/**
 * Faction string to enum mapping
 */
const FACTION_MAP: Record<string, Faction> = {
    player: 'player' as Faction,
    enemy: 'enemy' as Faction,
    enemy_2: 'enemy_2' as Faction,
    enemy_3: 'enemy_3' as Faction,
    neutral: 'neutral' as Faction,
};

const PROTOCOL_MAP: Record<string, ProtocolType> = {
    none: 'none' as ProtocolType,
    accelerator: 'accelerator' as ProtocolType,
    shield: 'shield' as ProtocolType,
    amplifier: 'amplifier' as ProtocolType,
};

/**
 * LevelLoader class
 * Handles loading, validating, and applying level configurations
 */
export class LevelLoader {
    /**
     * Load level from JSON string
     */
    static fromJSON(jsonString: string): LevelSchema | null {
        try {
            const data = JSON.parse(jsonString);

            // Validate required fields
            if (!data.version || !data.name || !data.sectors || !data.connections) {
                console.error('[LevelLoader] Invalid level format: missing required fields');
                return null;
            }

            return data as LevelSchema;
        } catch (err) {
            console.error('[LevelLoader] Failed to parse level JSON:', err);
            return null;
        }
    }

    /**
     * Load level from URL
     */
    static async fromURL(url: string): Promise<LevelSchema | null> {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                console.error('[LevelLoader] Failed to fetch level:', response.statusText);
                return null;
            }

            const jsonString = await response.text();
            return this.fromJSON(jsonString);
        } catch (err) {
            console.error('[LevelLoader] Failed to load level from URL:', err);
            return null;
        }
    }

    /**
     * Convert level schema to node configs
     */
    static toNodeConfigs(level: LevelSchema): NodeEntityConfig[] {
        return level.sectors.map((sector) => ({
            id: sector.id,
            faction: FACTION_MAP[sector.faction] || FACTION_MAP.neutral,
            position: { x: sector.position.x, y: 0, z: sector.position.z },
            initialUnits: sector.units,
            maxUnits: sector.maxUnits,
            baseGenerationRate: sector.generationRate,
            protocol: PROTOCOL_MAP[sector.protocol || 'none'] || PROTOCOL_MAP.none,
        }));
    }

    /**
     * Apply level to game state
     */
    static applyLevel(level: LevelSchema): void {
        const { resetGame, addNode, globalMap } = useGameStore.getState();

        // Reset current game
        resetGame();

        // Add sectors
        const nodeConfigs = this.toNodeConfigs(level);
        nodeConfigs.forEach((config) => {
            addNode(config);
        });

        // Set up connections in global map
        if (globalMap) {
            // This would need global map to support dynamic connection setup
            console.log('[LevelLoader] Level applied:', level.name);
        }
    }

    /**
     * Export current game state as level JSON
     */
    static exportCurrentLevel(name: string, description: string): string {
        const { nodes, globalMap } = useGameStore.getState();

        const sectors: SectorDefinition[] = Array.from(nodes.values()).map((node) => ({
            id: node.id,
            name: node.id.replace('sector_', ''),
            position: { x: node.position.x, z: node.position.z },
            faction: node.faction as 'player' | 'enemy' | 'neutral',
            units: Math.floor(node.units),
            maxUnits: node.maxUnits,
            generationRate: node.effectiveGenerationRate,
            protocol: node.protocol as 'none' | 'accelerator' | 'shield' | 'amplifier',
        }));

        const connections: ConnectionDefinition[] = globalMap
            ? globalMap.getConnections().map((conn) => ({
                source: conn.sourceId,
                target: conn.targetId,
            }))
            : [];

        const level: LevelSchema = {
            version: '1.0.0',
            name,
            description,
            author: 'Protocol Zero Level Editor',
            createdAt: new Date().toISOString(),
            settings: {
                playerStartSectors: sectors.filter((s) => s.faction === 'player').length,
                enemyStartSectors: sectors.filter((s) => s.faction === 'enemy').length,
                neutralSectors: sectors.filter((s) => s.faction === 'neutral').length,
                aiDifficulty: 0.7,
            },
            sectors,
            connections,
        };

        return JSON.stringify(level, null, 2);
    }
}

/**
 * Sample level for testing
 */
export const SAMPLE_LEVEL: LevelSchema = {
    version: '1.0.0',
    name: 'Tutorial Level',
    description: 'A simple level for learning the game mechanics',
    settings: {
        playerStartSectors: 2,
        enemyStartSectors: 2,
        neutralSectors: 3,
        aiDifficulty: 0.5,
    },
    sectors: [
        { id: 'sector_home', name: 'Home Base', position: { x: -4, z: 0 }, faction: 'player', units: 30, maxUnits: 100, generationRate: 1.5 },
        { id: 'sector_outpost', name: 'Outpost', position: { x: -2, z: 2 }, faction: 'player', units: 15, maxUnits: 80, generationRate: 1.0 },
        { id: 'sector_neutral1', name: 'Relay A', position: { x: 0, z: 0 }, faction: 'neutral', units: 10, maxUnits: 60, generationRate: 0.5 },
        { id: 'sector_neutral2', name: 'Relay B', position: { x: 0, z: 3 }, faction: 'neutral', units: 8, maxUnits: 60, generationRate: 0.5 },
        { id: 'sector_neutral3', name: 'Relay C', position: { x: 0, z: -3 }, faction: 'neutral', units: 12, maxUnits: 60, generationRate: 0.5 },
        { id: 'sector_enemy_out', name: 'Enemy Outpost', position: { x: 2, z: -2 }, faction: 'enemy', units: 15, maxUnits: 80, generationRate: 1.0 },
        { id: 'sector_enemy_base', name: 'Enemy Base', position: { x: 4, z: 0 }, faction: 'enemy', units: 25, maxUnits: 100, generationRate: 1.2 },
    ],
    connections: [
        { source: 'sector_home', target: 'sector_outpost' },
        { source: 'sector_home', target: 'sector_neutral1' },
        { source: 'sector_outpost', target: 'sector_neutral2' },
        { source: 'sector_neutral1', target: 'sector_neutral2' },
        { source: 'sector_neutral1', target: 'sector_neutral3' },
        { source: 'sector_neutral2', target: 'sector_enemy_out' },
        { source: 'sector_neutral3', target: 'sector_enemy_out' },
        { source: 'sector_enemy_out', target: 'sector_enemy_base' },
        { source: 'sector_neutral1', target: 'sector_enemy_base' },
    ],
};
