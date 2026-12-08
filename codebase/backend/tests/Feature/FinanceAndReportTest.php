<?php

namespace Tests\Feature;

use App\Jobs\SendFcmNotificationJob;
use App\Models\User;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FinanceAndReportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_transactions_budgets_reports_and_csv_export_work(): void
    {
        Queue::fake();
        $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
        Sanctum::actingAs($user);

        $monthYear = now('Asia/Kolkata')->format('Y-m');

        $this->postJson('/api/v1/budgets', [
            'category' => 'Food & Delivery',
            'amount_paise' => 100000, // ₹1,000
            'month_year' => $monthYear,
        ])->assertOk();

        $this->postJson('/api/v1/transactions', [
            'type' => 'income',
            'amount_paise' => 5000000, // ₹50,000
            'category' => 'Project Payment',
            'payment_method' => 'bank',
            'note' => 'Client milestone 1',
        ])->assertCreated();

        $expenseResp = $this->postJson('/api/v1/transactions', [
            'type' => 'expense',
            'amount_paise' => 85000, // ₹850 = 85% of ₹1,000 budget
            'category' => 'Food & Delivery',
            'payment_method' => 'upi',
            'note' => 'Swiggy dinner',
        ])->assertCreated();

        $expenseResp->assertJsonPath('budget_alert.category', 'Food & Delivery')
            ->assertJsonPath('budget_alert.percent', 85);

        Queue::assertPushed(SendFcmNotificationJob::class, 1);

        $this->getJson("/api/v1/reports/summary?month_year={$monthYear}")
            ->assertOk()
            ->assertJsonPath('pl.income_paise', 5000000)
            ->assertJsonPath('pl.expense_paise', 85000)
            ->assertJsonPath('pl.net_savings_paise', 4915000)
            ->assertJsonPath('expense_by_category.0.category', 'Food & Delivery');

        $csv = $this->get('/api/v1/reports/export-csv');
        $csv->assertOk();
        $this->assertStringContainsString('Food & Delivery', $csv->streamedContent());
    }
}
