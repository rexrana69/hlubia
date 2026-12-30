import { EventCategory, pad } from "./calendar";

export type ParsedEventResult = {
  title: string;
  date: string;         // YYYY-MM-DD
  time?: string;        // HH:MM
  durationMin: number;  // default 30
  hasVideo: boolean;
  cat: EventCategory;
  rawInput: string;
};

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function parseNaturalLanguageEvent(input: string, baseDate: Date = new Date()): ParsedEventResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      title: "New Event",
      date: formatDate(baseDate),
      durationMin: 30,
      hasVideo: false,
      cat: "plan",
      rawInput: input,
    };
  }

  let work = trimmed;
  const targetDate = new Date(baseDate);
  let timeStr: string | undefined = undefined;
  let duration = 30;
  let hasVideo = false;
  let category: EventCategory = "plan";

  // Check category cues
  if (/(\bdate\b|\banniversary\b|\bdinner with\b|\bcuddle\b|\bromantic\b)/i.test(work)) {
    category = "date";
  } else if (/(\btask\b|\btodo\b|\bchecklist\b|\bfix\b|\bbill\b)/i.test(work)) {
    category = "task";
  } else if (/(\bbirthday\b|\bbday\b)/i.test(work)) {
    category = "birthday";
  } else if (/(\bfestival\b|\bholiday\b|\bparty\b|\bevent\b)/i.test(work)) {
    category = "festival";
  }

  // Check video cues
  if (/\b(with video|video call|zoom|meet|google meet|teams|facetime|video)\b/i.test(work)) {
    hasVideo = true;
    work = work.replace(/\b(with video|video call|google meet|zoom call|zoom|meet|teams|facetime|video)\b/gi, " ");
  }

  // Check duration: "for 45m", "for 1 hour", "45 mins", "1.5h"
  const durHourMatch = work.match(/\b(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours)\b/i);
  if (durHourMatch) {
    duration = Math.round(parseFloat(durHourMatch[1]) * 60);
    work = work.replace(durHourMatch[0], " ");
  } else {
    const durMinMatch = work.match(/\b(?:for\s+)?(\d+)\s*(?:m|min|mins|minutes)\b/i);
    if (durMinMatch) {
      duration = parseInt(durMinMatch[1], 10);
      work = work.replace(durMinMatch[0], " ");
    }
  }

  // Check time: "10am", "10:30pm", "at 3pm", "14:00", "7:30"
  const ampmMatch = work.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1], 10);
    const minute = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    const ampm = ampmMatch[3].toLowerCase();
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    timeStr = `${pad(hour)}:${pad(minute)}`;
    work = work.replace(ampmMatch[0], " ");
  } else {
    const milTimeMatch = work.match(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i);
    if (milTimeMatch) {
      timeStr = `${pad(parseInt(milTimeMatch[1], 10))}:${pad(parseInt(milTimeMatch[2], 10))}`;
      work = work.replace(milTimeMatch[0], " ");
    }
  }

  // Check relative dates: "tomorrow", "day after tomorrow", "today"
  if (/\bday after tomorrow\b/i.test(work)) {
    targetDate.setDate(targetDate.getDate() + 2);
    work = work.replace(/\bday after tomorrow\b/gi, " ");
  } else if (/\btomorrow\b/i.test(work)) {
    targetDate.setDate(targetDate.getDate() + 1);
    work = work.replace(/\btomorrow\b/gi, " ");
  } else if (/\btoday\b/i.test(work)) {
    work = work.replace(/\btoday\b/gi, " ");
  } else {
    // Check day of week: "next friday", "this sunday", "monday"
    const nextDayMatch = work.match(/\b(?:next|this)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
    if (nextDayMatch) {
      const targetDay = DAY_NAMES.indexOf(nextDayMatch[1].toLowerCase());
      if (targetDay !== -1) {
        const currentDay = targetDate.getDay();
        let daysAhead = targetDay - currentDay;
        if (daysAhead <= 0) daysAhead += 7;
        targetDate.setDate(targetDate.getDate() + daysAhead);
        work = work.replace(nextDayMatch[0], " ");
      }
    }
  }

  // Clean title
  let cleanTitle = work
    .replace(/\s+/g, " ")
    .replace(/^[,.\s-]+|[,.\s-]+$/g, "")
    .trim();

  if (!cleanTitle) {
    cleanTitle = "New Calendar Event";
  }

  return {
    title: cleanTitle,
    date: formatDate(targetDate),
    time: timeStr || "09:00",
    durationMin: duration || 30,
    hasVideo,
    cat: category,
    rawInput: input,
  };
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
