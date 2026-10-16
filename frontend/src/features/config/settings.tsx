/* eslint-disable react-refresh/only-export-components -- este módulo comparte componentes y metadatos de navegación */
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ACCENTS, useTheme, type ThemeMode } from '@/data/theme';
import { isSoundMuted, setSoundMuted } from '@/data/sound';
import {
  Check,
  FileText,
  Lock,
  MessageCircle,
  Moon,
  Palette,
  Receipt,
  Settings,
  Archive,
  Shield,
  Globe,
  Sparkles,
  Sun,
  SunMoon,
  Trash,
  User,
  Volume2,
} from '@/shared/ui/icons';
import {
  ArchivedSection,
  ChangePasswordButton,
  FrozenSection,
  LanguageSection,
  PrivacySection,
  ProfileSection,
} from './accountSections';
import { deleteAccount, getUser, signOut, signOutOtherSessions } from '@/data/auth';
import { useStore } from '@/data/store';
import { notifyError, notifySuccess } from '@/shared/ui/toast';
import Modal from '@/shared/ui/Modal';
import { useProModal } from '@/data/proModal';
import { isPro } from '@/shared/pro';

const MODES: { id: ThemeMode; labelKey: string; Icon: typeof Sun }[] = [
  { id: 'light', labelKey: 'ajustes.tema.light', Icon: Sun },
  { id: 'dark', labelKey: 'ajustes.tema.dark', Icon: Moon },
  { id: 'system', labelKey: 'ajustes.tema.system', Icon: SunMoon },
];

// --- Secciones reutilizables (las usa el menú flotante de escritorio en modales
//     y la pantalla apilada de móvil). Cada una es autónoma con su estado. ---

export function ThemeSection() {
  const { t } = useTranslation();
  const { accentId, mode, setAccent, setMode } = useTheme();
  const current = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  return (
    <>
      <div className="cfg-seg">
        {MODES.map(({ id, labelKey, Icon }) => (
          <button
            key={id}
            className={`cfg-seg__btn ${mode === id ? 'on' : ''}`}
            onClick={() => setMode(id)}
          >
            <Icon size={16} />
            {t(labelKey)}
          </button>
        ))}
      </div>

      <div className="cfg-sub">{t('general.ajustes.colorAcento')}</div>
      <div className="cfg-swatches">
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            className={`cfg-swatch ${accentId === a.id ? 'on' : ''}`}
            style={{ background: a.value }}
            onClick={() => setAccent(a.id)}
            title={t(`general.acentos.${a.id}`, { defaultValue: a.name })}
            aria-label={t('general.ajustes.acentoA11y', { name: t(`general.acentos.${a.id}`, { defaultValue: a.name }) })}
          >
            {accentId === a.id && <Check size={16} color="#fff" />}
          </button>
        ))}
      </div>
      <div className="cfg-hint">
        {t('general.ajustes.acentoActual')} <b>{t(`general.acentos.${current.id}`, { defaultValue: current.name })}</b>
      </div>
    </>
  );
}

export function SoundSection() {
  const { t } = useTranslation();
  const [soundOn, setSoundOn] = useState(!isSoundMuted());
  return (
    <div className="toggle-row">
      <span className="lbl">{t('ajustes.preferencias.sonido')}</span>
      <button
        className={`switch ${soundOn ? 'on' : ''}`}
        onClick={() => {
          const next = !soundOn;
          setSoundOn(next);
          setSoundMuted(!next);
        }}
        aria-pressed={soundOn}
        aria-label={t('ajustes.preferencias.sonido')}
      >
        <span className="knob" />
      </button>
    </div>
  );
}

export function PlanSection() {
  const { t } = useTranslation();
  const showPro = useProModal((s) => s.show);
  if (isPro()) {
    return (
      <div className="cfg-plan">
        <div className="cfg-plan__head">
          <span className="cfg-plan__badge cfg-plan__badge--pro">Pro ✨</span>
          <span className="cfg-plan__now">{t('general.tienda.pro.planActual')}</span>
        </div>
        <p className="cfg-plan__text">{t('general.ajustes.planProTexto')}</p>
      </div>
    );
  }
  return (
    <div className="cfg-plan">
      <div className="cfg-plan__head">
        <span className="cfg-plan__badge">{t('general.tienda.pro.gratis')}</span>
        <span className="cfg-plan__now">{t('general.tienda.pro.planActual')}</span>
      </div>
      <p className="cfg-plan__text">{t('general.ajustes.planGratisTexto')}</p>
      <button className="cfg-pro-btn" onClick={showPro}>
        {t('ajustes.plan.verPro')}
      </button>
    </div>
  );
}

