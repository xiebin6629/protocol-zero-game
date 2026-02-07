/**
 * AudioSystem - Procedural audio for the Cyber-Hacker theme
 * Uses Web Audio API for harmonic feedback and protocol-specific SFX
 */

import { useEffect, useRef, useCallback } from 'react';
import { getMediator, COMBAT_EVENTS, PROTOCOL_EVENTS, NODE_EVENTS } from '../core';
import { ProtocolType } from '../domain';

// Musical scale frequencies (Do-Re-Mi-Fa-Sol-La-Si-Do)
const SCALE_FREQUENCIES = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];

// Protocol-specific sound configs
const PROTOCOL_SOUNDS: Record<string, { frequency: number; type: OscillatorType; duration: number }> = {
    none: { frequency: 440, type: 'sine', duration: 0.1 },
    accelerator: { frequency: 880, type: 'sine', duration: 0.08 }, // High-pitched chirp
    shield: { frequency: 220, type: 'square', duration: 0.15 }, // Mid-range protective tone
    amplifier: { frequency: 110, type: 'sawtooth', duration: 0.2 }, // Low mechanical hum
};

/**
 * AudioSystem Component
 * Manages all game audio through Web Audio API
 */
export function AudioSystem() {
    const audioContextRef = useRef<AudioContext | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const captureCountRef = useRef(0);
    const ambientRef = useRef<OscillatorNode | null>(null);
    const ambientGainRef = useRef<GainNode | null>(null);
    const isEnabledRef = useRef(true);

    // Initialize audio context
    const initAudio = useCallback(() => {
        if (audioContextRef.current) return;

        try {
            audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();

            // Master gain node
            gainNodeRef.current = audioContextRef.current.createGain();
            gainNodeRef.current.gain.value = 0.3;
            gainNodeRef.current.connect(audioContextRef.current.destination);

            // Start ambient drone
            startAmbientDrone();
        } catch (err) {
            console.log('[AudioSystem] Web Audio not supported');
        }
    }, []);

    // Start ambient background drone
    const startAmbientDrone = useCallback(() => {
        if (!audioContextRef.current || !gainNodeRef.current) return;

        // Create ambient oscillator
        ambientRef.current = audioContextRef.current.createOscillator();
        ambientGainRef.current = audioContextRef.current.createGain();

        ambientRef.current.type = 'sine';
        ambientRef.current.frequency.value = 55; // Low A
        ambientGainRef.current.gain.value = 0.02; // Very quiet

        ambientRef.current.connect(ambientGainRef.current);
        ambientGainRef.current.connect(gainNodeRef.current);
        ambientRef.current.start();
    }, []);

    // Note: updateAmbientComplexity can be called with player sector count
    // to increase ambient music complexity as territory expands
    // Currently unused but available for future enhancement

    // Play capture sound with ascending scale
    const playCaptureSound = useCallback(() => {
        if (!audioContextRef.current || !gainNodeRef.current || !isEnabledRef.current) return;

        const ctx = audioContextRef.current;
        const now = ctx.currentTime;

        // Get next note in scale
        const noteIndex = captureCountRef.current % SCALE_FREQUENCIES.length;
        const frequency = SCALE_FREQUENCIES[noteIndex];
        captureCountRef.current++;

        // Create and play note
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.value = frequency;

        noteGain.gain.setValueAtTime(0.2, now);
        noteGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        osc.connect(noteGain);
        noteGain.connect(gainNodeRef.current!);

        osc.start(now);
        osc.stop(now + 0.3);
    }, []);

    // Play protocol-specific sound
    const playProtocolSound = useCallback((protocol: ProtocolType) => {
        if (!audioContextRef.current || !gainNodeRef.current || !isEnabledRef.current) return;

        const ctx = audioContextRef.current;
        const now = ctx.currentTime;
        const config = PROTOCOL_SOUNDS[protocol] || PROTOCOL_SOUNDS.none;

        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();

        osc.type = config.type;
        osc.frequency.value = config.frequency;

        noteGain.gain.setValueAtTime(0.15, now);
        noteGain.gain.exponentialRampToValueAtTime(0.01, now + config.duration);

        osc.connect(noteGain);
        noteGain.connect(gainNodeRef.current!);

        osc.start(now);
        osc.stop(now + config.duration);

        // For accelerator (Photon), add chirp effect
        if (protocol === ProtocolType.ACCELERATOR) {
            osc.frequency.exponentialRampToValueAtTime(1760, now + config.duration);
        }

        // For amplifier (Serpent/Leviathan), add low rumble
        if (protocol === ProtocolType.AMPLIFIER) {
            osc.frequency.exponentialRampToValueAtTime(55, now + config.duration);
        }
    }, []);

    // Play unit generation tick
    const playGenerateTick = useCallback(() => {
        if (!audioContextRef.current || !gainNodeRef.current || !isEnabledRef.current) return;

        const ctx = audioContextRef.current;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.value = 660;

        noteGain.gain.setValueAtTime(0.03, now);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(noteGain);
        noteGain.connect(gainNodeRef.current!);

        osc.start(now);
        osc.stop(now + 0.05);
    }, []);

    // Subscribe to game events
    useEffect(() => {
        // Initialize on first user interaction
        const handleInteraction = () => {
            initAudio();
            window.removeEventListener('click', handleInteraction);
            window.removeEventListener('touchstart', handleInteraction);
        };

        window.addEventListener('click', handleInteraction);
        window.addEventListener('touchstart', handleInteraction);

        // Subscribe to battle events
        const battleSubscription = getMediator().subscribe(
            COMBAT_EVENTS.BATTLE_OCCURRED,
            (_, data) => {
                const eventData = data as { winner: string };
                if (eventData.winner === 'attacker') {
                    playCaptureSound();
                }
            }
        );

        // Subscribe to protocol events
        const protocolSubscription = getMediator().subscribe(
            PROTOCOL_EVENTS.PROTOCOL_ACTIVATED,
            (_, data) => {
                const eventData = data as { protocol: ProtocolType };
                playProtocolSound(eventData.protocol);
            }
        );

        // Subscribe to unit generation (throttled)
        let lastTickTime = 0;
        const unitsSubscription = getMediator().subscribe(
            NODE_EVENTS.UNITS_CHANGED,
            () => {
                const now = Date.now();
                if (now - lastTickTime > 500) { // Max once per 500ms
                    playGenerateTick();
                    lastTickTime = now;
                }
            }
        );

        return () => {
            window.removeEventListener('click', handleInteraction);
            window.removeEventListener('touchstart', handleInteraction);
            getMediator().unsubscribe(COMBAT_EVENTS.BATTLE_OCCURRED, battleSubscription);
            getMediator().unsubscribe(PROTOCOL_EVENTS.PROTOCOL_ACTIVATED, protocolSubscription);
            getMediator().unsubscribe(NODE_EVENTS.UNITS_CHANGED, unitsSubscription);

            // Cleanup audio
            if (ambientRef.current) {
                ambientRef.current.stop();
            }
            if (audioContextRef.current) {
                audioContextRef.current.close();
            }
        };
    }, [initAudio, playCaptureSound, playProtocolSound, playGenerateTick]);

    return null;
}

/**
 * Hook for controlling audio system
 */
export function useAudioSystem() {
    return {
        setEnabled: (enabled: boolean) => {
            // This would be connected to a global audio state
            console.log('[AudioSystem] Audio enabled:', enabled);
        },
    };
}
