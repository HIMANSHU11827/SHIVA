import { useStore } from '@nanostores/react'
import { useEffect, useRef, useState } from 'react'

import { $airMouseSettings, setAirMouseStatus } from '@/store/air-mouse'

import { distance, mapToViewport, type Point, smoothPoint } from './geometry'

interface PointerState extends Point {
  pinching: boolean
  visible: boolean
}

const EMPTY_POINTER: PointerState = { pinching: false, visible: false, x: 0, y: 0 }

const assetUrl = (path: string) => new URL(`./${path}`, document.baseURI).toString()

/**
 * Local-only MediaPipe runtime. It runs in the Electron renderer and only asks
 * for camera access after the user turns Air mouse on. The main-process bridge
 * injects Chromium input into this Shiva window only; it never controls other
 * applications or sends video/landmarks to the agent/backend.
 */
export function AirMouseRuntime() {
  const settings = useStore($airMouseSettings)
  const [pointer, setPointer] = useState<PointerState>(EMPTY_POINTER)
  const [systemBounds, setSystemBounds] = useState({ height: window.innerHeight, width: window.innerWidth, x: 0, y: 0 })
  const latestSettings = useRef(settings)

  latestSettings.current = settings

  useEffect(() => {
    const airMouse = window.shivaDesktop?.airMouse

    if (!airMouse?.setSystemControl) {return}

    void airMouse.setSystemControl(settings.enabled && settings.scope === 'system')

    return () => {
      void airMouse.setSystemControl(false)
    }
  }, [settings.enabled, settings.scope])

  useEffect(() => {
    if (settings.scope !== 'system' || !window.shivaDesktop?.airMouse?.systemBounds) {return}
    void window.shivaDesktop.airMouse.systemBounds().then(setSystemBounds).catch(() => undefined)
  }, [settings.scope])

  useEffect(() => {
    if (!settings.enabled) {
      setPointer(EMPTY_POINTER)
      setAirMouseStatus({ phase: 'off' })

      return
    }

    let disposed = false
    let frameId: null | number = null
    let landmarker: { close: () => void; detectForVideo: (video: HTMLVideoElement, timestamp: number) => any } | null = null
    let stream: MediaStream | null = null
    let lastPoint: null | Point = null
    let pinching = false
    let lastInferenceAt = 0

    const send = (event: { type: 'down' | 'move' | 'up'; x: number; y: number }) => {
      window.shivaDesktop?.airMouse?.input({ ...event, scope: latestSettings.current.scope })
    }

    const releasePinch = () => {
      if (!pinching || !lastPoint) {
        return
      }

      send({ type: 'up', ...lastPoint })
      pinching = false
    }

    const stop = () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId)
      }

      releasePinch()
      landmarker?.close()
      stream?.getTracks().forEach(track => track.stop())
      setPointer(EMPTY_POINTER)
    }

    const start = async () => {
      setAirMouseStatus({ phase: 'loading' })

      try {
        // Dynamic import keeps the 30+ MB WASM runtime off Shiva's normal
        // startup path. Files and model are packaged under public/mediapipe.
        const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
        const vision = await FilesetResolver.forVisionTasks(assetUrl('mediapipe/wasm'))

        if (disposed) {
          return
        }

        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: assetUrl('mediapipe/hand_landmarker.task') },
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
          numHands: 1,
          runningMode: 'video'
        })

        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            deviceId: latestSettings.current.cameraDeviceId ? { exact: latestSettings.current.cameraDeviceId } : undefined,
            frameRate: { ideal: 30, max: 30 },
            height: { ideal: 480 },
            width: { ideal: 640 }
          }
        })

        if (disposed) {
          stop()

          return
        }

        const video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.srcObject = stream
        await video.play()

        if (disposed) {
          stop()

          return
        }

        setAirMouseStatus({ phase: 'ready', message: 'Show one hand to begin' })

        const tick = () => {
          if (disposed || !landmarker) {
            return
          }

          frameId = requestAnimationFrame(tick)

          // detectForVideo is synchronous. Cap it at 30fps so animation and
          // typing remain responsive on an ordinary laptop CPU.
          const now = performance.now()

          if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || now - lastInferenceAt < 1000 / 30) {
            return
          }

          lastInferenceAt = now

          const result = landmarker.detectForVideo(video, now)

          const index = result.landmarks.findIndex((_: unknown, handIndex: number) => {
            const requested = latestSettings.current.hand
            const handedness = result.handedness?.[handIndex]?.[0]?.categoryName?.toLowerCase()

            return requested === 'any' || handedness === requested
          })

          if (index < 0) {
            releasePinch()
            setPointer(previous => (previous.visible ? EMPTY_POINTER : previous))
            setAirMouseStatus({ phase: 'ready', message: 'Show one hand to begin' })

            return
          }

          const landmarks = result.landmarks[index] as Array<Point>
          const indexTip = landmarks[8]
          const thumbTip = landmarks[4]
          const wrist = landmarks[0]
          const middleKnuckle = landmarks[9]

          if (!indexTip || !thumbTip || !wrist || !middleKnuckle) {
            return
          }

          const current = latestSettings.current
          const viewport = current.scope === 'system' ? systemBounds : { height: window.innerHeight, width: window.innerWidth, x: 0, y: 0 }
          const mappedPoint = mapToViewport(indexTip, viewport, current)

          const mapped = current.scope === 'system'
            ? { x: mappedPoint.x + systemBounds.x, y: mappedPoint.y + systemBounds.y }
            : mappedPoint

          lastPoint = smoothPoint(lastPoint, mapped, current.smoothing)
          const pinchRatio = distance(indexTip, thumbTip) / Math.max(distance(wrist, middleKnuckle), 0.0001)
          const nextPinching = pinchRatio <= current.pinchThreshold

          send({ type: 'move', ...lastPoint })

          if (nextPinching && !pinching) {
            send({ type: 'down', ...lastPoint })
          } else if (!nextPinching && pinching) {
            send({ type: 'up', ...lastPoint })
          }

          pinching = nextPinching
          setPointer({ pinching, visible: true, ...lastPoint })
          setAirMouseStatus({ phase: 'tracking', message: pinching ? 'Pinching — click / drag' : 'Move your index finger' })
        }

        tick()
      } catch (error) {
        if (!disposed) {
          const message = error instanceof Error ? error.message : 'Camera or hand model could not start.'
          setAirMouseStatus({ message, phase: 'error' })
          setPointer(EMPTY_POINTER)
        }

        stop()
      }
    }

    void start()

    return () => {
      disposed = true
      stop()
    }
  }, [settings.enabled, settings.cameraDeviceId, settings.scope, systemBounds])

  if (!settings.enabled || !settings.showPointer || !pointer.visible) {
    return null
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-[9999] size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-500/70 shadow-lg transition-[width,height,background-color] duration-75"
      style={{
        backgroundColor: pointer.pinching ? 'var(--ui-red, #ef4444)' : undefined,
        height: pointer.pinching ? 14 : 20,
        left: pointer.x,
        top: pointer.y,
        width: pointer.pinching ? 14 : 20
      }}
    />
  )
}
