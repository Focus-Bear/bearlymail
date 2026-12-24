/**
 * Action / Follow Up empty only because a filter narrows the list: says so and
 * offers Clear filters, instead of "Every prioritised email has been dealt with".
 */
import 'i18n';

import React from 'react';
import { theme } from 'theme/theme';

import { FiltersHidingEmailsState } from 'components/inbox/states';

const meta = {
  title: 'Inbox/FiltersHidingEmailsState',
  parameters: { layout: 'fullscreen' },
};
export default meta;

export const ActionTabFiltered = {
  name: 'Action tab — filter hiding emails',
  render: () => (
    <div style={{ minHeight: '100vh', background: theme.colors.background.default, padding: theme.spacing.lg }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <FiltersHidingEmailsState onClearFilters={() => undefined} />
      </div>
    </div>
  ),
};
