import { createLazyFileRoute } from "@tanstack/react-router";

export const Route = createLazyFileRoute("/_app/")({
  component: SpeedTestTracker,
});

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Activity,
  Download,
  Upload,
  Wifi,
  Clock,
  Play,
  Pause,
} from "lucide-react";
import { SpeedChart } from "@/components/speed-chart";
import { RecentTests } from "@/components/recent-tests";
import { TestHistory } from "@/components/test-history";
import { AdminInterface } from "@/components/admin-interface";
import {
  NotificationProvider,
  NotificationBell,
  NotificationCenter,
} from "@/components/notification-system";
import { useSpeedMonitor } from "@/hooks/use-speed-monitor";
import { Toaster } from "@/components/ui/toaster";
import {
  speedTestService,
  type SpeedTestResult,
} from "@/lib/speedtest-service";
import {
  SettingsPanel,
  defaultSettings,
  type SpeedTestSettings,
} from "@/components/settings-panel";
import { notificationService } from "@/lib/notification-service";
import { apiService, downloadFile, getMimeType } from "@/lib/api-service";

interface TestProgress {
  phase: "ping" | "download" | "upload" | "complete";
  progress: number;
  currentMetric?: number;
}

function SpeedTestTrackerContent() {
  const [isRunning, setIsRunning] = useState(false);
  const [currentTest, setCurrentTest] = useState<TestProgress | null>(null);
  const [testResults, setTestResults] = useState<SpeedTestResult[]>([]);
  const [autoTest, setAutoTest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SpeedTestSettings>(defaultSettings);

  // Extract monitoring settings from main settings
  const monitorSettings = {
    downloadThreshold: settings.downloadThreshold,
    uploadThreshold: settings.uploadThreshold,
    pingThreshold: settings.pingThreshold,
    notificationsEnabled: settings.notificationsEnabled,
  };

  // Use speed monitoring hook
  useSpeedMonitor(testResults, monitorSettings);

  // Load test results and settings from PocketBase on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        const results = await speedTestService.getResults(50);
        setTestResults(results);

        // Load settings from localStorage (could be moved to PocketBase later)
        const savedSettings = localStorage.getItem("speedtest-settings");
        if (savedSettings) {
          setSettings(JSON.parse(savedSettings));
        }
      } catch (error) {
        console.error("Failed to load data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Auto-test effect
  useEffect(() => {
    if (!settings.autoTestEnabled) return;

    const interval = setInterval(
      () => {
        if (!isRunning) {
          runSpeedTest();
        }
      },
      settings.autoTestInterval * 60 * 1000,
    );

    return () => clearInterval(interval);
  }, [settings.autoTestEnabled, settings.autoTestInterval, isRunning]);

  const handleSettingsChange = (newSettings: SpeedTestSettings) => {
    setSettings(newSettings);
    setAutoTest(newSettings.autoTestEnabled);
    localStorage.setItem("speedtest-settings", JSON.stringify(newSettings));
  };

  const runSpeedTest = async () => {
    if (isRunning) return;

    setIsRunning(true);
    setCurrentTest({ phase: "ping", progress: 0 });

    try {
      const result = await speedTestService.runSpeedTest((progress) => {
        setCurrentTest(progress);
      }, autoTest);

      // Process result through notification service
      await notificationService.processResult(result, settings);

      // Refresh results list
      const updatedResults = await speedTestService.getResults(50);
      setTestResults(updatedResults);
    } catch (error) {
      console.error("Speed test failed:", error);
      // Refresh results to show failed test
      const updatedResults = await speedTestService.getResults(50);
      setTestResults(updatedResults);
    } finally {
      setCurrentTest(null);
      setIsRunning(false);
    }
  };

  const handleClearResults = async () => {
    if (
      confirm(
        "Are you sure you want to clear all test results? This action cannot be undone.",
      )
    ) {
      try {
        await speedTestService.deleteAllResults();
        setTestResults([]);
      } catch (error) {
        console.error("Failed to clear results:", error);
      }
    }
  };

  const handleExportResults = async (
    format: "json" | "csv" | "xml" = "json",
  ) => {
    try {
      const response = await apiService.exportResults(format);
      if (response.success && response.data) {
        const filename = `speedtest-results-${new Date().toISOString().split("T")[0]}.${format}`;
        downloadFile(response.data, filename, getMimeType(format));
      } else {
        console.error("Export failed:", response.error);
      }
    } catch (error) {
      console.error("Export error:", error);
    }
  };

  const latestResult = testResults[0];
  const avgDownload =
    testResults.length > 0
      ? testResults.reduce((sum, r) => sum + r.downloadSpeed, 0) /
        testResults.length
      : 0;
  const avgUpload =
    testResults.length > 0
      ? testResults.reduce((sum, r) => sum + r.uploadSpeed, 0) /
        testResults.length
      : 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                <Activity className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">
                  Speedtest Tracker
                </h1>
                <p className="text-sm text-muted-foreground">
                  Monitor your internet performance
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <NotificationBell />
              <Badge variant={autoTest ? "default" : "secondary"}>
                {autoTest ? "Auto Testing" : "Manual"}
              </Badge>
              <Button
                onClick={runSpeedTest}
                disabled={isRunning}
                className="flex items-center gap-2"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    Testing...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Run Test
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        {/* Current Test Status */}
        {isRunning && currentTest && (
          <Card className="mb-8 border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 animate-pulse text-primary" />
                Speed Test in Progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">
                    {currentTest.phase === "ping" && currentTest.currentMetric
                      ? `${currentTest.currentMetric.toFixed(1)}ms`
                      : currentTest.phase === "ping"
                        ? "Testing..."
                        : "—"}
                  </div>
                  <div className="text-sm text-muted-foreground">Ping</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">
                    {currentTest.phase === "download" &&
                    currentTest.currentMetric
                      ? `${currentTest.currentMetric.toFixed(1)} Mbps`
                      : currentTest.phase === "download"
                        ? "Testing..."
                        : "—"}
                  </div>
                  <div className="text-sm text-muted-foreground">Download</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">
                    {currentTest.phase === "upload" && currentTest.currentMetric
                      ? `${currentTest.currentMetric.toFixed(1)} Mbps`
                      : currentTest.phase === "upload"
                        ? "Testing..."
                        : "—"}
                  </div>
                  <div className="text-sm text-muted-foreground">Upload</div>
                </div>
              </div>
              <div className="mt-4">
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${currentTest.progress}%` }}
                  />
                </div>
                <div className="text-center text-sm text-muted-foreground mt-2 capitalize">
                  {currentTest.phase === "complete"
                    ? "Completing..."
                    : `Testing ${currentTest.phase}...`}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Latest Download
              </CardTitle>
              <Download className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {latestResult
                  ? `${latestResult.downloadSpeed.toFixed(1)} Mbps`
                  : "—"}
              </div>
              <p className="text-xs text-muted-foreground">
                Avg: {avgDownload > 0 ? `${avgDownload.toFixed(1)} Mbps` : "—"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Latest Upload
              </CardTitle>
              <Upload className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {latestResult
                  ? `${latestResult.uploadSpeed.toFixed(1)} Mbps`
                  : "—"}
              </div>
              <p className="text-xs text-muted-foreground">
                Avg: {avgUpload > 0 ? `${avgUpload.toFixed(1)} Mbps` : "—"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Latest Ping</CardTitle>
              <Wifi className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {latestResult ? `${latestResult.ping.toFixed(1)}ms` : "—"}
              </div>
              <p className="text-xs text-muted-foreground">
                {latestResult && latestResult.ping < 50
                  ? "Excellent"
                  : latestResult && latestResult.ping < 100
                    ? "Good"
                    : "Poor"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tests</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{testResults.length}</div>
              <p className="text-xs text-muted-foreground">
                {latestResult
                  ? `Last: ${latestResult.timestamp.toLocaleDateString()}`
                  : "No tests yet"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="admin">Admin</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SpeedChart results={testResults} />
              <RecentTests results={testResults.slice(0, 10)} />
            </div>
          </TabsContent>

          <TabsContent value="history">
            <TestHistory results={testResults} />
          </TabsContent>

          <TabsContent value="notifications">
            <NotificationCenter />
          </TabsContent>

          <TabsContent value="admin">
            <AdminInterface
              results={testResults}
              onClearResults={handleClearResults}
              onExportResults={handleExportResults}
            />
          </TabsContent>

          <TabsContent value="settings">
            <SettingsPanel
              settings={settings}
              onSettingsChange={handleSettingsChange}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default function SpeedTestTracker() {
  return (
    <NotificationProvider>
      <SpeedTestTrackerContent />
      <Toaster />
    </NotificationProvider>
  );
}
