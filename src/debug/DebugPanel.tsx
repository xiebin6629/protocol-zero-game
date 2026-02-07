/**
 * DebugPanel - Developer tools using Leva
 * Allows real-time adjustment of game parameters
 */

import { useControls, folder, button } from 'leva';
import { useGameStore } from '../state';
import { Faction } from '../domain';

interface DebugConfig {
    // Protocol multipliers
    acceleratorSpeed: number;
    acceleratorAttack: number;
    shieldDefense: number;
    amplifierAttack: number;

    // AI settings
    aiDifficulty: number;
    aiUpdateInterval: number;

    // Debug modes
    godMode: boolean;
    showConnections: boolean;
    showFPS: boolean;

    // Audio
    audioEnabled: boolean;
    audioVolume: number;
}

const defaultConfig: DebugConfig = {
    acceleratorSpeed: 1.5,
    acceleratorAttack: 0.9,
    shieldDefense: 1.8,
    amplifierAttack: 1.6,
    aiDifficulty: 0.7,
    aiUpdateInterval: 2000,
    godMode: false,
    showConnections: true,
    showFPS: false,
    audioEnabled: true,
    audioVolume: 0.3,
};

/**
 * DebugPanel Component
 * Provides Leva debug controls for development
 */
export function DebugPanel() {
    const initializeConquestMode = useGameStore((state) => state.initializeConquestMode);
    const startGame = useGameStore((state) => state.startGame);
    const nodes = useGameStore((state) => state.nodes);
    const aiControllers = useGameStore((state) => state.aiControllers);
    const toggleFPS = useGameStore((state) => state.toggleFPS);
    const showFPS = useGameStore((state) => state.showFPS);

    // Protocol settings (Leva handles the UI, values used directly in controls)
    useControls('Protocols', {
        accelerator: folder({
            speed: { value: defaultConfig.acceleratorSpeed, min: 0.5, max: 3, step: 0.1 },
            attack: { value: defaultConfig.acceleratorAttack, min: 0.5, max: 2, step: 0.1 },
        }),
        shield: folder({
            defense: { value: defaultConfig.shieldDefense, min: 1, max: 3, step: 0.1 },
        }),
        amplifier: folder({
            attack: { value: defaultConfig.amplifierAttack, min: 1, max: 3, step: 0.1 },
        }),
    });

    // AI settings
    useControls('AI', {
        difficulty: {
            value: defaultConfig.aiDifficulty,
            min: 0.1,
            max: 1.0,
            step: 0.1,
            onChange: (value) => {
                if (aiControllers) {
                    aiControllers.forEach(ai => ai.setDifficulty(value));
                }
            },
        },
        updateInterval: {
            value: defaultConfig.aiUpdateInterval,
            min: 500,
            max: 5000,
            step: 100
        },
    });

    // Debug modes
    useControls('Debug', {
        godMode: {
            value: defaultConfig.godMode,
            onChange: (enabled) => {
                if (enabled) {
                    // Give all nodes to player
                    nodes.forEach((node) => {
                        if (node.faction !== Faction.PLAYER) {
                            node.setFaction(Faction.PLAYER);
                            node.setUnits(100);
                        }
                    });
                }
            },
        },
        showConnections: { value: defaultConfig.showConnections },
        showFPS: {
            value: showFPS,
            onChange: (value) => toggleFPS(value)
        },
    });

    // Audio settings
    useControls('Audio', {
        enabled: { value: defaultConfig.audioEnabled },
        volume: { value: defaultConfig.audioVolume, min: 0, max: 1, step: 0.1 },
    });

    // Quick actions
    useControls('Actions', {
        'New Game': button(() => {
            initializeConquestMode();
            startGame();
        }),
        'Add 50 Units (Player)': button(() => {
            nodes.forEach((node) => {
                if (node.faction === Faction.PLAYER) {
                    node.addUnits(50);
                }
            });
        }),
        'Kill AI Units': button(() => {
            nodes.forEach((node) => {
                if (node.faction === Faction.ENEMY) {
                    node.setUnits(1);
                }
            });
        }),
    });

    return null;
}

/**
 * Export current config for persistence
 */
export function exportDebugConfig(): DebugConfig {
    return { ...defaultConfig };
}
