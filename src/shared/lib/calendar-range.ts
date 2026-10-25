/** Convert inclusive store calendar dates to the ISO instants expected by detail-list APIs. */
export function calendarRangeInstants(
  from: string,
  to: string,
  timeZone = "UTC",
) {
  function midnight(date: string) {
    const [year, month, day] = date.split("-").map(Number);
    const naive = Date.UTC(year!, month! - 1, day!);
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    function offsetAt(instant: number) {
      const parts = new Map(
        formatter.formatToParts(instant).map((p) => [p.type, p.value]),
      );
      return (
        Date.UTC(
          Number(parts.get("year")),
          Number(parts.get("month")) - 1,
          Number(parts.get("day")),
          Number(parts.get("hour")),
          Number(parts.get("minute")),
          Number(parts.get("second")),
        ) - instant
      );
    }
    const candidate = naive - offsetAt(naive);
    return naive - offsetAt(candidate);
  }
  const after = new Date(`${to}T00:00:00.000Z`);
  after.setUTCDate(after.getUTCDate() + 1);
  return {
    from: new Date(midnight(from)).toISOString(),
    to: new Date(midnight(after.toISOString().slice(0, 10)) - 1).toISOString(),
  };
}
