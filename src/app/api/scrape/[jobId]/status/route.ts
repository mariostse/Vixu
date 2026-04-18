import { NextResponse } from "next/server";

/** MVP uses synchronous /api/scrape — no background job queue yet. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await params;
  return NextResponse.json({
    jobId,
    status: "complete",
    message:
      "Scraping runs synchronously. Poll is only needed when async jobs are enabled.",
  });
}
