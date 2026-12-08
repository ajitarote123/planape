<?php

namespace App\Services;

use App\Models\FcmToken;
use App\Models\User;
use Kreait\Firebase\Messaging\CloudMessage;
use Kreait\Firebase\Messaging\Notification;
use Throwable;

class NotificationService
{
    /**
     * Send an FCM push notification to all registered devices for a user.
     *
     * @param  array<string, string>  $data
     */
    public function sendToUser(User $user, string $title, string $body, array $data = []): int
    {
        if ($user->settings && !$user->settings->notifications_enabled) {
            return 0;
        }

        $tokens = $user->fcmTokens()->pluck('token')->all();
        if (empty($tokens)) {
            return 0;
        }

        $sent = 0;
        $messaging = app('firebase.messaging');

        foreach ($tokens as $token) {
            try {
                $message = CloudMessage::withTarget('token', $token)
                    ->withNotification(Notification::create($title, $body))
                    ->withData($data);

                $messaging->send($message);
                $sent++;
            } catch (Throwable) {
                // Remove stale/unregistered tokens cleanly
                FcmToken::where('token_hash', hash('sha256', $token))->delete();
            }
        }

        return $sent;
    }
}
