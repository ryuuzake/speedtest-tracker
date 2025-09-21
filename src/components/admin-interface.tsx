import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { AlertTriangle, Clock, Bell, Trash2, Download, Server } from "lucide-react"
import { GearIcon } from "@radix-ui/react-icons"

interface AdminSettings {
  autoTestEnabled: boolean
  testInterval: number
  downloadThreshold: number
  uploadThreshold: number
  pingThreshold: number
  notificationsEnabled: boolean
  emailNotifications: boolean
  retentionDays: number
  testServer: string
}

interface SpeedTestResult {
  id: string
  timestamp: Date
  downloadSpeed: number
  uploadSpeed: number
  ping: number
  jitter: number
  server: string
  status: "completed" | "running" | "failed"
}

interface AdminInterfaceProps {
  results: SpeedTestResult[]
  onClearResults: () => void
  onExportResults: () => void
}

export function AdminInterface({ results, onClearResults, onExportResults }: AdminInterfaceProps) {
  const [settings, setSettings] = useState<AdminSettings>({
    autoTestEnabled: false,
    testInterval: 60,
    downloadThreshold: 50,
    uploadThreshold: 25,
    pingThreshold: 100,
    notificationsEnabled: true,
    emailNotifications: false,
    retentionDays: 30,
    testServer: "auto",
  })

  const updateSetting = <K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  const saveSettings = () => {
    localStorage.setItem("speedtest-admin-settings", JSON.stringify(settings))
    // Show success toast or notification
  }

  const getThresholdStatus = (value: number, threshold: number, type: "speed" | "ping") => {
    if (type === "ping") {
      return value <= threshold ? "good" : "warning"
    }
    return value >= threshold ? "good" : "warning"
  }

  const failedTests = results.filter((r) => r.status === "failed").length
  const belowThresholdTests = results.filter(
    (r) =>
      r.downloadSpeed < settings.downloadThreshold ||
      r.uploadSpeed < settings.uploadThreshold ||
      r.ping > settings.pingThreshold,
  ).length

  return (
    <div className="space-y-6">
      {/* Admin Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tests</CardTitle>
            <GearIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{results.length}</div>
            <p className="text-xs text-muted-foreground">
              {results.length > 0
                ? `Since ${results[results.length - 1]?.timestamp.toLocaleDateString()}`
                : "No tests yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Tests</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{failedTests}</div>
            <p className="text-xs text-muted-foreground">
              {results.length > 0
                ? `${((failedTests / results.length) * 100).toFixed(1)}% failure rate`
                : "0% failure rate"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Below Threshold</CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{belowThresholdTests}</div>
            <p className="text-xs text-muted-foreground">
              {results.length > 0
                ? `${((belowThresholdTests / results.length) * 100).toFixed(1)}% below thresholds`
                : "0% below thresholds"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Admin Tabs */}
      <Tabs defaultValue="scheduling" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="scheduling">Scheduling</TabsTrigger>
          <TabsTrigger value="thresholds">Thresholds</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
        </TabsList>

        <TabsContent value="scheduling">
          <Card>
            <CardHeader>
              <CardTitle>Test Scheduling</CardTitle>
              <CardDescription>Configure automatic speed test execution</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">Automatic Testing</Label>
                  <div className="text-sm text-muted-foreground">
                    Run speed tests automatically at regular intervals
                  </div>
                </div>
                <Switch
                  checked={settings.autoTestEnabled}
                  onCheckedChange={(checked) => updateSetting("autoTestEnabled", checked)}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="interval">Test Interval (minutes)</Label>
                <Select
                  value={settings.testInterval.toString()}
                  onValueChange={(value) => updateSetting("testInterval", Number.parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                    <SelectItem value="120">2 hours</SelectItem>
                    <SelectItem value="360">6 hours</SelectItem>
                    <SelectItem value="720">12 hours</SelectItem>
                    <SelectItem value="1440">24 hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="server">Test Server</Label>
                <Select value={settings.testServer} onValueChange={(value) => updateSetting("testServer", value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto-select (Recommended)</SelectItem>
                    <SelectItem value="local">Local Test Server</SelectItem>
                    <SelectItem value="speedtest-1">Speedtest.net Server 1</SelectItem>
                    <SelectItem value="speedtest-2">Speedtest.net Server 2</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2 p-4 bg-muted/50 rounded-lg">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <div className="text-sm">
                  <div className="font-medium">Next scheduled test</div>
                  <div className="text-muted-foreground">
                    {settings.autoTestEnabled ? "In 45 minutes" : "Automatic testing disabled"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="thresholds">
          <Card>
            <CardHeader>
              <CardTitle>Performance Thresholds</CardTitle>
              <CardDescription>Set minimum acceptable performance levels</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="download-threshold">Download Speed (Mbps)</Label>
                  <Input
                    id="download-threshold"
                    type="number"
                    value={settings.downloadThreshold}
                    onChange={(e) => updateSetting("downloadThreshold", Number.parseFloat(e.target.value))}
                    min="1"
                    max="1000"
                  />
                  <div className="text-xs text-muted-foreground">Minimum acceptable download speed</div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="upload-threshold">Upload Speed (Mbps)</Label>
                  <Input
                    id="upload-threshold"
                    type="number"
                    value={settings.uploadThreshold}
                    onChange={(e) => updateSetting("uploadThreshold", Number.parseFloat(e.target.value))}
                    min="1"
                    max="1000"
                  />
                  <div className="text-xs text-muted-foreground">Minimum acceptable upload speed</div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ping-threshold">Ping (ms)</Label>
                  <Input
                    id="ping-threshold"
                    type="number"
                    value={settings.pingThreshold}
                    onChange={(e) => updateSetting("pingThreshold", Number.parseFloat(e.target.value))}
                    min="1"
                    max="1000"
                  />
                  <div className="text-xs text-muted-foreground">Maximum acceptable ping time</div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Recent Performance vs Thresholds</h4>
                <div className="space-y-2">
                  {results.slice(0, 5).map((result) => (
                    <div key={result.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="text-sm text-muted-foreground">{result.timestamp.toLocaleString()}</div>
                      <div className="flex items-center gap-4">
                        <Badge
                          variant={
                            getThresholdStatus(result.downloadSpeed, settings.downloadThreshold, "speed") === "good"
                              ? "default"
                              : "destructive"
                          }
                        >
                          ↓ {result.downloadSpeed.toFixed(1)} Mbps
                        </Badge>
                        <Badge
                          variant={
                            getThresholdStatus(result.uploadSpeed, settings.uploadThreshold, "speed") === "good"
                              ? "default"
                              : "destructive"
                          }
                        >
                          ↑ {result.uploadSpeed.toFixed(1)} Mbps
                        </Badge>
                        <Badge
                          variant={
                            getThresholdStatus(result.ping, settings.pingThreshold, "ping") === "good"
                              ? "default"
                              : "destructive"
                          }
                        >
                          {result.ping.toFixed(0)}ms
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Settings</CardTitle>
              <CardDescription>Configure alerts for performance issues</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">Enable Notifications</Label>
                  <div className="text-sm text-muted-foreground">
                    Receive alerts when performance drops below thresholds
                  </div>
                </div>
                <Switch
                  checked={settings.notificationsEnabled}
                  onCheckedChange={(checked) => updateSetting("notificationsEnabled", checked)}
                />
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">Email Notifications</Label>
                  <div className="text-sm text-muted-foreground">Send email alerts for critical performance issues</div>
                </div>
                <Switch
                  checked={settings.emailNotifications}
                  onCheckedChange={(checked) => updateSetting("emailNotifications", checked)}
                  disabled={!settings.notificationsEnabled}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@example.com"
                  disabled={!settings.emailNotifications}
                />
              </div>

              <div className="p-4 bg-muted/50 rounded-lg">
                <h4 className="font-medium mb-2">Notification Triggers</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Download speed below {settings.downloadThreshold} Mbps</li>
                  <li>• Upload speed below {settings.uploadThreshold} Mbps</li>
                  <li>• Ping above {settings.pingThreshold}ms</li>
                  <li>• Test failures</li>
                  <li>• Connection timeouts</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle>Data Management</CardTitle>
              <CardDescription>Manage test data and system maintenance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="retention">Data Retention (days)</Label>
                <Select
                  value={settings.retentionDays.toString()}
                  onValueChange={(value) => updateSetting("retentionDays", Number.parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 days</SelectItem>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                    <SelectItem value="365">1 year</SelectItem>
                    <SelectItem value="0">Keep forever</SelectItem>
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">
                  Automatically delete test results older than this period
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Data Actions</h4>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    onClick={onExportResults}
                    variant="outline"
                    className="flex items-center gap-2 bg-transparent"
                  >
                    <Download className="w-4 h-4" />
                    Export Data
                  </Button>
                  <Button onClick={onClearResults} variant="destructive" className="flex items-center gap-2">
                    <Trash2 className="w-4 h-4" />
                    Clear All Data
                  </Button>
                </div>
              </div>

              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Server className="w-4 h-4 text-muted-foreground" />
                  <h4 className="font-medium">Storage Information</h4>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <div>Total test records: {results.length}</div>
                  <div>Storage used: ~{(results.length * 0.5).toFixed(1)} KB</div>
                  <div>
                    Oldest record:{" "}
                    {results.length > 0 ? results[results.length - 1]?.timestamp.toLocaleDateString() : "None"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Settings */}
      <div className="flex justify-end">
        <Button onClick={saveSettings} className="flex items-center gap-2">
          <GearIcon className="w-4 h-4" />
          Save Settings
        </Button>
      </div>
    </div>
  )
}
