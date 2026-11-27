import { t } from '../i18n';
import { LanguagePicker } from '../components/LanguagePicker';
import { ColorPicker, colors } from '../components/ColorPicker';
import { AvatarUpload } from '../components/AvatarUpload';
import { AvatarPicker } from '../components/AvatarPicker';
import type { useThemePalette } from '../theme';
import { useState, useSyncExternalStore } from 'react';
import { Pencil } from 'lucide-react';
import type { Identity } from '../types';
import { AppBar } from '../components/AppBar';
import { Avatar } from '../components/Avatar';
import { Button, Dialog, IconButton, TextField } from '../components/Material';

import { CenteredPicker } from '../components/CenteredPicker';
import { avatarName, avatarOptions } from '../data/avatarCatalog';

const compactQuery = '(max-width: 599px)';
function subscribeWidth(update: () => void) {
  const query = matchMedia(compactQuery);
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
}

interface SettingsScreenProps {
  palette: ReturnType<typeof useThemePalette>;
  identity: Identity;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBack: () => void;
  onSave: (identity: Identity) => void;
  saving?: boolean;
}

export function SettingsScreen({
  identity,
  palette,
  theme,
  onToggleTheme,
  onBack,
  onSave,
  saving = false,
}: SettingsScreenProps) {
  const [draft, setDraft] = useState(identity);
  const compact = useSyncExternalStore(subscribeWidth, () => matchMedia(compactQuery).matches);
  const avatarIds: Identity['avatarId'][] = avatarOptions.map(option => option.id);
  if (!avatarIds.includes(draft.avatarId)) avatarIds.unshift(draft.avatarId);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const name = pendingName?.trim() ?? '';
  const validName = name.length > 0 && [...name].length <= 48;
  const applyName = () => {
    if (!validName) return;
    setDraft(current => ({ ...current, name }));
    setPendingName(null);
  };

  return (
    <div className="screen settings-screen screen-enter">
      <AppBar
        title={t("Your profile")}
        canGoBack
        onBack={onBack}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <main className="form-page">
        <section className="profile-spotlight" aria-label={t("Profile preview")}>
          <Avatar avatarId={draft.avatarId} label={draft.name} size="large" />
          <div>
            <span>{t("Ready to watch")}</span>
            <strong dir="auto">{draft.name}</strong>
          </div>
          <IconButton icon={Pencil} label={t("Edit display name")} aria-haspopup="dialog"
            disabled={saving} onClick={() => setPendingName(draft.name)} />
        </section>

        <Dialog open={pendingName !== null} title={t("Edit display name")} className="rename-dialog"
          onClose={() => setPendingName(null)}
          actions={<>
            <Button variant="text" onClick={() => setPendingName(null)}>{t("Cancel")}</Button>
            <Button disabled={!validName} onClick={applyName}>{t("Use name")}</Button>
          </>}>
          <form onSubmit={event => { event.preventDefault(); applyName(); }}>
            <TextField label={t("Display name")} value={pendingName ?? ''} onChange={setPendingName}
              supportingText={t("Use 1–48 characters. This name appears in your rooms.")} />
          </form>
        </Dialog>

        <section className="form-section" aria-labelledby="avatar-heading">
          <div className="section-heading">
            <span>01</span>
            <div>
              <h2 id="avatar-heading">{t("Avatar")}</h2>
              <p>{t("Pick the character friends will see.")}</p>
            </div>
          </div>
          {compact && <CenteredPicker title={t('Avatar')} value={draft.avatarId} disabled={saving}
            options={avatarIds.map(id => ({ id, name: avatarName(id, draft.language),
              art: <Avatar avatarId={id} label={avatarName(id, draft.language)} size="large" /> }))}
            onChange={avatarId => setDraft(current => ({ ...current, avatarId }))} />}
          <AvatarUpload disabled={saving} onChange={avatarId => setDraft(current => ({ ...current, avatarId }))} />
          {!compact && <AvatarPicker value={draft.avatarId} language={draft.language} disabled={saving}
            onChange={avatarId => setDraft(current => ({ ...current, avatarId }))} />}
        </section>

        <section className="form-section" aria-labelledby="color-heading">
          <div className="section-heading">
            <span>02</span>
            <div><h2 id="color-heading">{t("Color theme")}</h2></div>
          </div>
          {compact ? <CenteredPicker title={t('Color theme')} value={palette.colorId} onChange={palette.selectColor}
            options={colors.map(color => ({ id: color.id, name: t(color.name),
              art: <span className="swatch" style={{ backgroundColor: color.seed }} /> }))} />
            : <ColorPicker palette={palette} />}
          {palette.saveFailed && <p role="alert">{t("Color applied for now. Couldn’t remember it on this device. Select it again to retry.")}</p>}
        </section>

        <section className="form-section" aria-labelledby="language-heading">
          <div className="section-heading">
            <span>03</span>
            <div>
              <h2 id="language-heading">{t("Language")}</h2>
              <p>{t('Applies after saving.')}</p>
            </div>
          </div>
          <LanguagePicker value={draft.language} disabled={saving}
            onChange={language => setDraft(current => ({ ...current, language }))} />
        </section>

        <div className="sticky-action">
          <Button
            fullWidth
            disabled={saving}
            onClick={() => onSave(draft)}
          >
            {saving ? t("Saving…") : t("Save profile")}
          </Button>
        </div>
      </main>
    </div>
  );
}
