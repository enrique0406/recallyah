import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '@/data/store';
import { normalizeTagName, useTags } from '@/data/tagStore';
import { updateProfile } from '@/data/auth';
import { notifyError } from '@/shared/ui/toast';
import { Back } from '@/shared/ui/icons';
import { playToggle } from '@/data/sound';
import CreateSheet from '@/features/routines/components/CreateSheet';
import {
  CATEGORIA_SLUG,
  CATEGORIAS,
  METAS_PREDEFINIDAS_POR_CATEGORIA,
  MOMENTOS_DEL_DIA,
  OBSTACULOS_POR_CATEGORIA,
  TAG_POR_CATEGORIA,
  type Categoria,
  type MomentoDelDia,
  type Obstaculo,
  type Recomendacion,
  diasRespaldo,
  generarRecomendaciones,
  getInsignia,
  parseRangoHora,
  slugMomento,
  slugObstaculo,
} from './rules';
import { sameHabitText } from './status';

const STEPS = 6;

// Cuestionario de primer uso (gemelo de app/onboarding de la app móvil): seis
// pasos — categoría, obstáculo, meta a 3 meses, momento y días, insignia, y
// hábitos sugeridos. Se guarda en la cuenta (PATCH /auth/me) y no vuelve a salir.
export default function OnboardingScreen() {
  const { t: tr } = useTranslation();
  const items = useStore((s) => s.items);
  const addItem = useStore((s) => s.addItem);
  const createTag = useTags((s) => s.createTag);
  const active = items.filter((it) => !it.archived);

  const [step, setStep] = useState(1);
  const [categoria, setCategoria] = useState<Categoria | null>(null);
  const [obstaculo, setObstaculo] = useState<Obstaculo | null>(null);
  const [metaPreset, setMetaPreset] = useState<string | null>(null);
  const [metaLibre, setMetaLibre] = useState('');
  const [usandoOtraMeta, setUsandoOtraMeta] = useState(false);
  const [momentoDia, setMomentoDia] = useState<MomentoDelDia | null>(null);
  const [diasPorSemana, setDiasPorSemana] = useState(3);
  const [saving, setSaving] = useState(false);
  const [addedRecIds, setAddedRecIds] = useState<string[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const tag = categoria ? TAG_POR_CATEGORIA[categoria] : null;
  const recomendaciones =
    categoria && obstaculo && momentoDia ? generarRecomendaciones(categoria, obstaculo, momentoDia, diasPorSemana) : [];
  const insignia = categoria && momentoDia ? getInsignia(categoria, momentoDia) : '';
  const insigniaLabel =
    categoria && momentoDia
      ? `${tr(`onboarding.arquetipos.${CATEGORIA_SLUG[categoria]}`)} ${tr(`onboarding.adjetivos.${slugMomento(momentoDia)}`)}`
      : '';
  const metaTresMeses = usandoOtraMeta ? metaLibre.trim() : (metaPreset ?? '').trim();
  const existing = active.length > 0;

  const canContinue =
    (step === 1 && !!categoria) ||
    (step === 2 && !!obstaculo) ||
    (step === 3 && metaTresMeses.length > 0) ||
    (step === 4 && !!momentoDia) ||
    step === 5 ||
    step === 6;

  const finish = async () => {
    if (!categoria || !obstaculo || !momentoDia || saving) return;
    setSaving(true);
    const ahora = new Date().toISOString();
    try {
      const updated = await updateProfile({
        onboardingProfile: {
          categoria,
          obstaculo,
          metaTresMeses,
          momentoDia,
          diasPorSemana,
          insignia,
          completadoEn: ahora,
          cicloInicio: ahora,
          cicloDias: 90,
        },
      });
      if (!updated.onboardingProfile) notifyError(tr('onboarding.errorGuardar'));
    } catch {
      notifyError(tr('onboarding.errorGuardar'));
    } finally {
      setSaving(false);
    }
  };

  // La etiqueta de la categoría (con su color) para los hábitos sugeridos.
  const ensureTag = (): string | null => {
    if (!tag) return null;
    const name = normalizeTagName(tag.nombre);
    if (!useTags.getState().find(name)) createTag(name, tag.color);
    return useTags.getState().find(name) ? name : null;
  };

  // "Agregar" un sugerido: lo crea directo como hábito (en la app abre el
  // formulario ya lleno; acá un toque alcanza y se puede editar después).
  const addRec = (rec: Recomendacion) => {
    if (addedRecIds.includes(rec.id)) return;
    const name = ensureTag();
    const rango = parseRangoHora(rec.rangoHoraSugerido);
    const n = rec.diasSugeridos;
    const created = addItem({
      text: tr(rec.i18nKey, { defaultValue: rec.titulo }),
      startTime: rango?.startTime,
      endTime: rango?.endTime,
      days: diasRespaldo(n),
      isHabit: true,
      target: n >= 1 && n < 7 ? { type: 'days_per_week', count: Math.round(n) } : { type: 'daily', count: 1 },
      order: active.length + addedRecIds.length,
      archived: false,
      tags: name ? [name] : undefined,
    });
    if (created) {
      playToggle(true);
      setAddedRecIds((ids) => [...ids, rec.id]);
    }
  };

  const title = (): string => {
    switch (step) {
      case 1:
        return tr('onboarding.categoria.titulo');
      case 2:
        return tr('onboarding.obstaculo.titulo');
      case 3:
        return tr('onboarding.meta.titulo');
      case 4:
        return tr('onboarding.ritmo.titulo');
      case 5:
        return tr('onboarding.insignia.titulo');
      default:
        return tr(existing ? 'onboarding.resultados.tituloExistente' : 'onboarding.resultados.titulo');
    }
  };
  const subtitle = (): string => {
    switch (step) {
      case 1:
        return tr('onboarding.categoria.subtitulo');
      case 2:
        return tr('onboarding.obstaculo.subtitulo');
      case 3:
        return tr('onboarding.meta.subtitulo');
      case 4:
        return tr('onboarding.ritmo.subtitulo');
      case 5:
        return tr('onboarding.insignia.subtitulo');
      default:
        return tr(existing ? 'onboarding.resultados.subtituloExistente' : 'onboarding.resultados.subtitulo');
    }
  };

  return (
    <div className="ob">
      <div className="ob-top">
        {step > 1 ? (
          <button className="icon-btn" onClick={() => setStep((s) => s - 1)} aria-label={tr('common.volver')}>
            <Back />
          </button>
        ) : (
          <span className="ob-top__spacer" />
        )}
        <span className="ob-progress">{tr('onboarding.progreso', { current: step, total: STEPS })}</span>
        <span className="ob-top__spacer" />
      </div>
      <div className="ob-dots" aria-hidden="true">
        {Array.from({ length: STEPS }, (_, i) => (
          <span key={i} className={i < step ? 'on' : ''} />
        ))}
      </div>

      <h1 className="ob-title">{title()}</h1>
      <p className="ob-sub">{subtitle()}</p>

      <div className="ob-body">
        {step === 1 &&
          CATEGORIAS.map((c) => (
            <Option
              key={c}
              label={tr(`onboarding.categorias.${CATEGORIA_SLUG[c]}`)}
              selected={categoria === c}
              onClick={() => {
                setCategoria(c);
                setObstaculo(null);
                setMetaPreset(null);
                setUsandoOtraMeta(false);
                setMetaLibre('');
              }}
            />
          ))}

        {step === 2 &&
          categoria &&
          OBSTACULOS_POR_CATEGORIA[categoria].map((o) => (
            <Option
              key={o}
              label={tr(`onboarding.obstaculos.${slugObstaculo(o)}`)}
              selected={obstaculo === o}
              onClick={() => setObstaculo(o)}
            />
          ))}

        {step === 3 && categoria && (
          <>
            {METAS_PREDEFINIDAS_POR_CATEGORIA[categoria].map((m, i) => (
              <Option
                key={m}
                label={tr(`onboarding.metas.${CATEGORIA_SLUG[categoria]}.${i}`, { defaultValue: m })}
                selected={!usandoOtraMeta && metaPreset === m}
                onClick={() => {
                  setUsandoOtraMeta(false);
                  setMetaPreset(m);
                }}
              />
            ))}
            <Option
              label={tr('onboarding.meta.otra')}
              selected={usandoOtraMeta}
              onClick={() => {
                setUsandoOtraMeta(true);
                setMetaPreset(null);
              }}
            />
            {usandoOtraMeta && (
              <input
                className="ob-input"
                value={metaLibre}
                maxLength={200}
                autoFocus
                placeholder={tr('onboarding.meta.placeholder')}
                onChange={(e) => setMetaLibre(e.target.value)}
              />
            )}
          </>
        )}

        {step === 4 && (
          <>
            <div className="ob-section">{tr('onboarding.ritmo.momento')}</div>
            {MOMENTOS_DEL_DIA.map((m) => (
              <Option
                key={m}
                label={tr(`onboarding.momentos.${slugMomento(m)}`)}
                selected={momentoDia === m}
                onClick={() => setMomentoDia(m)}
              />
            ))}
            <div className="ob-section">{tr('onboarding.ritmo.dias')}</div>
            <div className="ob-days">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  className={diasPorSemana === n ? 'on' : ''}
                  aria-pressed={diasPorSemana === n}
                  aria-label={tr('onboarding.ritmo.diasN', { n })}
                  onClick={() => setDiasPorSemana(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <div className="ob-badge">
            <div className="ob-badge__kicker">{tr('onboarding.insignia.kicker')}</div>
            <div className="ob-badge__title">{insigniaLabel}</div>
            <p>{tr('onboarding.insignia.cuerpo')}</p>
          </div>
        )}

        {step === 6 && (
          <>
            {recomendaciones.map((rec) => {
              const recTitle = tr(rec.i18nKey, { defaultValue: rec.titulo });
              const already = active.some((it) => sameHabitText(it.text, recTitle) || sameHabitText(it.text, rec.titulo));
              const added = addedRecIds.includes(rec.id) || already;
              return (
                <div key={rec.id} className="ob-rec">
                  <div className="ob-rec__title">{recTitle}</div>
                  <div className="ob-rec__meta">
                    {rec.rangoHoraSugerido
                      ? tr('onboarding.resultados.horario', { rango: rec.rangoHoraSugerido })
                      : tr('onboarding.resultados.sinHorario')}
                    {' · '}
                    {tr('onboarding.resultados.frecuencia', { n: rec.diasSugeridos })}
                  </div>
                  {added ? (
                    <span className="ob-rec__added">{tr('onboarding.resultados.agregado')}</span>
                  ) : (
                    <button className="ob-rec__add" onClick={() => addRec(rec)}>
                      {tr('onboarding.resultados.agregar')}
                    </button>
                  )}
                </div>
              );
            })}
            <button className="ob-mine" onClick={() => setSheetOpen(true)}>
              {tr('onboarding.resultados.crearMia')}
            </button>
          </>
        )}
      </div>

      <div className="ob-footer">
        {step < STEPS ? (
          <button className="ob-cta" disabled={!canContinue} onClick={() => canContinue && setStep((s) => s + 1)}>
            {tr('common.continuar')}
          </button>
        ) : (
          <button className="ob-cta" disabled={saving} onClick={() => void finish()}>
            {saving ? '…' : tr('onboarding.resultados.empezar')}
          </button>
        )}
      </div>

      <CreateSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreate={(input) => {
          const name = ensureTag();
          return addItem({ ...input, tags: name ? [...new Set([...(input.tags ?? []), name])] : input.tags });
        }}
        nextOrder={active.length + addedRecIds.length}
      />
    </div>
  );
}

function Option({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button className={`ob-opt ${selected ? 'on' : ''}`} aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );
}
