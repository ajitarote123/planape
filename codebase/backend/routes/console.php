<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('planape:dispatch-reminders')->everyMinute();
Schedule::command('planape:streak-risk-alerts')->hourly();
Schedule::command('planape:nightly-rpg-rollover')->hourly();
