import { useMemo, useState } from 'react';
import { useStore } from '@/data/store';
import { useTheme } from '@/data/theme';
import { changePassword, resendVerification, updateProfile } from '@/data/auth';
import { repository } from '@/data/repositoryInstance';
import { useSessionUser } from '@/shared/hooks/useSessionUser';
import { itemKind, type Item, type ItemKind } from '@/domain/types';
import { stripTags } from '@/domain/tags';
import { FREE_KIND_LIMIT } from '@/data/store';
import { isPro } from '@/shared/pro';
import { notifyError, notifySuccess } from '@/shared/ui/toast';
import Modal from '@/shared/ui/Modal';
import { Archive, Check, Pencil, Trash, X } from '@/shared/ui/icons';
import lagartoPerfil from '@/assets/lagarto-perfil.png';
import { useLanguage } from '@/i18n/LanguageContext';
import { useTranslation } from 'react-i18next';
import { insigniaLocalizada, metaLocalizada } from '@/features/onboarding/labels';
import { goalProgress } from '@/features/onboarding/progress';
import { LANGUAGES } from '@/i18n/language';
import { toAppLanguage } from '@/i18n/appI18n';

// Secciones de Ajustes que la web no tenía y la app sí: perfil del servidor con
// verificación de correo, archivados, congelados (elegir activos), privacidad
// (consentimiento de la IA) y cambiar contraseña. Mismos textos que la app.

// ── Perfil ───────────────────────────────────────────────────────────────────

