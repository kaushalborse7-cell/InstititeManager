import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { useAuthStore } from '@/store/useAuthStore';
import { ExaminationsPage } from '../pages/ExaminationsPage';

function renderExaminations(props?: { title?: string; defaultTabLabel?: string }) {
  return render(
    <AppProviders>
      <MemoryRouter>
        <ExaminationsPage {...props} />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('ExaminationsPage', () => {
  afterEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('renders all 5 tabs and Create Examination button for ADMIN', () => {
    useAuthStore.getState().enterDevelopmentPreview('ADMIN');
    renderExaminations();

    expect(screen.getByRole('heading', { name: 'Examination Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Examinations' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Question Papers' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Marks Entry' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Results' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Grading Rules' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Examination/i })).toBeInTheDocument();
  });

  it('hides Marks Entry and Create Examination for STUDENT role', () => {
    useAuthStore.getState().enterDevelopmentPreview('STUDENT');
    renderExaminations({ title: 'Results', defaultTabLabel: 'Results' });

    expect(screen.getByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Marks Entry' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Examination/i })).not.toBeInTheDocument();
  });

  it('shows Marks Entry but hides Create Examination for TEACHER role', () => {
    useAuthStore.getState().enterDevelopmentPreview('TEACHER');
    renderExaminations();

    expect(screen.getByRole('tab', { name: 'Marks Entry' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Examination/i })).not.toBeInTheDocument();
  });
});
