import { useStore } from '@nanostores/react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Eye, RefreshCw, SteeringWheel } from '@/lib/icons'
import { $airMouseSettings, $airMouseStatus, setAirMouseSettings } from '@/store/air-mouse'

import { ListRow, Pill, SettingsContent, SettingsSection, ToggleRow } from './primitives'

interface CameraOption {
  id: string
  label: string
}

function RangeControl({
  ariaLabel,
  max,
  min,
  onChange,
  step,
  value
}: {
  ariaLabel: string
  max: number
  min: number
  onChange: (value: number) => void
  step: number
  value: number
}) {
  return (
    <input
      aria-label={ariaLabel}
      className="h-2 w-full cursor-pointer accent-primary"
      max={max}
      min={min}
      onChange={event => onChange(Number(event.target.value))}
      step={step}
      type="range"
      value={value}
    />
  )
}

export function AirMouseSettings() {
  const settings = useStore($airMouseSettings)
  const status = useStore($airMouseStatus)
  const [cameras, setCameras] = useState<CameraOption[]>([])

  const refreshCameras = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setCameras(
        devices
          .filter(device => device.kind === 'videoinput')
          .map((device, index) => ({ id: device.deviceId, label: device.label || `Camera ${index + 1}` }))
      )
    } catch {
      setCameras([])
    }
  }

  useEffect(() => {
    void refreshCameras()
  }, [settings.enabled])

  const statusTone = status.phase === 'error' ? 'warn' : status.phase === 'tracking' ? 'primary' : 'muted'

  return (
    <SettingsContent>
      <div>
        <SettingsSection aside={<Pill tone={statusTone}>{status.phase}</Pill>} icon={SteeringWheel} title="Air mouse">
          <p className="mb-2 max-w-2xl text-[length:var(--conversation-caption-font-size)] leading-(--conversation-caption-line-height) text-(--ui-text-tertiary)">
            Use your webcam and the local MediaPipe Hand Landmarker to control Shiva. Move your index finger to move the in-app
            pointer; touch your thumb and index finger to click or hold to drag. Video stays on this computer and is never sent to
            Shiva’s backend.
          </p>
          <ToggleRow
            checked={settings.enabled}
            description="Starts the camera only while this switch is on. Turn it off any time with your normal mouse or keyboard."
            label="Enable air mouse"
            onChange={enabled => setAirMouseSettings({ enabled })}
          />
          <ToggleRow
            checked={settings.scope === 'system'}
            description="Windows only. This explicitly allows Shiva Desktop to move the real system cursor and click outside Shiva. Keep it off while testing gestures."
            label="Control the full laptop (Windows)"
            onChange={systemControl => setAirMouseSettings({ scope: systemControl ? 'system' : 'shiva' })}
          />
          <ListRow description={status.message ?? 'Off'} title="Status" />
        </SettingsSection>

        <SettingsSection icon={SteeringWheel} title="Tracking">
          <ListRow
            action={
              <Select onValueChange={hand => setAirMouseSettings({ hand: hand as 'any' | 'left' | 'right' })} value={settings.hand}>
                <SelectTrigger aria-label="Tracked hand" className="w-40" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any hand</SelectItem>
                  <SelectItem value="right">Right hand</SelectItem>
                  <SelectItem value="left">Left hand</SelectItem>
                </SelectContent>
              </Select>
            }
            description="Ignore the other hand when two people are in view."
            title="Tracked hand"
          />
          <ListRow
            action={
              <div className="w-52">
                <RangeControl
                  ariaLabel="Pointer sensitivity"
                  max={1.45}
                  min={0.55}
                  onChange={sensitivity => setAirMouseSettings({ sensitivity })}
                  step={0.05}
                  value={settings.sensitivity}
                />
              </div>
            }
            description={`How much cursor movement your hand creates: ${settings.sensitivity.toFixed(2)}×.`}
            title="Sensitivity"
          />
          <ListRow
            action={
              <div className="w-52">
                <RangeControl
                  ariaLabel="Pointer smoothing"
                  max={0.8}
                  min={0.05}
                  onChange={smoothing => setAirMouseSettings({ smoothing })}
                  step={0.05}
                  value={settings.smoothing}
                />
              </div>
            }
            description={`Steadies camera jitter. Current smoothing: ${Math.round(settings.smoothing * 100)}%.`}
            title="Smoothing"
          />
          <ListRow
            action={
              <div className="w-52">
                <RangeControl
                  ariaLabel="Pinch click threshold"
                  max={0.8}
                  min={0.2}
                  onChange={pinchThreshold => setAirMouseSettings({ pinchThreshold })}
                  step={0.02}
                  value={settings.pinchThreshold}
                />
              </div>
            }
            description={`Higher is easier to pinch; lower helps prevent accidental clicks. Current: ${settings.pinchThreshold.toFixed(2)}.`}
            title="Pinch click threshold"
          />
          <ToggleRow
            checked={settings.mirror}
            description="Recommended for a front-facing webcam: move your hand left to go left."
            label="Mirror camera movement"
            onChange={mirror => setAirMouseSettings({ mirror })}
          />
          <ToggleRow
            checked={settings.showPointer}
            description="Show Shiva’s blue air-pointer dot. It does not replace your normal system cursor."
            label="Show air pointer"
            onChange={showPointer => setAirMouseSettings({ showPointer })}
          />
        </SettingsSection>

        <SettingsSection icon={Eye} title="Camera">
          <ListRow
            action={
              <div className="flex items-center gap-2">
                <Select
                  onValueChange={cameraDeviceId =>
                    setAirMouseSettings({ cameraDeviceId: cameraDeviceId === 'system-default' ? null : cameraDeviceId })
                  }
                  value={settings.cameraDeviceId ?? 'system-default'}
                >
                  <SelectTrigger aria-label="Camera" className="w-52" size="sm">
                    <SelectValue placeholder="System default" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system-default">System default</SelectItem>
                    {cameras.map(camera => (
                      <SelectItem key={camera.id} value={camera.id}>
                        {camera.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button aria-label="Refresh cameras" onClick={() => void refreshCameras()} size="icon-xs" type="button" variant="ghost">
                  <RefreshCw />
                </Button>
              </div>
            }
            description="Camera names appear after the operating system grants camera permission. Changing this restarts air mouse."
            title="Camera source"
          />
        </SettingsSection>
      </div>
    </SettingsContent>
  )
}
