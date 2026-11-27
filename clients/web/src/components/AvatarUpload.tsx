import { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { t } from '../i18n';
import type { AvatarId } from '../types';
import { Button, Dialog } from './Material';

export function AvatarUpload({ disabled, onChange }: { disabled: boolean; onChange: (avatar: AvatarId) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File>();
  const [image, setImage] = useState<HTMLImageElement>();
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0.5);
  const [y, setY] = useState(0.5);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const decoded = new Image();
    decoded.onload = () => setImage(decoded);
    decoded.onerror = () => setError(t('Couldn’t read this image. Choose another photo.'));
    decoded.src = url;
    return () => {
      decoded.onload = decoded.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context || !image) return;
    const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
    context.clearRect(0, 0, 256, 256);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (image.naturalWidth - side) * x, (image.naturalHeight - side) * y,
      side, side, 0, 0, 256, 256);
  }, [image, x, y, zoom]);

  function close() {
    setFile(undefined);
    setImage(undefined);
    setError('');
  }
  function apply() {
    if (!canvas.current || !image) return;
    try {
      // Base64 uses four characters per three bytes. Re-encode from the crop each time.
      for (const quality of [0.86, 0.76, 0.66, 0.52]) {
        const url = canvas.current.toDataURL('image/webp', quality);
        if (!url.startsWith('data:image/webp;base64,')) break;
        if (url.length - 'data:image/webp;base64,'.length <= 65536) {
          onChange(url as AvatarId);
          close();
          return;
        }
      }
    } catch { /* Show the same recoverable error for encoder failures. */ }
    setError(t('Couldn’t create a small WebP. Try another photo or browser.'));
  }
  return <>
    <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={input} onChange={event => {
      const selected = event.target.files?.[0];
      event.target.value = '';
      if (!selected) return;
      setError('');
      if (selected.size > 24 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
        setError(t('Choose a JPEG, PNG or WebP image under 24 MiB.'));
        return;
      }
      setZoom(1); setX(0.5); setY(0.5);
      setFile(selected);
    }} />
    <Button variant="tonal" disabled={disabled} icon={<Upload size={18} />} onClick={() => input.current?.click()}>{t('Upload photo')}</Button>
    {!file && error && <p role="alert">{error}</p>}
    {file && <Dialog open title={t('Crop avatar')} onClose={close} actions={<>
      <Button variant="text" onClick={close}>{t('Cancel')}</Button>
      <Button disabled={!image} onClick={apply}>{t('Use photo')}</Button>
    </>}>
      {error && <p role="alert">{error}</p>}
      {!image && !error && <p role="status">{t('Loading…')}</p>}
      <div className="avatar-crop" hidden={!image}>
        <canvas ref={canvas} width={256} height={256} aria-label={t('Crop preview')} />
        {([[t('Zoom'), zoom, setZoom, 1, 4], [t('Horizontal position'), x, setX, 0, 1],
          [t('Vertical position'), y, setY, 0, 1]] as const).map(([label, value, update, min, max]) =>
          <label key={label}>{label}<input type="range" min={min} max={max} step="0.01"
            value={value} onChange={event => update(event.target.valueAsNumber)} /></label>)}
      </div>
    </Dialog>}
  </>;
}
