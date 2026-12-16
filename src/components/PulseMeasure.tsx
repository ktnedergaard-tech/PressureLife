// Pulsmåling med kameraet: fingeren over bagkameraet i ca. 25 sekunder. Vejledende – måler ikke blodtryk.
import { useEffect, useRef, useState } from 'react';
import { Heart, Fingerprint, AlertTriangle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Sheet } from '@/components/ui';
import { estimateBpm, fingerCovers, detrend, resample, type Sample } from '@/lib/ppg';

const WARMUP = 3000, DURATION = 22000, MIN_QUALITY = 0.5;
type Phase = 'idle' | 'starting' | 'nofinger' | 'measuring' | 'done' | 'failed' | 'denied';

export default function PulseMeasure({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (bpm: number) => void | Promise<void> }) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [bpm, setBpm] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
  };
  useEffect(() => { if (!open) { stop(); setPhase('idle'); setBpm(null); setProgress(0); } }, [open]);
  useEffect(() => stop, []);

  async function start() {
    setPhase('starting'); setBpm(null); setProgress(0);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } } });
      stream.current = s;
      const track = s.getVideoTracks()[0];
      // Lommelygte, hvor browseren tillader det (Android/Chrome). iPhone-Safari understøtter det ikke.
      try { if ((track.getCapabilities?.() as { torch?: boolean })?.torch) await track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }); } catch { /* ingen lygte */ }
      const v = videoRef.current!;
      v.srcObject = s; await v.play();
      loop();
    } catch { stop(); setPhase('denied'); }
  }

  function loop() {
    const v = videoRef.current!;
    const c = document.createElement('canvas'); c.width = 24; c.height = 24;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    let samples: Sample[] = [];
    let began = 0, lost = 0, lastLive = 0;
    const tick = () => {
      const now = performance.now();
      if (v.videoWidth) {
        ctx.drawImage(v, v.videoWidth * 0.25, v.videoHeight * 0.25, v.videoWidth * 0.5, v.videoHeight * 0.5, 0, 0, 24, 24);
        const d = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4; r /= n; g /= n; b /= n;
        if (!fingerCovers(r, g, b)) {
          if (!lost) lost = now;
          if (now - lost > 800) { samples = []; began = 0; setPhase('nofinger'); setProgress(0); setBpm(null); }
        } else {
          lost = 0;
          if (!began) { began = now; setPhase('measuring'); }
          const el = now - began;
          if (el > WARMUP) samples.push({ t: now, v: r });
          setProgress(Math.min(1, el / (WARMUP + DURATION)));
          if (now - lastLive > 1000 && samples.length > 30 * 7) {
            lastLive = now;
            const e = estimateBpm(samples.slice(-30 * 10));
            if (e && e.quality > 0.4) setBpm(e.bpm);
            drawWave(samples.slice(-30 * 4));
          }
          if (el >= WARMUP + DURATION) {
            const e = estimateBpm(samples);
            stop();
            if (e && e.quality >= MIN_QUALITY) { setBpm(e.bpm); setPhase('done'); } else { setBpm(null); setPhase('failed'); }
            return;
          }
        }
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  function drawWave(s: Sample[]) {
    const cv = waveRef.current; if (!cv || s.length < 10) return;
    const x = detrend(resample(s), 15);
    const ctx = cv.getContext('2d')!; const w = cv.width, h = cv.height;
    const lo = Math.min(...x), hi = Math.max(...x) || 1;
    ctx.clearRect(0, 0, w, h); ctx.strokeStyle = '#FF375F'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
    // Lysere = mindre blod; vend signalet, så slaget peger op.
    x.forEach((y, i) => { const px = (i / (x.length - 1)) * w, py = ((y - lo) / (hi - lo || 1)) * (h - 8) + 4; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
  }

  const R = 70, C = 2 * Math.PI * R;
  const measuring = phase === 'measuring' || phase === 'nofinger' || phase === 'starting';
  return (
    <Sheet open={open} onClose={onClose} title={t('pulse.title')}>
      <div className="flex flex-col items-center">
        <div className="relative h-44 w-44">
          <svg viewBox="0 0 160 160" className="absolute inset-0 -rotate-90">
            <circle cx="80" cy="80" r={R} fill="none" stroke="rgb(var(--line) / 0.1)" strokeWidth="10" />
            <circle cx="80" cy="80" r={R} fill="none" stroke="#FF375F" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (phase === 'done' ? 1 : progress))} style={{ transition: 'stroke-dashoffset .3s' }} />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <Heart size={22} className={`mx-auto text-[#FF375F] ${phase === 'measuring' ? 'animate-pulse' : ''}`} fill="#FF375F" />
              <div className="text-[44px] font-bold leading-none mt-1">{bpm ?? '–'}</div>
              <div className="text-[13px] text-muted">bpm</div>
            </div>
          </div>
        </div>
        <video ref={videoRef} playsInline muted className={`mt-3 h-12 w-12 rounded-full object-cover bg-black ${measuring ? '' : 'opacity-0 absolute pointer-events-none'}`} />
        <canvas ref={waveRef} width={600} height={90} className={`w-full h-[60px] mt-3 ${phase === 'measuring' ? '' : 'invisible'}`} />

        <div className="text-center text-[15px] font-medium min-h-[44px] px-2">
          {phase === 'idle' && t('pulse.howto')}
          {phase === 'starting' && t('pulse.starting')}
          {phase === 'nofinger' && <span className="text-[#FF9F0A]"><Fingerprint size={16} className="inline mr-1 -mt-0.5" />{t('pulse.nofinger')}</span>}
          {phase === 'measuring' && t('pulse.measuring')}
          {phase === 'done' && t('pulse.done')}
          {phase === 'failed' && <span className="text-[#FF9F0A]">{t('pulse.failed')}</span>}
          {phase === 'denied' && <span className="text-[#FF453A]">{t('pulse.denied')}</span>}
        </div>

        {phase === 'done' && bpm != null ? (
          <div className="w-full grid grid-cols-2 gap-2 mt-4">
            <Button variant="secondary" onClick={start}>{t('pulse.again')}</Button>
            <Button disabled={saving} onClick={async () => { setSaving(true); try { await onResult(bpm); onClose(); } finally { setSaving(false); } }}>{t('common.save')}</Button>
          </div>
        ) : (
          !measuring && <Button className="w-full h-14 mt-4" onClick={start}>{phase === 'idle' ? t('pulse.start') : t('pulse.again')}</Button>
        )}
        {measuring && <Button variant="ghost" className="w-full mt-2" onClick={() => { stop(); setPhase('idle'); setProgress(0); }}>{t('common.cancel')}</Button>}

        <p className="text-[12px] text-muted mt-4 flex gap-1.5"><AlertTriangle size={14} className="shrink-0 mt-0.5" />{t('pulse.disclaimer')}</p>
      </div>
    </Sheet>
  );
}
