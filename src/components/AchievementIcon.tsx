import {
  CheckCircle2,
  Clock,
  Cpu,
  Crown,
  Flag,
  Gem,
  Layers,
  Rocket,
  ScrollText,
  Tags,
  Users,
  Zap,
} from 'lucide-react';
import type { AchievementDef } from '../types';

export function AchievementIcon({
  name,
  size = 22,
}: {
  name: AchievementDef['icon'];
  size?: number;
}) {
  switch (name) {
    case 'flag':
      return <Flag size={size} strokeWidth={2.1} />;
    case 'rocket':
      return <Rocket size={size} strokeWidth={2.1} />;
    case 'layers':
      return <Layers size={size} strokeWidth={2.1} />;
    case 'checkShield':
      return <CheckCircle2 size={size} strokeWidth={2.1} />;
    case 'crown':
      return <Crown size={size} strokeWidth={2.1} />;
    case 'clock':
      return <Clock size={size} strokeWidth={2.1} />;
    case 'users':
      return <Users size={size} strokeWidth={2.1} />;
    case 'tags':
      return <Tags size={size} strokeWidth={2.1} />;
    case 'scroll':
      return <ScrollText size={size} strokeWidth={2.1} />;
    case 'zap':
      return <Zap size={size} strokeWidth={2.1} />;
    case 'cpu':
      return <Cpu size={size} strokeWidth={2.1} />;
    case 'gem':
      return <Gem size={size} strokeWidth={2.1} />;
  }
}
