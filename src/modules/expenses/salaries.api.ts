import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString } from "@/modules/costs/cost-http";
import type { Payment, Preview } from "./expenses.api";

/* A salary typed once (backend docs/EXPENSES.md "Salaries"). The pay, the totals and the insurance are the server's: nothing is worked out here. */
export type SalaryPart = "PAY" | "INCOME_TAX" | "EMPLOYEE_INSURANCE" | "COMPANY_INSURANCE";
export type Schedule = { payDay: number; coversMonth: "SAME" | "BEFORE" };
/** 0: there is none. Null: not known, so it is in no total. */
export type SalaryAmounts = { gross: number; incomeTax: number | null; employeeInsurance: number | null; companyInsurance: number | null };
export type SalaryInput = SalaryAmounts & { name: string; currencyCode?: string; departmentId: string | null; paidTo: string | null; fromMonth: string; lastMonth: string | null; pay: Schedule; tax?: Schedule; insurance?: Schedule; trackPayments: boolean; /** The merchant's own words. */ notes?: string };
export type SalaryPreview = { currency: string; gross: number; pay: number; total: number; notEntered: SalaryPart[]; parts: (Preview & { part: SalaryPart; amount: number })[] };
export type SalaryRowPart = { expenseId: string; amount: number; payDay: number | null; nextPayment: Payment | null; nextChange: { fromDate: string; amount: number } | null };
export type Salary = {
  id: string; name: string; departmentName: string | null; currencyCode: string; state: "ACTIVE" | "ENDED"; fromMonth: string; lastMonth: string | null;
  pay: SalaryRowPart; incomeTax: SalaryRowPart | null; employeeInsurance: SalaryRowPart | null; companyInsurance: SalaryRowPart | null; gross: number; total: number; canRemove: boolean; /** Absent on an older server, which cannot keep them. */ notes?: string | null; /** Parts the merchant said there are none of. Absent on an older server. */ none?: SalaryPart[];
};
export type Insurance = { available: boolean; employeePercent?: number; companyPercent?: number; employeeInsurance?: number; companyInsurance?: number; insuredWage?: number; rates?: { year: number; outOfDate: boolean; lowestWage: number; highestWage: number } | null };

const base = (storeId: string) => `${costsBase(storeId)}/salaries`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
export const listSalaries = (storeId: string, demo = false) => api<{ currency: string; today: string; items: Salary[] }>(base(storeId), {}, mode(demo));
export const getSalary = (storeId: string, id: string, demo = false) => api<Salary>(`${base(storeId)}/${encodeURIComponent(id)}`, {}, mode(demo));
export const getInsurance = (storeId: string, q: { wage: number; employeePercent?: number; companyPercent?: number }, demo = false) => api<Insurance>(`${base(storeId)}/insurance${queryString(q)}`, {}, mode(demo));
export const previewSalary = (storeId: string, input: SalaryInput, demo = false) => api<SalaryPreview>(`${base(storeId)}/preview`, jsonInit("POST", input), { invalidateResourceCache: false, ...mode(demo) });
export const createSalary = (storeId: string, input: SalaryInput & { clientRequestId: string }) => api<Salary>(base(storeId), jsonInit("POST", input));
export const changeSalary = (storeId: string, id: string, body: SalaryAmounts & { fromMonth: string }) => api<Salary>(`${base(storeId)}/${encodeURIComponent(id)}/changes`, jsonInit("POST", body));
export const endSalary = (storeId: string, id: string, lastMonth: string) => api<Salary>(`${base(storeId)}/${encodeURIComponent(id)}/end`, jsonInit("POST", { lastMonth }));
export const removeSalary = (storeId: string, id: string) => api<unknown>(`${base(storeId)}/${encodeURIComponent(id)}`, { method: "DELETE" });
