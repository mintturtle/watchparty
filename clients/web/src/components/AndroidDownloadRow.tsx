import { useEffect, useState } from 'react';
import { ArrowDownToLine, Smartphone } from 'lucide-react';
import { t } from '../i18n';
import './android-download-row.css';

const repository = 'mintturtle/watchparty';
const releasesUrl = `https://github.com/${repository}/releases`;
const latestApk = releasesUrl + '/latest/download/watchparty.apk';

export function AndroidDownloadRow() {
  const [version, setVersion] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    async function loadRelease() {
      const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) return;
      const release = await response.json();
      const version = /^android-v(\d+(?:\.\d+)+)$/.exec(release.tag_name)?.[1];
      if (version && release.assets?.some((asset: { name: string }) => asset.name === `WatchParty-${version}.apk`)) {
        setVersion(version);
      }
    }
    // The stable GitHub download also works when release metadata is unavailable.
    void loadRelease().catch(() => {});
    return () => controller.abort();
  }, []);

  const url = version ? `${releasesUrl}/download/android-v${version}/WatchParty-${version}.apk` : latestApk;
  return (
    <aside className="android-download-row" aria-label={t("Android app")}>
      <Smartphone size={24} aria-hidden="true" />
      <div>
        <strong>{t("Native Android app")}</strong>
        <p><bdi dir="ltr">WatchParty{version && ` ${version}`}</bdi></p>
      </div>
      <a className="md-icon-button md-icon-button--tonal" href={url} aria-label={t("Download native Android app") + ' — WatchParty' + (version ? ' ' + version : '')} data-tooltip={t("Download for Android")}>
        <ArrowDownToLine size={22} aria-hidden="true" />
      </a>
    </aside>
  );
}
