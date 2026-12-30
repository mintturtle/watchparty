import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Coins,
  DoorOpen,
  Drama,
  Eye,
  Film,
  Focus,
  FolderOpen,
  Hand,
  HandMetal,
  Laugh,
  Menu,
  Mic,
  MicOff,
  MousePointer2,
  Popcorn,
  RotateCcw,
  ScanLine,
  Shirt,
  Smartphone,
  Smile,
  Ticket,
  Timer,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { t } from '../i18n';
import { ChooseVideoDialog } from '../components/ChooseVideoDialog';
import { colors, emotes, type CinemaProps, type Item, type Look } from './contracts';
import { seatLabel } from './movement';
import { accessories, cast, outfits } from './characters';
import { CinemaRuntime, type Hud } from './runtime';
import './cinema.css';

type Ui = { ui: Hud; game: CinemaRuntime; p: CinemaProps };
function Key({ children }: { children: ReactNode }) {
  return <kbd dir="ltr">{children}</kbd>;
}
function Tool({
  icon: Icon,
  label,
  active,
  children,
  ...rest
}: { icon: LucideIcon; label: string; active?: boolean; children?: ReactNode } & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'title'
>) {
  return (
    <button
      type="button"
      className={'cv-tool' + (active ? ' is-active' : '')}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon aria-hidden="true" />
      {children}
    </button>
  );
}
function Price({ value }: { value: number }) {
  return (
    <span className="cv-price" dir="ltr">
      <Coins aria-hidden="true" size={18} />
      {value}
    </span>
  );
}
// Inventory art uses the same cup, straw and striped bucket as the held models.
function ItemIcon({ item }: { item: Item }) {
  return (
    <svg viewBox="0 0 64 64" className="cv-item-art" aria-hidden="true">
      {item === 'snack' ? (
        <>
          <path
            d="M10 24 Q4 15 13 14 Q12 6 22 9 Q27 0 34 8 Q42 3 48 13 Q56 12 55 21 L48 31H18Z"
            fill="#e6ab45"
          />
          {[
            [16, 18],
            [23, 13],
            [25, 22],
            [32, 11],
            [37, 20],
            [44, 14],
            [49, 21],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={6} fill="#ffedac" />
          ))}
          <path d="M9 22H55L49 58H15Z" fill="#fff5df" />
          <path d="M12 24H19L23 58H17ZM26 24H33L34 58H28ZM41 24H49L45 58H39Z" fill="#c9342e" />
          <path d="M10 22H55" stroke="#fff9e8" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="32" cy="40" rx="13" ry="9" fill="#be3429" stroke="#fdd57b" strokeWidth="2" />
          <path d="M32 34L38 40L32 46L26 40Z" fill="#ffe1a0" />
        </>
      ) : (
        <>
          <path d="M30 21L34 6L48 3" fill="none" stroke="#df453c" strokeWidth="4" strokeLinejoin="round" />
          <path d="M14 19H51L45 60H20Z" fill="#178b82" />
          <path d="M16 28H50L46 51H19Z" fill="#46c5af" />
          <path d="M11 24V18H15V14H49V18H53V24Z" fill="#fff6e2" />
          <ellipse cx="33" cy="39" rx="12" ry="10" fill="#ffe9c9" />
          <path d="M33 31L41 39L33 47L25 39Z" fill="#c83b2f" />
        </>
      )}
    </svg>
  );
}
function clock(ui: Hud) {
  if (ui.show.phase === 'waiting') return t('Between shows');
  if (ui.show.phase === 'ended') return t('The end');
  if (ui.show.phase === 'playing') return t('Now showing');
  return ui.count ? t('Starts in {time}', { time: ui.count }) : t('Waiting for host');
}
function Top({ ui, game, p }: Ui) {
  const voice = p.live.voice;
  const join = voice.status === 'off' || voice.status === 'error';
  const micLabel = join ? t('Join voice') : voice.muted ? t('Unmute microphone') : t('Mute microphone');
  return (
    <header className="cv-top">
      <div className="cv-pass">
        <Price value={ui.actor.coins} />
        <span className="cv-divider" />
        <span
          className={'cv-ticket' + (ui.actor.ticket ? ' has-ticket' : '')}
          title={t(ui.actor.ticket ? 'Ticket purchased' : 'Ticket required')}
        >
          <Ticket aria-hidden="true" />
          <span className="sr-only">{t(ui.actor.ticket ? 'Ticket purchased' : 'Ticket required')}</span>
          {ui.actor.ticket && <Check size={12} />}
        </span>
      </div>
      <div className={'cv-show' + (ui.show.phase === 'countdown' ? ' is-counting' : '')} role="timer">
        {ui.show.phase === 'countdown' ? <Timer /> : <Clapperboard />}
        <bdi>{clock(ui)}</bdi>
      </div>
      <nav className="cv-tools" aria-label={t('Cinema controls')}>
        <Tool icon={ArrowLeft} label={t('Back to Classic')} onClick={p.close}>
          <span>{t('Classic')}</span>
        </Tool>
        <Tool
          icon={voice.muted || join ? MicOff : Mic}
          label={micLabel}
          disabled={voice.status === 'connecting'}
          onClick={game.voice}
          active={!join && !voice.muted}
        >
          {join && <span>{t('Join voice')}</span>}
        </Tool>
        <Tool icon={Smartphone} label={t('Open phone')} onClick={() => game.open('phone')} active={ui.unread}>
          {ui.unread ? <span className="cv-dot" aria-label={t('New party message')} /> : <Key>T</Key>}
        </Tool>
        <Tool icon={Menu} label={t('Cinema menu')} onClick={() => game.open('menu')}>
          <Key>C</Key>
        </Tool>
      </nav>
    </header>
  );
}
function Prompt({ ui, game }: Ui) {
  const { near, actor } = ui;
  const action = () => {
    switch (near?.kind) {
      case 'ticket':
        return (
          <>
            {t('Buy ticket')} <Price value={ui.plan.ticket} />
          </>
        );
      case 'needTicket':
        return t('Get a ticket outside first');
      case 'scan':
        return t('Scan ticket');
      case 'mirror':
        return t('Try on a look');
      case 'snacks':
        return t('Order snacks');
      case 'stand':
        return t('Stand up');
      case 'rise':
        return t(ui.canRise ? 'Get back up' : 'Ouch!');
      case 'sit':
        return t('Sit in {seat}', { seat: seatLabel(near.seat) });
      case 'occupied':
        return t('That seat is taken');
    }
  };
  const enabled =
    near && near.kind !== 'occupied' && near.kind !== 'needTicket' && (near.kind !== 'rise' || ui.canRise);
  const seated = actor.view === 'seated';
  const hint =
    ui.place === 'outside'
      ? actor.ticket
        ? t('Head through the doors')
        : t('Buy a ticket at the booth on the left')
      : ui.place === 'lobby'
        ? !actor.ticket
          ? t('Visit the box office outside')
          : actor.admitted
            ? t('Walk into the auditorium')
            : t('Scan your ticket at the auditorium')
        : actor.seat >= 8 && !seated
          ? t('Climb back into your seat')
          : t('Walk past the back row and choose a seat');
  return (
    <div className="cv-prompt">
      {seated && ui.show.phase === 'playing' && (
        <button type="button" className="cv-focus-button" onClick={game.focus} disabled={ui.busy}>
          <Focus size={20} />
          {t('Focus')}
          <Key>F</Key>
        </button>
      )}
      {near ? (
        <button
          type="button"
          className={'cv-action' + (seated ? ' cv-dark' : '')}
          disabled={ui.busy || !enabled}
          onClick={game.interact}
        >
          {enabled && <Key>E</Key>}
          {action()}
        </button>
      ) : (
        <span className="cv-hint">
          {ui.place === 'outside' ? (
            actor.ticket ? (
              <DoorOpen />
            ) : (
              <Ticket />
            )
          ) : ui.place === 'lobby' ? (
            <ScanLine />
          ) : (
            <Clapperboard />
          )}
          {hint}
        </span>
      )}
    </div>
  );
}
function Inventory({ ui, game, p }: Ui) {
  const target = p.party.participants.find(member => member.id === ui.target);
  const active = !!ui.actor[ui.selection];
  return (
    <div className="cv-bottom">
      <div className="cv-pouch">
        <Tool icon={Drama} label={t('Reactions')} onClick={() => game.open('reactions')}>
          <Key>R</Key>
        </Tool>
        {(['snack', 'drink'] as const).map((item, i) => {
          const count = ui.actor[item];
          if (!count) return null;
          return (
            <button
              type="button"
              key={item}
              aria-pressed={ui.selection === item}
              aria-label={t(item === 'snack' ? 'Select popcorn' : 'Select soda')}
              onClick={() => game.select(item)}
            >
              <Key>{i + 1}</Key>
              <ItemIcon item={item} />
              <b>{count}</b>
            </button>
          );
        })}
      </div>
      {active ? (
        <div className="cv-item-buttons">
          <button onClick={game.consume}>
            <Key>Q</Key>
            {t(ui.selection === 'snack' ? 'Eat' : 'Sip')}
          </button>
          <button onClick={game.toss}>
            <Key>X</Key>
            {t('Throw')}
          </button>
          {target && (
            <button onClick={game.give}>
              <Key>G</Key>
              {t('Give to {name}', { name: target.name })}
            </button>
          )}
        </div>
      ) : (
        <button className="cv-controls-tip" onClick={() => game.open('menu')}>
          <Key>C</Key>
          {t('Controls')}
        </button>
      )}
    </div>
  );
}
function Panel({
  title,
  icon: Icon,
  game,
  children,
  variant = '',
}: {
  title: string;
  icon: LucideIcon;
  game: CinemaRuntime;
  children: ReactNode;
  variant?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, [title]);
  return (
    <div
      className={'cv-curtain ' + variant}
      onClick={e => {
        if (e.target === e.currentTarget) game.open('none');
      }}
    >
      <section
        className="cv-panel"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={e => {
          if (e.key !== 'Tab') return;
          const buttons = ref.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
          if (!buttons?.length) return;
          const start = buttons[0],
            end = buttons[buttons.length - 1];
          if ((!e.shiftKey && e.target === end) || (e.shiftKey && e.target === start)) {
            e.preventDefault();
            (e.shiftKey ? end : start).focus();
          }
        }}
      >
        <div className="cv-pane-title">
          <Icon />
          <h2>{title}</h2>
          <Tool icon={X} label={t('Close')} onClick={() => game.open('none')} />
        </div>
        {children}
      </section>
    </div>
  );
}
function Snacks({ ui, game }: Ui) {
  const { actor, plan } = ui;
  return (
    <Panel game={game} title={t('Snack bar')} icon={Popcorn} variant="cv-snacks">
      <div className="cv-account">
        <span>{t('Your balance')}</span>
        <Price value={actor.coins} />
      </div>
      {!actor.ticket && <p>{t('Five coins are saved for your ticket.')}</p>}
      {(['snack', 'drink'] as Item[]).map(item => {
        const count = actor[item],
          canRefill = item === 'snack' ? actor.snackTub : actor.sodaCup;
        const cost = canRefill ? plan.refill : plan[item];
        const available = actor.coins - cost >= (actor.ticket ? 0 : plan.ticket);
        const full = count === 5;
        const name = t(item === 'snack' ? 'Popcorn' : 'Soda');
        return (
          <button
            key={item}
            className="cv-order"
            disabled={ui.busy || full || !available}
            onClick={() => void game.action(item)}
          >
            <span className="cv-order-icon">
              <ItemIcon item={item} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>
                {full
                  ? t('Full')
                  : !available
                    ? t('Not enough coins')
                    : canRefill
                      ? t('Refill · {count} of 5 left', { count })
                      : t('5 portions')}
              </small>
            </span>
            {full ? <Check /> : <Price value={cost} />}
          </button>
        );
      })}
      <button className="cv-primary" onClick={() => game.open('none')}>
        {t('Done')}
      </button>
    </Panel>
  );
}
function Wardrobe({ ui, game }: Ui) {
  const look = ui.preview!;
  const row = (name: string, key: keyof Look, choices: readonly string[]) => {
    const change = (step: number) =>
      game.setPreview({ ...look, [key]: (look[key] + step + choices.length) % choices.length });
    return (
      <div className="cv-look-row">
        <span>{t(name)}</span>
        <div>
          <Tool
            icon={ChevronLeft}
            label={t('Previous {option}', { option: t(name) })}
            onClick={() => change(-1)}
          />
          <strong aria-live="polite">{t(choices[look[key]])}</strong>
          <Tool
            icon={ChevronRight}
            label={t('Next {option}', { option: t(name) })}
            onClick={() => change(1)}
          />
        </div>
      </div>
    );
  };
  return (
    <Panel game={game} title={t('Wardrobe')} icon={Shirt} variant="cv-mirror">
      {row('Character', 'cast', cast)}
      {row('Outfit', 'outfit', outfits)}
      {row('Accessory', 'accessory', accessories)}
      <div className="cv-dyes" role="group" aria-label={t('Outfit color')}>
        {colors.map((color, i) => (
          <button
            key={color}
            style={{ '--dye': color } as CSSProperties}
            aria-label={t(['Coral', 'Teal', 'Honey', 'Violet', 'Rose', 'Blue', 'Leaf', 'Cocoa'][i])}
            aria-pressed={look.color === i}
            onClick={() => game.setPreview({ ...look, color: i })}
          >
            {look.color === i && <Check size={20} />}
          </button>
        ))}
      </div>
      <button className="cv-primary" disabled={ui.busy} onClick={() => void game.action('look', { look })}>
        {t('Save look')}
      </button>
    </Panel>
  );
}
function Reactions({ ui, game }: Ui) {
  const icons = [Zap, Eye, HandMetal, Hand, X, Laugh, Smile, ArrowUpRight];
  return (
    <Panel game={game} title={t('Reactions')} icon={Drama} variant="cv-reactions">
      <div className="cv-wheel" dir="ltr">
        {emotes.map((name, i) => {
          const Icon = icons[i];
          const angle = (i * Math.PI) / 4;
          return (
            <button
              key={name}
              onPointerEnter={() => game.hoverReaction(i)}
              onPointerLeave={() => game.hoverReaction(-1)}
              aria-label={t(name)}
              onClick={() => game.react(i)}
              style={{ left: 50 + Math.sin(angle) * 39 + '%', top: 50 - Math.cos(angle) * 39 + '%' }}
            >
              <Icon />
              <small>{t(name)}</small>
              <Key>{i + 1}</Key>
            </button>
          );
        })}
        <b>{ui.reaction >= 0 ? t(emotes[ui.reaction]) : t('Pick a reaction')}</b>
      </div>
    </Panel>
  );
}

