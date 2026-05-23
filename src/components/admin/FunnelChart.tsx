"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminDateRange } from "@/lib/admin/use-admin-date-range";
import { ArrowRight, Loader2 } from "lucide-react";

type FunnelData = {
  acquisition: {
    total_sessions: number;
    unique_users: number;
  };
  activation: {
    url_pasted_count: number;
    url_pasted_rate: number;
    images_generated_count: number;
    images_generated_rate: number;
  };
  engagement: {
    images_downloaded_count: number;
    download_rate: number;
    avg_time_on_page_seconds: number;
  };
  conversion: {
    photoroom_clicks_count: number;
    conversion_rate: number;
  };
  retention: {
    return_7d_count: number;
    return_7d_rate: number;
    return_30d_count: number;
    return_30d_rate: number;
  };
};

export function FunnelChart() {
  const { dateFrom, dateTo } = useAdminDateRange();
  const [data, setData] = useState<FunnelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/stats/funnel?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`,
        );
        if (!res.ok) {
          throw new Error(`Failed to fetch: ${res.statusText}`);
        }
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load funnel data");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [dateFrom, dateTo]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Vixu Funnel</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Vixu Funnel</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive text-sm">
            {error || "No data available"}
          </p>
        </CardContent>
      </Card>
    );
  }

  const stages = [
    {
      name: "Acquisition",
      count: data.acquisition.unique_users,
      label: "Unique Users",
      subtitle: `${data.acquisition.total_sessions.toLocaleString()} sessions`,
      rate: 100,
    },
    {
      name: "Activation: URL Pasted",
      count: data.activation.url_pasted_count,
      label: "Pasted URL",
      rate: data.activation.url_pasted_rate,
    },
    {
      name: "Activation: Images Generated",
      count: data.activation.images_generated_count,
      label: "Generated Images",
      rate: data.activation.images_generated_rate,
    },
    {
      name: "Engagement: Downloaded",
      count: data.engagement.images_downloaded_count,
      label: "Downloaded Image",
      subtitle: `Avg ${data.engagement.avg_time_on_page_seconds}s on page`,
      rate: data.engagement.download_rate,
    },
    {
      name: "Conversion: Photoroom",
      count: data.conversion.photoroom_clicks_count,
      label: "Clicked Photoroom CTA",
      rate: data.conversion.conversion_rate,
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Vixu Funnel</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {stages.map((stage, index) => (
              <div key={stage.name}>
                <div className="flex items-center justify-between rounded-lg border bg-card p-4">
                  <div className="flex-1">
                    <div className="font-semibold">{stage.name}</div>
                    {stage.subtitle && (
                      <div className="text-muted-foreground text-sm">
                        {stage.subtitle}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">
                      {stage.count.toLocaleString()}
                    </div>
                    <div className="text-muted-foreground text-sm">
                      {stage.rate.toFixed(1)}%
                    </div>
                  </div>
                </div>
                {index < stages.length - 1 && (
                  <div className="flex justify-center py-2">
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Retention</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border p-4">
              <div className="text-muted-foreground text-sm">7-Day Return</div>
              <div className="text-2xl font-bold">
                {data.retention.return_7d_count.toLocaleString()}
              </div>
              <div className="text-sm">
                {data.retention.return_7d_rate.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border p-4">
              <div className="text-muted-foreground text-sm">30-Day Return</div>
              <div className="text-2xl font-bold">
                {data.retention.return_30d_count.toLocaleString()}
              </div>
              <div className="text-sm">
                {data.retention.return_30d_rate.toFixed(1)}%
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
