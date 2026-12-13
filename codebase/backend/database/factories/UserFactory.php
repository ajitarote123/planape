<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'auth_source' => 'google',
            'handle' => Str::slug(fake()->unique()->word().'-ape-'.fake()->numberBetween(10, 9999)),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'xp' => 0,
            'level' => 1,
            'coins' => 0,
            'hp' => 100,
            'energy' => 100,
            'is_exhausted' => false,
            'exhausted_recovery_count' => 0,
            'rep_plus' => 0,
            'current_streak' => 0,
            'longest_streak' => 0,
            'freezes_available' => 1,
            'combo_count' => 0,
            'is_public_profile' => false,
            'power_mode' => 'normal',
            'timezone' => 'Asia/Kolkata',
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
        ];
    }

    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
