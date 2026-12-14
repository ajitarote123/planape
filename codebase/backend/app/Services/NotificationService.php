<?php

namespace App\Services;

use App\Models\FcmToken;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Kreait\Firebase\Exception\Messaging\InvalidMessage;
use Kreait\Firebase\Exception\Messaging\NotFound;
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
        if ($user->settings && ! $user->settings->notifications_enabled) {
            return 0;
        }

        $tokens = $user->fcmTokens()->pluck('token')->all();
        if (empty($tokens)) {
            return 0;
        }

        $cred = config('firebase.projects.app.credentials');
        if (is_string($cred) && $cred !== '' && ! is_file($cred)) {
            Log::warning('Skipping FCM push: Firebase Admin credentials file not found locally.');

            return 0;
        }

        try {
            $messaging = app('firebase.messaging');
        } catch (Throwable $e) {
            Log::warning('Skipping FCM push: Firebase Messaging unavailable.', [
                'error' => $e->getMessage(),
            ]);

            return 0;
        }

        $sent = 0;

        foreach ($tokens as $token) {
            try {
                $message = CloudMessage::withTarget('token', $token)
                    ->withNotification(Notification::create($title, $body))
                    ->withData($data);

                $messaging->send($message);
                $sent++;
            } catch (NotFound|InvalidMessage $e) {
                $msg = strtolower($e->getMessage());
                if (
                    $e instanceof NotFound
                    || str_contains($msg, 'registration token')
                    || str_contains($msg, 'unregistered')
                    || str_contains($msg, 'not found')
                ) {
                    FcmToken::where('token_hash', hash('sha256', $token))->delete();
                }
            } catch (Throwable $e) {
                Log::warning('FCM push send failed; keeping token for retry.', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return $sent;
    }
}
