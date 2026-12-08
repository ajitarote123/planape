export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-bg-card p-6 text-sm">
      <h1 className="text-xl font-extrabold">Privacy Policy — PlanApe</h1>
      <p className="text-text-secondary">
        PlanApe operates as a guest-first offline PWA. When used without signing in, your tasks and entries stay in your browser&apos;s IndexedDB storage.
      </p>
      <p className="text-text-secondary">
        When you choose to sign in via Firebase Authentication (Google or Apple email), your synced tasks, habits, and financial entries are stored securely for multi-device backup. You can export your data as JSON or delete your account permanently anytime from Settings.
      </p>
    </div>
  );
}
