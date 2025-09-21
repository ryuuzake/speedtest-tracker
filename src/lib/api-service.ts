import { pb } from "./pocketbase"
import type { SpeedTestResult } from "./speedtest-service"

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  pagination?: {
    page: number
    perPage: number
    totalItems: number
    totalPages: number
  }
}

export interface ApiFilters {
  startDate?: string
  endDate?: string
  status?: "completed" | "running" | "failed" | "pending"
  minDownload?: number
  maxDownload?: number
  minUpload?: number
  maxUpload?: number
  minPing?: number
  maxPing?: number
  scheduled?: boolean
  service?: string
}

class ApiService {
  private baseUrl = import.meta.env.PROD ? "/" : "http://127.0.0.1:8090/"

  /**
   * Get speed test results with filtering and pagination
   */
  async getResults(
    page = 1,
    perPage = 50,
    filters: ApiFilters = {}
  ): Promise<ApiResponse<SpeedTestResult[]>> {
    try {
      const filterParts: string[] = []

      // Build filter string
      if (filters.startDate) {
        filterParts.push(`created >= "${filters.startDate}"`)
      }
      if (filters.endDate) {
        filterParts.push(`created <= "${filters.endDate}"`)
      }
      if (filters.status) {
        filterParts.push(`status = "${filters.status}"`)
      }
      if (filters.minDownload) {
        filterParts.push(`download >= ${filters.minDownload}`)
      }
      if (filters.maxDownload) {
        filterParts.push(`download <= ${filters.maxDownload}`)
      }
      if (filters.minUpload) {
        filterParts.push(`upload >= ${filters.minUpload}`)
      }
      if (filters.maxUpload) {
        filterParts.push(`upload <= ${filters.maxUpload}`)
      }
      if (filters.minPing) {
        filterParts.push(`ping >= ${filters.minPing}`)
      }
      if (filters.maxPing) {
        filterParts.push(`ping <= ${filters.maxPing}`)
      }
      if (filters.scheduled !== undefined) {
        filterParts.push(`scheduled = ${filters.scheduled}`)
      }
      if (filters.service) {
        filterParts.push(`service = "${filters.service}"`)
      }

      const filterString = filterParts.length > 0 ? filterParts.join(" && ") : ""

      const results = await pb.collection("results").getList(page, perPage, {
        sort: "-created",
        filter: filterString,
      })

      const speedTestResults: SpeedTestResult[] = results.items.map(result => ({
        id: result.id,
        timestamp: new Date(result.created),
        downloadSpeed: result.download || 0,
        uploadSpeed: result.upload || 0,
        ping: result.ping || 0,
        jitter: (result.data as any)?.jitter || 0,
        server: (result.data as any)?.server || result.service || "Unknown",
        status: result.status as SpeedTestResult["status"],
        scheduled: result.scheduled,
        service: result.service,
        data: result.data,
      }))

      return {
        success: true,
        data: speedTestResults,
        pagination: {
          page: results.page,
          perPage: results.perPage,
          totalItems: results.totalItems,
          totalPages: results.totalPages,
        },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to fetch results",
      }
    }
  }

  /**
   * Get a single speed test result by ID
   */
  async getResult(id: string): Promise<ApiResponse<SpeedTestResult>> {
    try {
      const result = await pb.collection("results").getOne(id)

      const speedTestResult: SpeedTestResult = {
        id: result.id,
        timestamp: new Date(result.created),
        downloadSpeed: result.download || 0,
        uploadSpeed: result.upload || 0,
        ping: result.ping || 0,
        jitter: (result.data as any)?.jitter || 0,
        server: (result.data as any)?.server || result.service || "Unknown",
        status: result.status as SpeedTestResult["status"],
        scheduled: result.scheduled,
        service: result.service,
        data: result.data,
      }

      return {
        success: true,
        data: speedTestResult,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Result not found",
      }
    }
  }

