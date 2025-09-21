import { useEffect } from "react"
import { useNotifications } from "@/components/notification-system"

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

interface ThresholdSettings {
  downloadThreshold: number
  uploadThreshold: number
  pingThreshold: number
  notificationsEnabled: boolean
}

export function useSpeedMonitor(results: SpeedTestResult[], settings: ThresholdSettings) {
  const { addNotification } = useNotifications()

  useEffect(() => {
    if (!settings.notificationsEnabled || results.length === 0) return

    const latestResult = results[0]
    if (!latestResult || latestResult.status !== "completed") return

    // Check for threshold violations
    const violations = []

    if (latestResult.downloadSpeed < settings.downloadThreshold) {
      violations.push(
        `Download speed (${latestResult.downloadSpeed.toFixed(1)} Mbps) below threshold (${settings.downloadThreshold} Mbps)`,
      )
    }

    if (latestResult.uploadSpeed < settings.uploadThreshold) {
      violations.push(
        `Upload speed (${latestResult.uploadSpeed.toFixed(1)} Mbps) below threshold (${settings.uploadThreshold} Mbps)`,
      )
    }

    if (latestResult.ping > settings.pingThreshold) {
      violations.push(`Ping (${latestResult.ping.toFixed(0)}ms) above threshold (${settings.pingThreshold}ms)`)
    }

    // Send notifications for violations
    violations.forEach((violation) => {
      addNotification({
        type: "warning",
        title: "Performance Alert",
        message: violation,
        testId: latestResult.id,
      })
    })

    // Check for failed tests
    if (latestResult.status === "failed") {
      addNotification({
        type: "error",
        title: "Test Failed",
        message: "Speed test failed to complete. Check your internet connection.",
        testId: latestResult.id,
      })
    }

    // Check for excellent performance
    if (
      latestResult.downloadSpeed > settings.downloadThreshold * 1.5 &&
      latestResult.uploadSpeed > settings.uploadThreshold * 1.5 &&
      latestResult.ping < settings.pingThreshold * 0.5
    ) {
      addNotification({
        type: "success",
        title: "Excellent Performance",
        message: `Outstanding speeds: ${latestResult.downloadSpeed.toFixed(1)}↓ / ${latestResult.uploadSpeed.toFixed(1)}↑ Mbps, ${latestResult.ping.toFixed(0)}ms ping`,
        testId: latestResult.id,
      })
    }
  }, [results, settings, addNotification])

  // Monitor for connection issues
  useEffect(() => {
    if (!settings.notificationsEnabled || results.length < 3) return

    const recentResults = results.slice(0, 3)
    const allFailed = recentResults.every((r) => r.status === "failed")
    const significantDrop =
      recentResults.length >= 2 && recentResults[0].downloadSpeed < recentResults[1].downloadSpeed * 0.5

    if (allFailed) {
      addNotification({
        type: "error",
        title: "Connection Issues",
        message: "Multiple consecutive test failures detected. Check your internet connection.",
      })
    }

    if (significantDrop) {
      addNotification({
        type: "warning",
        title: "Speed Drop Detected",
        message: `Significant speed reduction detected. Current: ${recentResults[0].downloadSpeed.toFixed(1)} Mbps, Previous: ${recentResults[1].downloadSpeed.toFixed(1)} Mbps`,
      })
    }
  }, [results, settings, addNotification])
}
