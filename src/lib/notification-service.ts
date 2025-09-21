import type { SpeedTestSettings } from "@/components/settings-panel"
import type { SpeedTestResult } from "./speedtest-service"

export interface NotificationChannel {
  id: string
  name: string
  enabled: boolean
  config: Record<string, any>
}

export interface NotificationTrigger {
  id: string
  name: string
  description: string
  enabled: boolean
  condition: (result: SpeedTestResult, settings: SpeedTestSettings) => boolean
  message: (result: SpeedTestResult, settings: SpeedTestSettings) => { title: string; body: string }
}

class NotificationService {
  private channels: Map<string, NotificationChannel> = new Map()
  private triggers: NotificationTrigger[] = []
  private lastNotificationTime: Map<string, number> = new Map()
  private readonly cooldownPeriod = 5 * 60 * 1000 // 5 minutes

  constructor() {
    this.initializeChannels()
    this.initializeTriggers()
  }

  private initializeChannels() {
    // Browser notifications
    this.channels.set("browser", {
      id: "browser",
      name: "Browser Notifications",
      enabled: true,
      config: {},
    })

    // Email notifications (placeholder)
    this.channels.set("email", {
      id: "email",
      name: "Email Notifications",
      enabled: false,
      config: {
        smtp: {
          host: "",
          port: 587,
          secure: false,
          auth: { user: "", pass: "" },
        },
        from: "",
        to: [],
      },
    })

    // Webhook notifications
    this.channels.set("webhook", {
      id: "webhook",
      name: "Webhook Notifications",
      enabled: false,
      config: {
        url: "",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        template: {
          title: "{{title}}",
          message: "{{message}}",
          timestamp: "{{timestamp}}",
          data: "{{data}}",
        },
      },
    })

    // Discord webhook
    this.channels.set("discord", {
      id: "discord",
      name: "Discord Webhook",
      enabled: false,
      config: {
        webhookUrl: "",
        username: "Speedtest Tracker",
        avatar: "",
      },
    })

    // Slack webhook
    this.channels.set("slack", {
      id: "slack",
      name: "Slack Webhook",
      enabled: false,
      config: {
        webhookUrl: "",
        channel: "#general",
        username: "Speedtest Tracker",
        iconEmoji: ":warning:",
      },
    })
  }

  private initializeTriggers() {
    this.triggers = [
      {
        id: "download-threshold",
        name: "Download Speed Below Threshold",
        description: "Triggered when download speed falls below the configured threshold",
        enabled: true,
        condition: (result, settings) => 
          result.status === "completed" && result.downloadSpeed < settings.downloadThreshold,
        message: (result, settings) => ({
          title: "Download Speed Alert",
          body: `Download speed (${result.downloadSpeed.toFixed(1)} Mbps) is below threshold (${settings.downloadThreshold} Mbps)`,
        }),
      },
      {
        id: "upload-threshold",
        name: "Upload Speed Below Threshold",
        description: "Triggered when upload speed falls below the configured threshold",
        enabled: true,
        condition: (result, settings) => 
          result.status === "completed" && result.uploadSpeed < settings.uploadThreshold,
        message: (result, settings) => ({
          title: "Upload Speed Alert",
          body: `Upload speed (${result.uploadSpeed.toFixed(1)} Mbps) is below threshold (${settings.uploadThreshold} Mbps)`,
        }),
      },
      {
        id: "ping-threshold",
        name: "Ping Above Threshold",
        description: "Triggered when ping is above the configured threshold",
        enabled: true,
        condition: (result, settings) => 
          result.status === "completed" && result.ping > settings.pingThreshold,
        message: (result, settings) => ({
          title: "High Ping Alert",
          body: `Ping (${result.ping.toFixed(0)}ms) is above threshold (${settings.pingThreshold}ms)`,
        }),
      },
      {
        id: "test-failure",
        name: "Test Failure",
        description: "Triggered when a speed test fails to complete",
        enabled: true,
        condition: (result, settings) => result.status === "failed",
        message: (result, settings) => ({
          title: "Speed Test Failed",
          body: "Speed test failed to complete. Check your internet connection.",
        }),
      },
      {
        id: "excellent-performance",
        name: "Excellent Performance",
        description: "Triggered when all metrics exceed thresholds significantly",
        enabled: true,
        condition: (result, settings) => 
          result.status === "completed" &&
          result.downloadSpeed > settings.downloadThreshold * 1.5 &&
          result.uploadSpeed > settings.uploadThreshold * 1.5 &&
          result.ping < settings.pingThreshold * 0.5,
        message: (result, settings) => ({
          title: "Excellent Performance",
          body: `Outstanding speeds: ${result.downloadSpeed.toFixed(1)}↓ / ${result.uploadSpeed.toFixed(1)}↑ Mbps, ${result.ping.toFixed(0)}ms ping`,
        }),
      },
    ]
  }

