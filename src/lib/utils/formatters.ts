export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'À l’instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return 'Hier';
  if (diffD < 7) return `Il y a ${diffD} j`;
  return date.toLocaleDateString('fr-SN', { day: '2-digit', month: 'short' });
}

export function formatTimeShort(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString('fr-SN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('fr-SN', { day: '2-digit', month: 'short' });
}

export function formatAudioSeconds(seconds?: number | null): string | undefined {
  if (!seconds || seconds <= 0) return undefined;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatVideoTimestamp(seconds?: number | null): string | undefined {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return undefined;
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function parseVideoTimestamp(input: string): number | null {
  const trimmed = input.trim();
  const match = trimmed.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = match[1] !== undefined ? Number.parseInt(match[1], 10) : 0;
  const minutes = Number.parseInt(match[2], 10);
  const seconds = Number.parseInt(match[3], 10);
  if (seconds >= 60) return null;
  if (match[1] !== undefined && minutes >= 60) return null;
  const total = hours * 3600 + minutes * 60 + seconds;
  return total >= 0 && total <= 86400 ? total : null;
}

export function normalizeMatiereTag(nom?: string | null): string {
  const raw = (nom || '').trim();
  if (!raw) return 'Général';
  const n = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (n.includes('fran')) return 'Français';
  if (n.includes('hist') && n.includes('geo')) return 'Histoire-Géo';
  if (n.includes('hist')) return 'Histoire';
  if (n.includes('geo')) return 'Géographie';
  if (n.includes('philo')) return 'Philosophie';
  if (n.includes('math')) return 'Mathématiques';
  if (n.includes('sciences physiques') || (n.includes('phys') && n.includes('chim'))) {
    return 'Sciences Physiques';
  }
  if (n.includes('phys')) return 'Physique';
  if (n.includes('chim')) return 'Chimie';
  if (n.includes('svt') || n.includes('sciences de la vie')) return 'SVT';
  return raw;
}

export function getMatiereTagClasses(tag: string): string {
  switch (normalizeMatiereTag(tag)) {
    case 'Français':
      return 'bg-[#FBECE2] text-[#C85A2B] border-[#F4DACB]';
    case 'Histoire':
    case 'Histoire-Géo':
      return 'bg-[#EBF4EE] text-[#236B48] border-[#C8EAD1]';
    case 'Géographie':
      return 'bg-[#E6F5F0] text-[#1D6F5A] border-[#C5E8DD]';
    case 'Philosophie':
      return 'bg-[#F0EDFA] text-[#6644B8] border-[#DDD6FE]';
    case 'Mathématiques':
      return 'bg-[#E6F0FA] text-[#1D63B8] border-[#C5DCF6]';
    case 'Physique':
    case 'Sciences Physiques':
      return 'bg-[#FEF3E2] text-[#B86B1D] border-[#F7E0B8]';
    case 'Chimie':
      return 'bg-[#FFF1E6] text-[#C2410C] border-[#FED7AA]';
    case 'SVT':
      return 'bg-[#E8F6F1] text-[#157A5E] border-[#C1E8DA]';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200';
  }
}
