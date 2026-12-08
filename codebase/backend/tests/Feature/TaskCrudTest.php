<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_user_can_create_complete_reorder_and_add_subtask(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $taskUuid = (string) Str::uuid();
        $this->postJson('/api/v1/tasks', [
            'uuid' => $taskUuid,
            'title' => 'Ship PlanApe Phase 1',
            'priority' => 'p1',
            'is_mit' => true,
            'tags' => ['Work'],
        ])->assertCreated()
            ->assertJsonPath('task.uuid', $taskUuid)
            ->assertJsonPath('task.is_mit', true);

        $subUuid = (string) Str::uuid();
        $this->postJson("/api/v1/tasks/{$taskUuid}/subtasks", [
            'uuid' => $subUuid,
            'title' => 'Write feature tests',
        ])->assertCreated();

        $this->putJson("/api/v1/subtasks/{$subUuid}", ['is_done' => true])
            ->assertOk()
            ->assertJsonPath('subtask.is_done', true);

        $this->putJson("/api/v1/tasks/{$taskUuid}", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('task.status', 'done');

        $user->refresh();
        $this->assertSame(15, $user->coins);
        $this->assertSame(15, $user->xp);
        $this->assertSame(1, $user->streak->current_streak);

        $this->postJson('/api/v1/tasks/reorder', [
            'ordered_uuids' => [$taskUuid],
        ])->assertOk();
    }

    public function test_mit_limit_enforces_max_three_active_tasks(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        foreach (range(1, 3) as $i) {
            $this->postJson('/api/v1/tasks', [
                'title' => "MIT {$i}",
                'is_mit' => true,
            ])->assertCreated();
        }

        $this->postJson('/api/v1/tasks', [
            'title' => 'MIT 4',
            'is_mit' => true,
        ])->assertStatus(422);
    }

    public function test_user_cannot_modify_another_users_task(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        Sanctum::actingAs($owner);
        $uuid = (string) Str::uuid();
        $this->postJson('/api/v1/tasks', ['uuid' => $uuid, 'title' => 'Private'])->assertCreated();

        Sanctum::actingAs($other);
        $this->putJson("/api/v1/tasks/{$uuid}", ['title' => 'Hacked'])->assertNotFound();
    }
}
