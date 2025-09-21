import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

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

interface SpeedChartProps {
  results: SpeedTestResult[];
}

export function SpeedChart({ results }: SpeedChartProps) {
  const chartData = results
    .slice(0, 20)
    .reverse()
    .map((result, index) => ({
      time: result.timestamp.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      download: result.downloadSpeed,
      upload: result.uploadSpeed,
      ping: result.ping,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Speed Trends</CardTitle>
        <CardDescription>Download and upload speeds over time</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="time"
                className="text-xs fill-muted-foreground"
                tick={{ fontSize: 12 }}
              />
              <YAxis
                className="text-xs fill-muted-foreground"
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Line
                type="monotone"
                dataKey="download"
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                name="Download (Mbps)"
              />
              <Line
                type="monotone"
                dataKey="upload"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                name="Upload (Mbps)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
