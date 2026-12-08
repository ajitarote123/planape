<?php

namespace Tests\Feature;

use App\Jobs\SendFcmNotificationJob;
use App\Models\Streak;
use App\Models\Task;
use App\Models\User;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlannerAndNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_due_reminders_dispatch_queued_fcm_jobs_once(): void
    {
        Queue::fake();
        $user = User::factory()->create();

        $task = Task::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'title' => 'Send client demo link',
            'priority' => 'p1',
            'status' => 'todo',
            'reminder_at' => now()->subMinute(),
            'client_updated_at' => now(),
        ]);

        $this->artisan('planape:dispatch-reminders')->assertExitCode(0);
        Queue::assertPushed(SendFcmNotificationJob::class, 1);

        $this->assertNotNull($task->fresh()->reminder_sent_at);

        // Second run must not duplicate push
        $this->artisan('planape:dispatch-reminders')->assertExitCode(0);
        Queue::assertPushed(SendFcmNotificationJob::class, 1);
    }

    public function test_recurring_completed_tasks_roll_over_to_next_due_date(): void
    {
        $user = User::factory()->create();

        Task::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'title' => 'Daily standup note',
            'priority' => 'p2',
            'status' => 'done',
            'due_at' => now()->subDay(),
            'is_recurring' => true,
            'recurrence_rule' => 'daily',
            'completed_at' => now()->subDay(),
            'client_updated_at' => now(),
        ]);

        $this->artisan('planape:process-recurring')->assertExitCode(0);

        $this->assertDatabaseHas('tasks', [
            'user_id' => $user->id,
            'title' => 'Daily standup note',
            'status' => 'todo',
            'is_recurring' => true,
        ]);
    }

    public function test_user_can_register_fcm_token(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/user/fcm-token', [
            'token' => 'sample-fcm-device-token',
            'device_label' => 'Pixel Chrome',
        ])->assertOk();

        $this->assertDatabaseHas('fcm_tokens', [
            'user_id' => $user->id,
            'token' => 'sample-fcm-device-token',
        ]);
    }
}
