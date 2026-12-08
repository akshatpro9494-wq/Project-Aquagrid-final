import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Check,
  Database,
  Droplets,
  FileCheck2,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Waves,
} from 'lucide-react';
import { useAppStore } from './store';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { GlassButton } from '../components/ui/GlassButton';
import { ProvenanceBadge } from '../components/ui/ProvenanceBadge';
import { StaleDataBanner } from '../components/ui/StaleDataBanner';
import { getDictionary } from '../i18n';
import { springGentle } from '../styles/motion';
import { formatDateTime } from '../utils/format';

const HERO_PHOTO_URL =
  'https://commons.wikimedia.org/wiki/Special:FilePath/Sunrise_gwarighat.jpg?width=1600';
const INFRA_PHOTO_URL =
  'https://commons.wikimedia.org/wiki/Special:FilePath/Bargi_Dam_Image.JPG?width=1400';

export function LandingPage() {
  const navigate = useNavigate();
  const language = useAppStore((s) => s.language);
  const data = useAppStore((s) => s.data);
  const setRole = useAppStore((s) => s.setRole);
  const reducedMotion = useReducedMotion();
  const t = getDictionary(language);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [infraImgFailed, setInfraImgFailed] = useState(false);

  // Subtle GPU-composited scroll-linked parallax on the two credited landmark images.
  const heroRef = useRef<HTMLElement | null>(null);
  const infraRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroImgY = useTransform(heroScroll, [0, 1], ['0%', '12%']);
  const heroImgScale = useTransform(heroScroll, [0, 1], [1.02, 1.09]);

  const { scrollYProgress: infraScroll } = useScroll({
    target: infraRef,
    offset: ['start end', 'end start'],
  });
  const infraImgY = useTransform(infraScroll, [0, 1], ['-5%', '5%']);
  const infraImgScale = useTransform(infraScroll, [0, 1], [1.08, 1.02]);

  const stats = useMemo(() => {
    if (!data) return null;
    const totalCapacityMld = data.plants.reduce((acc, p) => acc + p.capacityMld, 0);
    return {
      plantCount: data.plants.length,
      totalCapacityMld,
      tankCount: data.tanks.length,
      zoneCount: data.zones.length,
      incidentCount: data.incidents.length,
      tankerCount: data.tankers.length,
      lastRefresh: data.meta.lastSuccessfulRefresh,
    };
  }, [data]);

  const enterCitizen = () => {
    setRole('citizen');
    navigate('/citizen/map');
  };

  const enterAdmin = () => {
    setRole('admin');
    navigate('/admin/map');
  };

  const scopeIcons = [FileCheck2, Database, ShieldAlert] as const;

  return (
    <div className="min-h-dvh bg-bg text-text">
      {/* Full-bleed photographic hero */}
      <section
        ref={heroRef}
        className="relative min-h-[78dvh] w-full overflow-hidden flex flex-col justify-end"
      >
        {!heroImgFailed ? (
          <motion.img
            src={HERO_PHOTO_URL}
            alt={t.landing.heroPhotoAlt}
            width={1600}
            height={1067}
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            style={
              reducedMotion
                ? undefined
                : { y: heroImgY, scale: heroImgScale, willChange: 'transform' }
            }
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col items-center justify-center bg-surface text-text-secondary"
          >
            <Waves className="h-14 w-14 opacity-30" aria-hidden="true" />
          </div>
        )}

        {/* Scrim strictly for crisp headline legibility over photograph */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            heroImgFailed
              ? 'bg-bg/30'
              : 'bg-gradient-to-t from-black/82 via-black/48 to-black/25'
          }`}
        />

        {/* Brand mark top-left */}
        <div className="absolute top-4 left-4 sm:top-6 sm:left-8 z-10 flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              heroImgFailed
                ? 'bg-accent text-white'
                : 'bg-white/15 backdrop-blur-md border border-white/25 text-white'
            }`}
          >
            <Droplets className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p
              className={`text-sm font-semibold tracking-tight ${
                heroImgFailed ? 'text-text' : 'text-white'
              }`}
            >
              {t.app.name}
            </p>
            <p
              className={`text-[11px] ${
                heroImgFailed ? 'text-text-secondary' : 'text-white/80'
              }`}
            >
              {t.app.city}
            </p>
          </div>
        </div>

        {/* Hero copy */}
        <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8 pt-28 pb-12 sm:pb-16">
          <p
            className={`text-xs font-medium tracking-wide uppercase mb-4 ${
              heroImgFailed ? 'text-text-secondary' : 'text-white/85'
            }`}
          >
            {t.landing.kicker}
          </p>
          <h1
            className={`max-w-3xl text-balance text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06] ${
              heroImgFailed ? 'text-text' : 'text-white'
            }`}
          >
            {t.landing.heroTitle}
          </h1>
          <p
            className={`mt-5 max-w-2xl text-base sm:text-lg leading-relaxed ${
              heroImgFailed ? 'text-text-secondary' : 'text-white/90'
            }`}
          >
            {t.landing.heroSubtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <GlassButton variant="primary" size="md" onClick={enterCitizen}>
              <span>{t.landing.enterCitizen}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </GlassButton>
            <GlassButton
              variant="glass"
              size="md"
              onClick={enterAdmin}
              className={
                heroImgFailed
                  ? ''
                  : '!text-white !bg-white/18 !border-white/35 hover:!bg-white/28'
              }
            >
              <span>{t.landing.enterAdmin}</span>
              <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">
                {t.app.demoBadge}
              </span>
            </GlassButton>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-6 border-t border-white/15">
            <p
              className={`text-xs max-w-xl ${
                heroImgFailed ? 'text-text-secondary' : 'text-white/80'
              }`}
            >
              {t.app.safetyDisclaimer}
            </p>
            <p
              className={`text-[11px] shrink-0 ${
                heroImgFailed ? 'text-text-secondary' : 'text-white/75'
              }`}
            >
              {t.landing.heroPhotoCredit}
            </p>
          </div>
        </div>
      </section>

      {/* Main content body */}
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 py-14 sm:py-20 space-y-16 sm:space-y-24">
        <StaleDataBanner />

        {/* Dual workspace cards */}
        <motion.section
          aria-labelledby="workspace-heading"
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={springGentle}
          className="space-y-8"
        >
          <div className="max-w-2xl space-y-2">
            <h2
              id="workspace-heading"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-text text-balance"
            >
              {t.landing.title}
            </h2>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
              {t.landing.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Citizen card */}
            <motion.article
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={springGentle}
              className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-hairline bg-surface p-7 sm:p-8"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent border border-accent/20">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <ProvenanceBadge provenance="VERIFIED_PUBLIC" language={language} />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-semibold tracking-tight text-text">
                    {t.landing.citizenTitle}
                  </h3>
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {t.landing.citizenDesc}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-2">
                  {t.landing.citizenPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm text-text"
                    >
                      <Check
                        className="h-4 w-4 shrink-0 text-accent mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-hairline">
                <GlassButton
                  variant="primary"
                  size="md"
                  onClick={enterCitizen}
                  className="w-full justify-center"
                >
                  <span>{t.landing.enterCitizen}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </GlassButton>
              </div>
            </motion.article>

            {/* Admin Demo card */}
            <motion.article
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ ...springGentle, delay: reducedMotion ? 0 : 0.06 }}
              className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-hairline bg-surface p-7 sm:p-8"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-status-simulated-bg text-status-simulated border border-status-simulated/30">
                    <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md border border-hairline bg-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-secondary">
                      {t.app.demoBadge}
                    </span>
                    <ProvenanceBadge provenance="MODEL_OUTPUT" language={language} />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-semibold tracking-tight text-text">
                    {t.landing.adminTitle}
                  </h3>
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {t.landing.adminDesc}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-2">
                  {t.landing.adminPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm text-text"
                    >
                      <Check
                        className="h-4 w-4 shrink-0 text-status-simulated mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-hairline">
                <GlassButton
                  variant="subtle"
                  size="md"
                  onClick={enterAdmin}
                  className="w-full justify-center"
                >
                  <span>{t.landing.enterAdmin}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </GlassButton>
              </div>
            </motion.article>
          </div>
        </motion.section>

        {/* Live dataset snapshot strip */}
        <motion.section
          aria-labelledby="stats-heading"
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={springGentle}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="stats-heading"
              className="text-lg font-semibold tracking-tight text-text"
            >
              {t.landing.statsHeading}
            </h2>
            {stats && (
              <p className="text-xs text-text-secondary tabular-nums">
                {t.app.lastRefresh}: {formatDateTime(stats.lastRefresh, language)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
              <span className="text-xs text-text-secondary">{t.landing.statPlants}</span>
              <div className="space-y-2">
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-text">
                  {stats ? (
                    <AnimatedNumber value={stats.plantCount} language={language} />
                  ) : (
                    '—'
                  )}
                </p>
                <ProvenanceBadge provenance="VERIFIED_PUBLIC" language={language} />
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
              <span className="text-xs text-text-secondary">{t.landing.statCapacity}</span>
              <div className="space-y-2">
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-text">
                  {stats ? (
                    <AnimatedNumber
                      value={stats.totalCapacityMld}
                      language={language}
                      suffix={` ${t.landing.mldUnit}`}
                    />
                  ) : (
                    '—'
                  )}
                </p>
                <ProvenanceBadge provenance="VERIFIED_PUBLIC" language={language} />
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
              <span className="text-xs text-text-secondary">
                {t.landing.statTanksZones}
              </span>
              <div className="space-y-2">
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-text">
                  {stats ? (
                    <>
                      <AnimatedNumber value={stats.tankCount} language={language} />
                      {' / '}
                      <AnimatedNumber value={stats.zoneCount} language={language} />
                    </>
                  ) : (
                    '—'
                  )}
                </p>
                <ProvenanceBadge provenance="SYNTHETIC" language={language} />
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
              <span className="text-xs text-text-secondary">
                {t.landing.statIncidents}
              </span>
              <div className="space-y-2">
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-text">
                  {stats ? (
                    <AnimatedNumber value={stats.incidentCount} language={language} />
                  ) : (
                    '—'
                  )}
                </p>
                <ProvenanceBadge provenance="VERIFIED_PUBLIC" language={language} />
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-[var(--radius-lg)] border border-hairline bg-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
              <span className="text-xs text-text-secondary">{t.landing.statTankers}</span>
              <div className="space-y-2">
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-text">
                  {stats ? (
                    <AnimatedNumber value={stats.tankerCount} language={language} />
                  ) : (
                    '—'
                  )}
                </p>
                <ProvenanceBadge provenance="SYNTHETIC" language={language} />
              </div>
            </div>
          </div>
        </motion.section>

        {/* Infrastructure editorial split with subtle scroll-linked image parallax */}
        <motion.section
          ref={infraRef}
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={springGentle}
          className="overflow-hidden rounded-[var(--radius-xl)] border border-hairline bg-surface grid grid-cols-1 lg:grid-cols-12"
        >
          <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-bg overflow-hidden">
            {!infraImgFailed ? (
              <motion.img
                src={INFRA_PHOTO_URL}
                alt={t.landing.infraPhotoAlt}
                width={1400}
                height={933}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setInfraImgFailed(true)}
                style={
                  reducedMotion
                    ? undefined
                    : { y: infraImgY, scale: infraImgScale, willChange: 'transform' }
                }
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full min-h-[260px] flex-col items-center justify-center gap-2 bg-surface text-text-secondary p-6 text-center">
                <Waves className="h-10 w-10 opacity-35" aria-hidden="true" />
                <span className="text-xs">{t.landing.infraPhotoAlt}</span>
              </div>
            )}
            <p
              className={`absolute bottom-3 left-3 right-3 rounded-lg px-2.5 py-1 text-[11px] ${
                infraImgFailed
                  ? 'bg-bg/90 text-text-secondary border border-hairline'
                  : 'bg-black/68 text-white/90 backdrop-blur-sm'
              }`}
            >
              {t.landing.infraPhotoCredit}
            </p>
          </div>

          <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-center space-y-4">
            <ProvenanceBadge provenance="VERIFIED_PUBLIC" language={language} showIcon />
            <h2 className="text-2xl font-semibold tracking-tight text-text leading-snug text-balance">
              {t.landing.infraHeading}
            </h2>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
              {t.landing.infraBody}
            </p>
            <p className="text-xs text-text-secondary pt-3 border-t border-hairline">
              {t.app.noTelemetryNotice}
            </p>
          </div>
        </motion.section>

        {/* Transparent scope & provenance */}
        <motion.section
          aria-labelledby="scope-heading"
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={springGentle}
          className="space-y-6 pb-6"
        >
          <h2
            id="scope-heading"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-text"
          >
            {t.landing.scopeHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {t.landing.scopeItems.map((item, idx) => {
              const Icon = scopeIcons[idx] ?? FileCheck2;
              return (
                <motion.div
                  key={item.title}
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ ...springGentle, delay: reducedMotion ? 0 : idx * 0.05 }}
                  className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-6 space-y-3"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-bg border border-hairline text-text">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-text">{item.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{item.body}</p>
                </motion.div>
              );
            })}
          </div>
        </motion.section>
      </div>
    </div>
  );
}
