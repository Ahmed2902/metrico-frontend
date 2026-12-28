import type { SalaryInput, SalaryPart } from "./salaries.api";

/* Words and form checks of a salary. Pure functions. No amount is worked out here. */
export const PART_LABEL: Record<SalaryPart, string> = { PAY: "Pay to the employee", INCOME_TAX: "Income tax", EMPLOYEE_INSURANCE: "Social insurance, employee", COMPANY_INSURANCE: "Social insurance, company" };
export type Choice = { mode: "amount" | "none" | "unknown"; text: string };
export const blankChoice = (): Choice => ({ mode: "amount", text: "" });
export const choiceOf = (amount: number | null | undefined): Choice => (amount === null || amount === undefined ? { mode: "unknown", text: "" } : amount === 0 ? { mode: "none", text: "" } : { mode: "amount", text: String(amount) });
const number = (text: string) => { const n = Number(text.trim().replace(/,/g, "")); return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined; };
export const readGross = (text: string) => { const n = number(text); return n ? n : undefined; };
/** 0 for none, null for not known. Undefined: an amount is chosen and not typed. */
export const readChoice = (c: Choice) => (c.mode === "none" ? 0 : c.mode === "unknown" ? null : number(c.text));
export type SalaryDraft = { name: string; departmentId: string; gross: string; tax: Choice; employee: Choice; company: Choice; fromMonth: string; lastMonth: string; payDay: string; covers: "SAME" | "BEFORE"; taxDay: string; notes: string; insuranceDay: string; track: boolean };
export const blankSalary = (month: string): SalaryDraft => ({ name: "", notes: "", departmentId: "", gross: "", tax: blankChoice(), employee: blankChoice(), company: blankChoice(), fromMonth: month, lastMonth: "", payDay: "28", covers: "SAME", taxDay: "15", insuranceDay: "15", track: false });
const day = (text: string) => { const n = Number(text); return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined; };
export function amountsOf(d: { gross: string; tax: Choice; employee: Choice; company: Choice }, errors: string[]) {
  const gross = readGross(d.gross), incomeTax = readChoice(d.tax), employeeInsurance = readChoice(d.employee), companyInsurance = readChoice(d.company);
  if (gross === undefined) errors.push("Enter the gross salary a month.");
  const missing = (v: unknown, name: string) => { if (v === undefined) errors.push(`Enter the ${name}, or choose None or I don't know yet.`); };
  missing(incomeTax, "income tax"); missing(employeeInsurance, "employee's social insurance"); missing(companyInsurance, "company's social insurance");
  return { gross: gross!, incomeTax: incomeTax!, employeeInsurance: employeeInsurance!, companyInsurance: companyInsurance! };
}
export function buildSalary(d: SalaryDraft): { value: SalaryInput; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [], amounts = amountsOf(d, errors), payDay = day(d.payDay), taxDay = day(d.taxDay), insuranceDay = day(d.insuranceDay);
  if (!d.name.trim()) errors.unshift("Enter a name.");
  if (!d.fromMonth) errors.push("Choose the first month worked.");
  if (d.lastMonth && d.lastMonth < d.fromMonth) errors.push("The last month is before the first.");
  if (!payDay || !taxDay || !insuranceDay) errors.push("A day of the month is from 1 to 31.");
  if (errors.length) return { errors };
  return { value: { name: d.name.trim(), ...(d.notes.trim() ? { notes: d.notes.trim() } : {}), ...amounts, departmentId: d.departmentId || null, paidTo: null, fromMonth: d.fromMonth, lastMonth: d.lastMonth || null, pay: { payDay: payDay!, coversMonth: d.covers }, tax: { payDay: taxDay!, coversMonth: "BEFORE" }, insurance: { payDay: insuranceDay!, coversMonth: "BEFORE" }, trackPayments: d.track } };
}
