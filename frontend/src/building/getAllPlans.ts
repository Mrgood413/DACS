import type { BuildPlan, BuildQueues } from '../types';

export function getAllPlans(buildQueues: BuildQueues): BuildPlan[] {
  const plans: BuildPlan[] = [];
  for (const queue of buildQueues.values()) {
    plans.push(...queue);
  }
  return plans;
}
