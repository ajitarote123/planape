import { Compass, Lock, Swords, User, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CommunityTab } from '@/components/progress/CommunityTab';
import { JourneyInsightsTab } from '@/components/progress/JourneyInsightsTab';
import { ProfileTab } from '@/components/progress/ProfileTab';
import { QuestsBossTab } from '@/components/progress/QuestsBossTab';
import { cn } from '@/lib/cn';
import { useProgressionStore } from '@/store/progressionStore';

type ProgressTabId = 'journey' | 'quests' | 'community' | 'profile';

function normalizeTab(raw: string | null): ProgressTabId {
  if (raw === 'quests') return 'quests';
  if (raw === 'community') return 'community';
  if (raw === 'profile') return 'profile';
  return 'journey';
}

export function ProgressPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);

  const activeTab = normalizeTab(searchParams.get('tab'));

  const selectTab = (tab: ProgressTabId) => {
    setSearchParams(tab === 'journey' ? {} : { tab }, { replace: true });
  };

  const tabs: Array<{
    id: ProgressTabId;
    label: string;
    icon: typeof Compass;
    locked?: boolean;
  }> = [
    { id: 'journey', label: 'Journey & Insights', icon: Compass },
    {
      id: 'quests',
      label: 'Quests & Boss',
      icon: Swords,
      locked: !isUnlocked('rpg_battle'),
    },
    {
      id: 'community',
      label: 'Community',
      icon: Users,
      locked: !isUnlocked('community'),
    },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Progress</h1>
          <p className="text-xs font-semibold text-text-muted">
            Unlock roadmap, insights, weekly boss raids, community &amp; your /@handle.
          </p>
        </div>

        {/* Clean Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-bg-card p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all',
                  active
                    ? 'bg-accent-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.locked && <Lock className="h-3 w-3 opacity-70" />}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'journey' && <JourneyInsightsTab />}
      {activeTab === 'quests' && <QuestsBossTab />}
      {activeTab === 'community' && <CommunityTab />}
      {activeTab === 'profile' && <ProfileTab />}
    </div>
  );
}
