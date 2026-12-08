import { Footprints, Dumbbell, Salad, Wind, Brain, Moon, Activity, Scale, Pill, Check, Droplets } from 'lucide-react';
import { motion } from 'framer-motion';
import type { PlanItem } from '@shared/types';
import { useT } from '@/lib/i18n';
import { cx } from './ui';

const ICONS = { steps: Footprints, exercise: Dumbbell, diet: Salad, salt: Droplets, breathing: Wind, stress: Brain, sleep: Moon, measure: Activity, weight: Scale, medication: Pill };
const COLORS = { steps: '#30D158', exercise: '#FF9F0A', diet: '#34C759', salt: '#5AC8FA', breathing: '#64D2FF', stress: '#BF5AF2', sleep: '#5E5CE6', measure: '#FF453A', weight: '#FFD60A', medication: '#FF375F' };

export function PlanList({ items, onToggle, limit }: { items: PlanItem[]; onToggle: (id: string) => void; limit?: number }) {
  const t = useT();
  const list = limit ? items.slice(0, limit) : items;
  return (
    <div className="card p-0 overflow-hidden divide-y divide-line/[0.06]">
      {list.map((i) => {
        const I = ICONS[i.category];
        return (
          <button key={i.id} onClick={() => onToggle(i.id)} className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left active:bg-elev/60 transition">
            <div className="h-9 w-9 shrink-0 rounded-xl grid place-items-center" style={{ background: COLORS[i.category] + '1F', color: COLORS[i.category] }}><I size={18} /></div>
            <div className={cx('flex-1 text-[14px] leading-snug transition', i.done && 'line-through text-muted')}>{t(i.key, i.params)}</div>
            <motion.div animate={{ scale: i.done ? [1, 1.25, 1] : 1 }} className={cx('h-6 w-6 shrink-0 rounded-full border-2 grid place-items-center transition', i.done ? 'bg-[#30D158] border-[#30D158] text-white' : 'border-line/20')}>
              {i.done && <Check size={14} strokeWidth={3} />}
            </motion.div>
          </button>
        );
      })}
    </div>
  );
}
