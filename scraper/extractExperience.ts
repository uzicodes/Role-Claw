function formatYearsMatch(minRaw: string, maxRaw?: string, plusRaw?: string): string {
  const min = Number.parseInt(minRaw, 10);
  if (!Number.isFinite(min) || min < 0 || min > 30) {
    return "";
  }

  if (maxRaw) {
    const max = Number.parseInt(maxRaw, 10);
    if (Number.isFinite(max) && max >= min && max <= 30) {
      return `${min}-${max} yrs`;
    }
  }

  if (plusRaw) {
    return `${min}+ yrs`;
  }

  return `${min}+ yrs`;
}

/**
 * Extracts a concise experience requirement from explicit year mentions in the
 * description/title, falling back to obvious seniority keywords in the title.
 */
export function extractExperienceFallback(input: {
  title: string;
  description?: string | null;
  workType?: string | null;
}): string | null {
  const title = input.title.trim();
  const description = input.description?.trim() ?? "";
  const workType = input.workType?.trim() ?? "";
  const combinedText = `${title}\n${description}`;

  // 1. Explicit years of experience (e.g., "2-4 years", "3+ yrs", "minimum 2 years")
  const rangeOrPlusPattern =
    /\b(?:at\s+least|minimum(?:\s+of)?|min\.?)?\s*(\d{1,2})\s*(?:(?:-|–|to)\s*(\d{1,2})|(\+))?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp\.?|in\s+\w+)/i;
  const rangeMatch = combinedText.match(rangeOrPlusPattern);
  if (rangeMatch) {
    const formatted = formatYearsMatch(
      rangeMatch[1],
      rangeMatch[2],
      rangeMatch[3],
    );
    if (formatted) return formatted;
  }

  const standaloneYearsPattern =
    /\b(\d{1,2})\s*(?:(?:-|–|to)\s*(\d{1,2})|(\+))\s*(?:years?|yrs?)\b/i;
  const standaloneMatch = combinedText.match(standaloneYearsPattern);
  if (standaloneMatch) {
    const formatted = formatYearsMatch(
      standaloneMatch[1],
      standaloneMatch[2],
      standaloneMatch[3],
    );
    if (formatted) return formatted;
  }

  // 2. Title / workType seniority fallback
  const titleAndType = `${title} ${workType}`;

  if (/\bintern(?:ship)?\b/i.test(titleAndType)) {
    return "Intern";
  }

  if (/\b(?:junior|jr\.?|entry[- ]level|fresher|graduate|trainee)\b/i.test(title)) {
    return "Junior / Entry";
  }

  if (/\bmid[- ]?senior\b/i.test(title)) {
    return "Mid-Senior";
  }

  if (/\b(?:mid[- ]?level|intermediate)\b/i.test(title)) {
    return "Mid Level";
  }

  if (/\b(?:senior|sr\.?|lead|principal|staff|architect)\b/i.test(title)) {
    return "Senior";
  }

  return null;
}
