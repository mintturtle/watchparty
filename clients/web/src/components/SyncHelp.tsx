import { Info, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { t } from '../i18n';
import { IconButton } from './Material';

export function SyncHelp({ owner }: { owner: boolean }) {
  const id = useId();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const popover = panel.current!;
    const trigger = popover.previousElementSibling!;
    function place() {
      if (!popover.matches(':popover-open')) return;
      const rect = trigger.getBoundingClientRect();
      const rtl = getComputedStyle(trigger).direction === 'rtl';
      const left = rtl ? rect.left : rect.right - popover.offsetWidth;
      const above = rect.top - 8 - popover.offsetHeight;
      const top = above >= 8 ? above : rect.bottom + 8;
      popover.style.left = Math.max(8, Math.min(left, innerWidth - popover.offsetWidth - 8)) + 'px';
      popover.style.top = Math.max(8, Math.min(top, innerHeight - popover.offsetHeight - 8)) + 'px';
    }
    const observer = new ResizeObserver(place);
    observer.observe(popover);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, []);
  return (
    <span className="sync-help">
      <IconButton icon={Info} label={t('How sync works')} popoverTarget={id} />
      <section
        id={id}
        ref={panel}
        popover="auto"
        role="dialog"
        aria-labelledby={id + '-title'}
        onToggle={event => {
          if (event.currentTarget.matches(':popover-open')) {
            panel.current?.querySelector('button')?.focus({ preventScroll: true });
          }
        }}
      >
        <header>
          <strong id={id + '-title'}>
            {owner ? t('Invite the room to sync') : t('Match the owner’s playback')}
          </strong>
          <IconButton icon={X} label={t('Close')} popoverTarget={id} popoverTargetAction="hide" />
        </header>
        <p>{owner
          ? t('Sending an invitation pauses your video and saves that moment. Only viewers who accept pause too. Once someone accepts, you can start together.')
          : t('Sync moves your video forward or back to match the owner. If they’re paused, your video pauses too. Nobody else’s playback changes.')}</p>
      </section>
    </span>
  );
}
