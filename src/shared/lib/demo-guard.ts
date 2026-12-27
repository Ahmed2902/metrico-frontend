/* While demo data is on, nothing is written to the real store. Every request that changes a store (POST, PUT, PATCH, DELETE under /v1/stores/) is refused here
   before it leaves the browser, so no screen can change real data by accident while showing simulated numbers. Reads are not affected. */

export const DEMO_READ_ONLY_TEXT = "This is demo data, so nothing can be changed. Switch to Real data to make changes.";
let demoOn = false;
export const setDemoDataOn = (value: boolean) => { demoOn = value; };
export const demoDataOn = () => demoOn;

/** A salary preview is a POST that only works figures out and saves nothing, so sample data may ask it too. */
export const onlyAsks = (method: string, path: string) => method.toUpperCase() === "POST" && /\/costs\/salaries\/preview$/.test(path);

/** True when this request must not be sent: a write to a store while demo data is on. */
export function isBlockedInDemo(method: string, path: string): boolean {
  const m = method.toUpperCase();
  return demoOn && m !== "GET" && m !== "HEAD" && path.startsWith("/v1/stores/") && !onlyAsks(m, path);
}