function MenuPanel({ ui, game, p }: Ui) {
  const active = p.source.active;
  const owner = p.party.role === 'owner';
  const actions = [
    ['WASD', t('Walk')],
    ['Shift', t('Sprint')],
    ['E', t('Interact')],
    ['F', t('Focus')],
    ['V', t('Voice')],
    ['T', t('Phone')],
    ['R', t('Reactions')],
    ['1 / 2', t('Select item')],
    ['Q', t('Eat or sip')],
    ['X', t('Throw')],
    ['G', t('Hand to a friend')],
    ['Esc', t('Release mouse')],
  ];
  if (ui.panel === 'confirmEnd' || ui.panel === 'confirmChange') {
    const end = ui.panel === 'confirmEnd';
    return (
      <Panel title={t('End this showing?')} icon={Clapperboard} game={game}>
        <p>
          {t(
            end
              ? 'This ends the movie for everyone in Classic and 3D.'
              : 'Choosing another video ends this showing for everyone. The next film gets a two-minute countdown.'
          )}
        </p>
        <button
          className="cv-primary"
          onClick={() => {
            if (end) {
              game.open('none');
              void p.end();
            } else game.open('choose');
          }}
        >
          {t(end ? 'End stream for everyone' : 'Choose another video')}
        </button>
        <button className="cv-row-button" onClick={() => game.open('menu')}>
          {t('Cancel')}
        </button>
      </Panel>
    );
  }
  return (
    <Panel game={game} title={t('Cinema menu')} icon={Menu} variant="cv-menu">
      <p>{t('Click to look around or use the arrow keys. Press Esc to release the mouse.')}</p>
      <div className="cv-bindings">
        {actions.map(([key, label]) => (
          <div key={key}>
            <Key>{key}</Key>
            {label}
          </div>
        ))}
      </div>
      <button className="cv-row-button" aria-pressed={ui.reduced} onClick={game.toggleMotion}>
        <Eye />
        {t('Reduced motion')}
        <b>{t(ui.reduced ? 'On' : 'Off')}</b>
      </button>
      {owner && (
        <button
          className="cv-row-button"
          onClick={() => game.open(active && ui.show.phase !== 'ended' ? 'confirmChange' : 'choose')}
          disabled={p.source.busy || ui.offline}
        >
          <Film />
          {t(active ? 'Choose another video' : 'Choose video')}
          <ChevronRight />
        </button>
      )}
      {owner && active && (
        <button className="cv-row-button" onClick={() => game.open('confirmEnd')} disabled={ui.offline}>
          <Clapperboard />
          {t('End stream for everyone')}
          <ChevronRight />
        </button>
      )}
      {p.source.local && (!owner || !p.source.url) && (
        <button
          className="cv-row-button"
          disabled={p.source.busy}
          onClick={() => {
            game.open('none');
            p.source.choose();
          }}
        >
          <FolderOpen />
          {t('Choose your local copy')}
        </button>
      )}
      <button className="cv-primary" onClick={p.close}>
        <ArrowLeft />
        {t('Back to Classic')}
      </button>
    </Panel>
  );
}

