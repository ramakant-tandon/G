import { useState } from 'react';
import { Crown, Lock, ShieldAlert, Star } from 'lucide-react';
import {
  STAGES_PER_WORLD,
  TOTAL_STAGES,
  WORLD_ORDER,
  WORLDS,
  getWorldForStage,
} from '../game/config';
import { isBossStageNumber } from '../game/levelGen';
import type { PlayMode, SaveDataV1, WorldId } from '../game/types';

interface WorldsPanelProps {
  save: SaveDataV1;
  activeStage: number;
  playMode: PlayMode;
  onLaunchStage: (stage: number) => void;
}

export function WorldsPanel({
  save,
  activeStage,
  playMode,
  onLaunchStage,
}: WorldsPanelProps) {
  const [selectedWorld, setSelectedWorld] = useState<WorldId>(() => getWorldForStage(activeStage).id);
  const world = WORLDS[selectedWorld];

  const stages = Array.from(
    { length: STAGES_PER_WORLD },
    (_, idx) => world.stageStart + idx
  );
  const worldStars = stages.reduce((acc, s) => acc + (save.stageStars[s] ?? 0), 0);
  const totalAllStars = Object.values(save.stageStars).reduce((acc, v) => acc + v, 0);

  return (
    <div className="vb-screen-enter flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F9]">
            4 Worlds · {TOTAL_STAGES} Stages
          </h2>
          <p className="mt-1 text-sm text-[#98A0B3]">
            Conquer 75 stages per world across 4 realms and 300 total stages.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono-num">
          <span className="inline-flex items-center gap-1 text-[#F3D97C]">
            <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            {totalAllStars} / {TOTAL_STAGES * 3}
          </span>
          <span className="text-[#D4AF37] font-bold">
            Stage {save.highestStage} / {TOTAL_STAGES}
          </span>
        </div>
      </div>

      {/* 4 World Selector Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {WORLD_ORDER.map((worldId, idx) => {
          const w = WORLDS[worldId];
          const active = selectedWorld === worldId;
          const isWorldUnlocked = save.highestStage >= w.stageStart || playMode === 'dev';
          let starsInWorld = 0;
          for (let s = w.stageStart; s <= w.stageEnd; s++) {
            starsInWorld += save.stageStars[s] ?? 0;
          }

          return (
            <button
              key={worldId}
              type="button"
              onClick={() => setSelectedWorld(worldId)}
              style={{
                background: active
                  ? `linear-gradient(135deg, ${w.bgTop} 0%, #1F2330 100%)`
                  : undefined,
                borderColor: active ? w.accentColor : undefined,
              }}
              className={`vb-press rounded-xl p-3 border text-left transition-all ${
                active
                  ? 'shadow-lg'
                  : 'bg-[#17191F] border-white/8 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                <span style={{ color: w.accentColor }} className="font-bold uppercase">
                  World {idx + 1}
                </span>
                {!isWorldUnlocked ? (
                  <Lock className="w-3 h-3 text-[#64748B]" />
                ) : (
                  <span className="text-[#F3D97C] inline-flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-[#D4AF37] text-[#D4AF37]" />
                    {starsInWorld}/{STAGES_PER_WORLD * 3}
                  </span>
                )}
              </div>
              <div className="mt-1 font-display text-sm font-bold text-[#F1F3F9] truncate">
                {w.name}
              </div>
              <div className="mt-0.5 text-[11px] font-mono-num text-[#98A0B3]">
                Stages {w.stageStart}–{w.stageEnd}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected World 75-Stage Map */}
      <section className="rounded-xl bg-[#17191F] border border-white/8 overflow-hidden">
        <div
          className="px-4 py-3.5 border-b border-white/8 flex flex-wrap items-center justify-between gap-3"
          style={{
            background: `linear-gradient(120deg, ${world.bgTop} 0%, #17191F 72%)`,
          }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#98A0B3] font-mono-num">
              <span style={{ color: world.accentColor }}>{world.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>
                Stages {world.stageStart}–{world.stageEnd}
              </span>
            </div>
            <h3 className="mt-0.5 font-display text-lg font-bold text-[#F1F3F9]">
              {world.name}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono-num text-[#F3D97C]">
            <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            <span>
              {worldStars} / {STAGES_PER_WORLD * 3}
            </span>
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="grid grid-cols-5 sm:grid-cols-10 md:grid-cols-15 gap-1.5 sm:gap-2">
            {stages.map((stageNum) => {
              const isBoss = isBossStageNumber(stageNum);
              const isFinale = stageNum % STAGES_PER_WORLD === 0;
              const isUnlocked = playMode === 'dev' || stageNum <= save.highestStage;
              const isCurrent = stageNum === activeStage;
              const stars = save.stageStars[stageNum] ?? 0;

              return (
                <button
                  key={stageNum}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => onLaunchStage(stageNum)}
                  className={`vb-press min-h-[52px] rounded-lg border flex flex-col items-center justify-center gap-1 p-1 transition-colors ${
                    isCurrent
                      ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FEF9C3]'
                      : isUnlocked
                      ? isFinale
                        ? 'bg-[#2C1A24] border-[#F59E0B]/70 text-[#FEF08A] hover:border-[#FBBF24]'
                        : isBoss
                        ? 'bg-[#25181C] border-[#D4AF37]/45 text-[#FDE68A] hover:border-[#D4AF37]'
                        : 'bg-[#20232B] border-white/10 text-[#F1F3F9] hover:border-white/25'
                      : 'bg-[#121419] border-white/5 text-[#525866] cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-0.5 font-mono-num text-[11px] font-bold">
                    {!isUnlocked ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : isFinale ? (
                      <Crown className="w-3 h-3 text-[#FBBF24]" />
                    ) : isBoss ? (
                      <ShieldAlert className="w-2.5 h-2.5 text-[#D4AF37]" />
                    ) : null}
                    <span>{stageNum}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((st) => (
                      <Star
                        key={st}
                        className={`w-2 h-2 ${
                          st <= stars
                            ? 'fill-[#D4AF37] text-[#D4AF37]'
                            : 'text-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
