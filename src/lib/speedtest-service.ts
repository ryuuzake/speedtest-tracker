import { pb } from "./pocketbase"
import type { ResultsRecord, ResultsResponse } from "./pocketbase-types"

export interface SpeedTestResult {
  id: string
  timestamp: Date
  downloadSpeed: number
  uploadSpeed: number
  ping: number
  jitter: number
  server: string
  status: "completed" | "running" | "failed" | "pending"
  scheduled?: boolean
  service?: string
  data?: any
}

interface SpeedTestProgress {
  phase: "ping" | "download" | "upload" | "complete"
  progress: number
  currentMetric?: number
}

export class SpeedTestService {
  private isRunning = false
  private currentTestId: string | null = null

  async runSpeedTest(
    onProgress?: (progress: SpeedTestProgress) => void,
    scheduled = false
  ): Promise<SpeedTestResult> {
    if (this.isRunning) {
      throw new Error("Speed test already in progress")
    }

    this.isRunning = true

    try {
      // Create initial result record
      const initialResult = await pb.collection("results").create({
        status: "running",
        scheduled,
        service: "LibreSpeed",
        created: new Date().toISOString(),
      })

      this.currentTestId = initialResult.id

      // Simulate speed test phases with realistic progression
      const phases = [
        { phase: "ping" as const, duration: 1000 },
        { phase: "download" as const, duration: 3000 },
        { phase: "upload" as const, duration: 3000 },
        { phase: "complete" as const, duration: 500 },
      ]

      let ping = 0
      let downloadSpeed = 0
      let uploadSpeed = 0
      let jitter = 0

      for (let i = 0; i < phases.length; i++) {
        const { phase, duration } = phases[i]
        const progress = (i / phases.length) * 100

        onProgress?.({ phase, progress })

        // Simulate realistic test execution
        await new Promise(resolve => setTimeout(resolve, duration))

        if (phase === "ping") {
          ping = Math.random() * 50 + 10
          jitter = Math.random() * 10 + 1
          onProgress?.({ phase, progress: progress + 25, currentMetric: ping })
        } else if (phase === "download") {
          downloadSpeed = Math.random() * 100 + 50
          onProgress?.({ phase, progress: progress + 25, currentMetric: downloadSpeed })
        } else if (phase === "upload") {
          uploadSpeed = Math.random() * 50 + 25
          onProgress?.({ phase, progress: progress + 25, currentMetric: uploadSpeed })
        }
      }

      // Update result with final data
      const completedResult = await pb.collection("results").update(initialResult.id, {
        status: "completed",
        ping,
        download: downloadSpeed,
        upload: uploadSpeed,
        data: {
          jitter,
          server: "Test Server (LibreSpeed)",
          timestamp: new Date().toISOString(),
          phases: {
            ping: { value: ping, unit: "ms" },
            download: { value: downloadSpeed, unit: "Mbps" },
            upload: { value: uploadSpeed, unit: "Mbps" },
            jitter: { value: jitter, unit: "ms" },
          },
        },
      })

      return this.mapResultToSpeedTest(completedResult)
    } catch (error) {
      // Mark test as failed if there was an error
      if (this.currentTestId) {
        await pb.collection("results").update(this.currentTestId, {
          status: "failed",
          data: {
            error: error instanceof Error ? error.message : "Unknown error",
            timestamp: new Date().toISOString(),
          },
        })
      }
      throw error
    } finally {
      this.isRunning = false
      this.currentTestId = null
    }
  }

  async getResults(limit = 50): Promise<SpeedTestResult[]> {
    const results = await pb
      .collection("results")
      .getList(1, limit, {
        sort: "-created",
        filter: 'status != "running"',
      })

    return results.items.map(this.mapResultToSpeedTest)
  }

  async getResult(id: string): Promise<SpeedTestResult | null> {
    try {
      const result = await pb.collection("results").getOne(id)
      return this.mapResultToSpeedTest(result)
    } catch {
      return null
    }
  }

  async deleteResult(id: string): Promise<void> {
    await pb.collection("results").delete(id)
  }

  async deleteAllResults(): Promise<void> {
    const results = await pb.collection("results").getFullList()
    await Promise.all(results.map(result => pb.collection("results").delete(result.id)))
  }

  async getStats() {
    const results = await this.getResults(100)
    
    if (results.length === 0) {
      return {
        totalTests: 0,
        avgDownload: 0,
        avgUpload: 0,
        avgPing: 0,
        latest: null,
      }
    }

    const completedResults = results.filter(r => r.status === "completed")
    const latest = completedResults[0] || null

    return {
      totalTests: results.length,
      avgDownload: completedResults.reduce((sum, r) => sum + r.downloadSpeed, 0) / completedResults.length,
      avgUpload: completedResults.reduce((sum, r) => sum + r.uploadSpeed, 0) / completedResults.length,
      avgPing: completedResults.reduce((sum, r) => sum + r.ping, 0) / completedResults.length,
      latest,
    }
  }

  private mapResultToSpeedTest(result: ResultsResponse): SpeedTestResult {
    const data = result.data as any
    return {
      id: result.id,
      timestamp: new Date(result.created),
      downloadSpeed: result.download || 0,
      uploadSpeed: result.upload || 0,
      ping: result.ping || 0,
      jitter: data?.jitter || data?.phases?.jitter?.value || 0,
      server: data?.server || data?.phases?.server || result.service || "Unknown",
      status: result.status as SpeedTestResult["status"],
      scheduled: result.scheduled,
      service: result.service,
      data: result.data,
    }
  }

  isTestRunning(): boolean {
    return this.isRunning
  }

  getCurrentTestId(): string | null {
    return this.currentTestId
  }
}

export const speedTestService = new SpeedTestService()