function Notices({ ui, game, p }: Ui) {
  const voice = p.live.voice;
  return (
    <div className="cv-notices" role="status" aria-live="polite">
      {ui.restoring ? (
        <span>{t('Restoring graphics…')}</span>
      ) : ui.offline ? (
        <span>{t('Reconnecting…')}</span>
      ) : ui.note ? (
        <span>{ui.note}</span>
      ) : (
        ui.status === 'catching' && <span>{t('Catching up…')}</span>
      )}
      {ui.status === 'blocked' && <button onClick={game.unlock}>{t('Enable playback')}</button>}
      {voice.error?.includes('playback was blocked') && (
        <button onClick={p.live.onResumeVoice}>{t('Resume voice audio')}</button>
      )}
      {voice.status === 'error' && (
        <button onClick={game.voice}>{t('Could not join voice. Try again.')}</button>
      )}
      {voice.microphoneMissing && (
        <span>{t('You can listen. To speak, connect or enable a microphone and choose Unmute.')}</span>
      )}
      {ui.message === 'file' && p.source.active && (
        <button onClick={p.source.choose} disabled={p.source.busy}>
          <FolderOpen />
          {t('Choose your local copy')}
        </button>
      )}
      {ui.message === 'error' && p.source.active && (
        <button
          onClick={() => {
            if (p.source.local && !p.source.url) p.source.choose();
            else document.querySelector<HTMLButtonElement>('.media-player .player-buffering button')?.click();
          }}
        >
          <RotateCcw />
          {t('Retry video')}
        </button>
      )}
      {ui.show.phase === 'waiting' && p.party.role === 'owner' && ui.panel === 'none' && (
        <button
          className="cv-choose"
          onClick={() => game.open('choose')}
          disabled={p.source.busy || ui.offline}
        >
          <Film />
          {t('Choose video')}
        </button>
      )}
      {ui.protected && ui.actor.view !== 'fallen' && <span>{t('Briefly protected')}</span>}
    </div>
  );
}
function Overlay(props: Ui) {
  const { ui, game, p } = props;
  if (ui.actor.view === 'focus')
    return (
      <div className="cv-focus">
        <button className="cv-action cv-dark" onClick={game.focus}>
          <ArrowLeft />
          {t('Back to seat')}
          <Key>F</Key>
        </button>
        {(ui.status === 'blocked' || ui.offline || ui.message === 'file' || ui.message === 'error') && (
          <Notices {...props} />
        )}
      </div>
    );
  return (
    <>
      <Top {...props} />
      <Notices {...props} />
      {ui.panel === 'none' && (
        <>
          <div className="cv-crosshair" aria-hidden="true" />
          {!ui.startedMoving && !ui.locked && !ui.near && (
            <div className="cv-instructions">
              <span>
                <Key>WASD</Key>
                {t('Walk')}
              </span>
              <span>
                <MousePointer2 />
                {t('Click to look around')}
              </span>
            </div>
          )}
          <Prompt {...props} />
          {ui.actor.view !== 'fallen' && <Inventory {...props} />}
        </>
      )}
      {ui.panel === 'snacks' && <Snacks {...props} />}
      {ui.panel === 'mirror' && <Wardrobe {...props} />}
      {ui.panel === 'reactions' && <Reactions {...props} />}
      {['menu', 'confirmEnd', 'confirmChange'].includes(ui.panel) && <MenuPanel {...props} />}
      {ui.panel === 'phone' && (
        <button className="cv-phone-close" onClick={() => game.open('none')}>
          <X />
          {t('Put phone away')}
          <Key>Esc</Key>
        </button>
      )}
      {ui.panel === 'choose' && (
        <ChooseVideoDialog
          open
          busy={p.source.busy || ui.offline}
          close={() => game.open('none')}
          file={() => {
            game.open('none');
            if (p.source.active) p.source.replaceFile();
            else p.source.choose();
          }}
          stream={async url => {
            if (p.source.active) await p.source.replace(url);
            else await p.start(url);
          }}
        />
      )}
    </>
  );
}

