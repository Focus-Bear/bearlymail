import React from 'react';
import { useTranslation } from 'react-i18next';
import { NavigateFunction, useNavigate, useSearchParams } from 'react-router-dom';
import { TFunction } from 'i18next';
import { theme } from 'theme/theme';

import { startGoogleReconnect } from 'components/gmail-access/GmailAccessAlert';
import { ERROR_TYPE_AUTH_ERROR, STRING_MESSAGE, STRING_NONE, STRING_TRANSPARENT, STRING_TYPE, STRING_WHITE } from 'constants/strings';

import { AuthErrorContent as AuthErrorContentModel, getAuthErrorContent } from './authErrorContent';

interface AuthErrorContentProps {
  content: AuthErrorContentModel;
  navigate: NavigateFunction;
  t: TFunction;
}

/** Goes straight back to Google's consent screen so the Gmail boxes can be ticked. */
const GrantGmailButton: React.FC<{ label: string }> = ({ label }) => (
  <button
    onClick={startGoogleReconnect}
    style={{
      width: '100%',
      padding: theme.spacing.md,
      backgroundColor: theme.colors.primary.main,
      color: STRING_WHITE,
      border: STRING_NONE,
      borderRadius: theme.borderRadius.md,
      fontSize: theme.typography.fontSize.base,
      fontWeight: theme.typography.fontWeight.semibold,
      cursor: 'pointer',
    }}
  >
    {label}
  </button>
);

const AuthErrorContent: React.FC<AuthErrorContentProps> = ({ content, navigate, t }) => {
  const isLoginSecondary = !!content.showGrantGmailButton;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: theme.colors.background.default,
        padding: theme.spacing.xl,
      }}
    >
      <div
        style={{
          backgroundColor: theme.colors.background.paper,
          padding: theme.spacing['2xl'],
          borderRadius: theme.borderRadius.lg,
          boxShadow: theme.shadows.lg,
          maxWidth: '500px',
          width: '100%',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: `${theme.colors.primary.main}20`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto',
            marginBottom: theme.spacing.lg,
          }}
        >
                      <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill={STRING_NONE}
              stroke={theme.colors.primary.main}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
        </div>

        <h1
          style={{
            color: theme.colors.text.primary,
            marginBottom: theme.spacing.md,
            fontSize: theme.typography.fontSize['2xl'],
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          {content.title}
        </h1>

        <p
          style={{
            color: theme.colors.text.secondary,
            marginBottom: theme.spacing.xl,
            lineHeight: 1.6,
            fontSize: theme.typography.fontSize.base,
          }}
        >
          {content.description}
        </p>

        {content.nextSteps && (
          <ol
            style={{
              color: theme.colors.text.secondary,
              textAlign: 'left',
              marginBottom: theme.spacing.xl,
              paddingLeft: theme.spacing.xl,
              lineHeight: 1.6,
              fontSize: theme.typography.fontSize.base,
            }}
          >
            {content.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
          {content.showGrantGmailButton && <GrantGmailButton label={t('auth.errors.missingGmailPermission.grantButton', 'Allow Gmail access')} />}

                      <button
              onClick={() => navigate('/login')}
              style={{
                width: '100%',
                padding: theme.spacing.md,
                backgroundColor: isLoginSecondary ? STRING_TRANSPARENT : theme.colors.primary.main,
                color: isLoginSecondary ? theme.colors.text.secondary : STRING_WHITE,
                border: isLoginSecondary ? `1px solid ${theme.colors.border.medium}` : STRING_NONE,
                borderRadius: theme.borderRadius.md,
                fontSize: theme.typography.fontSize.base,
                fontWeight: theme.typography.fontWeight.medium,
                cursor: 'pointer',
              }}
            >
              {t('auth.backToLogin', 'Back to Login')}
            </button>

          <button
            onClick={() => navigate('/')}
            style={{
              width: '100%',
              padding: theme.spacing.md,
              backgroundColor: STRING_TRANSPARENT,
              color: theme.colors.text.secondary,
              border: STRING_NONE,
              fontSize: theme.typography.fontSize.sm,
              cursor: 'pointer',
            }}
          >
            {t('auth.goToHomepage', 'Go to Homepage')}
          </button>
        </div>
      </div>
    </div>
  );
};

const AuthError: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const errorType = searchParams.get(STRING_TYPE) || ERROR_TYPE_AUTH_ERROR;
  const errorMessage = searchParams.get(STRING_MESSAGE) || t('auth.authenticationFailed');
  const content = getAuthErrorContent(errorType, errorMessage, t);

  return <AuthErrorContent content={content} navigate={navigate} t={t} />;
};

export default AuthError;
