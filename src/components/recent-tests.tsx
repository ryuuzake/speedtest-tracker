import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Download, Upload, Wifi } from "lucide-react"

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

interface RecentTestsProps {
  results: SpeedTestResult[]
}

export function RecentTests({ results }: RecentTestsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Tests</CardTitle>
        <CardDescription>Latest speed test results</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {results.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No tests yet. Run your first speed test!</div>
          ) : (
            results.map((result) => (
              <div key={result.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div className="flex items-center gap-3">
                  <div className="text-sm text-muted-foreground">{result.timestamp.toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 text-sm">
                    <Download className="w-3 h-3 text-chart-1" />
                    <span className="font-medium">{result.downloadSpeed.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm">
                    <Upload className="w-3 h-3 text-chart-2" />
                    <span className="font-medium">{result.uploadSpeed.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm">
                    <Wifi className="w-3 h-3 text-muted-foreground" />
                    <span className="font-medium">{result.ping.toFixed(0)}ms</span>
                  </div>
                  <Badge variant={result.status === "completed" ? "default" : "secondary"}>{result.status}</Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
