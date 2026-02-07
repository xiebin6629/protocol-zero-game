/**
 * CameraShake - Utility for camera shake effects
 * Triggered via Mediator for impactful game events
 */

import { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import { getMediator, COMBAT_EVENTS, PROTOCOL_EVENTS } from '../core';

interface CameraShakeConfig {
    intensity: number;
    duration: number;
    decay: boolean;
}

const DEFAULT_CONFIG: CameraShakeConfig = {
    intensity: 0.3,
    duration: 0.5,
    decay: true,
};

/**
 * CameraShake Component
 * Adds screen shake effect when nodes are captured or protocols activated
 */
export function CameraShake() {
    const { camera } = useThree();
    const shakeRef = useRef({ intensity: 0, time: 0, duration: 0 });
    const originalPosition = useRef({ x: 0, y: 20, z: 0 });

    // Store original camera position
    useEffect(() => {
        originalPosition.current = {
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z,
        };
    }, [camera]);

    // Subscribe to game events that trigger shake
    useEffect(() => {
        // Shake on node capture
        const captureSubscription = getMediator().subscribe(
            COMBAT_EVENTS.BATTLE_OCCURRED,
            (_, data) => {
                const eventData = data as { winner: string };
                if (eventData.winner === 'attacker') {
                    triggerShake({ intensity: 0.2, duration: 0.3, decay: true });

                    // Haptic feedback for mobile
                    if ('vibrate' in navigator) {
                        navigator.vibrate(50);
                    }
                }
            }
        );

        // Stronger shake on protocol activation
        const protocolSubscription = getMediator().subscribe(
            PROTOCOL_EVENTS.PROTOCOL_ACTIVATED,
            () => {
                triggerShake({ intensity: 0.15, duration: 0.2, decay: true });
            }
        );

        return () => {
            getMediator().unsubscribe(COMBAT_EVENTS.BATTLE_OCCURRED, captureSubscription);
            getMediator().unsubscribe(PROTOCOL_EVENTS.PROTOCOL_ACTIVATED, protocolSubscription);
        };
    }, []);

    // Trigger shake with config
    const triggerShake = (config: Partial<CameraShakeConfig> = {}) => {
        const finalConfig = { ...DEFAULT_CONFIG, ...config };
        shakeRef.current = {
            intensity: finalConfig.intensity,
            time: 0,
            duration: finalConfig.duration,
        };
    };

    // Apply shake in render loop
    useFrame((_, delta) => {
        const shake = shakeRef.current;

        if (shake.intensity > 0 && shake.time < shake.duration) {
            shake.time += delta;

            // Calculate decay
            const progress = shake.time / shake.duration;
            const currentIntensity = shake.intensity * (1 - progress);

            // Apply random offset to camera
            const offsetX = (Math.random() - 0.5) * 2 * currentIntensity;
            const offsetZ = (Math.random() - 0.5) * 2 * currentIntensity;

            camera.position.x = originalPosition.current.x + offsetX;
            camera.position.z = originalPosition.current.z + offsetZ;
        } else if (shake.time >= shake.duration && shake.intensity > 0) {
            // Reset camera position
            camera.position.x = originalPosition.current.x;
            camera.position.z = originalPosition.current.z;
            shake.intensity = 0;
        }
    });

    return null;
}

/**
 * Animate node with elastic effect
 * Called when units are generated or node is captured
 */
export function animateNodePulse(element: HTMLElement | null, scale: number = 1.2) {
    if (!element) return;

    gsap.to(element, {
        scale: scale,
        duration: 0.15,
        ease: 'elastic.out(1, 0.3)',
        yoyo: true,
        repeat: 1,
    });
}

/**
 * Animate UI element appearance with elastic easing
 */
export function animateUIAppear(element: HTMLElement | null, fromScale: number = 0.5) {
    if (!element) return;

    gsap.fromTo(
        element,
        { scale: fromScale, opacity: 0 },
        {
            scale: 1,
            opacity: 1,
            duration: 0.4,
            ease: 'elastic.out(1, 0.5)',
        }
    );
}

/**
 * Animate UI element disappearance
 */
export function animateUIDisappear(element: HTMLElement | null, onComplete?: () => void) {
    if (!element) return;

    gsap.to(element, {
        scale: 0.8,
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
        onComplete,
    });
}
