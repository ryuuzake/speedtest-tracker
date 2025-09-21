import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, Upload, Wifi } from "lucide-react";

interface SpeedTestResult {
  id: string;
  timestamp: Date;
  downloadSpeed: number;
  uploadSpeed: number;
  ping: number;
  jitter: number;
  server: string;
  status: "completed" | "running" | "failed";
}

interface TestHistoryProps {
  results: SpeedTestResult[];
}

export function TestHistory({ results }: TestHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Test History</CardTitle>
        <CardDescription>Complete history of all speed tests</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {results.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No test history available. Run some speed tests to see results
              here.
            </div>
          ) : (
            <div className="space-y-2">
              {/* Header */}
              <div className="grid grid-cols-6 gap-4 p-3 text-sm font-medium text-muted-foreground border-b border-border">
                <div>Date & Time</div>
                <div className="flex items-center gap-1">
                  <Download className="w-3 h-3" />
                  Download
                </div>
                <div className="flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  Upload
                </div>
                <div className="flex items-center gap-1">
                  <Wifi className="w-3 h-3" />
                  Ping
                </div>
                <div>Server</div>
                <div>Status</div>
              </div>

              {/* Results */}
              {results.map((result) => (
                <div
                  key={result.id}
                  className="grid grid-cols-6 gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="text-sm">
                    <div className="font-medium">
                      {result.timestamp.toLocaleDateString()}
                    </div>
                    <div className="text-muted-foreground">
                      {result.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                  <div className="text-sm font-medium text-chart-1">
                    {result.downloadSpeed.toFixed(1)} Mbps
                  </div>
                  <div className="text-sm font-medium text-chart-2">
                    {result.uploadSpeed.toFixed(1)} Mbps
                  </div>
                  <div className="text-sm font-medium">
                    {result.ping.toFixed(0)}ms
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {result.server}
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={
                        result.status === "completed" ? "default" : "secondary"
                      }
                    >
                      {result.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