export default function CinemaView(props: CinemaProps) {
  const canvas = useRef<HTMLCanvasElement>(null),
    latest = useRef(props),
    runtime = useRef<CinemaRuntime | null>(null);
  const [ui, setUi] = useState<Hud | null>(null);
  latest.current = props;
  useEffect(() => {
    const el = canvas.current!,
      host = el.closest<HTMLElement>('.party-screen')!;
    const visit = new CinemaRuntime(host, el, () => latest.current, setUi);
    runtime.current = visit;
    void visit.start();
    return () => {
      visit.close();
      runtime.current = null;
    };
  }, []);
  return (
    <div
      className="cinema-stage"
      data-place={ui?.place}
      data-view={ui?.actor.view}
      data-panel={ui?.panel}
      data-phase={ui?.show.phase}
      data-motion={ui?.reduced ? 'reduced' : 'full'}
    >
      <canvas className="cv-world" ref={canvas} tabIndex={0} aria-label={t('3D cinema')} />
      {ui && runtime.current ? (
        <Overlay ui={ui} game={runtime.current} p={props} />
      ) : (
        <div className="cinema-loading" role="status">
          <Clapperboard size={40} />
          <span>{t('Opening cinema…')}</span>
          <button className="md-button md-button--tonal" onClick={props.close}>
            {t('Back to Classic')}
          </button>
        </div>
      )}
    </div>
  );
}