export function AccountSection() {
  const { t } = useTranslation();
  const reset = useStore((s) => s.reset);
  const user = getUser();
  const [revoking, setRevoking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const cerrarSesion = () => {
    void signOut();
    reset();
  };
  const cerrarOtrasSesiones = () => {
    if (revoking) return;
    setRevoking(true);
    signOutOtherSessions()
      .then(() => notifySuccess(t('ajustes.dialogos.otrasSesionesOk')))
      .catch(() => notifyError(t('ajustes.dialogos.otrasSesionesError')))
      .finally(() => setRevoking(false));
  };

  // Borrado definitivo: confirma el backend, limpia la copia local y la sesión
  // (el evento UNAUTHORIZED del cliente vuelve al login). Solo limpiamos local si
  // el servidor confirmó el borrado.
  const eliminarCuenta = () => {
    if (deleting) return;
    setDeleting(true);
    deleteAccount()
      .then(() => {
        reset();
        notifySuccess(t('general.ajustes.cuentaEliminada'));
      })
      .catch(() => {
        notifyError(t('ajustes.dialogos.eliminarCuentaError'));
        setDeleting(false);
        setConfirmDelete(false);
      });
  };

  return (
    <>
      <p className="cfg-text">
        <User size={16} />{' '}
        <span>{t('general.ajustes.sesionComo', { email: user?.email ?? '—' })}</span>
      </p>
      <ChangePasswordButton />
      <button className="btn-ghost" onClick={cerrarSesion}>
        {t('ajustes.cuenta.cerrarSesion')}
      </button>
      <button className="btn-ghost" onClick={cerrarOtrasSesiones} disabled={revoking}>
        {revoking ? t('general.ajustes.cerrando') : t('ajustes.cuenta.cerrarOtrasSesiones')}
      </button>
      <button className="btn-ghost cfg-danger" onClick={() => setConfirmDelete(true)}>
        <Trash size={16} /> {t('ajustes.cuenta.eliminarCuenta')}
      </button>

      {confirmDelete && (
        <Modal
          title={t('ajustes.cuenta.eliminarCuenta')}
          onClose={() => {
            if (!deleting) setConfirmDelete(false);
          }}
        >
          <p className="cfg-confirm-text">{t('ajustes.dialogos.eliminarCuentaMensaje')}</p>
          <div className="cfg-confirm-actions">
            <button
              className="btn-ghost"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              {t('common.cancelar')}
            </button>
            <button className="btn-danger" onClick={eliminarCuenta} disabled={deleting}>
              {deleting ? t('general.ajustes.eliminando') : t('ajustes.dialogos.eliminarCuentaConfirmar')}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

// Ítems que abren un MODAL (escritorio) o una card apilada (móvil).
// `labelKey` = clave de traducción del título.
export const MODAL_SECTIONS: {
  key: string;
  labelKey: string;
  Icon: typeof Sun;
  Component: FC;
  mobileHeading: boolean;
}[] = [
  { key: 'perfil', labelKey: 'general.ajustes.perfil', Icon: User, Component: ProfileSection, mobileHeading: true },
  { key: 'tema', labelKey: 'general.ajustes.tema', Icon: Palette, Component: ThemeSection, mobileHeading: true },
  { key: 'idioma', labelKey: 'general.ajustes.idioma', Icon: Globe, Component: LanguageSection, mobileHeading: true },
  { key: 'sonido', labelKey: 'general.ajustes.sonido', Icon: Volume2, Component: SoundSection, mobileHeading: false },
  { key: 'plan', labelKey: 'general.ajustes.plan', Icon: Sparkles, Component: PlanSection, mobileHeading: true },
  { key: 'archivados', labelKey: 'tabs.archivados.titulo', Icon: Archive, Component: ArchivedSection, mobileHeading: true },
  { key: 'congelados', labelKey: 'general.ajustes.congelados', Icon: Lock, Component: FrozenSection, mobileHeading: true },
  { key: 'privacidad', labelKey: 'auth.politica.privacidad', Icon: Shield, Component: PrivacySection, mobileHeading: true },
  { key: 'cuenta', labelKey: 'ajustes.cuentaPorDefecto', Icon: Settings, Component: AccountSection, mobileHeading: true },
];

// Ítems LEGALES: abren su página completa (no modal).
export const LEGAL_SECTIONS: { key: string; labelKey: string; Icon: typeof Sun; to: string }[] = [
  { key: 'soporte', labelKey: 'general.ajustes.soporte', Icon: MessageCircle, to: '/soporte' },
  { key: 'privacidad', labelKey: 'ajustes.legal.privacidad', Icon: Lock, to: '/legal/privacidad' },
  { key: 'terminos', labelKey: 'ajustes.legal.terminos', Icon: FileText, to: '/legal/terminos' },
  { key: 'reembolsos', labelKey: 'general.ajustes.reembolsos', Icon: Receipt, to: '/legal/reembolsos' },
];
