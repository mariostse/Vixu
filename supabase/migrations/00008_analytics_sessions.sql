-- Anonymous session tracking
CREATE TABLE IF NOT EXISTS public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anonymous_id text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  user_agent text,
  ip_address text,
  referrer text,
  landing_page text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sessions_anonymous_id ON public.sessions(anonymous_id);
CREATE INDEX idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX idx_sessions_first_seen ON public.sessions(first_seen_at);
CREATE INDEX idx_sessions_last_seen ON public.sessions(last_seen_at);

-- Add anonymous_id and session_id to analytics_events
ALTER TABLE public.analytics_events 
ADD COLUMN IF NOT EXISTS anonymous_id text,
ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES public.sessions(id) ON DELETE SET NULL;

CREATE INDEX idx_analytics_events_anonymous_id ON public.analytics_events(anonymous_id);
CREATE INDEX idx_analytics_events_session_id ON public.analytics_events(session_id);

-- Composite indexes for common queries
CREATE INDEX idx_events_name_created ON public.analytics_events(event_name, created_at);
CREATE INDEX idx_events_anon_created ON public.analytics_events(anonymous_id, created_at);

-- RLS: service_role only (same as analytics_events)
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- Function to calculate returning users
CREATE OR REPLACE FUNCTION get_returning_users(
  from_date timestamptz,
  to_date timestamptz,
  days integer
)
RETURNS TABLE(count bigint) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(DISTINCT s1.anonymous_id)::bigint
  FROM sessions s1
  WHERE s1.first_seen_at >= from_date
    AND s1.first_seen_at <= to_date
    AND EXISTS (
      SELECT 1 FROM sessions s2
      WHERE s2.anonymous_id = s1.anonymous_id
        AND s2.first_seen_at > s1.first_seen_at
        AND s2.first_seen_at <= s1.first_seen_at + (days || ' days')::interval
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
