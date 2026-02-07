/**
 * Domain module exports
 * Contains all game entities and domain logic
 */

export { Faction, FACTION_COLORS, FACTION_COLOR_HEX } from './Faction';
export { ProtocolType, PROTOCOL_CONFIGS, type ProtocolConfig } from './Protocol';
export { NodeEntity, type NodePosition, type NodeEntityConfig } from './NodeEntity';
export { DataLink, type DataLinkConfig } from './DataLink';
export { PROTOCOL_SETTINGS, getProtocolSettings, calculateCombat, calculateConversionCost, type ProtocolSettings } from './ProtocolSettings';
export { GlobalMap, type SectorNode, type NodeConnection, type GlobalMapState } from './GlobalMap';
export { WatcherAI, type AIDecision, type WatcherAIConfig } from './WatcherAI';
export { GamePersistence, type SavedGameData, type GameSettings, type GameStatistics } from './GamePersistence';
