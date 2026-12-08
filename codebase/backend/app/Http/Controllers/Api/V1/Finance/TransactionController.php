<?php

namespace App\Http\Controllers\Api\V1\Finance;

use App\Http\Controllers\Controller;
use App\Jobs\SendFcmNotificationJob;
use App\Models\Budget;
use App\Models\Transaction;
use App\Services\GamificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Transaction::where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->orderByDesc('transacted_at');

        if ($request->filled('month_year')) {
            [$year, $month] = explode('-', (string) $request->input('month_year'));
            $start = Carbon::createFromDate((int) $year, (int) $month, 1)->startOfMonth();
            $end = $start->copy()->endOfMonth();
            $query->whereBetween('transacted_at', [$start, $end]);
        }

        return response()->json(['transactions' => $query->get()]);
    }

    public function store(Request $request, GamificationService $gamification): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'type' => ['required', 'in:income,expense'],
            'amount_paise' => ['required', 'integer', 'min:1'],
            'category' => ['required', 'string', 'max:100'],
            'payment_method' => ['nullable', 'in:upi,bank,card,cash'],
            'note' => ['nullable', 'string', 'max:500'],
            'is_recurring' => ['sometimes', 'boolean'],
            'recurrence_rule' => ['nullable', 'in:daily,weekdays,weekly,monthly'],
            'transacted_at' => ['nullable', 'date'],
        ]);

        $user = $request->user();
        $transactedAt = isset($validated['transacted_at'])
            ? Carbon::parse($validated['transacted_at'])->utc()
            : now();

        $tx = Transaction::create([
            'uuid' => $validated['uuid'] ?? (string) Str::uuid(),
            'user_id' => $user->id,
            'type' => $validated['type'],
            'amount_paise' => (int) $validated['amount_paise'],
            'category' => $validated['category'],
            'payment_method' => $validated['payment_method'] ?? null,
            'note' => $validated['note'] ?? null,
            'is_recurring' => (bool) ($validated['is_recurring'] ?? false),
            'recurrence_rule' => $validated['recurrence_rule'] ?? null,
            'transacted_at' => $transactedAt,
            'client_updated_at' => now(),
        ]);

        $gamification->awardAction($user, (string) Str::uuid(), 'transaction_logged', $tx->uuid, now());

        $budgetAlert = null;
        if ($tx->type === 'expense') {
            $budgetAlert = $this->checkBudgetThreshold($user->id, $tx->category, $transactedAt, $user->timezone ?: 'Asia/Kolkata');
        }

        return response()->json([
            'transaction' => $tx,
            'budget_alert' => $budgetAlert,
            'user' => $user->fresh('streak'),
        ], 201);
    }

    public function update(Request $request, string $uuid): JsonResponse
    {
        $tx = Transaction::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'type' => ['sometimes', 'in:income,expense'],
            'amount_paise' => ['sometimes', 'integer', 'min:1'],
            'category' => ['sometimes', 'string', 'max:100'],
            'payment_method' => ['nullable', 'in:upi,bank,card,cash'],
            'note' => ['nullable', 'string', 'max:500'],
            'is_recurring' => ['sometimes', 'boolean'],
            'recurrence_rule' => ['nullable', 'in:daily,weekdays,weekly,monthly'],
            'transacted_at' => ['sometimes', 'date'],
        ]);

        $tx->update(array_merge($validated, ['client_updated_at' => now()]));

        return response()->json(['transaction' => $tx->fresh()]);
    }

    public function destroy(Request $request, string $uuid): JsonResponse
    {
        $tx = Transaction::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $tx->update([
            'deleted_at' => now(),
            'client_updated_at' => now(),
        ]);

        return response()->json(['message' => 'Transaction deleted']);
    }

    private function checkBudgetThreshold(int $userId, string $category, Carbon $transactedAt, string $timezone): ?array
    {
        $local = $transactedAt->copy()->setTimezone($timezone);
        $monthYear = $local->format('Y-m');

        $budget = Budget::where('user_id', $userId)
            ->where('category', $category)
            ->where('month_year', $monthYear)
            ->whereNull('deleted_at')
            ->first();

        if (!$budget || $budget->amount_paise <= 0) {
            return null;
        }

        $spentPaise = (int) Transaction::where('user_id', $userId)
            ->whereNull('deleted_at')
            ->where('type', 'expense')
            ->where('category', $category)
            ->whereBetween('transacted_at', [$local->copy()->startOfMonth()->utc(), $local->copy()->endOfMonth()->utc()])
            ->sum('amount_paise');

        $ratio = $spentPaise / $budget->amount_paise;
        if ($ratio >= 0.8) {
            $pct = (int) round($ratio * 100);
            if ($budget->alert_80_sent_at === null) {
                $budget->update(['alert_80_sent_at' => now()]);
                SendFcmNotificationJob::dispatch(
                    $userId,
                    "⚠️ {$category} budget at {$pct}%",
                    sprintf('Spent ₹%s of ₹%s this month.', number_format($spentPaise / 100), number_format($budget->amount_paise / 100)),
                    ['route' => '/finance']
                );
            }

            return ['category' => $category, 'percent' => $pct];
        }

        return null;
    }
}
