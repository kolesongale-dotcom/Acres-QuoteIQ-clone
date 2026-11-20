import { BRAND } from "./brand";

export const PLANS = [
  { name: "Essentials", price: 29.99, blurb: "For solo operators getting started", users: 1, usage: "1×", storage: "25 GB" },
  { name: "Beginner", price: 99.99, blurb: "For growing businesses with AI power", users: 2, usage: "3×", storage: "125 GB" },
  { name: "Pro", price: 199.99, blurb: "For professionals scaling operations", users: 4, usage: "6×", storage: "250 GB", popular: true },
  { name: "Elite", price: 299.99, blurb: "For teams that need everything", users: 10, usage: "10×", storage: "500 GB" },
  { name: "Max", price: 699.99, blurb: `For larger teams running everything in ${BRAND}`, users: 20, usage: "16×", storage: "1 TB" },
] as const;

export type PlanName = (typeof PLANS)[number]["name"];

export type Feature =
  | "clientPortal"
  | "mapTool"
  | "advancedDashboard"
  | "chemicalTracking"
  | "usersPermissions"
  | "automations"
  | "textEmailBlasts"
  | "atlasEmployees"
  | "routeOptimization"
  | "selfService"
  | "hourlyRateCalculator"
  | "reviewAutomations";

const MIN_PLAN: Record<Feature, PlanName> = {
  clientPortal: "Beginner",
  mapTool: "Beginner",
  selfService: "Beginner",
  usersPermissions: "Beginner",
  hourlyRateCalculator: "Beginner",
  advancedDashboard: "Pro",
  chemicalTracking: "Pro",
  automations: "Pro",
  reviewAutomations: "Pro",
  textEmailBlasts: "Elite",
  atlasEmployees: "Elite",
  routeOptimization: "Elite",
};

const rank = (p: string) => Math.max(0, PLANS.findIndex((x) => x.name === p));

export const hasFeature = (plan: string, f: Feature) => rank(plan) >= rank(MIN_PLAN[f]);
export const minPlanFor = (f: Feature) => MIN_PLAN[f];
