import { supabase } from "@/lib/supabase";
import { Topic } from "@/types/aptitude";
import { aptitudeCache } from "@/lib/cache/aptitudeCache";

export async function getTopics(categorySlug?: string): Promise<Topic[]> {
  const cacheKey = `aptitude_topics_${categorySlug || "all"}`;
  const cached = aptitudeCache.get<Topic[]>(cacheKey);
  if (cached) return cached;

  let query = supabase
    .from("topics")
    .select(`
      id,
      category_id,
      slug,
      name,
      description,
      display_order,
      is_active,
      created_at,
      updated_at,
      categories!inner(slug)
    `)
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (categorySlug) {
    query = query.eq("categories.slug", categorySlug);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error fetching topics:", error);
    return [];
  }

  const result = (data as unknown as Topic[]) || [];
  aptitudeCache.set(cacheKey, result);
  return result;
}

export async function getAllTopicsMap(): Promise<Record<string, Topic>> {
  const cacheKey = "aptitude_topics_map";
  const cached = aptitudeCache.get<Record<string, Topic>>(cacheKey);
  if (cached) return cached;

  const topics = await getTopics();
  const map: Record<string, Topic> = {};
  for (const t of topics) {
    map[t.name] = t;
    map[t.slug] = t;
    map[t.id] = t;
  }
  aptitudeCache.set(cacheKey, map);
  return map;
}

async function fetchCountsFromSupabaseFallback(): Promise<Record<string, number>> {
  try {
    const topics = await getTopics();
    if (!topics.length) return {};

    const idToName: Record<string, string> = {};
    const countsById: Record<string, number> = {};
    for (const t of topics) {
      idToName[t.id] = t.name;
      countsById[t.id] = 0;
    }

    const pageSize = 1000;
    for (let from = 0; from < 20000; from += pageSize) {
      const { data, error } = await supabase
        .from("questions")
        .select("topic_id")
        .eq("is_active", true)
        .range(from, from + pageSize - 1);

      if (error || !data || data.length === 0) break;
      for (const row of data as { topic_id?: string | null }[]) {
        if (row.topic_id && row.topic_id in countsById) {
          countsById[row.topic_id] += 1;
        }
      }
      if (data.length < pageSize) break;
    }

    const counts: Record<string, number> = {};
    for (const [id, name] of Object.entries(idToName)) {
      counts[name] = countsById[id] || 0;
    }
    return Object.keys(counts).length > 0 ? counts : {};
  } catch {
    return {};
  }
}

export async function fetchTopicQuestionCounts(): Promise<Record<string, number>> {
  const cacheKey = "aptitude_topic_counts";
  const cached = aptitudeCache.get<Record<string, number>>(cacheKey);
  if (cached && Object.keys(cached).length > 0) return cached;

  try {
    const { API_BASE } = await import("@/lib/api");
    const res = await fetch(`${API_BASE}/api/practice/aptitude-topic-counts`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as { counts?: Record<string, number> };
      const counts = data?.counts && typeof data.counts === "object" ? data.counts : {};
      if (Object.keys(counts).length > 0) {
        aptitudeCache.set(cacheKey, counts);
        return counts;
      }
    }
  } catch {
    // Fall back to counting safe topic_id column directly from Supabase when backend API is unavailable
  }

  const fallbackCounts = await fetchCountsFromSupabaseFallback();
  if (Object.keys(fallbackCounts).length > 0) {
    aptitudeCache.set(cacheKey, fallbackCounts);
  }
  return fallbackCounts;
}