  async processResult(result: SpeedTestResult, settings: SpeedTestSettings) {
    if (!settings.notificationsEnabled) return

    for (const trigger of this.triggers) {
      if (!trigger.enabled) continue

      // Check cooldown to prevent spam
      const lastTime = this.lastNotificationTime.get(trigger.id) || 0
      if (Date.now() - lastTime < this.cooldownPeriod) continue

      if (trigger.condition(result, settings)) {
        const { title, body } = trigger.message(result, settings)
        
        await this.sendNotification({
          title,
          body,
          data: { triggerId: trigger.id, testId: result.id },
        }, settings)

        this.lastNotificationTime.set(trigger.id, Date.now())
      }
    }
  }

  private async sendNotification(
    notification: { title: string; body: string; data?: any },
    settings: SpeedTestSettings
  ) {
    const promises: Promise<void>[] = []

    // Browser notifications
    if (settings.notificationChannels.browser && this.channels.get("browser")?.enabled) {
      promises.push(this.sendBrowserNotification(notification))
    }

    // Email notifications
    if (settings.notificationChannels.email && this.channels.get("email")?.enabled) {
      promises.push(this.sendEmailNotification(notification))
    }

    // Webhook notifications
    if (settings.notificationChannels.webhook && this.channels.get("webhook")?.enabled) {
      promises.push(this.sendWebhookNotification(notification))
    }

    await Promise.allSettled(promises)
  }

  private async sendBrowserNotification(notification: { title: string; body: string; data?: any }) {
    if (!("Notification" in window)) {
      console.warn("Browser does not support notifications")
      return
    }

    if (Notification.permission === "default") {
      await Notification.requestPermission()
    }

    if (Notification.permission === "granted") {
      new Notification(notification.title, {
        body: notification.body,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: "speedtest-tracker",
        data: notification.data,
      })
    }
  }

  private async sendEmailNotification(notification: { title: string; body: string; data?: any }) {
    const channel = this.channels.get("email")
    if (!channel?.config.from || !channel?.config.to?.length) {
      console.warn("Email configuration incomplete")
      return
    }

    // In a real implementation, this would integrate with an email service
    console.log("Email notification:", {
      to: channel.config.to,
      subject: notification.title,
      body: notification.body,
    })
  }

  private async sendWebhookNotification(notification: { title: string; body: string; data?: any }) {
    const channel = this.channels.get("webhook")
    if (!channel?.config.url) {
      console.warn("Webhook URL not configured")
      return
    }

    try {
      const payload = {
        title: notification.title,
        message: notification.body,
        timestamp: new Date().toISOString(),
        data: notification.data,
      }

      await fetch(channel.config.url, {
        method: channel.config.method || "POST",
        headers: channel.config.headers || { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    } catch (error) {
      console.error("Failed to send webhook notification:", error)
    }
  }

  async sendDiscordNotification(notification: { title: string; body: string; data?: any }) {
    const channel = this.channels.get("discord")
    if (!channel?.config.webhookUrl) {
      console.warn("Discord webhook URL not configured")
      return
    }

    try {
      const payload = {
        username: channel.config.username || "Speedtest Tracker",
        avatar_url: channel.config.avatar,
        embeds: [
          {
            title: notification.title,
            description: notification.body,
            color: notification.title.includes("Alert") ? 0xff0000 : 0x00ff00,
            timestamp: new Date().toISOString(),
            footer: {
              text: "Speedtest Tracker",
            },
          },
        ],
      }

      await fetch(channel.config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    } catch (error) {
      console.error("Failed to send Discord notification:", error)
    }
  }

  async sendSlackNotification(notification: { title: string; body: string; data?: any }) {
    const channel = this.channels.get("slack")
    if (!channel?.config.webhookUrl) {
      console.warn("Slack webhook URL not configured")
      return
    }

    try {
      const payload = {
        channel: channel.config.channel,
        username: channel.config.username || "Speedtest Tracker",
        icon_emoji: channel.config.iconEmoji || ":warning:",
        attachments: [
          {
            color: notification.title.includes("Alert") ? "danger" : "good",
            title: notification.title,
            text: notification.body,
            ts: Math.floor(Date.now() / 1000),
          },
        ],
      }

      await fetch(channel.config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    } catch (error) {
      console.error("Failed to send Slack notification:", error)
    }
  }

  getChannels(): NotificationChannel[] {
    return Array.from(this.channels.values())
  }

  getTriggers(): NotificationTrigger[] {
    return this.triggers
  }

  updateChannel(channelId: string, config: Partial<NotificationChannel>) {
    const channel = this.channels.get(channelId)
    if (channel) {
      this.channels.set(channelId, { ...channel, ...config })
    }
  }

  updateTrigger(triggerId: string, enabled: boolean) {
    const trigger = this.triggers.find(t => t.id === triggerId)
    if (trigger) {
      trigger.enabled = enabled
    }
  }

  async testNotification(channelId: string) {
    const testNotification = {
      title: "Test Notification",
      body: "This is a test notification from Speedtest Tracker",
      data: { test: true },
    }

    switch (channelId) {
      case "browser":
        await this.sendBrowserNotification(testNotification)
        break
      case "email":
        await this.sendEmailNotification(testNotification)
        break
      case "webhook":
        await this.sendWebhookNotification(testNotification)
        break
      case "discord":
        await this.sendDiscordNotification(testNotification)
        break
      case "slack":
        await this.sendSlackNotification(testNotification)
        break
    }
  }
}

export const notificationService = new NotificationService()