<?php

namespace App\Services;

use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;

class ReportService
{
    /**
     * Build monthly P&L, 6-month trend series, category breakdown, and task metrics.
     *
     * @return array<string, mixed>
     */
    public function summary(User $user, ?string $monthYear = null): array
    {
        $tz = $user->timezone ?: 'Asia/Kolkata';
        $monthYear = $monthYear ?: now($tz)->format('Y-m');
        [$year, $month] = explode('-', $monthYear);

        $currentStart = Carbon::createFromDate((int) $year, (int) $month, 1, $tz)->startOfMonth();
        $currentEnd = $currentStart->copy()->endOfMonth();

        $currentTx = Transaction::where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->whereBetween('transacted_at', [$currentStart->copy()->utc(), $currentEnd->copy()->utc()])
            ->get();

        $incomePaise = (int) $currentTx->where('type', 'income')->sum('amount_paise');
        $expensePaise = (int) $currentTx->where('type', 'expense')->sum('amount_paise');
        $netSavingsPaise = $incomePaise - $expensePaise;
        $savingsRate = $incomePaise > 0 ? round(($netSavingsPaise / $incomePaise) * 100, 1) : 0.0;

        $expenseByCategory = $currentTx->where('type', 'expense')
            ->groupBy('category')
            ->map(fn ($items, $category) => [
                'category' => $category,
                'amount_paise' => (int) $items->sum('amount_paise'),
                'amount_inr' => round($items->sum('amount_paise') / 100, 2),
            ])
            ->sortByDesc('amount_paise')
            ->values();

        // 6-month grouped trend
        $monthlySeries = [];
        for ($i = 5; $i >= 0; $i--) {
            $cursor = $currentStart->copy()->subMonths($i);
            $mStart = $cursor->copy()->startOfMonth()->utc();
            $mEnd = $cursor->copy()->endOfMonth()->utc();

            $rows = Transaction::where('user_id', $user->id)
                ->whereNull('deleted_at')
                ->whereBetween('transacted_at', [$mStart, $mEnd])
                ->selectRaw('type, SUM(amount_paise) as total')
                ->groupBy('type')
                ->pluck('total', 'type');

            $inc = (int) ($rows['income'] ?? 0);
            $exp = (int) ($rows['expense'] ?? 0);
            $rate = $inc > 0 ? round((($inc - $exp) / $inc) * 100, 1) : 0.0;

            $monthlySeries[] = [
                'month' => $cursor->format('M Y'),
                'income_inr' => round($inc / 100, 2),
                'expense_inr' => round($exp / 100, 2),
                'savings_rate' => $rate,
            ];
        }

        $totalTasks = Task::where('user_id', $user->id)->whereNull('deleted_at')->count();
        $completedTasks = Task::where('user_id', $user->id)->whereNull('deleted_at')->where('status', 'done')->count();

        return [
            'month_year' => $monthYear,
            'pl' => [
                'income_paise' => $incomePaise,
                'expense_paise' => $expensePaise,
                'net_savings_paise' => $netSavingsPaise,
                'savings_rate' => $savingsRate,
            ],
            'expense_by_category' => $expenseByCategory,
            'monthly_series' => $monthlySeries,
            'tasks' => [
                'total' => $totalTasks,
                'completed' => $completedTasks,
                'completion_rate' => $totalTasks > 0 ? round(($completedTasks / $totalTasks) * 100, 1) : 0.0,
            ],
        ];
    }
}
