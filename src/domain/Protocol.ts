/**
 * Protocol - Represents special abilities/effects that can be applied to nodes
 * Protocols modify node behavior, generation rates, or combat effectiveness
 */

// Using const object instead of enum for erasableSyntaxOnly compatibility
export const ProtocolType = {
    /** No protocol - default state */
    NONE: 'none',
    /** Increases unit generation rate */
    ACCELERATOR: 'accelerator',
    /** Provides defensive bonuses */
    SHIELD: 'shield',
    /** Enhances attack power */
    AMPLIFIER: 'amplifier',
} as const;

export type ProtocolType = typeof ProtocolType[keyof typeof ProtocolType];

/**
 * Protocol configuration interface
 * Defines the properties and effects of each protocol
 */
export interface ProtocolConfig {
    type: ProtocolType;
    name: string;
    description: string;
    /** Multiplier for unit generation rate (1.0 = normal) */
    generationMultiplier: number;
    /** Multiplier for attack power (1.0 = normal) */
    attackMultiplier: number;
    /** Multiplier for defense (1.0 = normal) */
    defenseMultiplier: number;
}

/** Default protocol configurations */
export const PROTOCOL_CONFIGS: Record<ProtocolType, ProtocolConfig> = {
    [ProtocolType.NONE]: {
        type: ProtocolType.NONE,
        name: 'Standard',
        description: 'Standard node with no special effects',
        generationMultiplier: 1.0,
        attackMultiplier: 1.0,
        defenseMultiplier: 1.0,
    },
    [ProtocolType.ACCELERATOR]: {
        type: ProtocolType.ACCELERATOR,
        name: 'Accelerator',
        description: 'Increases unit generation by 50%',
        generationMultiplier: 1.5,
        attackMultiplier: 1.0,
        defenseMultiplier: 1.0,
    },
    [ProtocolType.SHIELD]: {
        type: ProtocolType.SHIELD,
        name: 'Shield',
        description: 'Increases defense by 30%',
        generationMultiplier: 1.0,
        attackMultiplier: 1.0,
        defenseMultiplier: 1.3,
    },
    [ProtocolType.AMPLIFIER]: {
        type: ProtocolType.AMPLIFIER,
        name: 'Amplifier',
        description: 'Increases attack power by 25%',
        generationMultiplier: 1.0,
        attackMultiplier: 1.25,
        defenseMultiplier: 1.0,
    },
};
