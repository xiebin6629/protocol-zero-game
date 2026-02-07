/**
 * ProtocolSettings - Detailed protocol configurations with Strategy Pattern
 * Defines multipliers and costs for each protocol type
 */

import { ProtocolType } from './Protocol';

/**
 * Extended protocol settings with gameplay multipliers
 */
export interface ProtocolSettings {
    type: ProtocolType;
    name: string;
    description: string;
    icon: string; // Emoji icon for the radial menu
    color: string; // Hex color for visual distinction

    // Multipliers (1.0 = baseline)
    speedMultiplier: number;      // Unit movement speed
    attackMultiplier: number;     // Combat attack power
    defenseMultiplier: number;    // Combat defense
    generationMultiplier: number; // Unit generation rate

    // Cost to switch to this protocol
    conversionCost: number; // Percentage of units consumed (0-100)

    // Shader effects
    pulseSpeed: number;          // Animation speed
    wireframeThickness: number;  // Visual thickness
    emissiveIntensity: number;   // Glow intensity
}

/**
 * All protocol settings following the Strategy Pattern
 */
export const PROTOCOL_SETTINGS: Record<ProtocolType, ProtocolSettings> = {
    [ProtocolType.NONE]: {
        type: ProtocolType.NONE,
        name: 'Standard',
        description: 'Balanced configuration with no special bonuses',
        icon: '⚪',
        color: '#888888',
        speedMultiplier: 1.0,
        attackMultiplier: 1.0,
        defenseMultiplier: 1.0,
        generationMultiplier: 1.0,
        conversionCost: 0,
        pulseSpeed: 1.0,
        wireframeThickness: 1.0,
        emissiveIntensity: 0.3,
    },
    [ProtocolType.ACCELERATOR]: {
        type: ProtocolType.ACCELERATOR,
        name: 'Photon',
        description: 'Lightning-fast units with increased movement speed',
        icon: '⚡',
        color: '#00ffff',
        speedMultiplier: 1.8,
        attackMultiplier: 0.9,
        defenseMultiplier: 0.8,
        generationMultiplier: 1.5,
        conversionCost: 15,
        pulseSpeed: 2.5,
        wireframeThickness: 0.8,
        emissiveIntensity: 0.7,
    },
    [ProtocolType.SHIELD]: {
        type: ProtocolType.SHIELD,
        name: 'Fortress',
        description: 'Heavily fortified with superior defense capabilities',
        icon: '🛡️',
        color: '#4488ff',
        speedMultiplier: 0.7,
        attackMultiplier: 0.8,
        defenseMultiplier: 1.8,
        generationMultiplier: 0.9,
        conversionCost: 20,
        pulseSpeed: 0.5,
        wireframeThickness: 1.5,
        emissiveIntensity: 0.4,
    },
    [ProtocolType.AMPLIFIER]: {
        type: ProtocolType.AMPLIFIER,
        name: 'Serpent',
        description: 'Aggressive protocol with devastating attack power',
        icon: '🔥',
        color: '#ff4444',
        speedMultiplier: 1.0,
        attackMultiplier: 1.6,
        defenseMultiplier: 0.9,
        generationMultiplier: 1.0,
        conversionCost: 25,
        pulseSpeed: 1.8,
        wireframeThickness: 1.2,
        emissiveIntensity: 0.8,
    },
};

/**
 * Get protocol settings by type
 */
export function getProtocolSettings(type: ProtocolType): ProtocolSettings {
    return PROTOCOL_SETTINGS[type];
}

/**
 * Calculate combat outcome between two units
 * @param attackerProtocol - Protocol of attacking units
 * @param defenderProtocol - Protocol of defending node
 * @param attackerCount - Number of attacking units
 * @param defenderCount - Number of defending units
 * @returns Result with remaining units for winner
 */
export function calculateCombat(
    attackerProtocol: ProtocolType,
    defenderProtocol: ProtocolType,
    attackerCount: number,
    defenderCount: number
): { winner: 'attacker' | 'defender'; remainingUnits: number } {
    const attackerSettings = getProtocolSettings(attackerProtocol);
    const defenderSettings = getProtocolSettings(defenderProtocol);

    // Calculate effective power
    const attackPower = attackerCount * attackerSettings.attackMultiplier;
    const defensePower = defenderCount * defenderSettings.defenseMultiplier;

    if (attackPower > defensePower) {
        // Attacker wins
        const remainingRatio = (attackPower - defensePower) / attackPower;
        const remainingUnits = Math.ceil(attackerCount * remainingRatio);
        return { winner: 'attacker', remainingUnits };
    } else {
        // Defender wins
        const remainingRatio = (defensePower - attackPower) / defensePower;
        const remainingUnits = Math.ceil(defenderCount * remainingRatio);
        return { winner: 'defender', remainingUnits };
    }
}

/**
 * Calculate conversion cost when switching protocols
 * @param currentUnits - Current unit count
 * @param newProtocol - Protocol to switch to
 * @returns Units remaining after conversion
 */
export function calculateConversionCost(
    currentUnits: number,
    newProtocol: ProtocolType
): number {
    const settings = getProtocolSettings(newProtocol);
    const cost = Math.floor(currentUnits * (settings.conversionCost / 100));
    return Math.max(0, currentUnits - cost);
}
