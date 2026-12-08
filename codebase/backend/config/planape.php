<?php

return [
    'firebase_project_id' => env('FIREBASE_PROJECT_ID', 'theplanape'),
    'hosting_url' => env('FRONTEND_APP_URL', 'https://planape.web.app'),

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
        'skins' => [
            'classic-jungle',
            'midnight-hustle',
            'desi-gold',
            'matrix-terminal',
        ],
    ],
];
