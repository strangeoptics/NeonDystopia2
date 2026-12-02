import { describe, expect, it } from 'vitest';
import { AudioSystem, classifyFootstepSurface, computeAmbienceMix } from '../src/audio';
import { B1_Z, B2_Z, B3_Z, B4_Z, GROUND_Z, PLAYER_START_Z } from '../src/world/tiles';

describe('AudioSystem helpers', () => {
  it('classifies footstep surfaces accurately', () => {
    expect(classifyFootstepSurface('water', true)).toBe('water');
    expect(classifyFootstepSurface('asphalt', false)).toBe('asphalt');
    expect(classifyFootstepSurface('sidewalk', false)).toBe('asphalt');
    expect(classifyFootstepSurface('stairs_down', true)).toBe('metal');
    expect(classifyFootstepSurface('manhole', false)).toBe('metal');
    expect(classifyFootstepSurface('carpet', true)).toBe('indoor');
    expect(classifyFootstepSurface('floor', true)).toBe('indoor');
    expect(classifyFootstepSurface('floor', false)).toBe('asphalt');
  });

  it('computes rain ambience for surface outdoors vs indoors vs underground', () => {
    const outdoorSurface = computeAmbienceMix(GROUND_Z, false, true, false);
    const indoorSurface = computeAmbienceMix(PLAYER_START_Z, true, true, false);
    const rainOff = computeAmbienceMix(GROUND_Z, false, false, false);
    const underground = computeAmbienceMix(B2_Z, true, true, false);

    expect(outdoorSurface.rainGain).toBeGreaterThan(indoorSurface.rainGain);
    expect(indoorSurface.rainGain).toBeGreaterThan(0);
    expect(outdoorSurface.rainCutoffHz).toBeGreaterThan(indoorSurface.rainCutoffHz);
    expect(rainOff.rainGain).toBe(0);
    expect(underground.rainGain).toBe(0);
  });

  it('ramps deep bio-reactor hum strongest on B4 and silent on the surface', () => {
    const surface = computeAmbienceMix(GROUND_Z, false, true, false);
    const b1 = computeAmbienceMix(B1_Z, true, true, false);
    const b2 = computeAmbienceMix(B2_Z, true, true, false);
    const b3 = computeAmbienceMix(B3_Z, true, true, false);
    const b4 = computeAmbienceMix(B4_Z, true, true, false);

    expect(surface.reactorGain).toBe(0);
    expect(b4.reactorGain).toBeGreaterThan(b3.reactorGain);
    expect(b3.reactorGain).toBeGreaterThan(b2.reactorGain);
    expect(b2.reactorGain).toBeGreaterThan(0);
    expect(b1.reactorGain).toBeGreaterThan(0);
  });

  it('silences all continuous ambience channels when muted', () => {
    const mutedB4 = computeAmbienceMix(B4_Z, true, true, true);
    const mutedSurface = computeAmbienceMix(GROUND_Z, false, true, true);

    expect(mutedB4.rainGain).toBe(0);
    expect(mutedB4.reactorGain).toBe(0);
    expect(mutedB4.synthPadGain).toBe(0);
    expect(mutedSurface.rainGain).toBe(0);
    expect(mutedSurface.synthPadGain).toBe(0);
  });

  it('safely no-ops AudioSystem methods in headless Node environment without AudioContext', () => {
    const audio = new AudioSystem();
    expect(() => {
      audio.unlock();
      audio.updateAmbience(B4_Z, true, true);
      audio.playFootstep('water', true);
      audio.playFootstep('asphalt', false);
      audio.playAttackHit('precision', true);
      audio.playAttackHit('thermal', false);
      audio.playAttackHit('blunt', false);
      audio.playPlayerHurt(true);
      audio.playSale(true);
      audio.playPurchase();
      audio.playDoorOpen('door');
      audio.playStairs('down');
      audio.playPickup(true);
      audio.playUseItem(true);
      audio.toggleMute();
    }).not.toThrow();
  });
});
