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
  Users,
  VolumeX,
} from "lucide-react";
import { Locale, useLandingCopy, type Language } from "./i18n";
import s from "./Landing.module.css";

function Brand() {
  const { language } = useLandingCopy();
  return (
    <a className={s.brand} href={language === "fa" ? "/fa/" : "/"}>
      <span aria-hidden="true">
        <Play fill="currentColor" size={20} />
      </span>
      WatchParty
    </a>
  );
}

function RoomPreview() {
  const { t } = useLandingCopy();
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

export default function Landing({ language = "en" }: { language?: Language }) {
  return <Locale.Provider value={language}><LandingPage /></Locale.Provider>;
}

function LandingPage() {
  const { language, t } = useLandingCopy();
  const appUrl = language === "fa" ? "https://app.watchparty.top/?lang=fa" : "https://app.watchparty.top/";
  return (
    <div className={s.page}>
      <header className={s.header}>
        <Brand />
        <nav aria-label={t("Main navigation")}>
          <a className={s.howLink} href="#how-it-works">
            {t("How it works")}
          </a>
          <a className={s.open} href={appUrl}>
            {t("Open WatchParty")} <ArrowUpRight size={17} />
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
              <Play size={20} fill="currentColor" /> {t("Open WatchParty")}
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
          <a href={language === "en" ? "/fa/" : "/?lang=en"} lang={language === "en" ? "fa" : "en"}>
            {language === "en" ? "فارسی" : "English"}
          </a>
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
