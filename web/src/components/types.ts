export interface Candidate {
  id: number;
  name: string;
  title: string;
  seniority: string;
  practice: string;
  city: string;
  country: string;
  remote_ok: boolean;
  day_rate_eur: number;
  clearance: string;
  languages: string[];
  skills: string[];
  certifications: string[];
  sectors: string[];
  years_experience: number;
  rating: number;
  available_from: string;
  available_in_days: number;
  summary: string;
  location: { lat: number; lon: number };
  score?: number;
  matched_skills?: string[];
  missing_skills?: string[];
  distance_km?: number;
  why?: string[];
}

export interface Explain {
  engine: string;
  pipeline: string[];
  filters: string[];
  latency_ms: number;
}

export interface Transport {
  via: "graft";
  method: string;
  roundtrip_ms: number;
}

export interface SearchResponse {
  results: Candidate[];
  total_matching: number;
  explain: Explain;
  _transport: Transport;
  error?: string;
  hint?: string;
}

export interface SimilarResponse {
  reference: Candidate;
  results: Candidate[];
  explain: Explain;
  _transport: Transport;
}

export interface TeamResponse {
  team: { role: string; pick: Candidate; alternates: Candidate[] }[];
  daily_burn_eur: number;
  unfilled_roles: string[];
  explain: Explain;
  _transport: Transport;
  error?: string;
  hint?: string;
}

export interface Bucket {
  value: string;
  count: number;
}

export interface MarketResponse {
  matching: number;
  by_city: Bucket[];
  by_seniority: Bucket[];
  by_clearance: Bucket[];
  by_practice: Bucket[];
  day_rate_eur: { p25: number | null; median: number | null; p75: number | null; min: number | null; max: number | null };
  explain: Explain;
  _transport: Transport;
  error?: string;
  hint?: string;
}

export const CITIES = [
  "Copenhagen", "Aarhus", "Stockholm", "Oslo", "Helsinki", "Berlin", "Munich", "Amsterdam", "London",
  "Warsaw", "Kraków", "Lisbon", "Madrid", "Paris", "Zurich", "Dublin", "Brussels", "Tallinn",
];

export const CITY_COORDS: Record<string, [number, number]> = {
  Copenhagen: [55.6761, 12.5683], Aarhus: [56.1629, 10.2039], Stockholm: [59.3293, 18.0686],
  Oslo: [59.9139, 10.7522], Helsinki: [60.1699, 24.9384], Berlin: [52.52, 13.405], Munich: [48.1351, 11.582],
  Amsterdam: [52.3676, 4.9041], London: [51.5072, -0.1276], Warsaw: [52.2297, 21.0122], "Kraków": [50.0647, 19.945],
  Lisbon: [38.7223, -9.1393], Madrid: [40.4168, -3.7038], Paris: [48.8566, 2.3522], Zurich: [47.3769, 8.5417],
  Dublin: [53.3498, -6.2603], Brussels: [50.8503, 4.3517], Tallinn: [59.437, 24.7536],
};

export const SKILL_SUGGESTIONS = [
  "llm", "rag", "qdrant", "vector search", "python", "pytorch", "mlops", "nlp", "kubernetes", "terraform",
  "aws", "azure", "gcp", "kafka", "spark", "dbt", "snowflake", "databricks", "java", "spring boot", "dotnet",
  "typescript", "react", "zero trust", "iam", "siem", "penetration testing", "sap s/4hana", "abap", "agile",
  "programme management", "security architecture", "threat modelling", "airflow", "sql",
];

export const LANGUAGES = ["Danish", "Swedish", "Norwegian", "Finnish", "German", "Dutch", "French", "Spanish", "Polish", "Portuguese", "Estonian"];

export const CLEARANCES = [
  { value: "", label: "Any" },
  { value: "baseline", label: "Baseline" },
  { value: "secret", label: "Secret" },
  { value: "top_secret", label: "Top secret" },
];
