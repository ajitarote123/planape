<?php

namespace App\Http\Controllers\Api\V1\Finance;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BudgetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $monthYear = (string) $request->input('month_year', now($user->timezone ?: 'Asia/Kolkata')->format('Y-m'));

        [$year, $month] = explode('-', $monthYear);
        $start = Carbon::createFromDate((int) $year, (int) $month, 1, $user->timezone ?: 'Asia/Kolkata')->startOfMonth()->utc();
        $end = Carbon::createFromDate((int) $year, (int) $month, 1, $user->timezone ?: 'Asia/Kolkata')->endOfMonth()->utc();

        $spentByCategory = Transaction::where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->where('type', 'expense')
            ->whereBetween('transacted_at', [$start, $end])
            ->selectRaw('category, SUM(amount_paise) as total_paise')
            ->groupBy('category')
            ->pluck('total_paise', 'category');

        $budgets = Budget::where('user_id', $user->id)
            ->where('month_year', $monthYear)
            ->whereNull('deleted_at')
            ->get()
            ->map(function (Budget $budget) use ($spentByCategory) {
                $spent = (int) ($spentByCategory[$budget->category] ?? 0);
                return [
                    'uuid' => $budget->uuid,
                    'category' => $budget->category,
                    'month_year' => $budget->month_year,
                    'amount_paise' => $budget->amount_paise,
                    'spent_paise' => $spent,
                    'percent_used' => $budget->amount_paise > 0 ? round(($spent / $budget->amount_paise) * 100, 1) : 0,
                ];
            });

        return response()->json(['month_year' => $monthYear, 'budgets' => $budgets]);
    }

    public function upsert(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'category' => ['required', 'string', 'max:100'],
            'amount_paise' => ['required', 'integer', 'min:100'],
            'month_year' => ['required', 'regex:/^\d{4}-\d{2}$/'],
        ]);

        $userId = $request->user()->id;
        $existing = Budget::where('user_id', $userId)
            ->where('category', $validated['category'])
            ->where('month_year', $validated['month_year'])
            ->first();

        if ($existing) {
            $existing->update([
                'amount_paise' => (int) $validated['amount_paise'],
                'deleted_at' => null,
                'client_updated_at' => now(),
            ]);
            $budget = $existing->fresh();
        } else {
            $budget = Budget::create([
                'uuid' => $validated['uuid'] ?? (string) Str::uuid(),
                'user_id' => $userId,
                'category' => $validated['category'],
                'amount_paise' => (int) $validated['amount_paise'],
                'month_year' => $validated['month_year'],
                'client_updated_at' => now(),
            ]);
        }

        return response()->json(['budget' => $budget]);
    }
}
