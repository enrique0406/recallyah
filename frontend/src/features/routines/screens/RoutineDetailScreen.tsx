import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '@/data/store';
import { todayKey, dayKeyToDate, timeRange } from '@/domain/dates';
import type { RoutineStep } from '@/domain/types';
import { isPro, FREE_LIMITS } from '@/shared/pro';
import { notifyInfo } from '@/shared/ui/toast';
import { Back, Check, Clock, Minus, Plus, Trash } from '@/shared/ui/icons';
import TagChip from '@/shared/ui/TagChip';
import { formatDayLine } from '@/shared/utils/dateFormatters';
import { fmtSeconds, stepSummary } from '../stepFormat';

// Pantalla de una RUTINA (Oscar): se abre al tocarla en Rutinas y muestra sus mini
// hábitos como los ejercicios de una rutina de gimnasio. Cada uno se marca serie
// por serie (1/3 → 2/3 → 3/3). "Editar" deja cambiar todo de forma simple.
export default function RoutineDetailScreen() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const today = todayKey();
  const day = params.get('dia') ?? today;
  const future = day > today;

  const item = useStore((s) => s.items.find((it) => it.id === id));
  const allSteps = useStore((s) => s.steps);
  const stepCompletions = useStore((s) => s.stepCompletions);
  const updateItem = useStore((s) => s.updateItem);
  const addStep = useStore((s) => s.addStep);
  // ?editar=1 → abre directo en modo edición (desde el menú de mantener presionado).
  const [editing, setEditing] = useState(params.get('editar') === '1');
  const [draft, setDraft] = useState('');

  if (!item) {
    return (
      <div className="screen">
        <div className="detail-bar">
          <button className="icon-btn" onClick={() => navigate(-1)} aria-label={t('common.volver')}>
            <Back />
          </button>
        </div>
        <div className="empty-mini">{t('rutina.noExiste')}</div>
      </div>
    );
  }

  const steps = allSteps.filter((s) => s.itemId === id).sort((a, b) => a.order - b.order);
  const countOf = (sid: string) => stepCompletions.find((c) => c.stepId === sid && c.day === day)?.count ?? 0;
  const doneSteps = steps.filter((s) => countOf(s.id) >= s.sets).length;
  const pct = steps.length ? Math.round((doneSteps / steps.length) * 100) : 0;
  const canAdd = isPro() || steps.length < FREE_LIMITS.stepsPerRoutine;

  const submit = () => {
    if (addStep(id, { text: draft })) setDraft('');
  };

  return (
    <div className="screen rx">
      <div className="detail-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label={t('common.volver')}>
          <Back />
        </button>
      </div>

      <header className="rx-head">
        {editing ? (
          <input
            className="rx-title-input"
            defaultValue={item.text}
            aria-label={t('rutina.nombreA11y')}
            onBlur={(e) => {
              const t = e.target.value.trim();
              if (t && t !== item.text) updateItem(item.id, { text: t });
            }}
          />
        ) : (
          <h1 className="rx-title">{item.text}</h1>
        )}
        <div className="rx-meta">
          {item.startTime && (
            <span className="meta-chip time">
              <Clock style={{ width: 13, height: 13 }} /> {timeRange(item.startTime, item.endTime)}
            </span>
          )}
          {(item.tags ?? []).map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </div>
        {/* "Editar" va acá y no arriba a la derecha: ahí flotan las monedas y la IA. */}
        <div className="rx-dayrow">
          <div className="rx-day">{day === today ? t('common.hoy') : formatDayLine(dayKeyToDate(day))}</div>
          <button className={`rx-edit-btn ${editing ? 'on' : ''}`} onClick={() => setEditing((v) => !v)}>
            {editing ? (
              <>
                <Check size={16} /> {t('common.listo')}
              </>
            ) : (
              t('common.editar')
            )}
          </button>
        </div>
      </header>

      {steps.length > 0 && (
        <div className="rx-progress" aria-label={t('rutina.progresoA11y', { done: doneSteps, total: steps.length })}>
          <div className="rx-progress__text">{t('rutina.progreso', { done: doneSteps, total: steps.length })}</div>
          <div className="rx-progress__bar">
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <ul className="rx-list">
        {steps.map((s) =>
          editing ? (
            <StepEditor key={s.id} step={s} />
          ) : (
            <StepRow key={s.id} step={s} count={countOf(s.id)} day={day} future={future} />
          ),
        )}
      </ul>

      {steps.length === 0 && !editing && (
        <div className="empty-mini">{t('rutina.vacia')}</div>
      )}

      {canAdd ? (
        <form
          className="rx-add"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            value={draft}
            maxLength={200}
            placeholder={t('rutina.agregarPlaceholder')}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" aria-label={t('rutina.agregar')} disabled={!draft.trim()}>
            <Plus size={18} />
          </button>
        </form>
      ) : (
        <div className="rx-limit">{t('rutina.limiteGratis', { count: FREE_LIMITS.stepsPerRoutine })}</div>
      )}
    </div>
  );
}

// ── Ver y marcar ─────────────────────────────────────────────────────────────

function StepRow({ step, count, day, future }: { step: RoutineStep; count: number; day: string; future: boolean }) {
  const { t } = useTranslation();
  const setStepCount = useStore((s) => s.setStepCount);
  const done = count >= step.sets;
  const summary = stepSummary(step);

  // Tocar una serie la marca (y las anteriores); tocar la última marcada la quita.
  const mark = (n: number) => {
    if (future) {
      notifyInfo(t('rutina.diaFuturo'), { duration: 2500 });
      return;
    }
    setStepCount(step.id, count === n ? n - 1 : n, day);
  };

  return (
    <li className={`rx-step ${done ? 'is-done' : ''}`}>
      <div className="rx-step__body">
        <div className="rx-step__name">{step.text}</div>
        {summary && <div className="rx-step__sum">{summary}</div>}
        {step.note && <div className="rx-step__note">{step.note}</div>}
      </div>
      <div className="rx-sets" role="group" aria-label={t('rutina.serie.grupoA11y', { name: step.text, count, total: step.sets })}>
        {Array.from({ length: step.sets }, (_, i) => {
          const n = i + 1;
          const on = n <= count;
          return (
            <button
              key={n}
              type="button"
              className={`rx-set ${on ? 'on' : ''}`}
              aria-pressed={on}
              aria-label={
                step.sets === 1
                  ? t(on ? 'rutina.serie.desmarcar' : 'rutina.serie.marcar')
                  : t('rutina.serie.numero', { n })
              }
              onClick={() => mark(n)}
            >
              {on ? <Check size={14} /> : step.sets > 1 ? n : null}
            </button>
          );
        })}
      </div>
    </li>
  );
}

// ── Editar (simple) ──────────────────────────────────────────────────────────

type Mode = 'reps' | 'time' | 'check';
const REST_OPTIONS: Array<number | null> = [null, 30, 60, 90, 120];

function StepEditor({ step }: { step: RoutineStep }) {
  const { t } = useTranslation();
  const updateStep = useStore((s) => s.updateStep);
  const deleteStep = useStore((s) => s.deleteStep);
  const mode: Mode = step.reps ? 'reps' : step.durationSec ? 'time' : 'check';

  const setMode = (m: Mode) => {
    if (m === 'reps') updateStep(step.id, { reps: step.reps ?? 12, durationSec: null });
    if (m === 'time') updateStep(step.id, { durationSec: step.durationSec ?? 30, reps: null });
    if (m === 'check') updateStep(step.id, { reps: null, durationSec: null });
  };

  return (
    <li className="rx-step rx-step--edit">
      <div className="rx-ed__row">
        <input
          className="rx-ed__name"
          defaultValue={step.text}
          maxLength={200}
          aria-label={t('rutina.editor.nombreA11y')}
          onBlur={(e) => {
            const t = e.target.value.trim();
            if (t && t !== step.text) updateStep(step.id, { text: t });
          }}
        />
        <button type="button" className="rx-ed__del" aria-label={t('rutina.editor.borrarA11y', { name: step.text })} onClick={() => deleteStep(step.id)}>
          <Trash size={16} />
        </button>
      </div>

      <div className="rx-ed__grid">
        <span className="rx-ed__lbl">{t('rutina.editor.series')}</span>
        <Stepper value={step.sets} min={1} max={20} onChange={(sets) => updateStep(step.id, { sets })} />

        <span className="rx-ed__lbl">{t('rutina.editor.tipo')}</span>
        <div className="rx-seg" role="group">
          {(
            [
              ['reps', 'rutina.editor.repeticiones'],
              ['time', 'rutina.editor.tiempo'],
              ['check', 'rutina.editor.soloMarcar'],
            ] as const
          ).map(([m, labelKey]) => (
            <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {t(labelKey)}
            </button>
          ))}
        </div>

        {mode === 'reps' && (
          <>
            <span className="rx-ed__lbl">{t('rutina.editor.repeticiones')}</span>
            <Stepper value={step.reps ?? 12} min={1} max={500} onChange={(reps) => updateStep(step.id, { reps })} />
          </>
        )}
        {mode === 'time' && (
          <>
            <span className="rx-ed__lbl">{t('rutina.editor.tiempoPorSerie')}</span>
            <Stepper
              value={step.durationSec ?? 30}
              min={5}
              max={7200}
              step={15}
              format={fmtSeconds}
              onChange={(durationSec) => updateStep(step.id, { durationSec })}
            />
          </>
        )}

        <span className="rx-ed__lbl">{t('rutina.editor.peso')}</span>
        <label className="rx-ed__weight">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={1000}
            step={0.5}
            defaultValue={step.weightKg ?? ''}
            placeholder="—"
            onBlur={(e) => {
              const v = e.target.value.trim();
              const n = v === '' ? null : Math.round(Number(v.replace(',', '.')) * 10) / 10;
              if (n === null || (Number.isFinite(n) && n >= 0 && n <= 1000)) updateStep(step.id, { weightKg: n });
            }}
          />
          kg
        </label>

        <span className="rx-ed__lbl">{t('rutina.editor.descanso')}</span>
        <div className="rx-seg rx-seg--wrap" role="group">
          {REST_OPTIONS.map((r) => (
            <button
              key={String(r)}
              type="button"
              className={step.restSec === r ? 'on' : ''}
              aria-pressed={step.restSec === r}
              onClick={() => updateStep(step.id, { restSec: r })}
            >
              {r === null ? t('rutina.editor.sinDescanso') : fmtSeconds(r)}
            </button>
          ))}
        </div>
      </div>

      <input
        className="rx-ed__note"
        defaultValue={step.note ?? ''}
        maxLength={300}
        placeholder={t('rutina.editor.notaPlaceholder')}
        onBlur={(e) => {
          const t = e.target.value.trim() || null;
          if (t !== step.note) updateStep(step.id, { note: t });
        }}
      />
    </li>
  );
}

function Stepper({
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (n: number) => string;
  onChange: (n: number) => void;
}) {
  const { t } = useTranslation();
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <div className="rx-stepper">
      <button type="button" aria-label={t('rutina.editor.menos')} disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
        <Minus size={16} />
      </button>
      <output>{format ? format(value) : value}</output>
      <button type="button" aria-label={t('rutina.editor.mas')} disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
        <Plus size={16} />
      </button>
    </div>
  );
}
