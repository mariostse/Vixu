/**
 * Centralized environment configuration (URL2Creative technical spec).
 * Never expose server secrets to the client.
 */

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === "") {
    return "";
  }
  return v;
}

export const env = {
  // Supabase
  supabaseUrl: () => req("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => req("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRole: () => req("SUPABASE_SERVICE_ROLE_KEY"),

  // Scraping
  firecrawlApiKey: () => req("FIRECRAWL_API_KEY"),
  jinaApiKey: () => req("JINA_API_KEY"),

  // LLMs
  openaiApiKey: () => req("OPENAI_API_KEY"),
  anthropicApiKey: () => req("ANTHROPIC_API_KEY"),

  // Image
  falKey: () => req("FAL_KEY"),
  togetherApiKey: () => req("TOGETHER_API_KEY"),

  // Media
  removeBgApiKey: () => req("REMOVE_BG_API_KEY"),

  // App
  publicBaseUrl: () => req("NEXT_PUBLIC_BASE_URL", "http://localhost:3000"),

  // Billing (later)
  stripeSecretKey: () => req("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: () => req("STRIPE_WEBHOOK_SECRET"),

  // Limits
  projectLimitPerWorkspace: () =>
    Number(process.env.PROJECT_LIMIT_PER_WORKSPACE ?? "100"),
} as const;
