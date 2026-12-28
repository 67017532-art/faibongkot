import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { CAMPUS_LOCATIONS } from '../data/campusLocations';
import { createSchoolScene, ProjectedLabel, SchoolSceneController } from '../scene/schoolScene';

export interface SchoolMapCanvasHandle {
  flyToLocation: (id: string) => void;
  resetView: () => void;
}

interface SchoolMapCanvasProps {
  timeOfDay: number;
  selectedId: string | null;
  showLabels: boolean;
  isNightUi: boolean;
  onSelectBuilding: (id: string) => void;
}

export const SchoolMapCanvas = forwardRef<SchoolMapCanvasHandle, SchoolMapCanvasProps>(
  function SchoolMapCanvas(
    { timeOfDay, selectedId, showLabels, isNightUi, onSelectBuilding },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<SchoolSceneController | null>(null);
    const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const onSelectRef = useRef(onSelectBuilding);
    const initialHourRef = useRef(timeOfDay);
    const [webglError, setWebglError] = useState(false);

    onSelectRef.current = onSelectBuilding;

    useImperativeHandle(ref, () => ({
      flyToLocation: (id: string) => controllerRef.current?.flyToLocation(id),
      resetView: () => controllerRef.current?.resetView(),
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      let ctrl: SchoolSceneController | null = null;
      try {
        ctrl = createSchoolScene(container, initialHourRef.current, (id) => {
          onSelectRef.current(id);
        });
        controllerRef.current = ctrl;

        ctrl.setLabelsCallback((labels: ProjectedLabel[]) => {
          for (let i = 0; i < labels.length; i++) {
            const l = labels[i];
            const el = labelRefs.current[l.id];
            if (!el) continue;
            if (!l.visible) {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            } else {
              el.style.opacity = '1';
              el.style.pointerEvents = 'auto';
              el.style.transform = `translate3d(${l.x}px, ${l.y}px, 0) translate(-50%, -100%)`;
            }
          }
        });

        const canvas = container.querySelector('canvas');
        const handleLost = (e: Event) => {
          e.preventDefault();
          setWebglError(true);
        };
        const handleRestored = () => {
          setWebglError(false);
        };
        canvas?.addEventListener('webglcontextlost', handleLost);
        canvas?.addEventListener('webglcontextrestored', handleRestored);

        return () => {
          canvas?.removeEventListener('webglcontextlost', handleLost);
          canvas?.removeEventListener('webglcontextrestored', handleRestored);
          ctrl?.dispose();
          controllerRef.current = null;
        };
      } catch {
        setWebglError(true);
      }
      return undefined;
    }, []);

    useEffect(() => {
      controllerRef.current?.setTimeOfDay(timeOfDay);
    }, [timeOfDay]);

    useEffect(() => {
      controllerRef.current?.setSelectedId(selectedId);
    }, [selectedId]);

    if (webglError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-sky-100 p-6 text-center text-slate-800">
          <div className="max-w-md rounded-2xl bg-white p-6 shadow-lg">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              ไม่สามารถเปิดมุมมอง 3 มิติได้
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              เบราว์เซอร์ของคุณอาจปิดการใช้งาน WebGL กรุณาเปิดการเร่งความเร็วกราฟิกหรือรีเฟรชหน้าเว็บอีกครั้ง
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="relative h-full w-full overflow-hidden">
        {/* Isolated WebGL mount container */}
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Floating Thai Building Labels projected from 3D world space */}
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200 ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden={!showLabels}
        >
          {CAMPUS_LOCATIONS.filter((loc) => loc.showLabel !== false).map((loc) => {
            const isSelected = selectedId === loc.id;
            return (
              <button
                key={loc.id}
                ref={(el) => {
                  labelRefs.current[loc.id] = el;
                }}
                type="button"
                onClick={() => {
                  onSelectBuilding(loc.id);
                  controllerRef.current?.flyToLocation(loc.id);
                }}
                style={{
                  transform: 'translate3d(-9999px, -9999px, 0)',
                  opacity: 0,
                  willChange: 'transform, opacity',
                }}
                className={`group absolute left-0 top-0 flex flex-col items-center whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  isSelected ? 'z-20' : 'z-10 hover:z-20'
                }`}
              >
                <span
                  className={`font-display flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-md transition-colors duration-150 ${
                    isSelected
                      ? 'border-orange-400 bg-orange-600 text-white'
                      : isNightUi
                        ? 'border-slate-600/80 bg-slate-900/90 text-slate-50 group-hover:border-amber-400 group-hover:bg-slate-800'
                        : 'border-white/90 bg-white/92 text-slate-800 group-hover:border-orange-300 group-hover:bg-orange-50 group-hover:text-orange-900'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: isSelected ? '#fde68a' : loc.accentColor }}
                  />
                  {loc.shortName}
                </span>
                <span
                  className={`h-2.5 w-0.5 ${
                    isSelected
                      ? 'bg-orange-500'
                      : isNightUi
                        ? 'bg-amber-300/70'
                        : 'bg-white/85'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);
