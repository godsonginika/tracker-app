/** Pure analytics helpers. They accept derived ledger values and never mutate stored finance records. */
export interface PeriodTotals {
  p: number;
  label: string;
  income: number;
  expenses: number;
  goals: number;
}

export interface AmountComparison {
  current: number;
  previous: number;
  difference: number;
  percent: number | null;
  direction: "up" | "down" | "same";
  hasBaseline: boolean;
}

export interface CategoryComparison {
  name: string;
  current: number;
  previous: number;
  difference: number;
  percent: number | null;
  direction: "up" | "down" | "same";
  share: number;
}

export interface PeriodSummary {
  income: number;
  expenses: number;
  goals: number;
  net: number;
  savingsRate: number;
  averageExpenses: number;
  highestExpenseMonth: PeriodTotals | null;
  monthsCount: number;
}

export function compareAmounts(currentValue: number, previousValue: number): AmountComparison {
  const current = Number.isFinite(currentValue) ? currentValue : 0;
  const previous = Number.isFinite(previousValue) ? previousValue : 0;
  const difference = current - previous;
  return {
    current,
    previous,
    difference,
    percent: previous > 0 ? (difference / previous) * 100 : null,
    direction: difference > 0 ? "up" : difference < 0 ? "down" : "same",
    hasBaseline: previous > 0,
  };
}

export function summarizePeriods(periods: PeriodTotals[]): PeriodSummary {
  const totals = periods.reduce(
    (acc, row) => ({
      income: acc.income + Math.max(0, Number(row.income) || 0),
      expenses: acc.expenses + Math.max(0, Number(row.expenses) || 0),
      goals: acc.goals + Math.max(0, Number(row.goals) || 0),
    }),
    { income: 0, expenses: 0, goals: 0 },
  );
  const monthsCount = periods.length;
  const highestExpenseMonth = periods.reduce<PeriodTotals | null>(
    (highest, row) => (highest === null || row.expenses > highest.expenses ? row : highest),
    null,
  );
  return {
    ...totals,
    net: totals.income - totals.expenses - totals.goals,
    savingsRate: totals.income > 0 ? (totals.goals / totals.income) * 100 : 0,
    averageExpenses: monthsCount > 0 ? totals.expenses / monthsCount : 0,
    highestExpenseMonth: highestExpenseMonth && highestExpenseMonth.expenses > 0 ? highestExpenseMonth : null,
    monthsCount,
  };
}

export function compareCategorySpending(
  currentCategories: Record<string, number>,
  previousCategories: Record<string, number>,
): CategoryComparison[] {
  const names = new Set([...Object.keys(currentCategories), ...Object.keys(previousCategories)]);
  const currentTotal = Object.values(currentCategories).reduce((sum, value) => sum + (Number(value) || 0), 0);
  return Array.from(names, (name) => {
    const current = Math.max(0, Number(currentCategories[name]) || 0);
    const previous = Math.max(0, Number(previousCategories[name]) || 0);
    const difference = current - previous;
    const direction: CategoryComparison["direction"] = difference > 0 ? "up" : difference < 0 ? "down" : "same";
    return {
      name,
      current,
      previous,
      difference,
      percent: previous > 0 ? (difference / previous) * 100 : null,
      direction,
      share: currentTotal > 0 ? (current / currentTotal) * 100 : 0,
    };
  }).sort((a, b) => b.current - a.current || b.difference - a.difference || a.name.localeCompare(b.name));
}