  /**
   * Get aggregated statistics
   */
  async getStats(
    startDate?: string,
    endDate?: string
  ): Promise<ApiResponse<{
    totalTests: number
    completedTests: number
    failedTests: number
    averageDownload: number
    averageUpload: number
    averagePing: number
    minDownload: number
    maxDownload: number
    minUpload: number
    maxUpload: number
    minPing: number
    maxPing: number
  }>> {
    try {
      const filterParts: string[] = ['status != "running"']

      if (startDate) {
        filterParts.push(`created >= "${startDate}"`)
      }
      if (endDate) {
        filterParts.push(`created <= "${endDate}"`)
      }

      const filterString = filterParts.join(" && ")

      const results = await pb.collection("results").getFullList({
        filter: filterString,
      })

      const completedResults = results.filter(r => r.status === "completed")
      const failedResults = results.filter(r => r.status === "failed")

      const downloads = completedResults.map(r => r.download || 0).filter(d => d > 0)
      const uploads = completedResults.map(r => r.upload || 0).filter(u => u > 0)
      const pings = completedResults.map(r => r.ping || 0).filter(p => p > 0)

      return {
        success: true,
        data: {
          totalTests: results.length,
          completedTests: completedResults.length,
          failedTests: failedResults.length,
          averageDownload: downloads.length > 0 ? downloads.reduce((a, b) => a + b, 0) / downloads.length : 0,
          averageUpload: uploads.length > 0 ? uploads.reduce((a, b) => a + b, 0) / uploads.length : 0,
          averagePing: pings.length > 0 ? pings.reduce((a, b) => a + b, 0) / pings.length : 0,
          minDownload: downloads.length > 0 ? Math.min(...downloads) : 0,
          maxDownload: downloads.length > 0 ? Math.max(...downloads) : 0,
          minUpload: uploads.length > 0 ? Math.min(...uploads) : 0,
          maxUpload: uploads.length > 0 ? Math.max(...uploads) : 0,
          minPing: pings.length > 0 ? Math.min(...pings) : 0,
          maxPing: pings.length > 0 ? Math.max(...pings) : 0,
        },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to fetch statistics",
      }
    }
  }

  /**
   * Export results to various formats
   */
  async exportResults(
    format: "json" | "csv" | "xml",
    filters: ApiFilters = {}
  ): Promise<ApiResponse<string>> {
    try {
      const response = await this.getResults(1, 10000, filters)
      if (!response.success || !response.data) {
        return response as ApiResponse<string>
      }

      const results = response.data

      switch (format) {
        case "json":
          return {
            success: true,
            data: JSON.stringify(results, null, 2),
          }

        case "csv":
          const csvHeaders = [
            "ID",
            "Timestamp",
            "Download Speed (Mbps)",
            "Upload Speed (Mbps)",
            "Ping (ms)",
            "Jitter (ms)",
            "Server",
            "Status",
            "Scheduled",
            "Service",
          ].join(",")

          const csvRows = results.map(result =>
            [
              result.id,
              result.timestamp.toISOString(),
              result.downloadSpeed,
              result.uploadSpeed,
              result.ping,
              result.jitter,
              `"${result.server}"`,
              result.status,
              result.scheduled,
              result.service || "",
            ].join(",")
          )

          return {
            success: true,
            data: [csvHeaders, ...csvRows].join("\n"),
          }

        case "xml":
          const xmlData = results
            .map(
              result => `
    <result>
      <id>${result.id}</id>
      <timestamp>${result.timestamp.toISOString()}</timestamp>
      <downloadSpeed>${result.downloadSpeed}</downloadSpeed>
      <uploadSpeed>${result.uploadSpeed}</uploadSpeed>
      <ping>${result.ping}</ping>
      <jitter>${result.jitter}</jitter>
      <server>${result.server}</server>
      <status>${result.status}</status>
      <scheduled>${result.scheduled}</scheduled>
      <service>${result.service || ""}</service>
    </result>`
            )
            .join("")

          return {
            success: true,
            data: `<?xml version="1.0" encoding="UTF-8"?><speedtest-results>${xmlData}\n</speedtest-results>`,
          }

        default:
          return {
            success: false,
            error: "Unsupported export format",
          }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Export failed",
      }
    }
  }

  /**
   * Delete results based on filters
   */
  async deleteResults(filters: ApiFilters = {}): Promise<ApiResponse<{ deletedCount: number }>> {
    try {
      const response = await this.getResults(1, 10000, filters)
      if (!response.success || !response.data) {
        return response as ApiResponse<{ deletedCount: number }>
      }

      let deletedCount = 0
      for (const result of response.data) {
        try {
          await pb.collection("results").delete(result.id)
          deletedCount++
        } catch (error) {
          console.error(`Failed to delete result ${result.id}:`, error)
        }
      }

      return {
        success: true,
        data: { deletedCount },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Deletion failed",
      }
    }
  }

  /**
   * Health check endpoint
   */
  async healthCheck(): Promise<ApiResponse<{ status: string; timestamp: string; version: string }>> {
    try {
      // Simple health check by trying to fetch a limited number of results
      await pb.collection("results").getList(1, 1)

      return {
        success: true,
        data: {
          status: "healthy",
          timestamp: new Date().toISOString(),
          version: "1.0.0",
        },
      }
    } catch (error) {
      return {
        success: false,
        data: {
          status: "unhealthy",
          timestamp: new Date().toISOString(),
          version: "1.0.0",
        },
        error: error instanceof Error ? error.message : "Health check failed",
      }
    }
  }
}

export const apiService = new ApiService()

// Utility functions for API consumers
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function getMimeType(format: string): string {
  switch (format) {
    case "json":
      return "application/json"
    case "csv":
      return "text/csv"
    case "xml":
      return "application/xml"
    default:
      return "text/plain"
  }
}