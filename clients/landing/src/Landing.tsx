import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Clapperboard,
  Link,
  Pause,
  Play,
  Sparkles,
  Square,
  Users,
  VolumeX,
} from "lucide-react";
import { language, t } from "./i18n";
import s from "./Landing.module.css";

const appUrl = language === "fa" ? "https://app.watchparty.top/?lang=fa" : "https://app.watchparty.top/";

function Brand() {
  return (
    <a className={s.brand} href={language === "fa" ? "/?lang=fa" : "/"}>
      <span aria-hidden="true">
        <Play fill="currentColor" size={20} />
      </span>
      watchparty
    </a>
  );
}

function RoomPreview() {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(
      () => setElapsed((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [playing]);
  const seconds = Math.max(0, elapsed - 3);
  const countdown = playing && elapsed < 3;
  const reaction = countdown
    ? String(3 - elapsed)
    : playing
      ? t("Those rings!")
      : t("Ready?");
  return (
    <section
      className={s.poster}
      data-playing={playing && !countdown}
      aria-label={t("Interactive room preview")}
    >
      <div className={s.orbit} aria-hidden="true" />
      <span className={s.roomTag}>
        <span />
        {t("Room preview")}
      </span>
      <div className={s.screen}>
        <div className={s.film}>
          <img src="/landing/saturn.webp" alt={t("Saturn and its rings")} />
          <span className={s.filmTitle}>{t("Saturn")}</span>
          {countdown && (
            <strong className={s.countdown} aria-hidden="true">
              {3 - elapsed}
            </strong>
          )}
        </div>
        <div className={s.controls} dir="ltr">
          <button
            onClick={() => {
              setElapsed(0);
              setPlaying(!playing);
            }}
            aria-label={playing ? t("Stop room demo") : t("Play room demo")}
          >
            {playing ? (
              <Pause size={17} />
            ) : (
              <Play fill="currentColor" size={17} />
            )}
          </button>
          <span className={s.timeline}>
            <i style={{ width: ((seconds % 60) / 60) * 100 + "%" }} />
          </span>
          <time>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </time>
          <VolumeX size={17} aria-hidden="true" />
        </div>
      </div>
      <span className={s.burst} aria-hidden="true">
        ✳
      </span>
      <div className={s.audience} aria-hidden="true">
        {[s.flower, s.arch, s.bean].map((form) => (
          <div key={form} className={form}>
            <span className={s.face}>
              <i />
              <i />
              <b />
            </span>
          </div>
        ))}
      </div>
      <span className={s.reaction} aria-live="polite">
        {reaction}
      </span>
      <span className={s.synced}>
        <Users size={15} />
        {t("3 friends")}
      </span>
    </section>
  );
}

const tours = [
  {
    id: "create",
    title: "Create a party",
    description: "Follow the host from the home screen into a new room, ready for a movie link.",
    alt: "Watchparty home, party setup, and the host’s empty room.",
  },
  {
    id: "sync",
    title: "Catch up to the host",
    description: "See a guest pause their own player, then tap Sync to room to jump to the host’s timestamp.",
    alt: "A guest pauses the movie and uses Sync to room to update their playback position.",
  },
] as const;

function ProductTour() {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tour = tours[selected];
  return (
    <section className={s.tour} aria-labelledby="tour-heading">
      <div className={s.tourCopy}>
        <h2 id="tour-heading">{t("Inside watchparty")}</h2>
        <div className={s.tourChoices} role="group" aria-labelledby="tour-heading">
          {tours.map((item, index) => (
            <button key={item.id} type="button" aria-pressed={selected === index}
              onClick={() => { setSelected(index); setPlaying(false); }}>
              {selected === index && <Check size={16} aria-hidden="true" />}
              {t(item.title)}
            </button>
          ))}
        </div>
        <p aria-live="polite">{t(tour.description)}</p>
        <button type="button" className={s.tourControl} aria-controls="product-recording"
          onClick={() => setPlaying(value => !value)}>
          {playing ? <Square size={17} /> : <Play size={17} />}
          {playing ? t("Stop walkthrough") : t("Play walkthrough")}
        </button>
      </div>
      <div className={s.tourFrame}>
        <img id="product-recording" width="500" height="610" loading="lazy"
          src={`/landing/${tour.id}-${language}.${playing ? "gif" : "webp"}`}
          alt={t(tour.alt)} />
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className={s.page}>
      <header className={s.header}>
        <Brand />
        <nav aria-label={t("Main navigation")}>
          <a className={s.howLink} href="#how-it-works">
            {t("How it works")}
          </a>
          <a className={s.open} href={appUrl}>
            {t("Open watchparty")} <ArrowUpRight size={17} />
          </a>
        </nav>
      </header>
      <main>
        <div className={s.hero}>
          <section className={s.intro}>
            <h1>
              {t("Movie night,")}
              <br />
              <em>{t("in sync.")}</em>
            </h1>
            <p>
              {t(
                "Bring a movie link and your favorite people. Count down together, then hear every reaction on voice.",
              )}
            </p>
            <a className={s.primary} href={appUrl}>
              <Play size={20} fill="currentColor" /> {t("Open watchparty")}
            </a>
            <small>
              <Check size={16} />
              {t("No sign-up needed")}
            </small>
          </section>
          <RoomPreview />
        </div>
        <section className={s.steps} aria-labelledby="how-it-works">
          <div className={s.sectionTitle}>
            <h2 id="how-it-works">{t("How it works")}</h2>
            <ArrowDown size={30} aria-hidden="true" />
          </div>
          <ol className={s.sequence}>
            <li>
              <Clapperboard />
              <span>
                <strong>{t("Create a party")}</strong>
                <small>{t("Open a room in your browser or on Android.")}</small>
              </span>
            </li>
            <li>
              <Link />
              <span>
                <strong>{t("Invite your people")}</strong>
                <small>
                  {t("Send a party link or share the invite code.")}
                </small>
              </span>
            </li>
            <li>
              <Play />
              <span>
                <strong>{t("Press play")}</strong>
                <small>
                  {t("The host adds a video link. Everyone counts down.")}
                </small>
              </span>
            </li>
          </ol>
        </section>
        <ProductTour />
        <section className={s.features} aria-label={t("Party features")}>
          <article>
            <Clapperboard size={36} />
            <h2>{t("Pause for popcorn.")}</h2>
            <p>
              {t(
                "Pause on your own screen whenever you like. Tap Sync to catch up to the host when you get back.",
              )}
            </p>
          </article>
          <article>
            <Sparkles size={36} />
            <h2>{t("Hear the room laugh.")}</h2>
            <p>
              {t(
                "Hang out on voice while the movie plays, or drop a message in the party chat.",
              )}
            </p>
          </article>
        </section>
      </main>
      <footer className={s.footer}>
        <Brand />
        <div>
          <a href="https://images.nasa.gov/details/PIA11141">
            {t("Saturn image: NASA")}
          </a>
          <a href="https://github.com/mintturtle/watchparty">
            GitHub <ArrowUpRight size={15} />
          </a>
        </div>
      </footer>
    </div>
  );
}
