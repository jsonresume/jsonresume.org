import { SKILL_ALIASES } from '../skillAliases';
import { skillKey, skillName } from '../skillNames';
import type { Posting } from '../posting';

/**
 * Technologies posts name most (the model's skills in 1,111 posts to
 * 2026-12-13, concrete tools only: no "AI", "Backend" or "Security"),
 * beside every name SKILL_ALIASES knows.
 */
const MORE = `Terraform Docker Linux SQL Redis Java JavaScript TypeScript Python
Rust Kotlin Scala Elixir Ruby PHP Swift SwiftUI Dart Flutter Haskell Clojure
Erlang OCaml Zig Julia Lua Perl Solidity WebAssembly WASM Bash
GCP Snowflake Databricks ClickHouse SQLite CockroachDB Neo4j Supabase Firebase
Vercel Cloudflare Datadog Grafana Prometheus Kibana Splunk Sentry
Playwright Cypress Selenium Jest Ansible Pulumi CloudFormation Jenkins GitLab
Nix FreeBSD macOS Windows Svelte SvelteKit Remix Nuxt Vite Webpack
Electron Expo Tauri Unity Unreal Godot Figma dbt Dagster Temporal Celery
RabbitMQ NATS MQTT Kafka Flink Hadoop Spark Pandas NumPy scikit-learn XGBoost
JAX CUDA Triton HPC Slurm FPGA Verilog VHDL ROS LangChain LangGraph LlamaIndex
OpenAI Anthropic Claude Gemini MCP WebRTC WebSockets OAuth Stripe Shopify
Salesforce HubSpot Zapier n8n Airtable Notion Retool Tableau Looker PowerBI
Excel Prisma Drizzle Sequelize Hibernate Spring Laravel Symfony Flask Phoenix
Rails Gin Echo Fiber Actix Tokio Axum Deno Bun Redux Zustand Tailwind
Bootstrap Sass Storybook Three.js Kubeflow MLflow Ray vLLM Hugging_Face
Elasticsearch OpenSearch Pinecone Weaviate pgvector BigQuery Redshift
Postgres DynamoDB Cassandra ScyllaDB Lambda EKS ECS Helm ArgoCD Istio Envoy
Nginx Vault Consul Node NestJS Claude_Code Trigger.dev Cloudflare_Workers Okta Auth0 Keycloak WireGuard eBPF DPDK Go C++ C#`
  .split(/\s+/)
  .filter(Boolean)
  .map((name) => name.replaceAll('_', ' '));

/** Names that are also common words: counted only as the post capitalizes them. */
const EXACT = new Set(
  'Go Windows Swift Ray Expo Temporal Rails Spark Rust Ruby Bash Nix Echo Fiber Gin Bun Vault Consul Envoy Lambda Phoenix Flask Notion Excel Unity Spring Helm Celery Julia Dart Triton Gemini Claude Remix Node'.split(
    ' '
  )
);

/** Never a skill on its own, though aliases list them ("ts", "js", "node"). */
const SKIP = new Set([
  'ts',
  'js',
  'node',
  'next',
  'go lang',
  'c plus plus',
  'cpp',
]);

/**
 * Kinds of work, not tools: the model lists them when a post dwells on
 * them, rules can't tell, and as skills they match every resume.
 */
const KINDS = new Set(
  [
    'C',
    'R',
    'APIs',
    'REST APIs',
    'Full-stack',
    'Open source',
    'AI agents',
    'AI tools',
    'Knowledge graphs',
    'Machine Learning',
    'Deep Learning',
    'Generative AI',
    'Infrastructure as Code',
    'GPUs',
  ].map(skillKey)
);

/** "Go", but not a sentence's first word or "Go to…": the verb. */
const GO =
  '(?<!(?:^|[.!?]\\s{1,2}))Go(?!\\s(?:to|ahead|back|for|on|out|over|with|through|live|beyond|further|deeper)\\b)';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A key's name as shown: SKILL_ALIASES's, else as MORE writes it. */
const SHOWN = new Map(MORE.map((name) => [skillKey(name), name]));
const shownName = (key: string) =>
  SHOWN.has(key) && skillName(key) === key
    ? SHOWN.get(key) ?? key
    : skillName(key);

const FINDERS = (() => {
  const names = new Set<string>(MORE);
  for (const [shown, spellings] of Object.entries(SKILL_ALIASES)) {
    names.add(shown);
    for (const s of spellings) if (s.length > 2 && !SKIP.has(s)) names.add(s);
  }
  return [...names]
    .filter((name) => !KINDS.has(skillKey(name)))
    .map((name) => ({
      key: skillKey(name),
      re: new RegExp(
        `(?<![\\w.+#-])${name === 'Go' ? GO : escape(name)}(?![\\w+#]|\\.\\w)`,
        EXACT.has(name) ? 'g' : 'gi'
      ),
    }));
})();

/** The skills a post names, each once, in the order first named. */
export const skillsIn = (post: string): Posting['skills'] => {
  // Links and addresses name hosts and paths, not tools; without them a
  // slash can join a stack ("React/TypeScript").
  const text = post.replace(
    /\bhttps?:\/\/\S+|\b[\w.+-]+@[\w-]+\.[\w.]+|\b[\w-]+\.(?:com|io|ai|co|org|dev|so|app)\/\S*/gi,
    ' '
  );
  const found = new Map<string, number>();
  for (const { key, re } of FINDERS) {
    re.lastIndex = 0;
    const match = re.exec(text);
    if (match && (found.get(key) ?? Infinity) > match.index)
      found.set(key, match.index);
  }
  return [...found]
    .sort((a, b) => a[1] - b[1])
    .map(([key]) => ({ name: shownName(key), keywords: [] }));
};