export function ProfileSection() {
  const user = useSessionUser();
  const setLocalName = useTheme((s) => s.setName);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const { t: tr } = useTranslation();
  const displayName = user?.name?.trim() || tr('ajustes.cuentaPorDefecto');
  // Apodo y meta del cuestionario de primer uso (igual que la app).
  const ob = user?.onboardingProfile as
    | { categoria: string; momentoDia: string; insignia: string; metaTresMeses: string; completadoEn: string; cicloInicio?: string; cicloDias?: number }
    | null
    | undefined;
  const insigniaLabel = ob ? insigniaLocalizada(ob.categoria, ob.momentoDia, ob.insignia, tr) : '';
  const metaLabel = ob ? metaLocalizada(ob.categoria, ob.metaTresMeses, tr) : '';
  const progress = ob ? goalProgress(ob) : null;

  const save = () => {
    if (saving) return;
    const next = draft.trim();
    if (next === (user?.name?.trim() ?? '')) {
      setEditing(false);
      return;
    }
    setSaving(true);
    updateProfile({ name: next })
      .then(() => {
        setLocalName(next); // el saludo del asistente lee el nombre local
        setEditing(false);
      })
      .catch(() => notifyError(tr('ajustes.dialogos.upsNombre')))
      .finally(() => setSaving(false));
  };

  const resend = () => {
    if (resending || resent) return;
    setResending(true);
    resendVerification()
      .then(() => setResent(true))
      .catch(() => notifyError(tr('ajustes.dialogos.upsCorreo')))
      .finally(() => setResending(false));
  };

  return (
    <>
      <div className="cfg-profile">
        <div className="cfg-avatar">
          <img src={lagartoPerfil} alt={tr('general.ajustes.perfil')} />
        </div>
        <div className="cfg-profile__info">
          {editing ? (
            <div className="cfg-name-edit">
              <input
                className="tag-input"
                value={draft}
                maxLength={80}
                autoFocus
                placeholder={tr('ajustes.nombrePlaceholder')}
                disabled={saving}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') save();
                  if (e.key === 'Escape') setEditing(false);
                }}
              />
              <button className="cfg-iconbtn" onClick={save} disabled={saving} aria-label={tr('general.ajustes.guardarNombre')}>
                <Check size={18} />
              </button>
              <button className="cfg-iconbtn" onClick={() => setEditing(false)} disabled={saving} aria-label={tr('common.cancelar')}>
                <X size={18} />
              </button>
            </div>
          ) : (
            <button
              className="cfg-name"
              onClick={() => {
                setDraft(user?.name ?? '');
                setEditing(true);
              }}
              aria-label={tr('ajustes.editarNombreA11y')}
            >
              <span>{displayName}</span>
              <Pencil size={14} />
            </button>
          )}
          <div className="cfg-mail">{user?.email ?? '—'}</div>
          {insigniaLabel && <div className="cfg-badge">{insigniaLabel}</div>}
          {metaLabel && <div className="cfg-goal">{tr('ajustes.haciaMeta', { meta: metaLabel })}</div>}
          {progress && (
            <div className="cfg-goal__track">
              <div className="cfg-goal__bar">
                <span style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
              </div>
              <span className="cfg-goal__days">
                {tr('ajustes.diasAMeta', { days: progress.daysDone, total: progress.daysTotal })}
              </span>
            </div>
          )}
        </div>
      </div>

      {user && user.emailVerified === false && (
        <div className="cfg-verify">
          <div>
            <strong>{tr('ajustes.verificarCorreo.titulo')}</strong>
            <p>
              {resent
                ? tr('ajustes.verificarCorreo.reenviado')
                : tr('ajustes.verificarCorreo.pendiente')}
            </p>
          </div>
          {!resent && (
            <button className="cfg-pro-btn" onClick={resend} disabled={resending}>
              {resending ? tr('general.auth.enviando') : tr('ajustes.verificarCorreo.reenviar')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

// ── Archivados ───────────────────────────────────────────────────────────────

export function ArchivedSection() {
  const { t } = useTranslation();
  const items = useStore((s) => s.items);
  const restoreItem = useStore((s) => s.restoreItem);
  const deleteItem = useStore((s) => s.deleteItem);
  const archived = items.filter((it) => it.archived);

  if (archived.length === 0) return <p className="cfg-text cfg-muted">{t('ajustes.eventos.ninguno')}</p>;

  return (
    <div className="cfg-list">
      <p className="cfg-text cfg-muted">
        {t('general.ajustes.archivadosResumen', { count: archived.length })}
      </p>
      {archived.map((it) => {
        const name = stripTags(it.text) || it.text;
        return (
          <div className="cfg-row" key={it.id}>
            <Archive size={16} />
            <span className="cfg-row__name">{name}</span>
            <button className="btn-ghost cfg-small" onClick={() => restoreItem(it.id)}>
              {t('general.ajustes.restaurar')}
            </button>
            <button
              className="cfg-iconbtn cfg-danger"
              aria-label={t('tabs.archivados.borrarA11y', { texto: name })}
              onClick={() => {
                if (
                  window.confirm(
                    `${t('tabs.archivados.borrarTitulo', { texto: name })}\n\n${t('tabs.archivados.borrarMensaje')}`,
                  )
                )
                  deleteItem(it.id);
              }}
            >
              <Trash size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ── Congelados: elegir cuáles quedan activos ─────────────────────────────────

// Clave de traducción del título de cada tipo.
const KIND_TITLE: Record<ItemKind, string> = {
  routine: 'tabs.calendario.filtros.rutinas',
  habit: 'tabs.calendario.filtros.habitos',
  event: 'tabs.calendario.filtros.eventos',
};

export function FrozenSection() {
  const { t } = useTranslation();
  const items = useStore((s) => s.items);
  const hydrate = useStore((s) => s.hydrate);
  const active = useMemo(() => items.filter((it) => !it.archived), [items]);
  const frozenCount = active.filter((it) => it.frozen).length;
  const [picked, setPicked] = useState<Set<string>>(() => new Set(active.filter((it) => !it.frozen).map((it) => it.id)));
  const [saving, setSaving] = useState(false);

  if (isPro() || frozenCount === 0) {
    return <p className="cfg-text cfg-muted">{t('general.ajustes.sinCongelados')}</p>;
  }

  const byKind = (k: ItemKind) => active.filter((it) => itemKind(it) === k);
  const count = (k: ItemKind) => byKind(k).filter((it) => picked.has(it.id)).length;

  const toggle = (it: Item) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(it.id)) next.delete(it.id);
      else if (count(itemKind(it)) < FREE_KIND_LIMIT[itemKind(it)]) next.add(it.id);
      return next;
    });

  const save = () => {
    setSaving(true);
    repository
      .setActiveSelection([...picked])
      .then(() => hydrate())
      .then(() => notifySuccess(t('general.ajustes.activosActualizados')))
      .catch(() => notifyError(t('store.seleccionarActivos.errorGuardar')))
      .finally(() => setSaving(false));
  };

  return (
    <div className="cfg-list">
      <p className="cfg-text cfg-muted">
        {t('general.ajustes.congeladosResumen', {
          count: frozenCount,
          routines: FREE_KIND_LIMIT.routine,
          habits: FREE_KIND_LIMIT.habit,
          events: FREE_KIND_LIMIT.event,
        })}
      </p>
      {(Object.keys(KIND_TITLE) as ItemKind[]).map((k) =>
        byKind(k).length === 0 ? null : (
          <div key={k}>
            <div className="cfg-subhead">
              {t(KIND_TITLE[k])} · {t('tabs.progreso.deTotal', { done: count(k), total: FREE_KIND_LIMIT[k] })}
            </div>
            {byKind(k).map((it) => (
              <label className="cfg-row cfg-row--check" key={it.id}>
                <input type="checkbox" checked={picked.has(it.id)} onChange={() => toggle(it)} />
                <span className="cfg-row__name">{stripTags(it.text) || it.text}</span>
              </label>
            ))}
          </div>
        ),
      )}
      <button className="cfg-pro-btn" onClick={save} disabled={saving}>
        {saving ? t('general.auth.guardando') : t('store.seleccionarActivos.guardarSeleccion')}
      </button>
    </div>
  );
}

// ── Privacidad: consentimiento de la IA ──────────────────────────────────────

export function PrivacySection() {
  const { t } = useTranslation();
  const user = useSessionUser();
  const [saving, setSaving] = useState(false);
  const on = !!user?.aiConsent;

  const toggle = () => {
    if (saving) return;
    setSaving(true);
    // Si el servidor no confirma, el switch NO se mueve: mostrar "apagado" cuando el
    // backend sigue con el consentimiento activo sería mentir sobre lo que se envía.
    updateProfile({ aiConsent: !on })
      .catch(() => notifyError(t('common.errorReintentar')))
      .finally(() => setSaving(false));
  };

  return (
    <div className="field toggle-row">
      <span className="lbl">
        <span>
          <strong>{t('ajustes.privacidad.asistente.titulo')}</strong>
          <small className="cfg-hint">{t('ajustes.privacidad.asistente.hint')}</small>
        </span>
      </span>
      <button className={`switch ${on ? 'on' : ''}`} onClick={toggle} aria-pressed={on} disabled={saving} aria-label={t('ajustes.privacidad.asistente.titulo')}>
        <span className="knob" />
      </button>
    </div>
  );
}

// ── Cambiar contraseña ───────────────────────────────────────────────────────

export function ChangePasswordButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setCur('');
    setNext('');
    setError(null);
  };

  const submit = () => {
    if (next.length < 8) return setError(t('auth.errores.contrasenaCorta'));
    setBusy(true);
    setError(null);
    changePassword(cur, next)
      .then(() => {
        notifySuccess(t('ajustes.dialogos.contrasenaActualizada'));
        setBusy(false);
        close();
      })
      .catch((e: unknown) => {
        setError(e instanceof Error && e.message ? e.message : t('auth.cambiarContrasena.errorGenerico'));
        setBusy(false);
      });
  };

  return (
    <>
      <button className="btn-ghost" onClick={() => setOpen(true)}>
        {t('ajustes.cuenta.cambiarContrasena')}
      </button>
      {open && (
        <Modal title={t('ajustes.cuenta.cambiarContrasena')} onClose={close}>
          <form
            className="cfg-pw"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <input
              className="tag-input"
              type="password"
              autoComplete="current-password"
              placeholder={t('auth.cambiarContrasena.actual')}
              value={cur}
              onChange={(e) => setCur(e.target.value)}
              required
            />
            <input
              className="tag-input"
              type="password"
              autoComplete="new-password"
              placeholder={t('general.ajustes.nuevaMin8')}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
            />
            {error && <p className="cfg-error">{error}</p>}
            <div className="cfg-confirm-actions">
              <button type="button" className="btn-ghost" onClick={close} disabled={busy}>
                {t('common.cancelar')}
              </button>
              <button type="submit" className="cfg-pro-btn" disabled={busy || !cur || !next}>
                {busy ? t('general.auth.guardando') : t('common.guardar')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

// ── Idioma ───────────────────────────────────────────────────────────────────

export function LanguageSection() {
  const { lang, setLang } = useLanguage();
  const { t } = useTranslation();
  return (
    <div className="chip-row cfg-langs" role="group" aria-label={t('general.ajustes.idioma')}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          className={`chip ${lang === l.code ? 'on' : ''}`}
          aria-pressed={lang === l.code}
          onClick={() => {
            setLang(l.code);
            // Se guarda en la cuenta: decide el idioma de los avisos del gecko. Si
            // falla no pasa nada visible: la web ya cambió de idioma.
            void updateProfile({ locale: toAppLanguage(l.code) }).catch(() => undefined);
          }}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
