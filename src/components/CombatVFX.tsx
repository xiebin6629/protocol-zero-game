/**
 * CombatVFX - Renders transient visual effects for combat interactions
 * Currently handles neutral city defense fire (lasers/beams)
 */

import { useState, useEffect, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { getMediator, COMBAT_EVENTS } from '../core';

interface AttackBeam {
    id: string;
    start: [number, number, number];
    end: [number, number, number];
    color: number;
    life: number; // 0 to 1
}

export function CombatVFX() {
    const [beams, setBeams] = useState<AttackBeam[]>([]);

    const handleAttack = useCallback((_sender: any, data: any) => {
        const { sourcePosition, targetPosition } = data;

        const newBeam: AttackBeam = {
            id: `beam_${Math.random()}`,
            start: [sourcePosition.x, 0.8, sourcePosition.z], // From tower top
            end: [targetPosition.x, 0.2, targetPosition.z],   // To units
            color: 0xffaa00, // Golden defensive fire
            life: 1.0
        };

        setBeams(prev => [...prev.slice(-20), newBeam]); // Limit to 20 concurrent beams
    }, []);

    const [sparks, setSparks] = useState<AttackBeam[]>([]); // Reuse AttackBeam structure for sparks for simplicity, or make new? 
    // Let's reuse AttackBeam but interprete start/end differently or just use 'start' as position.
    // Actually, sparks need position and expansion.
    // Let's make a new text interface or just use 'start' and 'life'.

    const handleCollision = useCallback((_sender: any, data: any) => {
        const { position } = data as { position: { x: number, y: number, z: number } };
        const newSpark: AttackBeam = {
            id: `spark_${Math.random()}`,
            start: [position.x, position.y, position.z],
            end: [0, 0, 0], // Unused
            color: 0xff5500, // Orange-red spark
            life: 1.0
        };
        setSparks(prev => [...prev.slice(-30), newSpark]);
    }, []);

    useEffect(() => {
        const subId1 = getMediator().subscribe(COMBAT_EVENTS.NEUTRAL_DEFENSE_FIRE, handleAttack);
        const subId2 = getMediator().subscribe(COMBAT_EVENTS.UNIT_COLLISION, handleCollision);
        return () => {
            getMediator().unsubscribe(COMBAT_EVENTS.NEUTRAL_DEFENSE_FIRE, subId1);
            getMediator().unsubscribe(COMBAT_EVENTS.UNIT_COLLISION, subId2);
        };
    }, [handleAttack, handleCollision]);

    useFrame((_, delta) => {
        setBeams(prev => {
            if (prev.length === 0) return prev;
            return prev
                .map(b => ({ ...b, life: b.life - delta * 4 }))
                .filter(b => b.life > 0);
        });
        setSparks(prev => {
            if (prev.length === 0) return prev;
            return prev
                .map(b => ({ ...b, life: b.life - delta * 6 })) // Sparks fade faster
                .filter(b => b.life > 0);
        });
    });

    return (
        <group>
            {beams.map(beam => (
                <group key={beam.id}>
                    {/* Core Beam */}
                    <Line
                        points={[beam.start, beam.end]}
                        color={beam.color}
                        lineWidth={3 * beam.life}
                        transparent
                        opacity={beam.life}
                    />
                    {/* Glow */}
                    <Line
                        points={[beam.start, beam.end]}
                        color={beam.color}
                        lineWidth={8 * beam.life}
                        transparent
                        opacity={beam.life * 0.3}
                    />
                </group>
            ))}
            {sparks.map(spark => {
                const size = 0.3 * spark.life;
                return (
                    <group key={spark.id} position={spark.start}>
                        {/* Spark Cross */}
                        <Line
                            points={[[-size, -size, 0], [size, size, 0]]}
                            color={spark.color}
                            lineWidth={2}
                            transparent
                            opacity={spark.life}
                        />
                        <Line
                            points={[[size, -size, 0], [-size, size, 0]]}
                            color={spark.color}
                            lineWidth={2}
                            transparent
                            opacity={spark.life}
                        />
                        <Line
                            points={[[0, 0, -size], [0, 0, size]]}
                            color={0xffffff}
                            lineWidth={2}
                            transparent
                            opacity={spark.life}
                        />
                    </group>
                );
            })}
        </group>
    );
}
