<?php

return [
    'firebase_project_id' => env('FIREBASE_PROJECT_ID', 'theplanape'),
    'hosting_url' => env('FRONTEND_APP_URL', 'https://planape.web.app'),
    'admin_emails' => array_values(array_filter(array_map('trim', explode(',', (string) env('ADMIN_EMAILS', ''))))),

    // Email/Password registration & login are strictly reserved for Apple/iPhone domains.
    // All other users sign in via 1-tap Google Sign-In.
    'apple_email_domains' => [
        'icloud.com',
        'me.com',
        'mac.com',
        'privaterelay.appleid.com',
    ],

    'modules' => [
        ['slug' => 'checklist', 'name' => 'Tasks', 'description' => 'Fast daily checklist, priorities & MITs', 'is_default' => true],
        ['slug' => 'scheduler', 'name' => 'Planner', 'description' => 'Due times, Day/Week agenda & FCM reminders', 'is_default' => false],
        ['slug' => 'habits', 'name' => 'Habits', 'description' => 'Daily habit check-ins & streak heatmap', 'is_default' => false],
        ['slug' => 'finance', 'name' => 'Finance', 'description' => 'Unified INR cashbook, category budgets & CSV export', 'is_default' => false],
        ['slug' => 'dashboard', 'name' => 'Dashboard', 'description' => 'Graphical P&L, category donut & task velocity charts', 'is_default' => false],
        ['slug' => 'skin_store', 'name' => 'Rewards', 'description' => 'Skins, flashy task labels & streak freezes', 'is_default' => false],
    ],

    'gamification' => [
        'daily_coin_cap' => 250,
        'max_freezes' => 3,
        'default_freezes' => 1,
        'freeze_gem_cost' => 5,
        'skins' => [
            'classic-jungle',
            'midnight-hustle',
            'desi-gold',
            'matrix-terminal',
        ],
        'skin_catalog' => [
            'classic-jungle' => ['coin_cost' => 0, 'gem_cost' => 0],
            'midnight-hustle' => ['coin_cost' => 250, 'gem_cost' => 10],
            'desi-gold' => ['coin_cost' => 200, 'gem_cost' => 8],
            'matrix-terminal' => ['coin_cost' => 300, 'gem_cost' => 12],
        ],
        'label_catalog' => [
            'ship-it' => ['coin_cost' => 40],
            'billable' => ['coin_cost' => 50],
            'urgent' => ['coin_cost' => 40],
            'deep-work' => ['coin_cost' => 60],
        ],
    ],
];
