import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Bell, Clock, Download, Upload, Wifi, Settings } from "lucide-react"

export interface SpeedTestSettings {
  // Thresholds
  downloadThreshold: number
  uploadThreshold: number
  pingThreshold: number
  
  // Notifications
  notificationsEnabled: boolean
  notificationChannels: {
    browser: boolean
    email: boolean
    webhook: boolean
  }
  
  // Automation
  autoTestEnabled: boolean
  autoTestInterval: number // in minutes
  
  // Data retention
  dataRetentionDays: number
  
  // Test preferences
  preferredServer: string
  testService: "librespeed" | "ookla"
}

interface SettingsPanelProps {
  settings: SpeedTestSettings
  onSettingsChange: (settings: SpeedTestSettings) => void
}

const defaultSettings: SpeedTestSettings = {
  downloadThreshold: 50,
  uploadThreshold: 25,
  pingThreshold: 100,
  notificationsEnabled: true,
  notificationChannels: {
    browser: true,
    email: false,
    webhook: false,
  },
  autoTestEnabled: false,
  autoTestInterval: 60,
  dataRetentionDays: 30,
  preferredServer: "auto",
  testService: "librespeed",
}

export function SettingsPanel({ settings, onSettingsChange }: SettingsPanelProps) {
  const [localSettings, setLocalSettings] = useState<SpeedTestSettings>(settings)
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    setLocalSettings(settings)
    setHasChanges(false)
  }, [settings])

  const updateSetting = <K extends keyof SpeedTestSettings>(
    key: K,
    value: SpeedTestSettings[K]
  ) => {
    const updated = { ...localSettings, [key]: value }
    setLocalSettings(updated)
    setHasChanges(true)
  }

  const updateNotificationChannel = (channel: keyof SpeedTestSettings["notificationChannels"], enabled: boolean) => {
    const updated = {
      ...localSettings,
      notificationChannels: {
        ...localSettings.notificationChannels,
        [channel]: enabled,
      },
    }
    setLocalSettings(updated)
    setHasChanges(true)
  }

  const handleSave = () => {
    onSettingsChange(localSettings)
    setHasChanges(false)
  }

  const handleReset = () => {
    setLocalSettings(defaultSettings)
    setHasChanges(true)
  }

  return (
    <div className="space-y-6">
      {/* Performance Thresholds */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Performance Thresholds
          </CardTitle>
          <CardDescription>
            Set minimum acceptable performance levels for notifications
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="download-threshold" className="flex items-center gap-2">
                <Download className="w-4 h-4 text-chart-1" />
                Download (Mbps)
              </Label>
              <Input
                id="download-threshold"
                type="number"
                value={localSettings.downloadThreshold}
                onChange={(e) => updateSetting("downloadThreshold", Number(e.target.value))}
                min="0"
                step="0.1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="upload-threshold" className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-chart-2" />
                Upload (Mbps)
              </Label>
              <Input
                id="upload-threshold"
                type="number"
                value={localSettings.uploadThreshold}
                onChange={(e) => updateSetting("uploadThreshold", Number(e.target.value))}
                min="0"
                step="0.1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ping-threshold" className="flex items-center gap-2">
                <Wifi className="w-4 h-4" />
                Ping (ms)
              </Label>
              <Input
                id="ping-threshold"
                type="number"
                value={localSettings.pingThreshold}
                onChange={(e) => updateSetting("pingThreshold", Number(e.target.value))}
                min="0"
                step="1"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Notifications
          </CardTitle>
          <CardDescription>
            Configure how and when you receive alerts
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Notifications</Label>
              <div className="text-sm text-muted-foreground">
                Receive alerts when performance drops below thresholds
              </div>
            </div>
            <Switch
              checked={localSettings.notificationsEnabled}
              onCheckedChange={(checked) => updateSetting("notificationsEnabled", checked)}
            />
          </div>

          {localSettings.notificationsEnabled && (
            <>
              <Separator />
              <div className="space-y-3">
                <Label className="text-sm font-medium">Notification Channels</Label>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Browser notifications</span>
                      <Badge variant="secondary" className="text-xs">Recommended</Badge>
                    </div>
                    <Switch
                      checked={localSettings.notificationChannels.browser}
                      onCheckedChange={(checked) => updateNotificationChannel("browser", checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Email notifications</span>
                    <Switch
                      checked={localSettings.notificationChannels.email}
                      onCheckedChange={(checked) => updateNotificationChannel("email", checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Webhook notifications</span>
                    <Switch
                      checked={localSettings.notificationChannels.webhook}
                      onCheckedChange={(checked) => updateNotificationChannel("webhook", checked)}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Automation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Automation
          </CardTitle>
          <CardDescription>
            Configure automatic speed testing
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Automatic Testing</Label>
              <div className="text-sm text-muted-foreground">
                Run speed tests automatically at regular intervals
              </div>
            </div>
            <Switch
              checked={localSettings.autoTestEnabled}
              onCheckedChange={(checked) => updateSetting("autoTestEnabled", checked)}
            />
          </div>

          {localSettings.autoTestEnabled && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="test-interval">Test Interval</Label>
                <Select
                  value={localSettings.autoTestInterval.toString()}
                  onValueChange={(value) => updateSetting("autoTestInterval", Number(value))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">Every 15 minutes</SelectItem>
                    <SelectItem value="30">Every 30 minutes</SelectItem>
                    <SelectItem value="60">Every hour</SelectItem>
                    <SelectItem value="120">Every 2 hours</SelectItem>
                    <SelectItem value="360">Every 6 hours</SelectItem>
                    <SelectItem value="720">Every 12 hours</SelectItem>
                    <SelectItem value="1440">Daily</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Test Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Test Configuration</CardTitle>
          <CardDescription>
            Configure speed test preferences
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="test-service">Test Service</Label>
              <Select
                value={localSettings.testService}
                onValueChange={(value) => updateSetting("testService", value as "librespeed" | "ookla")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="librespeed">LibreSpeed</SelectItem>
                  <SelectItem value="ookla">Ookla Speedtest</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="preferred-server">Preferred Server</Label>
              <Select
                value={localSettings.preferredServer}
                onValueChange={(value) => updateSetting("preferredServer", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto-select</SelectItem>
                  <SelectItem value="local">Local server</SelectItem>
                  <SelectItem value="custom">Custom server</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle>Data Management</CardTitle>
          <CardDescription>
            Configure data retention and cleanup
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="retention-days">Data Retention (days)</Label>
            <Input
              id="retention-days"
              type="number"
              value={localSettings.dataRetentionDays}
              onChange={(e) => updateSetting("dataRetentionDays", Number(e.target.value))}
              min="1"
              max="365"
            />
            <div className="text-sm text-muted-foreground">
              Test results older than this will be automatically deleted
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={handleReset}>
          Reset to Defaults
        </Button>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="secondary">Unsaved changes</Badge>
          )}
          <Button onClick={handleSave} disabled={!hasChanges}>
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  )
}

export { defaultSettings }