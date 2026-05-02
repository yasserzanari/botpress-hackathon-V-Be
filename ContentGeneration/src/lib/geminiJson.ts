/** Extract and parse JSON from Gemini output (handles markdown fences and extra prose). */
export function parseJsonFromGemini<T>(raw: string): T {
  let s = raw.trim();
  const fenceMatch = s.match(/^```(?:json)?\s*([\s\S]*?)```/m);
  if (fenceMatch) {
    s = fenceMatch[1].trim();
  }
  try {
    return JSON.parse(s) as T;
  } catch {
    const objStart = s.indexOf("{");
    const arrStart = s.indexOf("[");
    let start = -1;
    if (objStart >= 0 && (arrStart < 0 || objStart < arrStart)) start = objStart;
    else if (arrStart >= 0) start = arrStart;
    if (start < 0) {
      throw new Error("Gemini response did not contain parseable JSON");
    }
    const slice = s.slice(start);
    const isArray = slice[0] === "[";
    const endChar = isArray ? "]" : "}";
    const end = slice.lastIndexOf(endChar);
    if (end < 0) throw new Error("Gemini JSON appears truncated");
    return JSON.parse(slice.slice(0, end + 1)) as T;
  }
}
