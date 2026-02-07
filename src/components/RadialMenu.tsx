/**
 * RadialMenu - React-based radial menu for protocol selection
 * Appears on right-click or long-press on a node
 */

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProtocolType } from '../domain';
import { PROTOCOL_SETTINGS, calculateConversionCost } from '../domain/ProtocolSettings';
import { useGameStore } from '../state';
import { getMediator, PROTOCOL_EVENTS } from '../core';

interface RadialMenuProps {
    /** Position to display the menu */
    position: { x: number; y: number };
    /** ID of the node being configured */
    nodeId: string;
    /** Current protocol of the node */
    currentProtocol: ProtocolType;
    /** Current unit count */
    currentUnits: number;
    /** Callback when menu closes */
    onClose: () => void;
    /** Callback when a protocol is selected */
    onSelect?: (protocol: ProtocolType) => void;
}

const MENU_RADIUS = 110;
const ITEM_SIZE = 54;

/**
 * RadialMenu Component
 * Displays protocol options in a circular layout with a high-fidelity cyber aesthetic
 */
export function RadialMenu({
    position,
    nodeId,
    currentProtocol,
    currentUnits,
    onClose,
    onSelect,
}: RadialMenuProps) {
    const [hoveredProtocol, setHoveredProtocol] = useState<ProtocolType | null>(null);
    const [isRendered, setIsRendered] = useState(false);

    const getNode = useGameStore((state) => state.getNode);
    const updateNodeUnits = useGameStore((state) => state.updateNodeUnits);

    useEffect(() => {
        setIsRendered(true);
    }, []);

    // Get all available protocols
    const protocols = Object.values(ProtocolType);
    const protocolCount = protocols.length;

    // Handle protocol selection
    const handleSelect = useCallback((protocol: ProtocolType) => {
        if (protocol === currentProtocol) {
            onClose();
            return;
        }

        const node = getNode(nodeId);
        if (node) {
            const remainingUnits = calculateConversionCost(currentUnits, protocol);
            node.setUnits(remainingUnits);
            node.setProtocol(protocol);
            updateNodeUnits(nodeId, remainingUnits);

            getMediator().notify(node, PROTOCOL_EVENTS.PROTOCOL_ACTIVATED, {
                nodeId,
                protocol,
                previousProtocol: currentProtocol,
                unitCost: currentUnits - remainingUnits,
            });
        }

        if (onSelect) {
            onSelect(protocol);
        }

        onClose();
    }, [nodeId, currentProtocol, currentUnits, getNode, updateNodeUnits, onSelect, onClose]);

    // Calculate item positions
    const getItemPosition = (index: number): { x: number; y: number } => {
        const angle = (index * (360 / protocolCount) - 90) * (Math.PI / 180);
        return {
            x: Math.cos(angle) * MENU_RADIUS,
            y: Math.sin(angle) * MENU_RADIUS,
        };
    };

    const hoveredSettings = hoveredProtocol ? PROTOCOL_SETTINGS[hoveredProtocol] : null;

    return (
        <AnimatePresence>
            {isRendered && (
                <div style={styles.backdrop} onClick={onClose}>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                        style={{
                            ...styles.menuWrapper,
                            left: position.x,
                            top: position.y,
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Decorative background ring */}
                        <svg width="340" height="340" style={styles.svgBg}>
                            <circle
                                cx="170" cy="170" r="110"
                                fill="none" stroke="rgba(0, 255, 136, 0.1)"
                                strokeWidth="40" strokeDasharray="10 5"
                            />
                            <circle
                                cx="170" cy="170" r="130"
                                fill="none" stroke="rgba(0, 255, 136, 0.2)"
                                strokeWidth="1" strokeDasharray="5 5"
                            />
                            {hoveredProtocol && (
                                <motion.circle
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1, rotate: 360 }}
                                    cx="170" cy="170" r="110"
                                    fill="none"
                                    stroke={PROTOCOL_SETTINGS[hoveredProtocol].color}
                                    strokeWidth="2"
                                    strokeDasharray="100 600"
                                    transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                                />
                            )}
                        </svg>

                        {/* Center info display */}
                        <div style={styles.centerInfo}>
                            {hoveredSettings ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    key={hoveredProtocol}
                                >
                                    <div style={{ ...styles.protocolName, color: hoveredSettings.color }}>
                                        {hoveredSettings.name.toUpperCase()}
                                    </div>
                                    <div style={styles.protocolDesc}>
                                        {hoveredSettings.description}
                                    </div>
                                    <div style={styles.costLabel}>
                                        COST: {hoveredSettings.conversionCost}% UNITS
                                    </div>
                                </motion.div>
                            ) : (
                                <div style={styles.idleHint}>
                                    <div style={{ fontSize: '10px', color: '#888' }}>NODE_ID: {nodeId.split('_').pop()}</div>
                                    <div>SELECT PROTOCOL</div>
                                </div>
                            )}
                        </div>

                        {/* Protocol items */}
                        {protocols.map((protocol, index) => {
                            const settings = PROTOCOL_SETTINGS[protocol];
                            const pos = getItemPosition(index);
                            const isSelected = protocol === currentProtocol;
                            const isHovered = protocol === hoveredProtocol;

                            return (
                                <motion.div
                                    key={protocol}
                                    initial={{ opacity: 0, x: 0, y: 0 }}
                                    animate={{
                                        opacity: 1,
                                        x: pos.x,
                                        y: pos.y
                                    }}
                                    transition={{ delay: index * 0.05, type: 'spring' }}
                                    style={{
                                        ...styles.menuItem,
                                        backgroundColor: isSelected
                                            ? `${settings.color}33`
                                            : isHovered
                                                ? `${settings.color}22`
                                                : 'rgba(0, 0, 0, 0.8)',
                                        borderColor: isHovered || isSelected ? settings.color : 'rgba(255, 255, 255, 0.2)',
                                        boxShadow: isHovered || isSelected
                                            ? `0 0 15px ${settings.color}44`
                                            : 'none',
                                    }}
                                    whileHover={{ scale: 1.1 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => handleSelect(protocol)}
                                    onMouseEnter={() => setHoveredProtocol(protocol)}
                                    onMouseLeave={() => setHoveredProtocol(null)}
                                >
                                    <div style={{
                                        ...styles.itemIcon,
                                        color: isHovered || isSelected ? settings.color : '#fff',
                                        opacity: isHovered || isSelected ? 1 : 0.7
                                    }}>
                                        {settings.icon}
                                    </div>
                                    {isSelected && (
                                        <div style={{ ...styles.activePulse, backgroundColor: settings.color }} />
                                    )}
                                </motion.div>
                            );
                        })}

                        {/* Stats display panel */}
                        <AnimatePresence>
                            {hoveredSettings && (
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 10 }}
                                    style={styles.statsPanel}
                                >
                                    <div style={styles.statsHeader}>PERFORMANCE_METRICS</div>
                                    <StatBar label="SPD" value={hoveredSettings.speedMultiplier} color={hoveredSettings.color} />
                                    <StatBar label="ATK" value={hoveredSettings.attackMultiplier} color={hoveredSettings.color} />
                                    <StatBar label="DEF" value={hoveredSettings.defenseMultiplier} color={hoveredSettings.color} />
                                    <StatBar label="GEN" value={hoveredSettings.generationMultiplier} color={hoveredSettings.color} />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

function StatBar({ label, value, color }: { label: string, value: number, color: string }) {
    const percentage = Math.min(100, value * 50); // Scale for visual
    return (
        <div style={styles.statContainer}>
            <span style={styles.statLabel}>{label}</span>
            <div style={styles.statBarBg}>
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    style={{ ...styles.statBarFill, backgroundColor: color }}
                />
            </div>
            <span style={styles.statValue}>{(value * 100).toFixed(0)}%</span>
        </div>
    );
}

const styles: { [key: string]: React.CSSProperties } = {
    backdrop: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2000,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(4px)',
    },
    menuWrapper: {
        position: 'absolute',
        width: '340px',
        height: '340px',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: '"JetBrains Mono", monospace',
    },
    svgBg: {
        position: 'absolute',
        pointerEvents: 'none',
        zIndex: 0,
    },
    centerInfo: {
        width: '140px',
        textAlign: 'center',
        zIndex: 5,
        pointerEvents: 'none',
    },
    protocolName: {
        fontSize: '14px',
        fontWeight: 'bold',
        letterSpacing: '2px',
        marginBottom: '8px',
        textShadow: '0 0 10px currentColor',
    },
    protocolDesc: {
        fontSize: '10px',
        color: '#aaa',
        lineHeight: '1.4',
        marginBottom: '10px',
    },
    costLabel: {
        fontSize: '9px',
        color: '#ffaa00',
        border: '1px solid #ffaa0033',
        padding: '2px 4px',
        display: 'inline-block',
    },
    idleHint: {
        fontSize: '11px',
        color: '#555',
        letterSpacing: '1px',
    },
    menuItem: {
        position: 'absolute',
        width: `${ITEM_SIZE}px`,
        height: `${ITEM_SIZE}px`,
        borderRadius: '4px',
        border: '1px solid',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        zIndex: 10,
        clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)', // Hexagon shape
    },
    itemIcon: {
        fontSize: '20px',
        transition: 'color 0.2s',
    },
    activePulse: {
        position: 'absolute',
        width: '4px',
        height: '4px',
        borderRadius: '50%',
        bottom: '8px',
        boxShadow: '0 0 8px currentColor',
    },
    statsPanel: {
        position: 'absolute',
        left: '200px',
        top: '50%',
        transform: 'translateY(-50%)',
        background: 'rgba(0, 15, 10, 0.9)',
        border: '1px solid rgba(0, 255, 136, 0.2)',
        padding: '15px',
        width: '180px',
        boxShadow: '10px 0 30px rgba(0, 0, 0, 0.5)',
        zIndex: 20,
    },
    statsHeader: {
        fontSize: '10px',
        color: '#00ff88',
        marginBottom: '10px',
        borderBottom: '1px solid rgba(0, 255, 136, 0.2)',
        paddingBottom: '5px',
        letterSpacing: '1px',
    },
    statContainer: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '6px',
    },
    statLabel: {
        fontSize: '9px',
        color: '#888',
        width: '25px',
    },
    statBarBg: {
        flex: 1,
        height: '4px',
        background: 'rgba(255, 255, 255, 0.1)',
        borderRadius: '2px',
        overflow: 'hidden',
    },
    statBarFill: {
        height: '100%',
        borderRadius: '2px',
    },
    statValue: {
        fontSize: '9px',
        color: '#ccc',
        width: '30px',
        textAlign: 'right',
    },
};

