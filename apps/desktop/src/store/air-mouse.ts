import { atom } from 'nanostores'

import { readJson, writeJson } from '@/lib/storage'

export type AirMouseHand = 'any' | 'left' | 'right'
export type AirMouseScope = 'shiva' | 'system'

export interface AirMouseSettings {
  /** Camera capture is never started until this explicit opt-in is true. */
  enabled: boolean
  /** Front-facing cameras normally feel natural when their image is mirrored. */
  mirror: boolean
  /** 0.65 = smaller hand movement; 1.35 = larger cursor movement. */
  sensitivity: number
  /** Exponential smoothing amount. Higher values trade speed for stability. */
  smoothing: number
  /** Thumb/index distance divided by palm size. */
  pinchThreshold: number
  hand: AirMouseHand
  /** Explicit opt-in required before pointer events leave the Shiva window. */
  scope: AirMouseScope
  cameraDeviceId: null | string
  showPointer: boolean
}

export type AirMousePhase = 'error' | 'loading' | 'off' | 'ready' | 'tracking'

export interface AirMouseStatus {
  message?: string
  phase: AirMousePhase
}

const STORAGE_KEY = 'shiva.desktop.airMouse.v1'

export const DEFAULT_AIR_MOUSE_SETTINGS: AirMouseSettings = {
  cameraDeviceId: null,
  enabled: false,
  hand: 'any',
  mirror: true,
  pinchThreshold: 0.42,
  scope: 'shiva',
  sensitivity: 1,
  showPointer: true,
  smoothing: 0.36
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

function load(): AirMouseSettings {
  const saved = readJson<Partial<AirMouseSettings>>(STORAGE_KEY)

  if (!saved || typeof saved !== 'object') {
    return DEFAULT_AIR_MOUSE_SETTINGS
  }

  return {
    cameraDeviceId: typeof saved.cameraDeviceId === 'string' ? saved.cameraDeviceId : null,
    enabled: typeof saved.enabled === 'boolean' ? saved.enabled : DEFAULT_AIR_MOUSE_SETTINGS.enabled,
    hand: saved.hand === 'left' || saved.hand === 'right' ? saved.hand : 'any',
    scope: saved.scope === 'system' ? 'system' : 'shiva',
    mirror: typeof saved.mirror === 'boolean' ? saved.mirror : DEFAULT_AIR_MOUSE_SETTINGS.mirror,
    pinchThreshold:
      typeof saved.pinchThreshold === 'number'
        ? clamp(saved.pinchThreshold, 0.2, 0.8)
        : DEFAULT_AIR_MOUSE_SETTINGS.pinchThreshold,
    sensitivity:
      typeof saved.sensitivity === 'number'
        ? clamp(saved.sensitivity, 0.55, 1.45)
        : DEFAULT_AIR_MOUSE_SETTINGS.sensitivity,
    showPointer: typeof saved.showPointer === 'boolean' ? saved.showPointer : DEFAULT_AIR_MOUSE_SETTINGS.showPointer,
    smoothing:
      typeof saved.smoothing === 'number' ? clamp(saved.smoothing, 0.05, 0.8) : DEFAULT_AIR_MOUSE_SETTINGS.smoothing
  }
}

export const $airMouseSettings = atom<AirMouseSettings>(load())
export const $airMouseStatus = atom<AirMouseStatus>({ phase: 'off' })

export function setAirMouseSettings(patch: Partial<AirMouseSettings>): void {
  const next = { ...$airMouseSettings.get(), ...patch }
  $airMouseSettings.set(next)
  writeJson(STORAGE_KEY, next)
}

export function setAirMouseStatus(status: AirMouseStatus): void {
  $airMouseStatus.set(status)
}
