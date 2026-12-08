<?php

namespace App\Http\Controllers\Api\V1\Finance;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function summary(Request $request, ReportService $reports): JsonResponse
    {
        $monthYear = $request->input('month_year');

        return response()->json($reports->summary($request->user(), $monthYear ? (string) $monthYear : null));
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $user = $request->user();
        $tz = $user->timezone ?: 'Asia/Kolkata';

        $rows = Transaction::where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->orderByDesc('transacted_at')
            ->get();

        $filename = 'planape-cashbook-' . now($tz)->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($rows, $tz) {
            $out = fopen('php://output', 'wb');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Date', 'Type', 'Category', 'Payment Method', 'Amount (INR)', 'Note']);

            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->transacted_at->copy()->setTimezone($tz)->format('Y-m-d H:i'),
                    $row->type,
                    $row->category,
                    $row->payment_method ?? '',
                    number_format($row->amount_paise / 100, 2, '.', ''),
                    $row->note ?? '',
                ]);
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
