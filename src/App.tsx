import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { CAMPUS_LOCATIONS, CampusLocation, ZONE_ORDER } from './data/campusLocations';
import { SchoolMapCanvas, SchoolMapCanvasHandle } from './components/SchoolMapCanvas';

function formatThaiClock(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getTimePhase(hour: number): { label: string; isNight: boolean; kind: 'morning' | 'noon' | 'sunset' | 'night' } {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.5 && h < 9.5) return { label: 'ยามเช้า', isNight: false, kind: 'morning' };
  if (h >= 9.5 && h < 16.5) return { label: 'กลางวัน', isNight: false, kind: 'noon' };
  if (h >= 16.5 && h < 18.8) return { label: 'ยามเย็น', isNight: false, kind: 'sunset' };
  return { label: 'กลางคืน', isNight: true, kind: 'night' };
}

const TIME_PRESETS = [
  { label: 'เช้า', hour: 7.5, icon: Sunrise },
  { label: 'เที่ยง', hour: 12.2, icon: Sun },
  { label: 'เย็น', hour: 17.6, icon: Sunset },
  { label: 'กลางคืน', hour: 21.0, icon: Moon },
] as const;

export default function App() {
  const mapRef = useRef<SchoolMapCanvasHandle | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(10.2);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [leftOpen, setLeftOpen] = useState<boolean>(true);
  const [rightOpen, setRightOpen] = useState<boolean>(true);

  const phase = useMemo(() => getTimePhase(timeOfDay), [timeOfDay]);
  const isNight = phase.isNight;

  const selectedLocation: CampusLocation | null = useMemo(
    () => CAMPUS_LOCATIONS.find((l) => l.id === selectedId) ?? null,
    [selectedId]
  );

  // Auto-advance time-of-day smoothly when playing
  useEffect(() => {
    if (!autoPlay) return;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setTimeOfDay((prev) => (prev + dt * 0.85) % 24);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay]);

  const handleSelectBuilding = (id: string) => {
    setSelectedId(id);
    mapRef.current?.flyToLocation(id);
  };

  const handleResetView = () => {
    setSelectedId(null);
    mapRef.current?.resetView();
  };

  // Surface styling tokens (solid translucent rgba — no backdrop-blur over WebGL)
  const panelSurface = isNight
    ? 'bg-slate-900/90 text-slate-100 border-slate-700/80 shadow-xl'
    : 'bg-white/92 text-slate-800 border-slate-200/90 shadow-lg';

  const subtleText = isNight ? 'text-slate-300' : 'text-slate-600';
  const dividerClass = isNight ? 'border-slate-700/70' : 'border-slate-200/80';

  const PhaseIcon =
    phase.kind === 'morning'
      ? Sunrise
      : phase.kind === 'noon'
        ? Sun
        : phase.kind === 'sunset'
          ? Sunset
          : Moon;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      {/* Full-viewport 3D Interactive Map */}
      <SchoolMapCanvas
        ref={mapRef}
        timeOfDay={timeOfDay}
        selectedId={selectedId}
        showLabels={showLabels}
        isNightUi={isNight}
        onSelectBuilding={(id) => setSelectedId(id)}
      />

      {/* Top-Left Compact School Title */}
      <header
        className={`pointer-events-auto fixed left-4 top-4 z-30 flex items-center gap-3 rounded-xl border px-3.5 py-2 transition-colors duration-200 ${panelSurface}`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isNight ? 'bg-amber-500/20 text-amber-300' : 'bg-orange-100 text-orange-600'
          }`}
        >
          <Compass className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display whitespace-nowrap text-sm font-bold leading-tight sm:text-base">
            โรงเรียนสามพรานวิทยา
          </h1>
          <p className={`whitespace-nowrap text-[11px] leading-tight ${subtleText}`}>
            แผนที่ 3 มิติ · Samphran Witthaya School
          </p>
        </div>
      </header>

      {/* Left Collapsible Building Directory Menu */}
      <aside className="fixed left-4 top-[84px] z-30 flex items-start gap-2">
        {leftOpen ? (
          <div
            className={`flex max-h-[calc(100vh-110px)] w-60 flex-col rounded-xl border transition-colors duration-200 ${panelSurface}`}
          >
            <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${dividerClass}`}>
              <div className="flex items-center gap-2">
                <MapPin className={`h-4 w-4 ${isNight ? 'text-amber-300' : 'text-orange-600'}`} />
                <span className="font-display text-sm font-semibold">สถานที่และอาคาร</span>
              </div>
              <button
                type="button"
                onClick={() => setLeftOpen(false)}
                title="ซ่อนเมนูอาคาร"
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                  isNight ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            {/* Quick actions: Reset overview & toggle floating labels */}
            <div className={`flex gap-1.5 border-b p-2.5 ${dividerClass}`}>
              <button
                type="button"
                onClick={handleResetView}
                className={`font-display flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isNight
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                มุมมองรวม
              </button>
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className={`font-display flex items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  showLabels
                    ? isNight
                      ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'bg-orange-100 text-orange-800 hover:bg-orange-200/80'
                    : isNight
                      ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
                title="แสดง/ซ่อนป้ายชื่อบนแผนที่"
              >
                {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                ป้าย
              </button>
            </div>

            {/* Scrollable grouped building list */}
            <nav className="campus-scroll flex-1 overflow-y-auto p-2.5">
              {ZONE_ORDER.map(({ zone, label }) => {
                const items = CAMPUS_LOCATIONS.filter((loc) => loc.zone === zone);
                if (items.length === 0) return null;
                return (
                  <div key={zone} className="mb-3 last:mb-0">
                    <div
                      className={`px-2 pb-1 text-[11px] font-medium ${
                        isNight ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {items.map((loc) => {
                        const active = selectedId === loc.id;
                        return (
                          <button
                            key={loc.id}
                            type="button"
                            onClick={() => handleSelectBuilding(loc.id)}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                              active
                                ? 'bg-orange-600 text-white shadow-sm'
                                : isNight
                                  ? 'text-slate-200 hover:bg-slate-800'
                                  : 'text-slate-700 hover:bg-orange-50 hover:text-orange-900'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: active ? '#fde68a' : loc.accentColor }}
                            />
                            <span className="truncate">{loc.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            className={`font-display flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${panelSurface}`}
          >
            <MapPin className={`h-4 w-4 ${isNight ? 'text-amber-300' : 'text-orange-600'}`} />
            เมนูอาคาร
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </aside>

      {/* Right Collapsible Day / Night Time Control */}
      <aside className="fixed right-4 top-4 z-30 flex items-start gap-2">
        {rightOpen ? (
          <div className={`w-60 rounded-xl border p-3.5 transition-colors duration-200 ${panelSurface}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PhaseIcon
                  className={`h-4 w-4 ${
                    phase.kind === 'night'
                      ? 'text-indigo-300'
                      : phase.kind === 'sunset'
                        ? 'text-orange-500'
                        : 'text-amber-500'
                  }`}
                />
                <span className="font-display text-sm font-semibold">กลางวัน / กลางคืน</span>
              </div>
              <button
                type="button"
                onClick={() => setRightOpen(false)}
                title="ซ่อนแถบเวลา"
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                  isNight ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Digital Clock & Phase Label */}
            <div className={`mt-3 flex items-baseline justify-between border-b pb-2.5 ${dividerClass}`}>
              <span className="font-display tabular-nums text-2xl font-bold tracking-tight">
                {formatThaiClock(timeOfDay)}
              </span>
              <span className={`text-xs font-medium ${subtleText}`}>{phase.label}</span>
            </div>

            {/* Smooth 24-hour gradient slider */}
            <div className="mt-3">
              <input
                type="range"
                min={0}
                max={24}
                step={0.05}
                value={timeOfDay}
                aria-label="ปรับเวลาในแผนที่โรงเรียน"
                onChange={(e) => {
                  setAutoPlay(false);
                  setTimeOfDay(parseFloat(e.target.value));
                }}
                className="time-slider"
                style={{
                  background:
                    'linear-gradient(90deg, #0f172a 0%, #1e3a8a 20%, #f59e0b 32%, #38bdf8 50%, #fb923c 72%, #1e293b 86%, #0f172a 100%)',
                }}
              />
              <div className={`mt-1.5 flex justify-between tabular-nums text-[10px] ${subtleText}`}>
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>24:00</span>
              </div>
            </div>

            {/* Quick Time Presets */}
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {TIME_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isNear = Math.abs(timeOfDay - preset.hour) < 0.7;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setAutoPlay(false);
                      setTimeOfDay(preset.hour);
                    }}
                    className={`font-display flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                      isNear
                        ? 'bg-orange-600 text-white'
                        : isNight
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Auto-Cycle Play/Pause */}
            <button
              type="button"
              onClick={() => setAutoPlay((v) => !v)}
              className={`font-display mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                autoPlay
                  ? isNight
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-orange-300 bg-orange-50 text-orange-800'
                  : isNight
                    ? 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoPlay ? 'หยุดจำลองเวลาอัตโนมัติ' : 'เล่นจำลองเวลาอัตโนมัติ'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            className={`font-display flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${panelSurface}`}
          >
            <PhaseIcon className={`h-4 w-4 ${isNight ? 'text-indigo-300' : 'text-amber-500'}`} />
            <span className="tabular-nums">{formatThaiClock(timeOfDay)}</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </aside>

      {/* Bottom-Center Selected Building Info Card (appears only on click) */}
      {selectedLocation ? (
        <div
          className={`fixed bottom-4 left-1/2 z-30 w-[min(460px,calc(100vw-32px))] -translate-x-1/2 rounded-xl border p-4 transition-colors duration-200 ${panelSurface}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className={`text-[11px] font-medium ${subtleText}`}>
                {selectedLocation.zoneLabel}
              </div>
              <h2 className="font-display mt-0.5 flex items-center gap-2 text-base font-bold leading-snug">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: selectedLocation.accentColor }}
                />
                {selectedLocation.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleResetView}
              title="ปิดและกลับสู่มุมมองรวม"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                isNight ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-500'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${subtleText}`}>
            {selectedLocation.description}
          </p>
        </div>
      ) : (
        <div
          className={`pointer-events-none fixed bottom-4 left-1/2 z-20 hidden -translate-x-1/2 rounded-lg border px-3 py-1.5 text-[11px] font-medium sm:block ${panelSurface}`}
        >
          ลากเพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกป้ายชื่ออาคารเพื่อเข้าไปชมใกล้ๆ
        </div>
      )}
    </div>
  );
}
