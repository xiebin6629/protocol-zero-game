/**
 * InterceptionManager - Automatically dispatches units to intercept or reinforce
 * when enemies are detected passing near or attacking nodes.
 */

import { useEffect, useRef } from 'react';
import { useGameStore } from '../state';
import { Faction } from '../domain';
import { getMediator, COMBAT_EVENTS } from '../core';
import type { NodePosition } from '../domain';
import { HEX_SIZE } from '../utils/HexUtils';

const INTERCEPTION_RADIUS = 2.4; // Reduced to 80% of 3.0
const NEUTRAL_ATTACK_RADIUS = HEX_SIZE * 1.1; // Reduced to fit visual range better
const CHECK_INTERVAL = 200;

export function InterceptionManager() {
    const isRunning = useGameStore((state) => state.isRunning);
    const isPaused = useGameStore((state) => state.isPaused);
    const lastInterceptTime = useRef<Map<string, number>>(new Map());

    useEffect(() => {
        if (!isRunning || isPaused) return;

        const intervalId = setInterval(() => {
            const state = useGameStore.getState();
            const { nodes, dataLinks, initiateAttack } = state;

            // Universal Defense Logic
            // All nodes (Player, Enemy, Neutral) will fire upon trespassing enemies
            nodes.forEach((node) => {
                // Rate limit firing
                const now = Date.now();
                const lastTime = lastInterceptTime.current.get(node.id) || 0;
                if (now - lastTime < 3000) return;

                // Find hostile links
                // For Neutrals: Attack anyone entering range
                // For Factions: Attack enemies entering range
                const hostileLinks = Array.from(dataLinks.values()).filter(link => {
                    // Don't shoot own units
                    if (link.faction === node.faction) return false;
                    // Don't shoot friendly/allied if we had alliances (but we don't yet)
                    return !link.isComplete;
                });

                for (const link of hostileLinks) {
                    const dist = calculateDistance(node.position, link.currentPosition);

                    // Use standard radius for everyone
                    if (dist < INTERCEPTION_RADIUS) {
                        // Fire!
                        // Logic varies slightly:
                        // 1. If we have units, we can launch an interceptor (Node -> Link Target? Or Node -> Link?)
                        // User said "counterattack". Usually means spawning a defensive stream.
                        // But wait, the existing logic `initiateAttack` sends units to the *target* of the link?
                        // "targetId = link.targetId" -> This means we try to cut them off at destination?

                        // Actually, for "Auto Defense", we usually want to shoot the *link itself* (Interception)
                        // Or just launch an attack at the *source* of the aggression?
                        // The previous logic was: `initiateAttack(node.id, link.targetId)`.
                        // This sends neutral/defense units to the *same destination* as the attacker to support/contest it?
                        // Or maybe it effectively interacts with the troops along the way?

                        // Let's stick to the previous INTERCEPTION pattern: Send units to the Link's Destination to reinforce/fight.
                        // BUT user said "Auto Defense... counterattack". 

                        // If it is Neutral: The previous logic dealt DIRECT DAMAGE (`link.applyDamage`).
                        // If it is Faction: The previous logic used `initiateAttack`.

                        // I will mix them:
                        // 1. Direct Damage (Turret fire) for immediate defense?
                        // 2. Unit Dispatch for strategic defense?

                        // User said: "All points will counterattack... auto defense range...".
                        // Use the Direct Damage logic (Turret) for everyone feels more like "Defense".
                        // Sending units out is "Counter-Attack".

                        // Let's implement DIRECT FIRE for everyone as "Auto Defense".
                        // And maybe dispatch if needed.

                        // Simpler implementation matching "Defense Tower":
                        // Deal damage to the passing unit stream.

                        const damage = 0.5;
                        const destroyed = link.applyDamage(damage);

                        // Visuals
                        getMediator().notify(node, COMBAT_EVENTS.NEUTRAL_DEFENSE_FIRE, {
                            sourcePosition: node.position,
                            targetPosition: link.currentPosition,
                            faction: link.faction
                        });

                        lastInterceptTime.current.set(node.id, now - 2000); // 1 sec cooldown for turret fire (faster than troop dispatch)

                        if (destroyed) {
                            // console.log(`${node.id} intercepted ${link.id}`);
                        }

                        // Only fire at one target per tick per node
                        break;
                    }
                }
            });

        }, CHECK_INTERVAL);

        return () => clearInterval(intervalId);
    }, [isRunning, isPaused]);

    return null;
}

function calculateDistance(a: NodePosition, b: NodePosition): number {
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    return Math.sqrt(dx * dx + dz * dz);
}
